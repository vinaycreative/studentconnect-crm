# SUB-QA-06C.1 — Subscription Overview API Contract Correction

- **Status:** RESOLVED and verified by authenticated CRM follow-up SUB-QA-06C.1B.
- **Date:** 2027-01-02.
- **Scope:** Contract investigation and authenticated verification. No CRM runtime source changed; a focused schema regression test was added during SUB-QA-06C.1B.

## A. Overall status

The backend response-contract defect identified here was corrected in SUB-QA-06C.1A on `fix/sub-qa-06c1-owner-overview-usage-access-mode`. CRM validation remains unchanged and can consume the corrected documented shape.

The Student Portal credentials supplied with this request were not used: this task concerns the owner-scoped CRM subscription endpoint, and those credentials are not an owner session for the synthetic CRM institute.

## B. Root cause

- **Failing endpoint:** `GET /v1/subscriptions/current`, called by CRM `getCurrentSubscription()`.
- **Observed browser failure:** Zod reported `invalid_value` at `data.usage.access_mode`, listing `full`, `read_only`, and `denied` as valid values. SUB-QA-06C did not capture the raw HTTP response body; the isolated API and CRM processes have since been stopped.
- **Contract:** CRM `docs/api/subscriptions.md` defines `OwnerSubscriptionOverview.usage` as `OwnerUsageReport`. That type requires `access_mode: "full" | "read_only" | "denied"`. Backend SUB-BE-15 documents the same field on owner usage and overview responses.
- **Backend implementation evidence:** `subscriptions.service.ts` returns `repo.getOwnerOverviewForOwner(...)` unchanged for the current endpoint. In `subscriptions.repository.ts`, `resolveOverviewWithClient()` builds nested `usage` with `buildOwnerUsageReport(...)` and returns it without `access_mode`. The separate `getOwnerUsage()` service method explicitly adds `access_mode: overview.access_mode` to that report.
- **Conclusion:** The current endpoint’s nested `data.usage.access_mode` is missing from the object constructed by the backend. The CRM enum itself is correct; the 06C schema error is consistent with Zod rejecting that missing required enum field. The precise runtime raw value was not captured, so no alternative value is asserted.

Relevant files:

- Backend `src/modules/platform/subscriptions/subscriptions.service.ts`
- Backend `src/modules/platform/subscriptions/subscriptions.repository.ts`
- Backend `src/modules/platform/subscriptions/subscriptions.types.ts`
- CRM `features/subscriptions/api.ts`
- CRM `features/subscriptions/schema.ts`
- CRM `features/subscriptions/subscriptions.test.ts`
- CRM `docs/api/subscriptions.md`

## C. Correction

No CRM correction was made. The backend current-overview response now populates nested `usage.access_mode` from the same authoritative access mode used at the top level and by `GET /v1/subscriptions/usage`. Backend isolated integration tests cover trial, paid, expired and restored states; denied response serialization and policy mapping have route-level and unit coverage. See backend `docs/features/sub-qa-06c1a-backend-subscription-overview-response-contract-correction.md`.

CRM parsing remains strict. No defaults, relaxed Zod validation, or derived access decisions were introduced. Existing CRM integration mocks already include the nested usage access mode, which explains why they did not expose the live backend mismatch. Backend `sub-be-12-subscription-expiration-readonly.integration.test.ts` asserts only the top-level current `access_mode`; it does not assert `current.data.usage.access_mode`.

## D. SUB-QA-06C.1B Verification — 2027-01-02

- **Runtime identity:** Started backend commit `3970940` (SUB-QA-06C.1A merged to `dev`) on `http://127.0.0.1:4010`, using the guarded `studentconnect-backend-integration` project (API `127.0.0.1:55321`, PostgreSQL `127.0.0.1:55322`). Started an isolated CRM worktree from `dev` commit `55b7de5` at `http://localhost:3101`, configured to use that backend. The ordinary development apps and database were left untouched.
- **Authenticated API:** Logged in with a synthetic integration owner. `GET /v1/subscriptions/current` and `GET /v1/subscriptions/usage` both returned HTTP 200. Sanitized contract values were: current `access_mode: "full"`; current `usage.access_mode: "full"`; standalone usage `access_mode: "full"`; owner IDs matched the authenticated owner. Existing CRM Zod API parsing completed without error. No token or credential is recorded here.
- **Browser:** Authenticated CRM navigation through Settings → Subscription rendered the overview without the prior `invalid_value` error or a read-only notice. It showed Business operations Enabled, Full access, the `30-Day Free Trial`, trial period Jan 2–Feb 1, 2027, 30 days remaining, the current institute resource usage, and owner account limits. The browser console had no warning or error entries during the check.
- **Regression coverage:** Added a focused test in `features/subscriptions/subscriptions.test.ts` that uses the existing `ownerSubscriptionOverviewSchema` to accept `full`, `read_only`, and `denied`, and reject a missing nested `usage.access_mode` at that exact path. The focused subscription suite passed **8/8** tests.
- **Static/build checks:** `npm run lint` passed with zero warnings and errors; `npx tsc --noEmit` passed; `npm run build` passed and generated all 85 routes.
- **CRM runtime:** No CRM API, schema, hook, or component change was needed. Only the regression test and verification documentation changed.

## E. Remaining blockers

No blockers remain for the owner subscription overview contract. Other subscription lifecycle states were not exercised in the browser during SUB-QA-06C.1B; they remain covered only where existing backend and CRM automated tests provide coverage. Student quota counting remains a separate, unresolved investigation.

**SUB-QA-06C.2 — Student Quota Usage Verification may begin** using an isolated synthetic institute owner/admin session. The previously observed student usage mismatch remains separate from this resolved subscription overview contract.
