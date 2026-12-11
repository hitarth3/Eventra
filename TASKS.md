# Eventra implementation queue

Source of scope is the [PRD](docs/PRD.md). Begin implementation once authorized. Deliver the smallest coherent vertical slices using the [TDD rules](docs/TESTING.md).

- [x] Draft and cross-check planning documents against the three assessment PDFs.
- [x] Start a fresh Git repository after assessment receipt, evidenced by the earlier assessment chat with the three PDFs.
- [x] Capture the complete visible strategy and development chats as redacted transcript files.
- [x] **R1, identity.** Add initial user migration and real-db test harness. Register and sign in through the SPA. Verify protected API access and admin provisioning.
- [x] **R2–R3, catalog and admin.** Add events migration, catalog, all search filters, and create/edit/delete/add-seats through UI and API. Verify duplicate codes, role boundaries and archival.
- [x] **R4–R6, bookings.** Ship quantity booking, My Bookings and owner cancellation. Verify booking-time price, started-event boundaries, atomic rollback, concurrent last-seat booking, double cancellation and concurrent admin writes.
- [x] **R7, full journey.** Verify responsive attendee and admin flows and interaction feedback in the browser. Capture final screenshots.
- [x] **R8, submission package.** Run and record test results, verify from a clean checkout, complete README setup and AI reflection, capture remaining session histories, verify trailers, and validate the chosen accessible submission link.
- [ ] **Optional.** Add CI or an authorized live demo only after the required package is ready.
