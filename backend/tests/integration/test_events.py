from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from threading import Barrier
from uuid import uuid4

import psycopg
import pytest

PASSWORD = "events test passphrase"
IST = timezone(timedelta(hours=5, minutes=30))


@pytest.fixture
def event_auth(client, database_url):
    def headers(role):
        email = f"{role}@example.com"
        credentials = {"email": email, "password": PASSWORD}
        assert client.post("/api/auth/register", json=credentials).status_code == 201
        if role == "admin":
            with psycopg.connect(database_url) as connection:
                connection.execute(
                    "UPDATE users SET role = 'admin' WHERE email = %s", (email,)
                )
        login = client.post("/api/auth/login", json=credentials)
        assert login.status_code == 200
        return {"Authorization": f"Bearer {login.json()['accessToken']}"}

    return headers


@pytest.fixture
def admin(event_auth):
    return event_auth("admin")


def metadata(code="EVT-42", **overrides):
    return {
        "eventCode": code,
        "name": "Paper Lanterns",
        "venue": "River Hall",
        "category": "Concert",
        "startsAt": (datetime.now(IST) + timedelta(days=4))
        .replace(microsecond=0)
        .isoformat(),
        "ticketPriceMinor": 125050,
        **overrides,
    }


def create_event(client, admin, code="EVT-42", seats=12, **overrides):
    response = client.post(
        "/api/events",
        headers=admin,
        json={**metadata(code, **overrides), "seatsAvailable": seats},
    )
    assert response.status_code == 201, response.text
    return response.json()


@pytest.mark.parametrize(
    ("method", "route"),
    [
        ("GET", "/api/events"),
        ("GET", "/api/events/search"),
        ("GET", "/api/events/admin"),
        ("POST", "/api/events"),
        ("PUT", "/api/events/{id}"),
        ("DELETE", "/api/events/{id}"),
        ("POST", "/api/events/{id}/add-seats"),
    ],
)
def test_event_routes_require_authentication(client, method, route):
    response = client.request(method, route.format(id=uuid4()))
    assert response.status_code == 401
    assert response.json()["code"] == "AUTH_REQUIRED"


@pytest.mark.parametrize(
    ("method", "route", "body"),
    [
        ("GET", "/api/events/admin", None),
        ("POST", "/api/events", {**metadata(), "seatsAvailable": 0}),
        ("PUT", "/api/events/{id}", metadata()),
        ("DELETE", "/api/events/{id}", None),
        ("POST", "/api/events/{id}/add-seats", {"seats": 1}),
    ],
)
def test_attendee_cannot_manage_events(client, event_auth, method, route, body):
    response = client.request(
        method,
        route.format(id=uuid4()),
        headers=event_auth("attendee"),
        json=body,
    )
    assert response.status_code == 403
    assert response.json()["code"] == "ADMIN_REQUIRED"


def test_catalog_is_ordered_and_excludes_started_and_archived_events(
    client, admin, event_auth
):
    base = datetime.now(IST).replace(microsecond=0)
    future = (base + timedelta(days=2)).isoformat()
    past = create_event(
        client, admin, "PAST", startsAt=(base - timedelta(seconds=1)).isoformat()
    )
    late = create_event(
        client, admin, "LATE", startsAt=(base + timedelta(days=3)).isoformat()
    )
    first = create_event(client, admin, "FIRST", seats=0, startsAt=future)
    tie = create_event(client, admin, "TIE", startsAt=future)
    archive = create_event(client, admin, "ARCHIVE")
    assert (
        client.delete(f"/api/events/{archive['id']}", headers=admin).status_code == 204
    )

    attendee = event_auth("attendee")
    public = client.get("/api/events", headers=attendee)
    assert public.status_code == 200
    expected = sorted([first["id"], tie["id"]]) + [late["id"]]
    assert [item["id"] for item in public.json()] == expected
    assert client.get("/api/events/search", headers=attendee).json() == public.json()
    management = client.get("/api/events/admin", headers=admin)
    assert management.status_code == 200
    assert [item["id"] for item in management.json()] == [past["id"], *expected]


def test_search_matches_literal_text_and_combines_all_filters(
    client, admin, event_auth
):
    lower = (datetime.now(IST) + timedelta(days=1)).replace(microsecond=0)
    upper = lower + timedelta(days=2)
    match = create_event(
        client,
        admin,
        "MATCH",
        name="Paper 50%_ Lantern",
        venue="River Hall",
        category="Concert",
        startsAt=lower.isoformat(),
        ticketPriceMinor=25000,
    )
    create_event(
        client,
        admin,
        "OTHER-NAME",
        name="Paper 500X Lantern",
        startsAt=lower.isoformat(),
        ticketPriceMinor=25000,
    )
    create_event(
        client,
        admin,
        "OTHER-CATEGORY",
        name=match["name"],
        category="Concert Series",
        startsAt=lower.isoformat(),
        ticketPriceMinor=25000,
    )
    create_event(
        client,
        admin,
        "OTHER-VENUE",
        name=match["name"],
        venue="Lake Hall",
        startsAt=lower.isoformat(),
        ticketPriceMinor=25000,
    )
    create_event(
        client,
        admin,
        "UPPER-DATE",
        name=match["name"],
        startsAt=upper.isoformat(),
        ticketPriceMinor=25000,
    )
    create_event(
        client,
        admin,
        "HIGH-PRICE",
        name=match["name"],
        startsAt=lower.isoformat(),
        ticketPriceMinor=25001,
    )

    response = client.get(
        "/api/events/search",
        headers=event_auth("attendee"),
        params={
            "name": "50%_ LANTERN",
            "venue": "rIVER",
            "category": "cOnCeRt",
            "startsFrom": lower.isoformat(),
            "startsBefore": upper.isoformat(),
            "minPriceMinor": 25000,
            "maxPriceMinor": 25000,
        },
    )
    assert response.status_code == 200, response.text
    assert [event["id"] for event in response.json()] == [match["id"]]


@pytest.mark.parametrize(
    "query",
    [
        {"startsFrom": "2028-01-01"},
        {"startsFrom": "2028-01-01T00:00:00"},
        {"startsFrom": "2028-01-02T00:00:00Z", "startsBefore": "2028-01-01T00:00:00Z"},
        {"startsFrom": "2028-01-01T00:00:00Z", "startsBefore": "2028-01-01T00:00:00Z"},
        {"minPriceMinor": 200, "maxPriceMinor": 100},
        {"minPriceMinor": -1},
        {"maxPriceMinor": "1.5"},
        {"unknown": "filter"},
    ],
)
def test_search_rejects_invalid_filters(client, admin, query):
    response = client.get("/api/events/search", headers=admin, params=query)
    assert response.status_code == 422
    assert response.json()["code"] == "INVALID_INPUT"


def test_admin_can_create_edit_and_add_seats(client, admin, database_url):
    starts = metadata()["startsAt"]
    event = create_event(client, admin, "  evt-42 ", startsAt=starts)
    assert set(event) == {
        "id",
        "eventCode",
        "name",
        "venue",
        "category",
        "startsAt",
        "ticketPriceMinor",
        "seatsAvailable",
    }
    assert event["eventCode"] == "EVT-42"
    assert event["startsAt"].endswith("Z")
    assert datetime.fromisoformat(event["startsAt"]) == datetime.fromisoformat(starts)
    path = f"/api/events/{event['id']}"

    updated = client.put(
        path,
        headers=admin,
        json=metadata(
            "EVT-99",
            name="Lantern Session",
            venue="Town Hall",
            category="Workshop",
            ticketPriceMinor=0,
        ),
    )
    assert updated.status_code == 200
    assert updated.json() | {"startsAt": event["startsAt"]} == {
        **event,
        "eventCode": "EVT-99",
        "name": "Lantern Session",
        "venue": "Town Hall",
        "category": "Workshop",
        "ticketPriceMinor": 0,
    }
    assert (
        client.put(
            path, headers=admin, json={**metadata(), "seatsAvailable": 50}
        ).status_code
        == 422
    )

    added = client.post(f"{path}/add-seats", headers=admin, json={"seats": 8})
    assert added.status_code == 200
    assert added.json()["seatsAvailable"] == 20
    with psycopg.connect(database_url) as connection:
        saved = connection.execute(
            "SELECT total_seats, seats_available FROM events WHERE id = %s",
            (event["id"],),
        ).fetchone()
    assert saved == (20, 20)


def test_duplicate_codes_conflict_on_create_and_update_even_after_archive(
    client, admin, database_url
):
    first = create_event(client, admin, "CODE-1")
    second = create_event(client, admin, "CODE-2")
    assert client.delete(f"/api/events/{first['id']}", headers=admin).status_code == 204
    duplicate = client.post(
        "/api/events",
        headers=admin,
        json={**metadata(" code-1 "), "seatsAvailable": 50},
    )
    assert duplicate.status_code == 409
    assert duplicate.json()["code"] == "EVENT_CODE_EXISTS"
    update = client.put(
        f"/api/events/{second['id']}",
        headers=admin,
        json=metadata("code-1", name="Must roll back"),
    )
    assert update.status_code == 409
    assert update.json()["code"] == "EVENT_CODE_EXISTS"
    with psycopg.connect(database_url) as connection:
        unchanged = connection.execute(
            "SELECT name, event_code FROM events WHERE id = %s",
            (second["id"],),
        ).fetchone()
    assert unchanged == (second["name"], "CODE-2")


def test_archived_or_missing_events_reject_writes(client, admin, database_url):
    event = create_event(client, admin)
    path = f"/api/events/{event['id']}"
    deleted = client.delete(path, headers=admin)
    assert deleted.status_code == 204
    assert deleted.content == b""

    missing = f"/api/events/{uuid4()}"
    for target in (path, missing):
        for response in (
            client.delete(target, headers=admin),
            client.put(target, headers=admin, json=metadata()),
            client.post(f"{target}/add-seats", headers=admin, json={"seats": 1}),
        ):
            assert response.status_code == 404
            assert response.json()["code"] == "EVENT_NOT_FOUND"

    with psycopg.connect(database_url) as connection:
        archived = connection.execute(
            "SELECT archived_at IS NOT NULL, seats_available FROM events WHERE id = %s",
            (event["id"],),
        ).fetchone()
    assert archived == (True, 12)


@pytest.mark.parametrize(
    "changed",
    [
        {"seatsAvailable": True},
        {"seatsAvailable": "1"},
        {"seatsAvailable": 1.5},
        {"seatsAvailable": -1},
        {"seatsAvailable": 1_000_001},
        {"ticketPriceMinor": -1},
        {"ticketPriceMinor": 100_000_001},
        {"eventCode": " "},
        {"name": " "},
        {"venue": "x" * 161},
        {"startsAt": 1840000000},
        {"startsAt": "2028-01-01T12:00"},
        {"role": "admin"},
    ],
)
def test_create_validation_rejects_invalid_values(client, admin, changed):
    response = client.post(
        "/api/events",
        headers=admin,
        json={**metadata(), "seatsAvailable": 5, **changed},
    )
    assert response.status_code == 422
    assert response.json()["code"] == "INVALID_INPUT"


@pytest.mark.parametrize("seats", [0, -1, 1.5, True, "2", 1_000_001])
def test_add_seats_rejects_invalid_quantities(client, admin, seats):
    event = create_event(client, admin)
    response = client.post(
        f"/api/events/{event['id']}/add-seats", headers=admin, json={"seats": seats}
    )
    assert response.status_code == 422
    assert (
        client.get("/api/events/admin", headers=admin).json()[0]["seatsAvailable"] == 12
    )


def test_concurrent_seat_additions_respect_capacity(client, admin, database_url):
    event = create_event(client, admin, seats=999_999)
    path = f"/api/events/{event['id']}/add-seats"
    barrier = Barrier(2)

    def add(_):
        barrier.wait(timeout=5)
        return client.post(path, headers=admin, json={"seats": 1})

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = sorted(pool.map(add, range(2)), key=lambda result: result.status_code)
    assert [result.status_code for result in results] == [200, 409]
    assert results[1].json()["code"] == "SEAT_LIMIT_EXCEEDED"
    with psycopg.connect(database_url) as connection:
        saved = connection.execute(
            "SELECT total_seats, seats_available FROM events WHERE id = %s",
            (event["id"],),
        ).fetchone()
    assert saved == (1_000_000, 1_000_000)
