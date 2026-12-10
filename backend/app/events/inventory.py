from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

from psycopg import Connection
from psycopg.rows import TupleRow, class_row


@dataclass(frozen=True)
class LockedInventory:
    starts_at: datetime
    archived_at: datetime | None
    ticket_price_minor: int
    total_seats: int
    seats_available: int


def lock_inventory(
    connection: Connection[TupleRow],
    event_id: UUID,
) -> LockedInventory | None:
    """Lock the event row until the caller's transaction ends."""
    with connection.cursor(row_factory=class_row(LockedInventory)) as cursor:
        cursor.execute(
            """
            SELECT starts_at, archived_at, ticket_price_minor, total_seats, seats_available
            FROM events WHERE id = %s FOR UPDATE
            """,
            (event_id,),
        )
        return cursor.fetchone()


def adjust_availability(
    connection: Connection[TupleRow], event_id: UUID, delta: int
) -> None:
    """Change the available count for an event already locked by this transaction."""
    connection.execute(
        "UPDATE events SET seats_available = seats_available + %s WHERE id = %s",
        (delta, event_id),
    )
