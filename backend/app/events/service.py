from uuid import UUID

import psycopg
from psycopg import sql
from psycopg.errors import UniqueViolation
from psycopg.rows import class_row

from .schemas import MAX_SEATS, EventCreate, EventFilters, EventInput, EventView

EVENT_COLUMNS = sql.SQL(
    "id, event_code, name, venue, category, starts_at, ticket_price_minor, seats_available"
)


class EventError(Exception):
    pass


class EventCodeExists(EventError):
    pass


class EventNotFound(EventError):
    pass


class SeatLimitExceeded(EventError):
    pass


class EventService:
    def __init__(self, database_url: str) -> None:
        self.database_url = database_url

    def catalog(self, filters: EventFilters) -> list[EventView]:
        query = sql.SQL("""
            SELECT {} FROM events
            WHERE archived_at IS NULL AND starts_at > CURRENT_TIMESTAMP
              AND (%(name)s::text IS NULL OR strpos(lower(name), lower(%(name)s)) > 0)
              AND (%(venue)s::text IS NULL OR strpos(lower(venue), lower(%(venue)s)) > 0)
              AND (%(category)s::text IS NULL OR lower(category) = lower(%(category)s))
              AND (%(starts_from)s::timestamptz IS NULL OR starts_at >= %(starts_from)s)
              AND (%(starts_before)s::timestamptz IS NULL OR starts_at < %(starts_before)s)
              AND (%(min_price_minor)s::integer IS NULL OR ticket_price_minor >= %(min_price_minor)s)
              AND (%(max_price_minor)s::integer IS NULL OR ticket_price_minor <= %(max_price_minor)s)
            ORDER BY starts_at, id
        """).format(EVENT_COLUMNS)
        with psycopg.connect(
            self.database_url, row_factory=class_row(EventView)
        ) as connection:
            return connection.execute(query, filters.model_dump()).fetchall()

    def admin_events(self) -> list[EventView]:
        query = sql.SQL(
            "SELECT {} FROM events WHERE archived_at IS NULL ORDER BY starts_at, id"
        ).format(EVENT_COLUMNS)
        with psycopg.connect(
            self.database_url, row_factory=class_row(EventView)
        ) as connection:
            return connection.execute(query).fetchall()

    def create(self, data: EventCreate) -> EventView:
        query = sql.SQL("""
            INSERT INTO events (
                event_code, name, venue, category, starts_at, ticket_price_minor,
                total_seats, seats_available
            ) VALUES (
                %(event_code)s, %(name)s, %(venue)s, %(category)s, %(starts_at)s,
                %(ticket_price_minor)s, %(seats_available)s, %(seats_available)s
            )
            ON CONFLICT ON CONSTRAINT events_event_code_unique DO NOTHING
            RETURNING {}
        """).format(EVENT_COLUMNS)
        with psycopg.connect(
            self.database_url, row_factory=class_row(EventView)
        ) as connection:
            event = connection.execute(query, data.model_dump()).fetchone()
            if event is None:
                raise EventCodeExists
        return event

    def update(self, event_id: UUID, data: EventInput) -> EventView:
        query = sql.SQL("""
            UPDATE events SET
                event_code = %(event_code)s, name = %(name)s, venue = %(venue)s,
                category = %(category)s, starts_at = %(starts_at)s, ticket_price_minor = %(ticket_price_minor)s
            WHERE id = %(id)s AND archived_at IS NULL
            RETURNING {}
        """).format(EVENT_COLUMNS)
        try:
            with psycopg.connect(
                self.database_url, row_factory=class_row(EventView)
            ) as connection:
                event = connection.execute(
                    query, {**data.model_dump(), "id": event_id}
                ).fetchone()
                if event is None:
                    raise EventNotFound
        except UniqueViolation as exc:
            if exc.diag.constraint_name == "events_event_code_unique":
                raise EventCodeExists from exc
            raise
        return event

    def archive(self, event_id: UUID) -> None:
        with psycopg.connect(self.database_url) as connection:
            archived = connection.execute(
                """
                UPDATE events SET archived_at = CURRENT_TIMESTAMP
                WHERE id = %s AND archived_at IS NULL
                """,
                (event_id,),
            )
            if not archived.rowcount:
                raise EventNotFound

    def add_seats(self, event_id: UUID, seats: int) -> EventView:
        query = sql.SQL("""
            UPDATE events
            SET total_seats = total_seats + %(seats)s, seats_available = seats_available + %(seats)s
            WHERE id = %(id)s
            RETURNING {}
        """).format(EVENT_COLUMNS)
        with psycopg.connect(self.database_url) as connection:
            current = connection.execute(
                "SELECT total_seats FROM events WHERE id = %s AND archived_at IS NULL FOR UPDATE",
                (event_id,),
            ).fetchone()
            if current is None:
                raise EventNotFound
            if current[0] + seats > MAX_SEATS:
                raise SeatLimitExceeded
            with connection.cursor(row_factory=class_row(EventView)) as cursor:
                cursor.execute(query, {"id": event_id, "seats": seats})
                event = cursor.fetchone()
                assert (
                    event is not None
                )  # The existing row is locked by this transaction.
        return event
