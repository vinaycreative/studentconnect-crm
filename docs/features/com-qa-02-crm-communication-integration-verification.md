# COM-QA-02 — CRM Communication Integration Verification

- **Overall status:** PARTIAL — authenticated CRM workflows were exercised and a confirmed frontend defect was corrected, but the browser session ended during responsive verification and full regression has two unrelated website failures.
- **Scope:** CRM only. No backend, API contracts, provider settings, real dispatch, purchase, or platform administration changes.
- **Environment:** Existing local CRM at `http://localhost:3000` and backend at `http://localhost:4000`; backend `/health` returned `200`. The CRM `.env` points to the local API. The signed-in local Bright Academy owner session loaded real institute records and communication data.

## 1. Verification evidence

An authenticated browser session rendered the communication overview and all communication route families against the running API. Real responses populated counts, notification records, templates, policy settings, provider readiness, usage and empty-state messages. This was not mock-data verification.

The audience preview for the institute-wide active-staff target returned aggregate backend resolution: 2 recipients, 2 eligible, 0 suppressed, 0 invalid, both eligible in-app. The preview stated it was informational, returned no contact details, and did not reserve credits or create a message request.

The notification center showed an existing unread item. Using its `Mark read` action changed the unread count from 1 to 0 and changed the row state to Read. This exercised a real authenticated mutation. No announcement was published, message was submitted, provider/sender configuration was saved, or credit purchase attempted.

After the frontend correction, the overview loaded with zero browser console errors, its message and announcement actions remained native links, and the 390 × 844 responsive pass loaded overview, messages, and announcements. The browser session then redirected to sign-in while opening History; no fresh credential was available in this session to continue authenticated responsive checks.

## 2. Communication workflow matrix

| Workflow | Result | Evidence and limits |
| --- | --- | --- |
| Overview and navigation | PASS | Authenticated live overview showed message, delivery, credit, automation and channel readiness data. Communication routes and Settings navigation were present. |
| Notification center, unread count and read action | PASS | Live notification rows and count rendered; mark-read changed 1 unread to 0 and updated row state. Notification details and mark-unread restoration were not exercised. |
| Announcement management and targeting | PARTIAL | Live list/empty state and editor loaded. Empty save showed the required-title validation and did not submit. All-staff backend audience preview returned 2 eligible in-app recipients. Create/edit/schedule/publish/withdraw/archive mutations were not run. |
| Templates | PARTIAL | Live template list, ownership tabs, search and preview/customize/approval controls rendered. No template was changed or remotely approved. |
| Event automation and settings | PARTIAL | Live automation rules and institute policies rendered; policy save was cleanly disabled until a change. No policy mutation was made. |
| Personal preferences | PARTIAL | Live preference values and save/reset controls rendered; no preference mutation was made. |
| Providers and sender identities | PARTIAL | Live supported provider choices, empty configured-provider state and empty sender state rendered. External dispatch remained shown as disabled. No configuration was saved or verified remotely. |
| Delivery history and failed-delivery actions | PARTIAL | Live empty delivery ledger and status filters rendered. No retry/reconciliation action was available without a record. |
| Usage, pricing, credits and purchase UI | PARTIAL | Live usage and credit balance showed ₹0.00; pricing showed unavailable because no active provider was available. Credits page exposed Add credits, but checkout was not opened and no purchase was attempted. |
| Permissions and route authorization | PARTIAL | Owner account could access and view the authorized communication routes. A restricted-role session and permission-denial UX could not be exercised. |
| Admission, fees, attendance, academics, exams | PARTIAL | CRM had live institute data and existing notification records; no admission, fee, attendance, academic or exam mutations were made to generate new communication events. |

## 3. Confirmed frontend defect and correction

Authenticated browser console output showed repeated Base UI errors: link-rendering communication `Button` components were using the default `nativeButton={true}` mode. This could remove expected native link semantics and generated console errors across overview, notification, preferences, channels, providers and usage pages.

Added `nativeButton={false}` to all 51 communication `Button` instances that render links across 21 communication components. The shared button primitive and layout were not changed. The affected overview was reloaded after the correction: message and announcement CTAs rendered as anchors, and the browser console had zero errors. Focused lint, typecheck, build and communication tests passed.

## 4. Backend limitations observed or documented

No new backend defect was confirmed by this verification. The live UI correctly communicated that external dispatch is disabled and showed no configured provider/sender. Synchronized API documentation and readiness records continue to describe external eligibility as fail-closed and paid delivery accounting reservation/settlement/release as not connected to dispatch. These remain backend release constraints and were not modified or re-audited here.

## 5. Automated verification

| Check | Result |
| --- | --- |
| `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/v1 npx tsx --test --test-concurrency=1 features/communication/*.test.ts` | PASS — 89 tests, 17 suites |
| Full CRM suite with documented API and website-preview origins: `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/v1 NEXT_PUBLIC_WEBSITE_PREVIEW_ORIGIN=http://localhost:3002 npx tsx --test --test-concurrency=1 $(rg --files features -g '*.test.ts' \| sort) proxy.test.ts` | PARTIAL — 278 passed, 2 failed, 280 total. Both failures are in pre-existing website tests: `features/websites/settings-schema.test.ts:6` (origin validation) and `features/websites/websites.test.ts:212` (unconfigured overview DTO). |
| Focused ESLint: `npx eslint features/communication 'app/(crm)/communication' components/layout/notifications-menu.tsx` | PASS — no errors or warnings |
| `npm run lint` | FAIL — existing unrelated `features/fees/components/collect-payment-dialog.tsx:40` React state-in-effect error and line 41 exhaustive-deps warning |
| `npx tsc --noEmit` | PASS |
| `npm run build` | PASS — production build generated 85/85 routes |

The repository has no `test` script; the test commands above use its documented `tsx --test` harness. No new automated test was added because the defect is a rendered semantic-prop issue and it was verified directly in the authenticated browser after the fix.

## 6. Outstanding verification requirements

- Reauthenticate with an authorized local restricted-role account and verify permission-gated navigation and denied-route feedback.
- Reopen the authenticated browser session to complete mobile settings/history verification and the remaining interactive template, delivery and purchase-interface states.
- Use disposable local recipients to test announcement lifecycle and business-event integrations without external channels.
- Resolve the two existing website suite failures and unrelated full-lint failure in their owning tasks.
- Keep real dispatch and purchases disabled; COM-BE-17 delivery accounting and external policy/provider gates remain outstanding per synchronized backend records.

## 7. Modified files

- 21 files under `features/communication/components/` — native semantics for link-rendering buttons.
- `docs/features/com-qa-02-crm-communication-integration-verification.md` — this verification record.
- `docs/STATE.md` and `docs/CHANGELOG.md` — workflow status and completion summary.

## 8. Recommended next task

Resume authenticated CRM verification with an authorized restricted-role test account, then complete disposable announcement lifecycle and responsive settings checks. Keep external provider dispatch and payment workflows outside this task until backend release gates are complete.

**Conclusion:** PARTIAL — the live CRM workflows checked were connected to the backend and the confirmed communication link semantics defect is fixed. Restricted-role, full mutation and remaining responsive coverage are still outstanding; automated communication tests pass, while full-suite and full-lint blockers are unrelated existing failures.
