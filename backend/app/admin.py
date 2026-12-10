"""Promote an existing account from a trusted operator shell."""

import argparse
import os

import psycopg

from app.identity.schemas import normalize_email


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("email", help="Email of the existing account.")
    args = parser.parse_args()
    try:
        address = normalize_email(args.email)
    except ValueError:
        parser.error("Enter a valid email.")
    database_url = os.environ.get("EVENTRA_DATABASE_URL")
    if not database_url:
        parser.error("Set EVENTRA_DATABASE_URL.")
    with psycopg.connect(database_url) as connection:
        updated = connection.execute(
            "UPDATE users SET role = 'admin' WHERE email = %s",
            (address,),
        )
        if not updated.rowcount:
            parser.exit(1, "No account matched that email.\n")
    print("Admin role granted.")


if __name__ == "__main__":
    main()
