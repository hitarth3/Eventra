from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Header, Request, Response

from app.identity.router import require_user
from app.identity.schemas import UserSummary
from app.problems import Problem, problem_response

from .schemas import BookingInput, BookingView
from .service import (
    BookingAlreadyCancelled,
    BookingError,
    BookingKeyConflict,
    BookingNotFound,
    BookingService,
    EventStarted,
    InsufficientSeats,
)

router = APIRouter(prefix="/api", tags=["bookings"])


def get_bookings(request: Request) -> BookingService:
    return request.app.state.bookings


Bookings = Annotated[BookingService, Depends(get_bookings)]
User = Annotated[UserSummary, Depends(require_user)]

BOOKING_PROBLEMS = {
    BookingNotFound: (404, "BOOKING_NOT_FOUND", "This booking is unavailable."),
    BookingKeyConflict: (
        409,
        "BOOKING_KEY_CONFLICT",
        "This request was already used for a different ticket quantity.",
    ),
    EventStarted: (409, "EVENT_STARTED", "The event has already started."),
    BookingAlreadyCancelled: (
        409,
        "BOOKING_ALREADY_CANCELLED",
        "This booking was already cancelled.",
    ),
    InsufficientSeats: (
        409,
        "INSUFFICIENT_SEATS",
        "There are not enough tickets available.",
    ),
}


async def handle_booking_error(request: Request, error: BookingError) -> Response:
    extensions = (
        {"seatsAvailable": error.seats_available}
        if isinstance(error, InsufficientSeats)
        else None
    )
    return problem_response(
        request, Problem(*BOOKING_PROBLEMS[type(error)]), extensions=extensions
    )


@router.post("/events/{event_id}/book", status_code=201)
def book(
    event_id: UUID,
    body: BookingInput,
    user: User,
    bookings: Bookings,
    request_key: Annotated[UUID | None, Header(alias="Idempotency-Key")] = None,
) -> BookingView:
    return bookings.book(event_id, user.id, body.tickets, request_key)


@router.get("/bookings/me")
def my_bookings(
    user: User, bookings: Bookings, response: Response
) -> list[BookingView]:
    response.headers["Cache-Control"] = "no-store"
    return bookings.my_bookings(user.id)


@router.post("/bookings/{booking_id}/cancel")
def cancel(booking_id: UUID, user: User, bookings: Bookings) -> BookingView:
    return bookings.cancel(booking_id, user.id)
