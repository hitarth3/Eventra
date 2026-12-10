from datetime import datetime
from uuid import UUID

import psycopg
from psycopg import Connection, sql
from psycopg.rows import TupleRow, class_row

from app.events.service import EventNotFound

from .schemas import BookingView

BOOKING_DETAILS = sql.SQL("""
    SELECT b.id, b.user_id, b.event_id, b.tickets, b.unit_price_minor, b.total_price_minor,
           b.booked_at, b.status, b.cancelled_at,
           jsonb_build_object('name', e.name, 'venue', e.venue, 'starts_at', e.starts_at,
                              'archived', e.archived_at IS NOT NULL) AS event
    FROM bookings b JOIN events e ON e.id = b.event_id
""")


class BookingError(Exception):
    pass


class BookingNotFound(BookingError):
    pass


class EventStarted(BookingError):
    pass


class BookingAlreadyCancelled(BookingError):
    pass


class InsufficientSeats(BookingError):
    def __init__(self, seats_available: int) -> None:
        super().__init__()
        self.seats_available = seats_available


def _checked_time(connection: Connection[TupleRow], starts_at: datetime) -> datetime:
    now = connection.execute("SELECT clock_timestamp()").fetchone()[0]
    if starts_at <= now:
        raise EventStarted
    return now


def _booking_view(
    connection: Connection[TupleRow],
    booking_id: UUID,
    user_id: UUID,
) -> BookingView:
    with connection.cursor(row_factory=class_row(BookingView)) as cursor:
        cursor.execute(
            BOOKING_DETAILS + sql.SQL("WHERE b.id = %s AND b.user_id = %s"),
            (booking_id, user_id),
        )
        booking = cursor.fetchone()
        if booking is None:
            raise BookingNotFound
        return booking


class BookingService:
    def __init__(self, database_url: str) -> None:
        self.database_url = database_url

    def book(self, event_id: UUID, user_id: UUID, tickets: int) -> BookingView:
        with psycopg.connect(self.database_url) as connection:
            event = connection.execute(
                """
                SELECT starts_at, seats_available, ticket_price_minor
                FROM events WHERE id = %s AND archived_at IS NULL FOR UPDATE
                """,
                (event_id,),
            ).fetchone()
            if event is None:
                raise EventNotFound
            starts_at, seats_available, unit_price = event
            booked_at = _checked_time(connection, starts_at)
            if tickets > seats_available:
                raise InsufficientSeats(seats_available)
            connection.execute(
                "UPDATE events SET seats_available = seats_available - %s WHERE id = %s",
                (tickets, event_id),
            )
            booking_id = connection.execute(
                """
                INSERT INTO bookings (event_id, user_id, tickets, unit_price_minor, booked_at)
                VALUES (%s, %s, %s, %s, %s) RETURNING id
                """,
                (event_id, user_id, tickets, unit_price, booked_at),
            ).fetchone()[0]
            return _booking_view(connection, booking_id, user_id)

    def my_bookings(self, user_id: UUID) -> list[BookingView]:
        with psycopg.connect(
            self.database_url, row_factory=class_row(BookingView)
        ) as connection:
            return connection.execute(
                BOOKING_DETAILS
                + sql.SQL("WHERE b.user_id = %s ORDER BY b.booked_at DESC, b.id"),
                (user_id,),
            ).fetchall()

    def cancel(self, booking_id: UUID, user_id: UUID) -> BookingView:
        with psycopg.connect(self.database_url) as connection:
            booking_event = connection.execute(
                "SELECT event_id FROM bookings WHERE id = %s AND user_id = %s",
                (booking_id, user_id),
            ).fetchone()
            if booking_event is None:
                raise BookingNotFound
            event_id = booking_event[0]
            event = connection.execute(
                "SELECT starts_at FROM events WHERE id = %s FOR UPDATE",
                (event_id,),
            ).fetchone()
            if event is None:
                raise BookingNotFound
            booking = connection.execute(
                "SELECT tickets, status FROM bookings WHERE id = %s AND user_id = %s FOR UPDATE",
                (booking_id, user_id),
            ).fetchone()
            if booking is None:
                raise BookingNotFound
            tickets, status = booking
            if status == "cancelled":
                raise BookingAlreadyCancelled
            cancelled_at = _checked_time(connection, event[0])
            connection.execute(
                "UPDATE bookings SET status = 'cancelled', cancelled_at = %s WHERE id = %s AND user_id = %s",
                (cancelled_at, booking_id, user_id),
            )
            connection.execute(
                "UPDATE events SET seats_available = seats_available + %s WHERE id = %s",
                (tickets, event_id),
            )
            return _booking_view(connection, booking_id, user_id)
