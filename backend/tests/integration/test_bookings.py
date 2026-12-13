from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from threading import Barrier
from time import monotonic, sleep
from uuid import uuid4

import psycopg
import pytest
from fastapi.testclient import TestClient

from app.main import create_app

PASSWORD = "booking test passphrase"


@pytest.fixture
def account(client, database_url):
    def create(name, role="attendee"):
        credentials = {"email": f"{name}@example.com", "password": PASSWORD}
        registered = client.post("/api/auth/register", json=credentials)
        assert registered.status_code == 201
        user_id = registered.json()["id"]
        if role == "admin":
            with psycopg.connect(database_url) as connection:
                connection.execute(
                    "UPDATE users SET role = 'admin' WHERE id = %s", (user_id,)
                )
        signed_in = client.post("/api/auth/login", json=credentials)
        assert signed_in.status_code == 200
        return user_id, {"Authorization": f"Bearer {signed_in.json()['accessToken']}"}

    return create


@pytest.fixture
def owner(account):
    return account("owner")


@pytest.fixture
def seed_event(database_url):
    def create(seats=7, price=123456, started=False, archived=False):
        start = datetime.now(timezone.utc) + timedelta(days=-1 if started else 3)
        with psycopg.connect(database_url) as connection:
            row = connection.execute(
                """
                INSERT INTO events (event_code, name, venue, category, starts_at,
                                    ticket_price_minor, total_seats, seats_available, archived_at)
                VALUES (%s, 'Evening Market', 'River Hall', 'Art', %s, %s, %s, %s,
                        CASE WHEN %s THEN clock_timestamp() END)
                RETURNING id
                """,
                (str(uuid4()), start, price, seats, seats, archived),
            ).fetchone()
        return str(row[0])

    return create


def book(client, event_id, headers, tickets=2):
    return client.post(
        f"/api/events/{event_id}/book", headers=headers, json={"tickets": tickets}
    )


def cancel(client, booking_id, headers):
    return client.post(f"/api/bookings/{booking_id}/cancel", headers=headers)


def booked(client, event_id, headers, tickets=2):
    result = book(client, event_id, headers, tickets)
    assert result.status_code == 201, result.text
    return result.json()


def inventory(database_url, event_id):
    with psycopg.connect(database_url) as connection:
        return connection.execute(
            """
            SELECT total_seats, seats_available,
                   (SELECT COUNT(*) FROM bookings WHERE event_id = e.id AND status = 'confirmed'),
                   (SELECT COALESCE(SUM(tickets), 0) FROM bookings
                    WHERE event_id = e.id AND status = 'confirmed')
            FROM events e WHERE id = %s
            """,
            (event_id,),
        ).fetchone()


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("POST", "/api/events/{id}/book"),
        ("GET", "/api/bookings/me"),
        ("POST", "/api/bookings/{id}/cancel"),
    ],
)
def test_booking_routes_require_sign_in(client, method, path):
    response = client.request(method, path.format(id=uuid4()))
    assert response.status_code == 401
    assert response.json()["code"] == "AUTH_REQUIRED"


def test_booking_records_quantity_and_price_and_history_is_owner_scoped(
    client,
    seed_event,
    owner,
    account,
    database_url,
):
    user_id, headers = owner
    event_id = seed_event()
    first = booked(client, event_id, headers, tickets=3)
    assert set(first) == {
        "id",
        "userId",
        "eventId",
        "tickets",
        "unitPriceMinor",
        "totalPriceMinor",
        "bookedAt",
        "status",
        "cancelledAt",
        "event",
    }
    assert (first["userId"], first["eventId"], first["tickets"]) == (
        user_id,
        event_id,
        3,
    )
    assert (first["unitPriceMinor"], first["totalPriceMinor"]) == (123456, 370368)
    assert first["status"] == "confirmed"
    assert first["cancelledAt"] is None
    assert first["bookedAt"].endswith("Z")
    assert datetime.now(timezone.utc) - datetime.fromisoformat(
        first["bookedAt"]
    ) < timedelta(seconds=10)
    assert first["event"]["name"] == "Evening Market"
    assert first["event"]["venue"] == "River Hall"
    assert first["event"]["startsAt"].endswith("Z")
    assert first["event"]["archived"] is False

    with psycopg.connect(database_url) as connection:
        connection.execute(
            "UPDATE events SET ticket_price_minor = 111, name = 'New name' WHERE id = %s",
            (event_id,),
        )
    second = booked(client, event_id, headers, tickets=1)
    history = client.get("/api/bookings/me", headers=headers)
    assert history.status_code == 200
    newer, older = history.json()
    assert (newer["id"], older["id"]) == (second["id"], first["id"])
    assert (newer["totalPriceMinor"], older["totalPriceMinor"]) == (111, 370368)
    assert older["event"]["name"] == "New name"
    _, another = account("other")
    assert client.get("/api/bookings/me", headers=another).json() == []
    assert inventory(database_url, event_id) == (7, 3, 2, 4)


@pytest.mark.parametrize("quantity", [0, -1, 1.5, True, "2", 1_000_001])
def test_invalid_ticket_quantity_leaves_inventory_unchanged(
    client,
    seed_event,
    owner,
    database_url,
    quantity,
):
    event_id = seed_event()
    response = book(client, event_id, owner[1], quantity)
    assert response.status_code == 422
    assert inventory(database_url, event_id) == (7, 7, 0, 0)


def test_client_cannot_override_owner_price_or_status(
    client, seed_event, owner, database_url
):
    event_id = seed_event()
    response = client.post(
        f"/api/events/{event_id}/book",
        headers=owner[1],
        json={
            "tickets": 1,
            "userId": str(uuid4()),
            "unitPriceMinor": 1,
            "status": "confirmed",
        },
    )
    assert response.status_code == 422
    assert inventory(database_url, event_id) == (7, 7, 0, 0)


def test_sold_out_conflict_reports_current_availability(
    client, seed_event, owner, database_url
):
    event_id = seed_event(seats=1)
    insufficient = book(client, event_id, owner[1], tickets=2)
    assert insufficient.status_code == 409
    assert insufficient.json()["code"] == "INSUFFICIENT_SEATS"
    assert insufficient.json()["seatsAvailable"] == 1
    assert inventory(database_url, event_id) == (1, 1, 0, 0)
    booked(client, event_id, owner[1], tickets=1)
    sold_out = book(client, event_id, owner[1], tickets=1)
    assert sold_out.status_code == 409
    assert sold_out.json()["seatsAvailable"] == 0
    assert inventory(database_url, event_id) == (1, 0, 1, 1)


def test_missing_and_archived_events_cannot_be_booked(
    client, seed_event, owner, database_url
):
    archived = seed_event(archived=True)
    for event_id in (archived, str(uuid4())):
        response = book(client, event_id, owner[1])
        assert response.status_code == 404
        assert response.json()["code"] == "EVENT_NOT_FOUND"
    assert inventory(database_url, archived) == (7, 7, 0, 0)


def test_booking_and_cancellation_close_at_event_start(
    client, seed_event, owner, database_url
):
    event_id = seed_event()
    confirmation = booked(client, event_id, owner[1])
    with psycopg.connect(database_url) as connection:
        connection.execute(
            "UPDATE events SET starts_at = clock_timestamp() WHERE id = %s", (event_id,)
        )
    for response in (
        book(client, event_id, owner[1]),
        cancel(client, confirmation["id"], owner[1]),
    ):
        assert response.status_code == 409
        assert response.json()["code"] == "EVENT_STARTED"
    assert inventory(database_url, event_id) == (7, 5, 1, 2)


def test_cancellation_is_owner_only_even_for_admins(
    client, seed_event, owner, account, database_url
):
    event_id = seed_event()
    confirmation = booked(client, event_id, owner[1])
    _, admin = account("admin", role="admin")
    denied = cancel(client, confirmation["id"], admin)
    missing = cancel(client, str(uuid4()), owner[1])
    assert denied.status_code == missing.status_code == 404
    assert denied.json()["code"] == missing.json()["code"] == "BOOKING_NOT_FOUND"
    assert client.get("/api/bookings/me", headers=admin).json() == []
    assert inventory(database_url, event_id) == (7, 5, 1, 2)


def test_eligible_archived_booking_can_cancel_and_only_restore_once(
    client,
    seed_event,
    owner,
    account,
    database_url,
):
    event_id = seed_event()
    confirmation = booked(client, event_id, owner[1])
    _, admin = account("admin", role="admin")
    assert client.delete(f"/api/events/{event_id}", headers=admin).status_code == 204

    result = cancel(client, confirmation["id"], owner[1])
    assert result.status_code == 200
    document = result.json()
    assert document["status"] == "cancelled"
    assert document["cancelledAt"].endswith("Z")
    assert document["event"]["archived"] is True
    assert document["totalPriceMinor"] == confirmation["totalPriceMinor"]
    repeat = cancel(client, confirmation["id"], owner[1])
    assert repeat.status_code == 409
    assert repeat.json()["code"] == "BOOKING_ALREADY_CANCELLED"
    assert client.get("/api/bookings/me", headers=owner[1]).json() == [document]
    assert inventory(database_url, event_id) == (7, 7, 0, 0)


def race(*operations):
    barrier = Barrier(len(operations))

    def run(operation):
        barrier.wait(timeout=5)
        return operation()

    with ThreadPoolExecutor(max_workers=len(operations)) as pool:
        return list(pool.map(run, operations))


def test_two_buyers_race_for_last_tickets(
    client, seed_event, owner, account, database_url
):
    event_id = seed_event(seats=2)
    _, other = account("other")
    outcomes = race(
        lambda: book(client, event_id, owner[1]), lambda: book(client, event_id, other)
    )
    winning, losing = sorted(outcomes, key=lambda result: result.status_code)
    assert (winning.status_code, losing.status_code) == (201, 409)
    assert losing.json()["code"] == "INSUFFICIENT_SEATS"
    assert losing.json()["seatsAvailable"] == 0
    assert inventory(database_url, event_id) == (2, 0, 1, 2)


def test_concurrent_cancellation_restores_inventory_once(
    client, seed_event, owner, database_url
):
    event_id = seed_event(seats=2)
    confirmation = booked(client, event_id, owner[1])
    outcomes = race(
        *(lambda: cancel(client, confirmation["id"], owner[1]) for _ in range(2))
    )
    winning, losing = sorted(outcomes, key=lambda result: result.status_code)
    assert (winning.status_code, losing.status_code) == (200, 409)
    assert losing.json()["code"] == "BOOKING_ALREADY_CANCELLED"
    assert inventory(database_url, event_id) == (2, 2, 0, 0)


def test_concurrent_admin_addition_and_booking_preserve_invariant(
    client,
    seed_event,
    owner,
    account,
    database_url,
):
    event_id = seed_event(seats=3)
    _, admin = account("admin", role="admin")
    booking, addition = race(
        lambda: book(client, event_id, owner[1]),
        lambda: client.post(
            f"/api/events/{event_id}/add-seats", headers=admin, json={"seats": 5}
        ),
    )
    assert (booking.status_code, addition.status_code) == (201, 200)
    assert inventory(database_url, event_id) == (8, 6, 1, 2)


def test_booking_insert_failure_rolls_back_inventory(
    client,
    seed_event,
    owner,
    database_url,
    jwt_secret,
):
    event_id = seed_event()
    with psycopg.connect(database_url) as connection:
        connection.execute("""
            CREATE FUNCTION reject_booking() RETURNS trigger LANGUAGE plpgsql AS $$
            BEGIN
                RAISE EXCEPTION 'test deliberately rejects this booking insert';
            END;
            $$;
            CREATE TRIGGER reject_booking BEFORE INSERT ON bookings
                FOR EACH ROW EXECUTE FUNCTION reject_booking();
        """)
    with TestClient(
        create_app(database_url, jwt_secret), raise_server_exceptions=False
    ) as failing_client:
        result = book(failing_client, event_id, owner[1])
    assert result.status_code == 500
    assert result.json()["code"] == "INTERNAL_ERROR"
    assert inventory(database_url, event_id) == (7, 7, 0, 0)


def test_booking_waiting_on_event_lock_rechecks_wall_clock(
    client, seed_event, owner, database_url
):
    event_id = seed_event()
    with ThreadPoolExecutor(max_workers=1) as pool:
        with (
            psycopg.connect(database_url) as blocker,
            psycopg.connect(database_url, autocommit=True) as monitor,
        ):
            starts_at = blocker.execute(
                """
                UPDATE events SET starts_at = clock_timestamp() + interval '1 second'
                WHERE id = %s RETURNING starts_at
                """,
                (event_id,),
            ).fetchone()[0]
            waiting = pool.submit(book, client, event_id, owner[1])
            deadline = monotonic() + 4
            while monotonic() < deadline:
                if monitor.execute(
                    "SELECT EXISTS (SELECT FROM pg_stat_activity WHERE %s = ANY(pg_blocking_pids(pid)))",
                    (blocker.info.backend_pid,),
                ).fetchone()[0]:
                    break
                sleep(0.01)
            else:
                pytest.fail("The booking never waited on the event row lock.")
            monitor.execute(
                "SELECT pg_sleep(GREATEST(0, EXTRACT(EPOCH FROM (%s - clock_timestamp())) + 0.02))",
                (starts_at,),
            )
        result = waiting.result(timeout=5)

    assert result.status_code == 409
    assert result.json()["code"] == "EVENT_STARTED"
    assert inventory(database_url, event_id) == (7, 7, 0, 0)


def test_retried_booking_returns_original_reservation_without_debiting_seats_twice(
    client,
    seed_event,
    owner,
    database_url,
):
    event_id = seed_event(seats=5)
    key = str(uuid4())
    headers = {**owner[1], "Idempotency-Key": key}
    first, retry = race(
        lambda: book(client, event_id, headers, tickets=2),
        lambda: book(client, event_id, headers, tickets=2),
    )
    assert first.status_code == retry.status_code == 201
    assert first.json()["id"] == retry.json()["id"]
    assert inventory(database_url, event_id) == (5, 3, 1, 2)

    changed = book(client, event_id, headers, tickets=1)
    assert changed.status_code == 409
    assert changed.json()["code"] == "BOOKING_KEY_CONFLICT"


def test_booking_retry_resolves_after_event_is_archived(
    client, seed_event, owner, account
):
    event_id = seed_event()
    headers = {**owner[1], "Idempotency-Key": str(uuid4())}
    original = booked(client, event_id, headers)
    _, admin = account("admin", role="admin")
    assert client.delete(f"/api/events/{event_id}", headers=admin).status_code == 204
    retry = book(client, event_id, headers)
    assert retry.status_code == 201
    assert retry.json()["id"] == original["id"]
