# Final verification

Ran on 11 December 2026 (IST) from a fresh local checkout of the application. The verified application tree was `61bb0b95c9c966316813faf5122006ada5910dab` before the screenshot and submission-document updates.

- **Fresh setup passed.** Created a new Python 3.12 environment and installed the declared requirements. `python -m pip check` passed. Installed the locked Node packages with `npm ci` and applied migrations 001–003 to separate fresh PostgreSQL 17.10 databases.
- **PostgreSQL integration · 81 passed.** `cd backend && python -m pytest -q --tb=short`. Includes simultaneous last-seat booking, competing cancellations, booking concurrent with seat additions, forced rollback, and a booking held across the event start by a real row lock.
- **Browser end to end · 8 passed.** `cd frontend && EVENTRA_BROWSER=chrome npm run test:e2e`. Ran the SPA, FastAPI and PostgreSQL together. Includes identity, mobile filtering and booking, admin changes, cancellation, stale inventory, and reconciliation after a lost booking response.
- **Static checks passed.** `ruff check app tests` and `ruff format --check app tests` in the backend, and `npm run build` in the frontend, including TypeScript.
- **Screenshots reviewed.** Captured the sign-in, catalog, mobile quantity dialog, confirmed/cancelled booking history, and admin screens using synthetic data in an isolated database. The capture run reported no uncaught browser errors.

Pytest emitted one Starlette/AnyIO deprecation warning. npm reported that an optional macOS watcher package install script was blocked by its install policy. Installation, builds and tests completed. No application was deployed as part of verification.
