import os
from collections.abc import Awaitable, Callable
from uuid import uuid4

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException

from app.bookings.router import handle_booking_error
from app.bookings.router import router as bookings_router
from app.bookings.service import BookingError, BookingService
from app.events.router import handle_event_error
from app.events.router import router as events_router
from app.events.service import EventError, EventService
from app.identity.router import router as identity_router
from app.identity.service import IdentityService
from app.problems import (
    Problem,
    handle_http_error,
    handle_problem,
    handle_unexpected,
    handle_validation,
)


def create_app(
    database_url: str | None = None, jwt_secret: str | None = None
) -> FastAPI:
    database_url = database_url or os.environ.get("EVENTRA_DATABASE_URL")
    jwt_secret = jwt_secret or os.environ.get("EVENTRA_JWT_SECRET")
    if not database_url:
        raise RuntimeError("Set EVENTRA_DATABASE_URL.")
    if not jwt_secret or len(jwt_secret.encode()) < 32:
        raise RuntimeError(
            "Set EVENTRA_JWT_SECRET to a random secret of at least 32 bytes."
        )

    app = FastAPI(title="Eventra")
    app.state.identity = IdentityService(database_url, jwt_secret)
    app.state.events = EventService(database_url)
    app.state.bookings = BookingService(database_url)
    app.add_exception_handler(Problem, handle_problem)
    app.add_exception_handler(EventError, handle_event_error)
    app.add_exception_handler(BookingError, handle_booking_error)
    app.add_exception_handler(RequestValidationError, handle_validation)
    app.add_exception_handler(HTTPException, handle_http_error)
    app.add_exception_handler(Exception, handle_unexpected)

    @app.middleware("http")
    async def request_id(
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        request.state.request_id = str(uuid4())
        response = await call_next(request)
        response.headers["X-Request-ID"] = request.state.request_id
        return response

    app.include_router(identity_router)
    app.include_router(events_router)
    app.include_router(bookings_router)
    return app
