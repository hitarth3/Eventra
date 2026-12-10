from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.problems import Problem

from .schemas import LoginInput, LoginResult, RegistrationInput, UserSummary
from .service import (
    TOKEN_SECONDS,
    EmailAlreadyExists,
    IdentityService,
    InvalidCredentials,
    InvalidSession,
)

router = APIRouter(prefix="/api/auth", tags=["identity"])
bearer = HTTPBearer(auto_error=False)


def get_identity(request: Request) -> IdentityService:
    return request.app.state.identity


Identity = Annotated[IdentityService, Depends(get_identity)]


def require_user(
    identity: Identity,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> UserSummary:
    try:
        if credentials is None:
            raise InvalidSession
        account = identity.current_user(credentials.credentials)
    except InvalidSession:
        raise Problem(401, "AUTH_REQUIRED", "Sign in to continue.") from None
    return UserSummary(id=account.id, email=account.email, role=account.role)


@router.post("/register", status_code=201)
def register(body: RegistrationInput, identity: Identity) -> UserSummary:
    try:
        account = identity.register(body.email, body.password)
    except EmailAlreadyExists:
        raise Problem(409, "EMAIL_EXISTS", "An account already exists for this email.") from None
    return UserSummary(id=account.id, email=account.email, role=account.role)


@router.post("/login")
def login(body: LoginInput, identity: Identity, response: Response) -> LoginResult:
    try:
        account, token = identity.login(body.email, body.password)
    except InvalidCredentials:
        raise Problem(401, "INVALID_CREDENTIALS", "Email or password is incorrect.") from None
    response.headers["Cache-Control"] = "no-store"
    return LoginResult(
        accessToken=token,
        expiresIn=TOKEN_SECONDS,
        user=UserSummary(id=account.id, email=account.email, role=account.role),
    )


@router.get("/me")
def current_user(user: Annotated[UserSummary, Depends(require_user)], response: Response) -> UserSummary:
    response.headers["Cache-Control"] = "no-store"
    return user
