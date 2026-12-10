# Testing and TDD

Write, run and commit the failing behavior test before implementation, verify its expected failure, then implement and commit the passing behavior. Refactor under green tests and commit meaningful cleanup separately. Preserve the evidence in Git and credit every tool used on each assisted commit. See [AGENTS](../AGENTS.md).

## Coverage by requirement

- **R1** · Registration, duplicate email, password hashing, login, invalid or expired token, protected reads, and prevention of role assignment through input.
- **R2** · Upcoming boundary, combinable filters, case handling, literal substring behavior, date and price boundaries, bad ranges, empty results and sort order.
- **R3** · Admin and non-admin access to all writes. Cover inventory limits, create/update duplicate code including normalized and archived codes, Add seats, archival and exclusions from catalog.
- **R4–R6** · Strict quantity validation, insufficient seats, exact start boundary, recorded price and timestamp, unchanged inventory on failure, current-price changes preserving totals, non-owner cancellation (including by an admin), late cancellation, double cancellation, eligible archived-event cancellation and correct seat restoration.
- **R7** · Browser flows for attendee registration/login, filters, booking, cancellation and admin management with real API and DB. Inspect desktop/mobile layouts, keyboard navigation, focus, error feedback and empty/loading states.
- **R8** · Validate README setup from a clean checkout, actual report output, final screenshots, complete AI histories and trailers, reviewer link access, and fresh Git history.

Use deterministic clock injection for boundary cases and separate committed fixture rows for concurrent tests. Use real migrated PostgreSQL with independent connections and synchronized contenders. For oversell, let two requests compete for the last seats and assert exactly one success, the expected conflict, one booking, and the final invariant. For double cancel, assert one success and one conflict with one restoration. Force a controlled mid-transaction failure and verify neither inventory nor booking state changes. Exercise a concurrent admin inventory update with a booking and verify the invariant after both finish. Where practical, hold the inventory lock across the start boundary and verify the waiting request uses the post-lock time.

## Test report

Save a real report in [reports](../reports/) near submission. Include reviewed commit, date/time, environment, exact commands, totals, failures/skips, relevant coverage, concurrency outcomes, and gaps. Attach or link actual machine output where useful. Application tests and test tooling belong to implementation.
