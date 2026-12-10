from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from secrets import token_urlsafe
from uuid import UUID

import jwt
import psycopg
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from psycopg.rows import class_row

from .schemas import Role

TOKEN_SECONDS = 1800
JWT_ISSUER = "eventra"
JWT_AUDIENCE = "eventra-web"
JWT_ALGORITHM = "HS256"


class EmailAlreadyExists(Exception):
    pass


class InvalidCredentials(Exception):
    pass


class InvalidSession(Exception):
    pass


@dataclass(frozen=True)
class Account:
    id: UUID
    email: str
    role: Role


@dataclass(frozen=True)
class CredentialRecord(Account):
    password_hash: str = field(repr=False)


class IdentityService:
    def __init__(self, database_url: str, jwt_secret: str) -> None:
        self.database_url = database_url
        self.jwt_secret = jwt_secret
        self.passwords = PasswordHasher()
        self.dummy_hash = self.passwords.hash(token_urlsafe())

    def register(self, email: str, password: str) -> Account:
        password_hash = self.passwords.hash(password)
        with psycopg.connect(
            self.database_url, row_factory=class_row(Account)
        ) as connection:
            account = connection.execute(
                """
                INSERT INTO users (email, password_hash) VALUES (%s, %s)
                ON CONFLICT ON CONSTRAINT users_email_unique DO NOTHING
                RETURNING id, email, role
                """,
                (email, password_hash),
            ).fetchone()
            if account is None:
                raise EmailAlreadyExists
        return account

    def login(self, email: str, password: str) -> tuple[Account, str]:
        with psycopg.connect(
            self.database_url, row_factory=class_row(CredentialRecord)
        ) as connection:
            credentials = connection.execute(
                "SELECT id, email, role, password_hash FROM users WHERE email = %s",
                (email,),
            ).fetchone()
        try:
            self.passwords.verify(
                credentials.password_hash if credentials else self.dummy_hash, password
            )
        except (VerificationError, InvalidHashError):
            raise InvalidCredentials from None
        if credentials is None:
            raise InvalidCredentials

        account = Account(credentials.id, credentials.email, credentials.role)
        now = datetime.now(timezone.utc)
        token = jwt.encode(
            {
                "sub": str(account.id),
                "iss": JWT_ISSUER,
                "aud": JWT_AUDIENCE,
                "iat": now,
                "exp": now + timedelta(seconds=TOKEN_SECONDS),
            },
            self.jwt_secret,
            algorithm=JWT_ALGORITHM,
        )
        return account, token

    def current_user(self, token: str) -> Account:
        try:
            claims = jwt.decode(
                token,
                self.jwt_secret,
                algorithms=[JWT_ALGORITHM],
                issuer=JWT_ISSUER,
                audience=JWT_AUDIENCE,
                options={"require": ["sub", "iss", "aud", "iat", "exp"]},
            )
            user_id = UUID(claims["sub"])
        except (jwt.InvalidTokenError, ValueError):
            raise InvalidSession from None

        with psycopg.connect(
            self.database_url, row_factory=class_row(Account)
        ) as connection:
            account = connection.execute(
                "SELECT id, email, role FROM users WHERE id = %s",
                (user_id,),
            ).fetchone()
        if account is None:
            raise InvalidSession
        return account
