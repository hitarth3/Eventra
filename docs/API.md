# REST API contract

Contract for the Incubyte assessment. Identity, event management, and booking endpoints are implemented. All event and booking routes require an Authorization Bearer token. Admin and booking ownership are enforced by the server.

| Method and route | Access | Request and success |
| --- | --- | --- |
| POST /api/auth/register | Public | email, password → 201 with id, email and role |
| POST /api/auth/login | Public | email, password → 200 with accessToken, tokenType (Bearer), expiresIn (seconds) and user summary |
| GET /api/auth/me | Signed in | 200 with id, email and current persisted role |
| POST /api/events | Admin | Event metadata plus seatsAvailable → 201 Event |
| GET /api/events | Signed in | 200 Event array containing upcoming, unarchived events |
| GET /api/events/search | Signed in | Optional filters → 200 Event array |
| GET /api/events/admin | Admin | 200 Event array of unarchived events, including started events |
| PUT /api/events/{id} | Admin | Full mutable event metadata → 200 Event |
| DELETE /api/events/{id} | Admin | Archive → 204, empty body |
| POST /api/events/{id}/book | Signed in | { "tickets": 2 } → 201 Booking |
| POST /api/events/{id}/add-seats | Admin | { "seats": 50 } → 200 Event |
| GET /api/bookings/me | Signed in | 200 caller-owned Booking array, newest first and ties by id |
| POST /api/bookings/{id}/cancel | Owner | Empty body → 200 updated Booking |

Event metadata fields are eventCode, name, venue, category, startsAt and ticketPriceMinor. Event adds id and seatsAvailable. Booking includes id, userId, eventId, tickets, unitPriceMinor, totalPriceMinor, bookedAt, status, cancelledAt and a current event summary with name, venue, startsAt and archived status. Status values are confirmed and cancelled. Use canonical UUIDs and UTC timestamps in responses. Require explicit timezone offsets on timestamp input. Validate bounded, nonempty metadata and reject unknown JSON fields. Quantity fields accept JSON integers only, rejecting strings, booleans and fractions. See [Database](DATABASE.md) for bounds.

Filter by name and venue using case-insensitive literal substring matching, and category using case-insensitive exact matching. Combine filters with AND. Use startsFrom (inclusive), startsBefore (exclusive), minPriceMinor and maxPriceMinor (both inclusive). The UI converts date-picker values from IST day boundaries. Reject reversed or empty date ranges and reversed price ranges. Catalog and admin results sort by startsAt then id. The inclusive Through date in the SPA maps to the following IST midnight as the API’s exclusive startsBefore. Register the literal search route without treating it as an event ID.

Registration accepts passwords of 12–128 characters and assigns the attendee role. Login uses a 30-minute Bearer token. Login and session lookup responses use Cache-Control no-store. Session lookup supplies the authenticated account for the SPA.

## Errors and retries

Return a consistent JSON Problem Details envelope with status, title, code, detail, requestId and optional field errors. Use 401 for invalid auth or login, 403 for non-admin access to admin routes, and 404 for missing/archived events on mutation endpoints or absent/non-owned booking IDs. Use 422 for invalid input. Use 409 for duplicate event code or email, started event, insufficient seats, already-cancelled booking, or seat cap exceeded. Return stable codes such as EVENT_CODE_EXISTS, EVENT_STARTED, INSUFFICIENT_SEATS, BOOKING_ALREADY_CANCELLED and SEAT_LIMIT_EXCEEDED. An INSUFFICIENT_SEATS response includes seatsAvailable at the time of the conflict. A missing or non-owned booking returns BOOKING_NOT_FOUND. My Bookings responses use Cache-Control no-store.

Mutation requests are user-initiated. The SPA prevents repeat clicks while pending and avoids automatic mutation retries. A lost response may hide a successful commit. Refresh My Bookings or the event list before attempting the action again. Cancellation rejects a repeat without restoring seats again.

Booking clients may send an `Idempotency-Key` UUID header. Repeating the same quantity for the same event and account returns the existing booking, including after archival. Reusing the key with a different quantity returns `409 BOOKING_KEY_CONFLICT`.
