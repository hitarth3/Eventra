# Event catalog and admin test report

10 December 2026, IST. Tests used PostgreSQL 17.10 with separate databases for HTTP integration and browser scenarios. Chrome ran the SPA against the FastAPI process. The retry test used a simulated 503 followed by a real API response.

| Phase | Commit | Observed result |
| --- | --- | --- |
| API Red | `ebcecba` | All 45 new tests failed on the missing event routes. |
| API Green | `64d5bfc` | 60 integration tests passed, including the 15 identity cases. |
| API Refactor | `3092f2d` | 60 integration tests passed after centralizing error responses. |
| Browser Red | `959f9c6` | Three tests reached the signed-in area with real API fixtures and failed at the missing catalog heading. |
| Browser Green | `0c02af3` | Five Chrome tests passed, including both identity cases. |
| Browser Refactor | `7ee09a0` | Five Chrome tests passed after sharing API problem handling with identity. |

## Checks and coverage

- `cd backend && python -m pytest -q --tb=short` exercised protection of all event endpoints, attendee/admin permissions, date and price boundaries, combined and literal filters, sorting, archival, duplicate codes, numeric input validation, and concurrent seat additions at the capacity limit.
- `cd backend && ruff check app tests && ruff format --check app tests` checked lint and formatting.
- `cd frontend && npm run build` checked TypeScript and built production assets.
- `cd frontend && EVENTRA_BROWSER=chrome npm run test:e2e` exercised mobile catalog filters and clearing, read failure and retry, admin creation/edit/seat addition/deletion, deletion focus return, and the identity regressions.
- Applied migration 002 to an identity-only database with an existing user and confirmed that the row remained. Visually checked the desktop catalog and the create-event dialog at 320px, including the absence of horizontal overflow.
- `git diff --check` reported no whitespace errors. The integration tests emitted the existing Starlette/AnyIO deprecation warning. No tests were skipped in the passing runs.

Bookings and cancellations remain planned.
