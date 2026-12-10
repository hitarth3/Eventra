import logging
from http import HTTPStatus

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException

logger = logging.getLogger(__name__)


class Problem(Exception):
    def __init__(self, status: int, code: str, detail: str) -> None:
        super().__init__(detail)
        self.status = status
        self.code = code
        self.detail = detail


def problem_response(
    request: Request,
    problem: Problem,
    fields: dict[str, str] | None = None,
    headers: dict[str, str] | None = None,
    extensions: dict[str, int] | None = None,
) -> JSONResponse:
    title = HTTPStatus(problem.status).phrase
    body = {
        "status": problem.status,
        "title": title,
        "code": problem.code,
        "detail": problem.detail,
        "requestId": request.state.request_id,
    }
    if extensions:
        body.update(extensions)
    if fields:
        body["fields"] = fields
    response_headers = {
        "X-Request-ID": request.state.request_id,
        "Cache-Control": "no-store",
    }
    response_headers.update(headers or {})
    if problem.status == 401:
        response_headers["WWW-Authenticate"] = "Bearer"
    return JSONResponse(
        body,
        status_code=problem.status,
        media_type="application/problem+json",
        headers=response_headers,
    )


async def handle_problem(request: Request, problem: Problem) -> JSONResponse:
    return problem_response(request, problem)


async def handle_validation(
    request: Request, error: RequestValidationError
) -> JSONResponse:
    fields = {}
    for issue in error.errors():
        location = issue["loc"]
        if location == ("body", "email"):
            fields["email"] = "Enter a valid email address."
        elif location == ("body", "password"):
            fields["password"] = "Check the password requirements."
    return problem_response(
        request, Problem(422, "INVALID_INPUT", "Check the form and try again."), fields
    )


async def handle_http_error(request: Request, error: HTTPException) -> JSONResponse:
    title = HTTPStatus(error.status_code).phrase
    return problem_response(
        request,
        Problem(error.status_code, title.upper().replace(" ", "_"), title),
        headers=error.headers,
    )


async def handle_unexpected(request: Request, error: Exception) -> JSONResponse:
    logger.error(
        "Request %s failed (%s)", request.state.request_id, type(error).__name__
    )
    return problem_response(
        request, Problem(500, "INTERNAL_ERROR", "Something went wrong.")
    )
