# Eventra

Eventra is a planned general-admission event booking app for the Incubyte Software Craftsperson Apprenticeship assessment. Attendees will browse upcoming events, book a quantity of tickets, and manage their own bookings. Administrators will maintain events and ticket inventory.

**Status** · Documentation drafted. Implementation and application test runs are pending.

## Project guide

- [Product requirements and source references](docs/PRD.md)
- [Vintage Ticket design](docs/DESIGN.md)
- [Architecture](docs/ARCHITECTURE.md), [database](docs/DATABASE.md), and [REST API](docs/API.md)
- [Testing](docs/TESTING.md), [security](docs/SECURITY.md), [deployment](docs/DEPLOYMENT.md), and [decisions](docs/DECISIONS.md)
- [Contributor instructions](AGENTS.md) and [implementation queue](TASKS.md)

## Local setup and assessment evidence

The proposed stack is FastAPI, PostgreSQL, and a React TypeScript SPA using Tailwind. The [local setup plan](docs/DEPLOYMENT.md) covers backend, frontend, migrations and seed data. Add runnable commands once a fresh checkout can verify them.

Final application screenshots belong in [docs/screenshots](docs/screenshots/). The actual suite report belongs in [reports](reports/). Both are pending implementation.

## My AI Usage

I used ChatGPT to discuss the assessment strategy, documentation order and visual direction. I used Codex in ChatGPT Work to read the original assessment PDFs and turn the requirements into a PRD, design, proposed contracts, and TDD plan. This made it easier to map planned tests to specific requirements and identify decisions the kata leaves open, such as how deletion preserves booking history. The current stage has no implementation or application test results to report.

The strategy conversation and this planning conversation are pending capture as complete histories under [prompts](prompts/) or as allowed public share links. Before submission, update this section with the tools used during implementation, specific examples, personal reflection, and links to the resulting evidence.
