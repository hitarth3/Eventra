from datetime import datetime, timezone
from typing import Annotated, Literal
from uuid import UUID

from pydantic import AliasGenerator, BaseModel, ConfigDict, Field, PlainSerializer
from pydantic.alias_generators import to_camel

from app.events.schemas import MAX_SEATS


def as_utc(value: datetime) -> datetime:
    return value.astimezone(timezone.utc)


UtcDateTime = Annotated[datetime, PlainSerializer(as_utc, when_used="json")]


class BookingInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    tickets: Annotated[int, Field(strict=True, ge=1, le=MAX_SEATS)]


class BookingEvent(BaseModel):
    model_config = ConfigDict(
        alias_generator=AliasGenerator(serialization_alias=to_camel)
    )

    name: str
    venue: str
    starts_at: UtcDateTime
    archived: bool


class BookingView(BaseModel):
    model_config = ConfigDict(
        alias_generator=AliasGenerator(serialization_alias=to_camel)
    )

    id: UUID
    user_id: UUID
    event_id: UUID
    tickets: int
    unit_price_minor: int
    total_price_minor: int
    booked_at: UtcDateTime
    status: Literal["confirmed", "cancelled"]
    cancelled_at: UtcDateTime | None
    event: BookingEvent
