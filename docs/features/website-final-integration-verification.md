# WEB-CRM-10 — Final CRM Website Integration Verification

**Status:** CONDITIONALLY READY — automated CRM checks pass; authenticated cross-application verification is blocked by local runtime configuration and a preview revocation contract gap.  
**Branch:** `feature/web-crm-10-final-integration-verification`  
**Base / merge target:** `features/website` at `0225bb5` (WEB-CRM-11 integration)

## 1. Integration environment

- Required CRM task branches WEB-CRM-00 through WEB-CRM-09 and WEB-CRM-11 are available on `origin`; their implementation is aggregated into `features/website`. The WEB-CRM-10 task branch was created from that integration tip.
- Backend checkout is on `feat/websites`. Source contains WEB-BE-13 preview-session routes. `supabase migration list --local` reported local file/database version parity through `20261223120023_web_be_13_secure_website_preview_authorization.sql`. No reset or remote database operation was run.
- CRM `http://localhost:3001/website/editor` redirects to the sign-in page in the isolated browser. No authenticated CRM account/session was available, so this run did not mutate tenant data.
- Backend `GET /health` returns 200, but the running service returns 404 `NOT_FOUND` for `POST /v1/institutes/:id/website/preview-sessions`. The checked-out backend source defines that route. The listener is therefore not serving the checked-out WEB-BE-13 implementation (or is otherwise routed to a different build).
- Website `GET /preview/launch?ticket=not-a-real-ticket` returns 303 with private/no-store and noindex headers. Its CSP is `frame-ancestors 'none'`; the current build does not allow the CRM origin. Website source supports an explicit build-time `CRM_PREVIEW_ALLOWED_ORIGINS`, but the running build does not include `http://localhost:3001`.

## 2. Verification evidence reused

- WEB-CRM-09 recorded authenticated local fixture checks for draft persistence and revisioning, saved preview, publish, later draft isolation, unpublish, republish, stale-revision rejection, anonymous denial (401), cross-institute denial (403), and failed-preview publication blocking. Subscription restoration, suspended institutes, unauthorized roles, consent/media revocation, and some conflict cases remain unverified.
- WEB-BE-12 records 281 backend tests passing and local integration coverage for configuration, content projections, private media, publication, enquiry attribution, and safety behavior. It marks domain management and live deployment/provider checks partial or blocked.
- WEB-BE-13 records its local authorization integration test coverage and migration application, including ticket replay, revocation, session/permission/entitlement rechecks and private asset access. This is backend evidence, not live CRM-to-website verification.
- WEB-FE-10 records 80/80 website tests and local production fail-closed checks. It explicitly leaves live tenant rendering, CRM preview, deployment, DNS and TLS unverified.
- WEB-FE-08 records local production preview checks on a separately built port 3003 with the CRM origin explicitly allowed. That does not verify the currently running port 3002 build.
- WEB-CRM-11 records its implementation and the same local runtime blockers observed here. Its tests verify CRM request construction and origin checks, not authenticated iframe launch.

## 3. Website management journey

| Area | Result | Evidence / limit |
| --- | --- | --- |
| Initialization, existing website, slug and overview | IMPLEMENTED; automated contracts pass | WEB-CRM-01 feature tests cover initialization response, slug availability, scoped API use and error states. No authenticated end-to-end initialization was performed in this run. |
| Appearance, template, branding, logo/favicon, pages/sections/navigation/header/footer and draft persistence | IMPLEMENTED; end-to-end not verified | CRM API/schema tests and editor code cover full revision-aware configuration saves and unsaved-change handling. There was no authenticated browser session to verify the complete workspace. |
| Course, faculty, branch, achievement, testimonial and marketing content | IMPLEMENTED; end-to-end mutations not verified | CRM contract suites and prior backend evidence cover documented projections, consent and revision rules. No content or consent mutation was attempted. |
| Media upload, replacement, rendering, revocation and tenant isolation | IMPLEMENTED; cross-app rendering not verified | CRM media contract tests and backend local integration evidence exist. No authenticated CRM upload, browser rendering, or two-institute asset check was run here. |
| Contact, enquiry attribution and SEO | IMPLEMENTED; live intake not verified | CRM schemas/API contracts and backend WEB-BE-09 integration evidence cover attribution and consent. No enquiry was submitted; CRM enquiry visibility was not confirmed in a live authenticated session. |
| Default/custom domains, verification, primary selection and fallback | IMPLEMENTED; provider/deployment checks partial | CRM domain contracts and backend deterministic/local checks exist. No DNS, Vercel, TLS, or customer domain was changed. |

## 4. Production preview

- **Implemented in CRM:** revision-bound ticket request, website-origin validation, transient ticket use in the existing iframe, saved-draft refresh, desktop/mobile viewport controls, and preserved unsaved appearance sketch and publication preflight.
- **Verified in automated tests:** ticket request route/body/institute context, configured-origin validation, preview/lifecycle contracts, and production build.
- **Not verified in browser:** valid authenticated ticket issuance/exchange, iframe rendering, saved revision refresh, in-frame page navigation, private draft asset access, desktop/mobile visual parity, expiry recovery, institute switch/logout/permission removal, cross-tenant isolation, and suppression of real enquiry/contact actions.
- **Confirmed backend contract gap:** ticket issuance returns `ticket`, `expires_in_seconds`, and `preview_origin`, but no `sessionId`. The backend revoke endpoint requires `:sessionId`. The CRM therefore cannot explicitly revoke the preview session it launched when the dialog closes. The session still expires and backend requests re-check authorization, but explicit close-time revocation cannot be completed with the documented response shape. Backend contract change is outside this task.
- **Runtime blockers:** running backend returns `NOT_FOUND` for ticket issuance; running website’s CSP denies CRM framing. Invalid-ticket launch did return the expected clean 303 redirect and private/no-store/noindex headers.

## 5. Publication lifecycle and safety

WEB-CRM-09 fixture evidence covers draft persistence, saved-revision preflight, first publication, update without replacing the published snapshot, unpublication preserving configuration, republication, and stale-revision rejection. The editor saves dirty values before preview/publication, protects unsaved changes, and displays backend publication eligibility and errors. These flows were not repeated in an authenticated browser in this task.

The complete requested subscription and safety matrix is not verified end to end: trial/paid/ineligible/expired/suspended states, restoration without automatic republish, custom-domain entitlement loss, and combined inactive content/withdrawn consent/revoked media behavior still need isolated authenticated fixtures. Backend evidence confirms server-side eligibility and safety checks; the CRM does not duplicate entitlement rules.

## 6. Permissions, tenant isolation and usability

Existing CRM authorization guards, explicit institute context and institute-scoped query keys are present. Prior WEB-CRM-09 evidence covers anonymous and cross-institute denial for its authenticated snapshot endpoint; WEB-BE-13 automated backend evidence covers its protected preview routes. This run could not verify actual preview permissions, domain permissions, two-institute switching, stale tenant data behavior, or backend rejection through the CRM because the browser was unauthenticated and the running backend lacks the route.

Automated contracts, TypeScript and build checks passed. No new confirmed CRM usability defect was established. Responsive browser behavior, loading/error recovery in authenticated flows, and visual consistency with the public renderer remain unverified.

## 7. Confirmed issues and blockers

| Severity | Issue | Owner / impact |
| --- | --- | --- |
| Medium | Preview ticket response omits `sessionId`, while explicit revoke requires it. | Backend API contract. CRM cannot revoke the session on close; expiry and per-request authorization checks remain active. |
| External runtime blocker | Local backend port 4000 returns `NOT_FOUND` for WEB-BE-13 ticket issuance although checked-out source and migrations contain it. | Backend runtime/deployment configuration. Authenticated CRM launch cannot be tested. |
| External runtime blocker | Local website port 3002 has `frame-ancestors 'none'`. | Website build configuration. Iframe embedding cannot be tested until built with the approved CRM origin. |
| External verification blocker | No authenticated CRM session or two isolated test institutes are available in the controlled browser. | Test environment. Full lifecycle, permissions and tenant-isolation journeys remain outstanding. |
| External deployment blocker | No live Vercel/DNS/TLS environment was changed or verified. | Infrastructure. Production host/domain readiness is not established. |

No confirmed CRM source defect requiring a fix was found. No CRM source changes were made for this audit.

## 8. Quality gates

Newly executed in this task:

- `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/v1 NEXT_PUBLIC_WEBSITE_PREVIEW_ORIGIN=http://localhost:3002 npx tsx --test --test-concurrency=1 $(rg --files features -g '*.test.ts' | sort) proxy.test.ts` — **188 tests passed, 0 failed** across 38 suites.
- `npx eslint features/websites lib/env.ts` — passed.
- `npx tsc --noEmit` — passed after the production build completed. An initial concurrent run overlapped `.next` type generation and was rerun successfully.
- `NEXT_PUBLIC_WEBSITE_PREVIEW_ORIGIN=http://localhost:3002 npm run build -- --webpack` — passed; website CRM routes were included.
- Full `npm run lint` — **blocked by an existing unrelated error** in `features/fees/components/collect-payment-dialog.tsx:40` (`react-hooks/set-state-in-effect`) and the existing dependency warning at line 41. No fees code was changed.
- `git diff --check` — passed after report and state updates.

The first full-suite attempt omitted `NEXT_PUBLIC_WEBSITE_PREVIEW_ORIGIN` and had one expected configuration failure; the corrected full run above passed. No test in this run is claimed as authenticated browser verification.

## 9. Milestone 05 traceability

| Requirement | Classification | Evidence / remaining verification |
| --- | --- | --- |
| PR-01 — Website Lifecycle | IMPLEMENTED BUT NOT VERIFIED | CRM lifecycle and WEB-CRM-09 fixture evidence exist; full subscription/safety matrix and production preview handoff are not verified in the current runtime. |
| PR-02 — Website Customization | IMPLEMENTED BUT NOT VERIFIED | Revision-aware configuration/editor contracts and build pass; authenticated editor save and public renderer parity were not checked here. |
| PR-03 — Public Content | IMPLEMENTED BUT NOT VERIFIED | Content/media/marketing contracts and backend integration evidence exist; complete CRM-to-public rendering, tenant isolation and revocation journey was not performed. |
| PR-04 — Lead Generation | IMPLEMENTED BUT NOT VERIFIED | Backend enquiry attribution and CRM API contracts exist; no safe end-to-end public submission followed by authenticated CRM visibility check was run. |
| PR-05 — Domains & SEO | IMPLEMENTED BUT NOT VERIFIED | Local domain lifecycle and SEO contract evidence exists; live Vercel, DNS, TLS and public canonical behavior remain deployment-dependent. |

## 10. Documentation and Git

This report records WEB-CRM-10 evidence and limitations. `docs/STATE.md` and `docs/CHANGELOG.md` are updated for the current task. The branch is based on `features/website`; no backend or website repository files were modified. Commit, push and merge remain pending explicit review/approval.

## Final readiness

**CONDITIONALLY READY** — CRM implementation and automated checks pass, with no confirmed CRM defect. Authenticated production preview and the complete multi-institute lifecycle remain blocked by the local runtime configuration, missing authenticated fixtures, and the preview session revocation contract gap. Do not treat the milestone as fully verified until those items are resolved and exercised.
