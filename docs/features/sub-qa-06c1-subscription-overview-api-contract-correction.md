# SUB-QA-06C.1 — Subscription Overview API Contract Correction

- **Status:** RESOLVED by backend follow-up SUB-QA-06C.1A; authenticated CRM browser confirmation remains pending.
- **Date:** 2027-01-02.
- **Scope:** Contract investigation only. No CRM runtime or test source was changed.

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

## D. Verification

- **Actual authenticated browser:** SUB-QA-06C observed the subscription overview schema error on the synthetic owner’s active trial. No new browser session was established for this task because the isolated HTTP app and CRM processes were stopped after 06C and the disposable owner credentials were removed.
- **Actual raw API body:** Not captured. Backend source inspection confirms the omission in the current endpoint producer and the owner-usage endpoint’s differing behavior.
- **Active paid, read-only, denied, missing, and restored states:** Not re-run. No CRM correction was made while the backend contract remains incomplete.
- **Regression tests, ESLint, TypeScript, production build:** Not run. The backend contract defect requires a separate backend correction first; this task changed documentation only.

## E. Remaining blockers

The backend correction and regression coverage are complete. After that backend branch is available to the CRM runtime, re-run CRM subscription tests, lint, TypeScript, build, and an authenticated isolated browser check. The temporary SUB-QA-06C synthetic owner credentials were removed; browser verification needs a valid synthetic owner session.

**SUB-QA-06C.2 — Student Quota Usage Verification may begin independently** using a valid synthetic institute owner/admin session. It does not depend on this subscription overview contract correction, but the observed student usage mismatch remains a separate CRM/backend investigation.
