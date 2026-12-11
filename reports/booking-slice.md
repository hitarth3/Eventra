# Booking and cancellation test report

10 December 2026, IST. PostgreSQL 17.10 backed the API and Chrome runs. Integration tests used migrated disposable schemas. Browser flows used FastAPI with a separate migrated database.

| Phase | Commit | Observed result |
| --- | --- | --- |
| API Red | `09b5e13` | All 21 new cases failed with the booking routes missing. |
| API Green | `b2bfc12` | 81 integration tests passed, including 21 new booking cases. |
| API Refactor | `2f70319` | 81 tests passed after sharing the event-row lock with admin seat additions. |
| Browser Red | `885f207` | Three browser tests reached the catalog and failed at its missing Book button. |
| Browser Green | `2acb3eb` | Eight Chrome tests passed, including five existing event and identity flows. |
| Browser Refactor | `45de81d` | Eight Chrome tests, TypeScript, and production build passed after sharing the modal. |

## Checks and coverage

- `cd backend && python -m pytest -q --tb=short` verified strict quantities, server-owned price and account, stored totals, account-scoped history, cancellation rules, archival, rollback, and concurrency.
- For the last-seat race, one request returned 201 and the other returned 409, leaving one confirmed booking and no extra inventory. The double-cancellation race returned one 200 and one 409 and restored the seats once. Concurrent admin seat addition and booking preserved available plus booked tickets. A booking blocked on the event lock rechecked start time after it acquired the lock.
- A deliberate PostgreSQL insert failure rolled back the inventory decrement. Migration 003 also preserved an existing account and event inventory in a separate upgrade test.
- `cd frontend && EVENTRA_BROWSER=chrome npm run test:e2e` checked mobile quantity selection, stored total, cancellation and focus, recovery from stale inventory, and recovery from a committed booking with a dropped response.
- Visually checked the quantity dialog at 320px and desktop My Bookings in Chrome.
- `cd frontend && npm run build`, `cd backend && ruff check app tests && ruff format --check app tests`, and `git diff --check` passed.

The API suite emitted the existing Starlette/AnyIO deprecation warning. Passing runs had no skipped tests.
