from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from threading import Barrier
from uuid import UUID, uuid4

import jwt
import psycopg
import pytest
from argon2 import PasswordHasher
from fastapi.testclient import TestClient

from app.main import create_app

EMAIL = "attendee@example.com"
PASSWORD = "a test passphrase only"


def register(client, email=EMAIL, **fields):
    return client.post(
        "/api/auth/register",
        json={
            "email": email,
            "password": PASSWORD,
            **fields,
        },
    )


def login(client, email=EMAIL, password=PASSWORD):
    return client.post("/api/auth/login", json={"email": email, "password": password})


def authorize(token):
    return {"Authorization": f"Bearer {token}"}


def seed_user(database_url):
    with psycopg.connect(database_url) as connection:
        row = connection.execute(
            "INSERT INTO users (email, password_hash) VALUES (%s, %s) RETURNING id",
            (EMAIL, PasswordHasher().hash(PASSWORD)),
        ).fetchone()
    return str(row[0])


def test_registration_persists_an_attendee_with_an_argon2id_hash(client, database_url):
    result = register(client, " Attendee@Example.COM ")
    assert result.status_code == 201
    user = result.json()
    UUID(user["id"])
    assert user == {"id": user["id"], "email": EMAIL, "role": "attendee"}

    with psycopg.connect(database_url) as connection:
        row = connection.execute(
            "SELECT email, role, password_hash FROM users WHERE id = %s",
            (user["id"],),
        ).fetchone()
    assert row[:2] == (EMAIL, "attendee")
    assert row[2].startswith("$argon2id$")
    assert PasswordHasher().verify(row[2], PASSWORD)


def test_registration_rejects_normalized_duplicate_email(client, database_url):
    seed_user(database_url)
    response = register(client, "ATTENDEE@example.com")
    assert response.status_code == 409
    assert response.json()["code"] == "EMAIL_EXISTS"


def test_simultaneous_registration_creates_one_account(database_url, jwt_secret):
    barrier = Barrier(2)

    def compete(email):
        with TestClient(create_app(database_url, jwt_secret)) as client:
            barrier.wait(timeout=5)
            return register(client, email).status_code

    with ThreadPoolExecutor(max_workers=2) as executor:
        statuses = list(executor.map(compete, [EMAIL, EMAIL.upper()]))
    assert sorted(statuses) == [201, 409]

    with psycopg.connect(database_url) as connection:
        assert connection.execute("SELECT count(*) FROM users").fetchone() == (1,)


@pytest.mark.parametrize(
    "data",
    [
        {"role": "admin"},
        {"email": "bad address"},
        {"password": "short"},
        {"password": "sensitive-invalid-password-" * 10},
    ],
)
def test_invalid_registry_input_is_rejected_without_echoing_password(
    client, database_url, data
):
    response = register(client, **data)
    assert response.status_code == 422
    assert response.headers["content-type"].startswith("application/problem+json")
    assert response.json()["code"] == "INVALID_INPUT"
    assert response.json()["requestId"] == response.headers["x-request-id"]
    assert data.get("password", PASSWORD) not in response.text
    with psycopg.connect(database_url) as connection:
        assert connection.execute("SELECT count(*) FROM users").fetchone() == (0,)


def test_login_returns_short_lived_token_and_user(client, database_url, jwt_secret):
    user_id = seed_user(database_url)
    response = login(client, EMAIL.upper())
    assert response.status_code == 200
    data = response.json()
    assert data["user"] == {"id": user_id, "email": EMAIL, "role": "attendee"}
    assert data["tokenType"] == "Bearer"
    assert data["expiresIn"] == 1800
    assert response.headers["cache-control"] == "no-store"
    claims = jwt.decode(
        data["accessToken"],
        jwt_secret,
        algorithms=["HS256"],
        issuer="eventra",
        audience="eventra-web",
    )
    assert claims["sub"] == user_id
    assert claims["exp"] - claims["iat"] == 1800


def test_login_uses_same_error_for_unknown_email_and_wrong_password(
    client, database_url
):
    seed_user(database_url)
    wrong = login(client, password="incorrect passphrase")
    unknown = login(client, email="nobody@example.com")
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json()["code"] == unknown.json()["code"] == "INVALID_CREDENTIALS"
    assert wrong.json()["detail"] == unknown.json()["detail"]


@pytest.mark.parametrize(
    "token_kind", ["missing", "malformed", "expired", "unknown-subject"]
)
def test_session_lookup_requires_a_valid_current_user(client, jwt_secret, token_kind):
    headers = {}
    if token_kind == "malformed":
        headers = authorize("invalid-token")
    if token_kind in {"expired", "unknown-subject"}:
        now = datetime.now(timezone.utc)
        expiry = now + timedelta(seconds=-1 if token_kind == "expired" else 60)
        token = jwt.encode(
            {
                "sub": str(uuid4()),
                "iss": "eventra",
                "aud": "eventra-web",
                "iat": now - timedelta(minutes=5),
                "exp": expiry,
            },
            jwt_secret,
            algorithm="HS256",
        )
        headers = authorize(token)

    response = client.get("/api/auth/me", headers=headers)
    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
    assert response.json()["code"] == "AUTH_REQUIRED"


def test_session_lookup_uses_persisted_role(client, database_url):
    user_id = seed_user(database_url)
    signed_in = login(client)
    assert signed_in.status_code == 200
    headers = authorize(signed_in.json()["accessToken"])
    assert client.get("/api/auth/me", headers=headers).json()["role"] == "attendee"

    with psycopg.connect(database_url) as connection:
        connection.execute("UPDATE users SET role = 'admin' WHERE id = %s", (user_id,))

    current_user = client.get("/api/auth/me", headers=headers)
    assert current_user.status_code == 200
    assert current_user.json() == {"id": user_id, "email": EMAIL, "role": "admin"}


def test_local_operator_can_promote_an_existing_user(database_url, monkeypatch, client):
    import subprocess
    import sys

    seed_user(database_url)
    monkeypatch.setenv("EVENTRA_DATABASE_URL", database_url)
    result = subprocess.run(
        [sys.executable, "-m", "app.admin", "ATTENDEE@example.com"],
        capture_output=True,
        text=True,
        check=False,
        timeout=10,
    )
    assert result.returncode == 0, result.stderr
    signed_in = login(client)
    assert signed_in.status_code == 200
    assert signed_in.json()["user"]["role"] == "admin"
