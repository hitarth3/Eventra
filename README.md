# Eventra

[Live demo](https://eventra-woad-gamma.vercel.app)

Eventra is a planned general-admission event booking app for the Incubyte Software Craftsperson Apprenticeship assessment. Attendees will browse upcoming events, book a quantity of tickets, and manage their own bookings. Administrators will maintain events and ticket inventory.

**Status** · Identity, event discovery and administration, quantity-based booking, My Bookings, and owner cancellation are implemented.

## Project guide

- [Product requirements and source references](docs/PRD.md)
- [Vintage Ticket design](docs/DESIGN.md)
- [Architecture](docs/ARCHITECTURE.md), [database](docs/DATABASE.md), and [REST API](docs/API.md)
- [Testing](docs/TESTING.md), [security](docs/SECURITY.md), [deployment](docs/DEPLOYMENT.md), and [decisions](docs/DECISIONS.md)
- [Contributor instructions](AGENTS.md) and [implementation queue](TASKS.md)

## Run Eventra locally

Use Python 3.12, Node.js 22.12 or newer, and a running PostgreSQL server. The shell commands below assume the local PostgreSQL user can create databases. Set the connection string for your server if it uses different credentials or a nondefault port.

From the repository root, prepare a fresh development database and start the API.

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements-dev.txt
createdb eventra_dev
export EVENTRA_DATABASE_URL='dbname=eventra_dev'
export EVENTRA_JWT_SECRET="$(openssl rand -hex 32)"
psql "$EVENTRA_DATABASE_URL" -X -v ON_ERROR_STOP=1 --single-transaction \
  -f backend/migrations/001_users.sql -f backend/migrations/002_events.sql \
  -f backend/migrations/003_bookings.sql -f backend/migrations/004_booking_request_key.sql
(cd backend && python -m uvicorn app.main:create_app --factory --host 127.0.0.1 --port 8000)
```

In a second terminal from the repository root, run the frontend.

```sh
cd frontend
npm ci
npm run dev
```

Open http://127.0.0.1:5173. Register an account and sign in to explore upcoming events. Select **Book** on an event with availability and choose a ticket quantity. **My Bookings** shows the original booking total and lets you cancel your confirmed bookings before the event starts. Registration requires a password of 12–128 characters. Access lasts 30 minutes and a page reload requires sign-in. To grant admin to an existing account, run `(cd backend && python -m app.admin user@example.com)` from the activated backend environment with the development database configured. Sign in again to open **Manage events**, where you can create an event, edit its details, add seats, or delete it from the catalog. Event and filter forms use IST and INR.

For an existing database, apply each missing migration in order in a transaction before restarting the API. A database already on the original booking slice needs only `004_booking_request_key.sql`.

## Run the checks

Use separate databases for integration tests and browser tests. Apply all four migrations in order once to each fresh development or browser database. Backend integration tests apply migrations themselves into temporary schemas.

```sh
createdb eventra_test
export EVENTRA_TEST_DATABASE_URL='dbname=eventra_test'
(cd backend && python -m pytest -q)
(cd backend && ruff check app tests && ruff format --check app tests)

createdb eventra_browser_test
export EVENTRA_DATABASE_URL='dbname=eventra_browser_test'
psql "$EVENTRA_DATABASE_URL" -X -v ON_ERROR_STOP=1 --single-transaction \
  -f backend/migrations/001_users.sql -f backend/migrations/002_events.sql \
  -f backend/migrations/003_bookings.sql -f backend/migrations/004_booking_request_key.sql
(cd frontend && npm run build)
(cd frontend && npx playwright install chromium && npm run test:e2e)
```

With Chrome already installed, use `EVENTRA_BROWSER=chrome npm run test:e2e` in `frontend/` instead of installing Chromium. Keep the Python environment active and export the signing secret. Stop the development servers first so Playwright can start its own. Browser tests create uniquely named accounts in the dedicated browser database.

The [final verification report](reports/final-verification.md) records the checks from a clean checkout. The [identity](reports/identity-slice.md), [catalog and admin](reports/catalog-admin-slice.md), and [booking](reports/booking-slice.md) reports preserve the observed TDD runs.

## View your ticket

Open **View ticket** after booking or from **My Bookings**. The ticket shows the event, venue, start time, quantity, total and booking reference. You can print or save the ticket as a PDF, or download a calendar file.

## Screenshots

![Event catalog with search filters and ticket availability](docs/screenshots/02-event-catalog.png)

[Mobile sign-in](docs/screenshots/01-sign-in-mobile.png) · [Mobile quantity booking](docs/screenshots/03-quantity-booking-mobile.png) · [My Bookings](docs/screenshots/04-my-bookings.png) · [Admin event management](docs/screenshots/05-admin-events.png)

## My AI Usage

I used ChatGPT to discuss the assessment strategy, documentation order and visual direction. I used Codex in ChatGPT Work to read the original assessment PDFs and turn the requirements into a PRD, design, proposed contracts, and TDD plan. This made it easier to map planned tests to specific requirements and identify decisions the kata leaves open, such as how deletion preserves booking history. Codex also helped write and run the PostgreSQL acceptance tests, implement the FastAPI and React identity paths, and check the browser flows. Recording the failed assertions before adding each missing feature gave a direct check on whether the tests exercised the intended behavior.

Codex also helped specify and implement PostgreSQL-backed event filters and admin operations, exercise simultaneous seat additions, and verify the browser workflows before and after refactoring.

Codex also helped design and run the PostgreSQL contention tests, build the booking and cancellation workflows, and verify how the SPA responds when availability changes or a response is lost.

The original strategy and development chat histories are available as [redacted transcript files](prompts/README.md).
