# Security

## Identity and access

- Normalize email consistently, hash passwords using a maintained Argon2id implementation, and apply input length bounds. Keep credentials out of fixtures, logs and repo history. Return a generic invalid-credentials message at login.
- Sign short-lived access tokens with a server-only key. Validate signature, expected algorithm, expiry, issuer, audience, and subject. Load the current user and persisted role when authorizing a request. Hold the token in SPA memory. Sign-out clears it and a page refresh or expiry requires login.
- Assign attendee on registration. Provision administrators with an authenticated operator command outside the public API. Restrict event writes to admins and scope booking reads and cancellation by the authenticated user's ID. Admin role does not bypass ownership.
- Validate shapes, lengths, numeric bounds, timestamps, and permitted fields at the API boundary. Calculate booked amount and stock changes on the server. Parameterize data access, escape rendered text, and avoid rendering raw HTML from event data.

## Runtime and evidence

- Use TLS for any hosted deployment. Prefer same-origin routing. Enable only precise development CORS origins when needed. Because the proposed token is sent in an explicit authorization header, avoid implicit cookie credentials.
- Configure authentication throttling before exposing a public demo. Keep host secrets out of client builds. Use sanitized structured logs with a request ID. Keep tokens, passwords, SQL details, and private identifiers out of client errors.
- Before distributing a repo or bundle, review committed contents and history for credentials and personal data. The assessment permits redaction of credentials, personal information and local paths in AI histories. Keep native transcripts otherwise intact and verify share-link access where employed.
