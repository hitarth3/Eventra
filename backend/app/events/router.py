from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, Response

from app.identity.router import require_user
from app.identity.schemas import UserSummary
from app.problems import Problem, problem_response

from .schemas import EventCreate, EventFilters, EventInput, EventView, SeatAddition
from .service import (
    EventCodeExists,
    EventError,
    EventNotFound,
    EventService,
    SeatLimitExceeded,
)

router = APIRouter(
    prefix="/api/events", tags=["events"], dependencies=[Depends(require_user)]
)


def require_admin(user: Annotated[UserSummary, Depends(require_user)]) -> None:
    if user.role != "admin":
        raise Problem(403, "ADMIN_REQUIRED", "Administrator access is required.")


def get_events(request: Request) -> EventService:
    return request.app.state.events


Events = Annotated[EventService, Depends(get_events)]


@router.get("")
def catalog(events: Events) -> list[EventView]:
    return events.catalog(EventFilters())


@router.get("/search")
def search(
    filters: Annotated[EventFilters, Query()], events: Events
) -> list[EventView]:
    return events.catalog(filters)


@router.get("/admin", dependencies=[Depends(require_admin)])
def admin_catalog(events: Events) -> list[EventView]:
    return events.admin_events()


EVENT_PROBLEMS = {
    EventCodeExists: (409, "EVENT_CODE_EXISTS", "That event code is already in use."),
    EventNotFound: (404, "EVENT_NOT_FOUND", "This event is unavailable."),
    SeatLimitExceeded: (
        409,
        "SEAT_LIMIT_EXCEEDED",
        "An event can have up to 1,000,000 seats.",
    ),
}


async def handle_event_error(request: Request, error: EventError) -> Response:
    return problem_response(request, Problem(*EVENT_PROBLEMS[type(error)]))


@router.post("", status_code=201, dependencies=[Depends(require_admin)])
def create(body: EventCreate, events: Events) -> EventView:
    return events.create(body)


@router.put("/{event_id}", dependencies=[Depends(require_admin)])
def update(event_id: UUID, body: EventInput, events: Events) -> EventView:
    return events.update(event_id, body)


@router.delete("/{event_id}", status_code=204, dependencies=[Depends(require_admin)])
def archive(event_id: UUID, events: Events) -> Response:
    events.archive(event_id)
    return Response(status_code=204)


@router.post("/{event_id}/add-seats", dependencies=[Depends(require_admin)])
def add_seats(event_id: UUID, body: SeatAddition, events: Events) -> EventView:
    return events.add_seats(event_id, body.seats)
