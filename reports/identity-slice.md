# Identity slice test report

10 December 2026, IST. Verification used Python 3.12.13, PostgreSQL 17.10, Node.js 26.3.1, and installed Google Chrome through Playwright. HTTP integration tests used new schemas in a dedicated PostgreSQL database. Browser tests used FastAPI and a separate migrated PostgreSQL database.

| Phase | Commit | Observed result |
| --- | --- | --- |
| Backend Red | `d1741f5` | 15 expected failures. Auth routes returned 404 and the admin command did not exist. |
| Backend Green | `4ebee89` | 15 passed. |
| Backend Refactor | `1b71e3a` | 15 passed. Password hashes stay inside credential verification. |
| Browser Red | `6630bcb` | 2 expected failures at the missing sign-in heading. The mobile test's API setup successfully registered its fixture. |
| Browser Green | `f2ac5e5` | 2 passed. TypeScript and the production build passed. |
| Browser Refactor | `8dab26c` | 2 passed. TypeScript and the production build passed. |

## Commands and coverage

- `cd backend && python -m pytest -q --tb=short` covered persisted registration, Argon2id hashing, rejected validation and role input, normalized duplicate handling under simultaneous requests, login and error responses, token checks, current role lookup, and local admin provisioning.
- `cd backend && ruff check app tests && ruff format --check app tests` verified backend lint and formatting.
- `cd frontend && npm run build` checked TypeScript and built production assets.
- `cd frontend && EVENTRA_BROWSER=chrome npm run test:e2e` exercised the signed-in journey, sign-out, narrow-screen failure feedback, keyboard submit, and reload with a cleared session. Desktop sign-in and 320px registration were also visually inspected.
- `git diff --check` found no whitespace errors.

Pytest reported one dependency warning from Starlette's use of an AnyIO alias. There were no skipped tests. The report covers the identity slice. The event catalog, bookings, and the final assessment-wide suite are pending.
