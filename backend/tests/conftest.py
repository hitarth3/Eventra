import os
from pathlib import Path
from uuid import uuid4

import psycopg
import pytest
from fastapi.testclient import TestClient
from psycopg import sql
from psycopg.conninfo import make_conninfo

from app.main import create_app

TEST_SECRET = "eventra-tests-only-signing-key-never-for-runtime"
MIGRATIONS = Path(__file__).resolve().parents[1] / "migrations"


@pytest.fixture
def database_url():
    base_url = os.environ.get("EVENTRA_TEST_DATABASE_URL")
    if not base_url:
        pytest.fail(
            "Set EVENTRA_TEST_DATABASE_URL to a dedicated PostgreSQL test database."
        )

    schema = f"test_{uuid4().hex}"
    with psycopg.connect(base_url, autocommit=True) as connection:
        identifier = sql.Identifier(schema)
        connection.execute(sql.SQL("CREATE SCHEMA {}").format(identifier))
        try:
            test_url = make_conninfo(base_url, options=f"-c search_path={schema}")
            with psycopg.connect(test_url) as migrated:
                for migration in sorted(MIGRATIONS.glob("*.sql")):
                    migrated.execute(migration.read_text())
            yield test_url
        finally:
            connection.execute(sql.SQL("DROP SCHEMA {} CASCADE").format(identifier))


@pytest.fixture
def jwt_secret():
    return TEST_SECRET


@pytest.fixture
def client(database_url, jwt_secret):
    with TestClient(create_app(database_url, jwt_secret)) as test_client:
        yield test_client
