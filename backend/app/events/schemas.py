import re
from datetime import datetime, timezone
from typing import Annotated, Self
from uuid import UUID

from pydantic import (
    AliasGenerator,
    AwareDatetime,
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    StringConstraints,
    field_serializer,
    model_validator,
)
from pydantic.alias_generators import to_camel

MAX_SEATS = 1_000_000
MAX_PRICE = 100_000_000
OFFSET_TIMESTAMP = re.compile(
    r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,6})?)?(?:Z|[+-]\d{2}:\d{2})"
)


def require_offset(value: object) -> str:
    if not isinstance(value, str) or not OFFSET_TIMESTAMP.fullmatch(value):
        raise ValueError("Enter an ISO 8601 time with a timezone offset.")
    return value


def normalize_code(value: object) -> object:
    return value.strip().upper() if isinstance(value, str) else value


OffsetDateTime = Annotated[AwareDatetime, BeforeValidator(require_offset)]
EventText = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, min_length=1, max_length=160, pattern=r"^[^\x00]+$"
    ),
]
CategoryText = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, min_length=1, max_length=80, pattern=r"^[^\x00]+$"
    ),
]
EventCode = Annotated[
    str,
    StringConstraints(min_length=1, max_length=40, pattern=r"^[^\x00]+$"),
    BeforeValidator(normalize_code),
]


class EventInput(BaseModel):
    model_config = ConfigDict(extra="forbid", alias_generator=to_camel)

    event_code: EventCode
    name: EventText
    venue: EventText
    category: CategoryText
    starts_at: OffsetDateTime
    ticket_price_minor: Annotated[int, Field(strict=True, ge=0, le=MAX_PRICE)]


class EventCreate(EventInput):
    seats_available: Annotated[int, Field(strict=True, ge=0, le=MAX_SEATS)]


class SeatAddition(BaseModel):
    model_config = ConfigDict(extra="forbid")

    seats: Annotated[int, Field(strict=True, ge=1, le=MAX_SEATS)]


class EventFilters(BaseModel):
    model_config = ConfigDict(extra="forbid", alias_generator=to_camel)

    name: EventText | None = None
    venue: EventText | None = None
    category: CategoryText | None = None
    starts_from: OffsetDateTime | None = None
    starts_before: OffsetDateTime | None = None
    min_price_minor: Annotated[int, Field(ge=0, le=MAX_PRICE)] | None = None
    max_price_minor: Annotated[int, Field(ge=0, le=MAX_PRICE)] | None = None

    @model_validator(mode="after")
    def check_ranges(self) -> Self:
        if self.starts_from is not None and self.starts_before is not None:
            if self.starts_from >= self.starts_before:
                raise ValueError("Start of date range must be before its end.")
        if self.min_price_minor is not None and self.max_price_minor is not None:
            if self.min_price_minor > self.max_price_minor:
                raise ValueError("Minimum price cannot exceed maximum price.")
        return self


class EventView(BaseModel):
    model_config = ConfigDict(
        alias_generator=AliasGenerator(serialization_alias=to_camel)
    )

    id: UUID
    event_code: str
    name: str
    venue: str
    category: str
    starts_at: datetime
    ticket_price_minor: int
    seats_available: int

    @field_serializer("starts_at")
    def utc_start(self, starts_at: datetime) -> datetime:
        return starts_at.astimezone(timezone.utc)
