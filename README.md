# Eventra

Eventra is a planned general-admission event booking app for the Incubyte Software Craftsperson Apprenticeship assessment. Attendees will browse upcoming events, book a quantity of tickets, and manage their own bookings. Administrators will maintain events and ticket inventory.

**Status** · Registration, sign-in, session lookup, sign-out, and local admin provisioning are implemented. Event discovery and booking are planned.

## Project guide

- [Product requirements and source references](docs/PRD.md)
- [Vintage Ticket design](docs/DESIGN.md)
- [Architecture](docs/ARCHITECTURE.md), [database](docs/DATABASE.md), and [REST API](docs/API.md)
- [Testing](docs/TESTING.md), [security](docs/SECURITY.md), [deployment](docs/DEPLOYMENT.md), and [decisions](docs/DECISIONS.md)
- [Contributor instructions](AGENTS.md) and [implementation queue](TASKS.md)

## Run the identity slice locally

Use Python 3.12, Node.js 22.12 or newer, and a running PostgreSQL server. The shell commands below assume the local PostgreSQL user can create databases. Set the connection string for your server if it uses different credentials or a nondefault port.

From the repository root, prepare a fresh development database and start the API.

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements-dev.txt
createdb eventra_dev
export EVENTRA_DATABASE_URL='dbname=eventra_dev'
export EVENTRA_JWT_SECRET="$(openssl rand -hex 32)"
psql "$EVENTRA_DATABASE_URL" -X -v ON_ERROR_STOP=1 --single-transaction -f backend/migrations/001_users.sql
(cd backend && python -m uvicorn app.main:create_app --factory --host 127.0.0.1 --port 8000)
```

In a second terminal from the repository root, run the frontend.

```sh
cd frontend
npm ci
npm run dev
```

Open http://127.0.0.1:5173. Register an account, then sign in with the same email and password. Registration requires a password of 12–128 characters. Access lasts 30 minutes and a page reload requires sign-in. To grant admin to an existing account, run `(cd backend && python -m app.admin user@example.com)` from the activated backend environment with the development database configured.

## Run the checks

Use separate databases for integration tests and browser tests. Apply the initial migration once to each fresh development or browser database. Backend integration tests apply migrations themselves into temporary schemas.

```sh
createdb eventra_test
export EVENTRA_TEST_DATABASE_URL='dbname=eventra_test'
(cd backend && python -m pytest -q)
(cd backend && ruff check app tests && ruff format --check app tests)

createdb eventra_browser_test
export EVENTRA_DATABASE_URL='dbname=eventra_browser_test'
psql "$EVENTRA_DATABASE_URL" -X -v ON_ERROR_STOP=1 --single-transaction -f backend/migrations/001_users.sql
(cd frontend && npm run build)
(cd frontend && npx playwright install chromium && npm run test:e2e)
```

With Chrome already installed, use `EVENTRA_BROWSER=chrome npm run test:e2e` in `frontend/` instead of installing Chromium. Keep the Python environment active and export the signing secret. Stop the development servers first so Playwright can start its own. Browser tests create uniquely named accounts in the dedicated browser database.

The [identity test report](reports/identity-slice.md) records the results. Final application screenshots belong in [docs/screenshots](docs/screenshots/) and are pending the remaining slices.

## My AI Usage

I used ChatGPT to discuss the assessment strategy, documentation order and visual direction. I used Codex in ChatGPT Work to read the original assessment PDFs and turn the requirements into a PRD, design, proposed contracts, and TDD plan. This made it easier to map planned tests to specific requirements and identify decisions the kata leaves open, such as how deletion preserves booking history. Codex also helped write and run the PostgreSQL acceptance tests, implement the FastAPI and React identity paths, and check the browser flows. Recording the failed assertions before adding each missing feature gave a direct check on whether the tests exercised the intended behavior.

The strategy, documentation, and identity development chats are pending capture as complete histories under [prompts](prompts/) or as allowed public share links. Before submission, update this section with the tools used during implementation, specific examples, personal reflection, and links to the resulting evidence.
