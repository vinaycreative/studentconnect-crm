# M05-FINAL — Integration Recovery & Release Readiness

**Branch:** `feature/m05-final-integration-recovery` (based on `features/website`)

## 1. Runtime alignment and root causes

All three repositories were clean before this task and are now on the same M05-FINAL branch name, each based on its website aggregation branch. No branch was merged or pushed.

- **Backend preview ticket `NOT_FOUND`:** route registration already existed. Port 4000 was served by a backend process started before WEB-BE-13 was merged. Restarting the listener from current source made the same route reach authentication; an unauthenticated request now returns `401 UNAUTHENTICATED`. No duplicate route or routing change was needed.
- **Website iframe CSP denial:** the website process lacked the exact CRM origin in `CRM_PREVIEW_ALLOWED_ORIGINS`. Restarting port 3002 with `http://localhost:3001` fixed only the preview-specific `frame-ancestors` allowlist. Public security headers were not weakened.
- **Revocation identifier gap:** WEB-BE-13 stored a session UUID but did not return it to the authenticated issuer. Per user approval, issue now returns `session_id`; CRM retains it only in component memory and uses the existing authenticated institute-scoped DELETE route. Website does not receive it. The UUID is a locator, not authority.
- **Desktop preview width:** the shared dialog’s `sm:max-w-md` constrained the preview despite its wide base max width. The preview dialog now sets `sm:max-w-7xl`; the running browser measured a 390px mobile viewport and a 1152px desktop viewport.

Local backend and website `.env` values were not copied into tracked files. No dependency or migration was added. Local migration parity was checked through `20261223120023`. No database reset, remote database operation, Vercel deployment, DNS change or TLS operation was performed.

## 2. Authenticated browser integration

The first run used the seeded `active-academic` fixture. After the user supplied an account, a separate ephemeral browser session signed into CRM with that account and verified the account's own configured website:

- Authenticated dashboard and website editor loaded.
- CRM issued the preview ticket (`201`); the website exchanged it and rendered the saved draft in the production website renderer inside the CRM iframe.
- Desktop/mobile controls selected the wide and 390px viewport classes.
- Closing the preview called the authenticated revoke route (`204`). The preview was closed afterward.
- No draft save, publish, enquiry submission or contact action was performed.
- The production renderer's page link was present, but an automated click was intercepted by the page heading; navigation for this account is not counted as verified.

The supplied account was tested in a separate ephemeral Chromium session, not the user's existing Codex in-app tab. The in-app tab has no attachable debugging endpoint in this environment. Credentials were not stored in files or the report, and the ephemeral browser was closed after the check. The local preview route separately returned private/no-store and noindex headers, the preview-specific CSP named the CRM origin, and an invalid ticket redirected to a clean `/preview` URL while clearing its cookie.

This is a successful single-institute Chromium-based local E2E. It does not establish support across browsers with different third-party cookie policies.

## 3. Fixture and security coverage limits

The supported seed command was attempted without resetting the database. It stopped on the pre-existing `setup-pending` scenario because its entitlements are inconsistent. No destructive reset was run. The supplied account and the `active-academic` fixture are distinct local institute contexts; cross-tenant browser authorization was not exercised between them.

The following required checks remain **NOT VERIFIED in the authenticated browser**. A second local institute context exists as the `active-academic` fixture, but cross-tenant access was not exercised and no restricted user fixture was available:

- Two-institute isolation and cross-tenant preview rejection.
- Permission removal, logout and session expiry behavior.
- Protected draft asset rendering, cross-tenant asset rejection and asset revocation.
- Complete subscription/availability restrictions and restricted-user behavior.
- Public draft non-disclosure and a full save/refresh/publication regression against the live UI.

Existing WEB-BE-13 local integration tests cover authorization, ticket exchange, expiry/eligibility, protected asset streaming, cross-tenant asset isolation and revocation. These automated integration tests are evidence for those contracts, but they do not replace the outstanding authenticated two-institute browser matrix. Existing WEB-CRM-09 and WEB-FE-10 verification evidence remains relevant for publication lifecycle, public rendering, enquiry, domains and SEO; production Vercel/DNS/TLS were not tested here.

## 4. Regression and quality gates

- Backend: full suite **85 files / 282 tests passed**; typecheck, lint and production build passed. Local migration parity remains through WEB-BE-13.
- CRM: full feature suite **189/189 passed** before the final dialog-only width correction; after the correction, website lifecycle contract tests **5/5 passed**, website-focused ESLint, `npx tsc --noEmit`, and `npm run build` passed.
- CRM full lint retains the known unrelated `features/fees/components/collect-payment-dialog.tsx:40` error and a dependency warning. Fees code was not changed.
- Website: no source code changed. Live preview headers, invalid-ticket cleanup and production renderer behavior were checked against the running app; documentation diff check passed.

## 5. Documentation and Git status

The approved API response and revocation consumer are documented in backend/CRM API and feature docs. Website docs explicitly state that the CRM-only session ID is not sent to or used by the renderer. Repository state and changelogs identify remaining fixture-dependent work.

Current Git status after CRM integration:

- **Backend:** on `feature/m05-final-integration-recovery` based on `feat/websites`; WEB-BE-13 route response and related tests/docs are uncommitted and unpushed. No task commit or merge.
- **CRM:** commit `96df50e` (`fix(websites): finalize M05 preview integration`) is pushed on `feature/m05-final-integration-recovery` and merged into `features/website` by merge commit `b273ea7`. No merge into `dev` was performed.
- **Website:** on `feature/m05-final-integration-recovery` based on its `features/website` base; API/feature handoff docs, state and changelog are uncommitted and unpushed. No website source change.

No repository was merged into `dev`.

## 6. Readiness

**NOT READY.** The supplied account can load and preview its saved website in the local CRM, and the approved revocation contract works. Required cross-tenant, permission-removal, asset and full lifecycle safety checks remain outstanding. Use the existing separate local institute context to complete cross-tenant checks and establish a restricted user fixture without a destructive database reset. Production Vercel, DNS, TLS and custom-domain checks remain separate deployment work.
