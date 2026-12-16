# FE-11 — Admission Drafts & Resume Experience

Status: Implemented locally; live authenticated verification pending.

The admissions workspace saves in-progress data to the BE-11 draft endpoints only when staff explicitly selects Save as draft. Staff can leave the workspace, filter drafts from the Admissions page, resume a draft with its step and fee configuration restored, and discard it with an explicit confirmation.

Draft saves use the active institute context and the admission attempt idempotency key. Completion uses the draft completion endpoint with the current revision and expected fee amounts. A backend price-change response is surfaced for explicit confirmation before retrying completion. Payment collection remains a separate action and is not stored in draft records beyond the non-sensitive intended payment fields.

Verification commands:

```bash
npm run lint
npx tsc --noEmit
npm run build
```

Live verification must use the local backend with BE-11 migrations and seeded authenticated data. Do not reset the database without explicit confirmation.
