# Database

PostgreSQL schema. Users and events are implemented by migrations 001 and 002. Bookings are planned. Use UUID primary keys, foreign keys, named constraints, and versioned migrations. Store timestamps as timestamptz and use UTC on the wire. Store money in integer paise and send safe integer values across the API.

## Entities

- **users** · id, normalized email (unique), password_hash, role (attendee or admin), created_at. Registration assigns attendee. Provision admins through a trusted local command.
- **events** · id, event_code (globally unique, including archived rows), name, venue, category, starts_at, ticket_price_minor, total_seats, seats_available, archived_at (nullable). Initialize total and available seats to the same value. Enforce 0 ≤ available ≤ total ≤ 1,000,000 and 0 ≤ ticket price ≤ 100,000,000 paise.
- **bookings** · id, user_id, event_id, tickets (1–1,000,000), unit_price_minor, total_price_minor, booked_at, status (confirmed or cancelled), cancelled_at (nullable). Require total to equal booked quantity × stored unit price using bigint arithmetic and require cancelled_at exactly when cancelled. Restrict physical deletion through foreign keys. History uses current event metadata and the immutable booking prices.

Start with unique indexes for users and event codes, an active catalog index on starts_at and id, a history index on user_id, booked_at and id, and a booking event_id index. Measure before expanding indexes.

## Write transactions

- **Book** · Lock the target event row. After acquiring the lock, compare its current start against current time and read the latest archive flag, seat count, and price. Reject missing, archived, started, or insufficient inventory. Decrement available seats and insert a confirmed record in one transaction.
- **Cancel** · Find the booking by ID and caller ID to obtain its immutable event ID. Lock that event, then re-read and lock the owner-scoped booking. Verify confirmed status and the current start time after locking. Mark cancelled and increment availability by the booked quantity atomically, including for an archived event.
- **Admin** · Create with initial seats. Update metadata and price with the same event-row serialization. Add seats increments total and available together within the cap. Delete archives the event. Update and add-seats reject archived events.
- Keep locks short and consistently take the event lock before any booking lock. Use a statement-time or application wall clock after lock acquisition, since transaction-start timestamps can be stale during contention. Roll back both changes on any failure. Translate unique violations using the named constraint, including under concurrent writes.

For every event, available seats plus the sum of confirmed ticket quantities equals total seats. A single transaction maintains the invariant and supports recovery on write failure. See [Testing](TESTING.md) for verification.
