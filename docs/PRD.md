# Eventra product requirements

Planning baseline · 10 December 2026

Eventra lets attendees find upcoming events, reserve a quantity of general-admission tickets, and manage their own bookings. Administrators maintain the event catalog and inventory.

## Sources and precedence

- **Event Ticket Booking System Incubyte Assessment.pdf**, pp. 1–2, defines functionality and the frontend stack. Pages 2–4 define TDD, Git, AI disclosure, deliverables, and submission.
- **Incubyte pre-placement talk FAQ.pdf**, pp. 1–2, provides evaluation context. It highlights engineering choices and clear structure. Live deployment and CI/CD are differentiators. The FAQ and supplied application form put the deadline at **13 December 2026, 10:00 PM IST**.
- **Software Craftsperson Apprentice Job Description .pdf**, pp. 1–3, provides craftsmanship context, including tests first, XP, responsible AI use, and release ownership. The kata PDF controls application scope.

## Required journeys and acceptance

| ID | Requirement | Observable acceptance |
| --- | --- | --- |
| R1 | Registration and token-based login | A new user can register and sign in through the SPA. Protected API calls reject missing or invalid credentials. Registration cannot assign administrator access. |
| R2 | Upcoming catalog and search | Signed-in users can view upcoming events and filter by event name, venue, category, date range, and price range. The UI exposes each filter and supports empty results and failed requests. |
| R3 | Event administration | Admin UI and API support adding, updating, and deleting events and adding seats. An event has a unique ID and event code, name, venue, category, date and time, ticket price, and available seats. Creating or updating with a duplicate code produces a clear error. |
| R4 | Quantity booking | A user chooses a positive whole number of tickets. Sellouts and started events disable booking in the SPA and are rejected by the API. A successful request decrements availability and stores the owner, event, ticket count, booking-time total, booking timestamp, and confirmed status. Invalid requests leave inventory untouched. |
| R5 | Booking history and cancellation | Users see their own bookings. An eligible booking can be cancelled by its owner before the event starts. Cancellation sets status to cancelled and restores exactly the booked count once. Repeated, late, and non-owner requests leave inventory unchanged. |
| R6 | Durable, consistent storage | Use a persistent database. Simultaneous bookings cannot oversell. Booking/cancellation status and seat changes commit together. Later event price changes preserve historical booking totals. |
| R7 | Responsive assessment SPA | Implement flows using React, Tailwind, HTML5 and CSS3, with keyboard-operable forms and understandable loading, empty, success, and failure states. |
| R8 | Submission evidence | Deliver a fresh Git history with genuine Red-Green-Refactor cycles and AI coauthors, a README with setup for both parts, final screenshots and My AI Usage, an actual test report, and complete AI histories. Submit a public GitHub URL or accessible verified Git bundle. |

## Proposed interpretations

- A listing is upcoming when its current start time is strictly later than the server time. At the exact start instant, booking and cancellation close.
- Delete archives the event and removes it from the catalog. The event ID, code, and prior bookings remain for history and accounting. Existing confirmed bookings remain eligible for owner cancellation until the event starts. Archive neither automatically cancels bookings nor restores seats.
- Use INR for the assessment, accept explicitly offset timestamps, and display event times in IST. Normalize event codes to uppercase after trimming. Combine search filters with AND. Details are in [API](API.md) and [Decisions](DECISIONS.md).
- Launch scope excludes seat maps, ticket tiers, payments, refunds, QR tickets, waitlists, and notification delivery. Implement mandatory behavior and evidence before considering CI or an optional hosted demo.

See [Tasks](../TASKS.md) for slice order and [Testing](TESTING.md) for verification.
