# Eventra architecture

Proposed stack is a React TypeScript SPA using Tailwind, a FastAPI modular monolith, and PostgreSQL. HTML5 and CSS3 support semantic, responsive screens. The browser calls the REST API. The API owns authentication, authorization, pricing, time rules, and inventory. PostgreSQL owns constraints and durable transactions.

## Boundaries

- **Identity** owns registration, sign-in, password hashes, token validation, and account roles.
- **Events** owns catalog filtering, event metadata, archive, and administrative inventory additions.
- **Bookings** owns reservation, history, and owner cancellation. Booking transactions call the shared Events inventory operations with the same connection and transaction.
- **HTTP boundary** maps request/response schemas and domain errors. Use a request-scoped database session and commit successful changes before responding. Modules share DB configuration, error mapping and a testable clock. Keep business logic independent of HTTP.

See [Database](DATABASE.md) for locking and invariants, [API](API.md) for endpoint shape, and [Security](SECURITY.md) for authentication. Treat the browser’s availability and totals as snapshots. A successful booking response provides the authoritative recorded total. On a network failure with an unknown mutation outcome, check current state before attempting another mutation.

## Planned repository structure

    Eventra/
      AGENTS.md
      README.md
      TASKS.md
      docs/
        screenshots/
      prompts/
      reports/
      backend/
        app/
          identity/
          events/
          bookings/
          core/
        migrations/
        tests/
          unit/
          integration/
      frontend/
        src/
          features/
          shared/
        tests/
      e2e/

The root and documentation folders exist in this phase. Nested source folders and build files belong to implementation slices. Plan a single deployable API, built SPA assets, and one persistent database. Prefer a same-origin gateway in production. Avoid distributed coordination and keep the deployment portable. See [Deployment](DEPLOYMENT.md).
