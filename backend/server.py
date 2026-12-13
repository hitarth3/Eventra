"""ASGI entry point for the hosted Eventra API."""

import os

from app.main import create_app

app = create_app(
    database_url=os.environ.get("EVENTRA_DATABASE_URL")
    or os.environ.get("DATABASE_URL")
)
