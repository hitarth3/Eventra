# Setup and delivery plan

## Local reproducibility

Plan pinned backend and frontend dependencies, a persistent PostgreSQL instance, reviewed versioned migrations, and sample environment files with safe values. Document verified commands for dependency install, DB startup, migrations, demo seed data, admin provisioning, backend and SPA startup, and tests in the README during implementation. Keep test and development databases separate. Use seed events with future start times and provide reviewer-friendly demo data without committing credentials.

## Optional hosting and CI

A portable path is static SPA assets, one FastAPI service and persistent PostgreSQL, with same-origin routing to /api where feasible. Pick a provider only if time permits after core delivery. Supply secrets through host configuration, use TLS, and run migrations as an explicit pre-release step. Verify the database is reachable and smoke-test login, catalog, booking and cancellation after deploy. If a rollout fails, roll back the app version only if schema compatibility holds. Use a migration-aware recovery plan when it does not.

Optional CI can run backend tests with a migrated PostgreSQL service, frontend checks and build, and browser acceptance flows when available. Keep suite output for the submission report. Obtain authorization before pushing, deploying externally, or using paid resources.

## Submission

The supplied form and FAQ set the deadline at 13 December 2026, 10:00 PM IST. Use the authorized submission route.

- **Public GitHub** · Confirm the URL and all linked reviewer material can be opened without the owner’s session.
- **Git bundle** · Include all work in Git, then run `git bundle create <your-full-name>.bundle --all` with the placeholder replaced. Run `git bundle verify <your-full-name>.bundle`, test cloning the bundle into a clean directory, and verify the uploaded file link. Confirm the upload destination in the original assessment materials before uploading.
- **Both** · Include final screenshots, actual test report, setup and My AI Usage in the README, full assessment AI history exports or permitted share links, and a fresh Git history with genuine TDD and AI trailers.
