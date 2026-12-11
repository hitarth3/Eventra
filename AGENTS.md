# Eventra contributor instructions

## Working agreement

- Implement one authorized product slice at a time. Use the implementation queue to track current work.
- Use [PRD](docs/PRD.md) and the three Incubyte sources listed there for scope. Read [Tasks](TASKS.md) and the affected contract documents before editing. Record assumptions in [Decisions](docs/DECISIONS.md) and reconcile related documents.
- Check Git status and nearby conventions first. Preserve user edits, data, and published contracts. Keep changes focused and typed. Keep the main contributor responsible for integration.
- This is Full Engineering planning for a greenfield booking app. Deliver implementation as small vertical slices. Use meaningful names and simple modules. Add dependencies for concrete needs. Use RTK when available and raw output for diagnostics.
- The proposed stack is a FastAPI modular monolith, PostgreSQL, and a React TypeScript SPA using Tailwind. Keep HTTP parsing at the boundary and enforce authorization, prices, and inventory on the server. Use parameterized queries and real PostgreSQL for transaction and concurrency coverage.
- Seek authorization for pushes, external deployments, paid resources, and destructive actions. Keep credentials and personal data out of the repository and AI prompts.

## Tests and evidence

- Use strict, genuine Red-Green-Refactor per behavior. Add and run a test that fails for the intended missing behavior, then record a descriptive Red commit. Implement the smallest passing change, run it, and record Green. Run affected tests after meaningful cleanup and record Refactor separately. Skip empty refactor commits. Preserve each phase in submission history.
- Start a fresh repository for this kata after assessment receipt. Verify receipt timing and the first commit date. Preserve authentic timestamps, commits, and outputs. Record actual failures, passes, and gaps. See [Testing](docs/TESTING.md).
- For every AI-assisted commit, including planning, documentation, tests, and debugging, append a `Co-authored-by` trailer using the actual assisting tool name and its verified email. For Codex use `Co-authored-by: Codex <199175422+chatgpt-codex-connector[bot]@users.noreply.github.com>`. Follow the assessment example with two blank lines before the trailer. Include each assisting tool used for the commit.
- Preserve every assessment AI session, including the original strategy chat and this documentation chat, in native exports under `prompts/` or through permitted public share links. When a tool cannot export or store history, save a complete verbatim copy and name the tool. Only credentials, personal information, and local file paths may be redacted. Check accessibility and record actual tools and impact in README's **My AI Usage**.
- Keep the README and [Tasks](TASKS.md) truthful. Save real run evidence under `reports/` and final screenshots under `docs/screenshots/`.
