## SUB-QA-06C.2 Student Quota Usage Verification & Correction — 2027-01-02

**PASS — CRM quota cache refresh corrected and verified in the isolated authenticated browser**

- Confirmed SUB-BE-05 counts institute-scoped active `public.students` profiles (`status = 'active'`), independent of directory totals and enrollments. Backend entitlement and usage endpoints agreed at 0 used / 100 limit / 100 remaining after archive; archived records remain visible in directory results.
- Reproduced the stale CRM badge after creating and archiving synthetic students. Student create/update/import, student status changes, and admission/draft flows that create student profiles now invalidate the existing institute-scoped entitlement and usage queries. Added focused coverage proving only the changed institute's two query keys are invalidated.
- Authenticated browser verification on the isolated runtime showed `0 / 100` → `1 / 100` immediately after create → `0 / 100` immediately after archive, without page refresh. The original `STU-DE2EA385` fixture was absent; two replacement synthetic profiles were archived after verification.
- Focused student/subscription suite passes 20/20; `npm run lint`, `npx tsc --noEmit`, and `npm run build` pass (85/85 routes). No backend source, schema, or normal development data changed. See `features/sub-qa-06c2-student-quota-usage-verification.md`.

## SUB-QA-06C.1B CRM Subscription Overview Verification — 2027-01-02

**PASS — backend response contract verified in authenticated CRM**

- Used the isolated backend integration project and an isolated CRM runtime on `http://localhost:3101`, with CRM configured to backend `http://127.0.0.1:4010/v1` at backend commit `3970940`. The authenticated current and usage endpoints returned HTTP 200; top-level and nested `access_mode` values were both `full` and owner identity matched.
- Settings → Subscription rendered the active 30-Day Free Trial (Jan 2–Feb 1, 2027), Full access, enabled business operations, and resource usage without the previous Zod `invalid_value` error or an unexpected read-only notice. No browser console warnings or errors were recorded.
- Added a focused owner overview Zod regression test covering accepted `full`, `read_only`, and `denied` values and rejection of missing `usage.access_mode`. Subscription tests pass 8/8; `npm run lint`, `npx tsc --noEmit`, and `npm run build` pass. No CRM runtime code changed.
- SUB-QA-06C.2 — Student Quota Usage Verification may begin. See `features/sub-qa-06c1-subscription-overview-api-contract-correction.md`.

## SUB-QA-06C.1A Backend Subscription Overview Contract Handover — 2027-01-02

**Backend contract corrected; CRM runtime unchanged**

- Backend branch `fix/sub-qa-06c1-owner-overview-usage-access-mode` now returns `data.usage.access_mode` for the current subscription overview. Backend live isolated integration covers trial, paid, expired, and restored access; denied serialization is covered by route-contract and policy-unit tests.
- Existing CRM Zod validation and API client require no change. Authenticated CRM browser verification remains pending until the backend branch is available to the runtime and a synthetic owner session is established.
- See backend `docs/features/sub-qa-06c1a-backend-subscription-overview-response-contract-correction.md`.

## SUB-QA-06C.1 Subscription Overview API Contract Correction — 2027-01-02

**BLOCKED — backend owner overview omits required nested usage access mode**

- Traced the authenticated CRM validation error to `GET /v1/subscriptions/current`. CRM schema and synchronized contract require `data.usage.access_mode`; backend current-overview construction omits it, while the separate owner-usage method appends the authoritative mode.
- Kept strict CRM validation and did not change runtime or tests. The isolated raw response body was not captured during SUB-QA-06C; backend response-shape correction and regression coverage must precede CRM verification.
- See `features/sub-qa-06c1-subscription-overview-api-contract-correction.md`.

## SUB-QA-06C Shared Isolated Lifecycle Verification — 2027-01-02

**PARTIAL — synthetic owner trial path exercised; cross-application lifecycle incomplete**

- Verified CRM owner login against the dedicated isolated backend and observed the active 30-day synthetic trial. Created one synthetic student and a draft website through CRM UI.
- Recorded two observed CRM issues: subscription overview schema rejects `usage.access_mode`; student list shows one row while quota usage remains `0 / 100`.
- Student Portal authentication, published website, expiry/restoration, paid subscriptions, and tenant isolation were not verified. No CRM application source changed. Full evidence is in backend `docs/features/sub-qa-06c-shared-isolated-cross-application-lifecycle-verification.md`.

## SUB-QA-06B CRM Lint Correction & Final Verification — 2027-01-02

**PARTIAL — lint, TypeScript and production build pass; three existing website tests remain failing**

- Removed the collection dialog's mirrored `branchId` state and effect. The branch now derives from the current selected institute branch when it is active, otherwise from the first active branch. This preserves the existing automatic branch choice and removes `react-hooks/set-state-in-effect` and `react-hooks/exhaustive-deps` without rule suppression.
- `npm run lint`, `npx tsc --noEmit`, and `npm run build` pass. The build generated 85/85 routes. The full configured test command ran 281 tests: 278 passed and 3 failed in existing website tests; no test files or fee business behavior were changed.
- The historical preview environment failure reproduces if `NEXT_PUBLIC_WEBSITE_PREVIEW_ORIGIN` is omitted and passes when set to `http://localhost:3002` (website lifecycle suite 5/5). The other three full-suite failures concern canonical preview URL validation, an outdated unconfigured-overview fixture, and stale suspension-message wording; they are tracked separately.
- See `features/sub-qa-06b-crm-lint-correction-final-verification.md`. CRM dialog interaction was verified by source review and automated static/build checks; no payment, receipt, or financial transaction was created. Cross-application lifecycle verification remains open.

## SUB-FE-01 CRM API Documentation Synchronization — 2026-12-30

**Documentation synchronized; frontend integration not started**

- Synchronized the eight CRM-facing plan, owner subscription, entitlement and usage GET contracts to backend `dev` revision `3aae363ebc4bc0ace2a3f831a894cca595a8c265` (SUB-BE-01 through SUB-BE-16). Added `subscription_type`, `is_trial`, `remaining_days`, `access_mode`, and the current public plan projection fields. Documented expired CRM read-only access, public website suspension and its no-store error contract.
- Recorded verified published plan versions/prices, the 22 numeric entitlement values on each published plan version, scopes, storage byte precision, usage semantics, lifecycle access modes and relevant operation error contracts. Trial and paid email use separate allowance keys, so the table includes their combined key set. `staff_accounts.limit` remains catalog-configured but untracked pending product counting policy. Billing schemas, invoices, checkout and payments remain unavailable/out of scope.
- Updated API index and endpoint inventory. Existing module API contracts remain in place; subscription-specific quota/read-only rules are cross-referenced from the subscription reference. No CRM runtime, backend, or database files changed.

## COM-QA-02 CRM Communication Integration Verification — 2026-12-28

**Partial — Live CRM Integration Verified; Additional Auth Coverage Pending**

- Verified authenticated local CRM communication screens against the running backend with live institute data. Notification read state updated through the API and all-staff audience preview resolved 2 eligible recipients without creating a send request.
- Fixed 51 link-rendering Base UI buttons across 21 communication components by setting `nativeButton={false}`. Rechecked the overview: CTA elements are links and browser console errors are gone.
- Communication tests `89/89`, focused ESLint, typecheck and production build pass. Full CRM suite `278/280`; two existing website contract tests fail. Full lint retains an unrelated fees dialog error/warning. Restricted-role and remaining responsive verification require a fresh authenticated session. No provider configuration, external send, purchase, or backend change.
- See `features/com-qa-02-crm-communication-integration-verification.md`.

## COM-FE-29 Final Verification Rerun After COM-BE-39 — 2026-12-28

**Verified (Zero Frontend Defects; Backend Regression Resolved)**

- **COM-BE-39 confirmed:** Backend `features/notification-module` at `12e4640` includes COM-BE-39 (`6f6dbd3`); running API (`:4000`) and simulated worker (`onlySimulated: true`) reflect the fix.
- **21/21 live API endpoints `PASS` (`HTTP 200 ZOD_OK`):** All 5 previously `500` endpoints recovered (`communication/settings`, `communication/events`, `communication/reminders`, `communication/entitlements`, `communication/prices?channel=email&category=service&billable_unit=email_recipient`), alongside all 16 previously passing endpoints. `13/13` cross-tenant checks returned `403 INSTITUTE_ACCESS_DENIED`; unsubscribed returned `403 SUBSCRIPTION_REQUIRED`.
- **Scheduler & reminder verification:** Worker log showed `SCHEDULER_ERRORS=0`, `SCHEDULER_COMPLETED=11`, zero warnings/errors. Reminder occurrence table verified `1000` rows / `1000` unique / `0` duplicates. Live `subscription_expiry` (`before_7d`) dispatched and `fee_installment_reminder` (`Overdue fee installment`) delivered to Bright Academy.
- **Workflow verification:** Personal notification preferences round-trip (`GET`→`PATCH`→`GET`→restore) passed (`200`); `POST /communication/preview` (`all_members`) returned `200 eligible: 1`; scheduled request create (`201`) → reschedule (`200 rev: 2`) → cancel (`200 cancelled`) passed; contextual student preview returned `200`; announcements & notifications lists returned `200`; website enquiry E2E (`POST /v1/public/websites/bright/enquiries` → `201` → 2 `enquiry_created` notifications) passed on the COM-BE-39 build.
- **Quality checks & routes:** All 12 CRM communication routes return `HTTP 307` auth redirect when unauthenticated. `89/89` communication tests pass; `187/190` non-comm tests pass (3 pre-existing `features/websites/` failures); `tsc --noEmit` 0 errors; focused communication ESLint 0 errors/0 warnings; full repo `npm run lint` reports only the pre-existing `features/fees/components/collect-payment-dialog.tsx:40-41` error/warning. Interactive headless Chrome and restricted-role login remain blocked in this environment.

## COM-FE-29 Final CRM Communication Integration & Verification — 2026-12-28

**Verified (No Frontend Code Changes Required)**

- **Baseline & automated checks:** Branched `feature/com-fe-29-final-integration-verification` from `features/notification` (`f3e6174`). Communication unit tests: **89/89 pass** (17 suites). Non-communication tests: **187/190 pass** (3 pre-existing `features/websites/` failures preserved untouched). `npx tsc --noEmit`: **0 errors**. Focused ESLint (`features/communication`, `app/(crm)/communication`, `components/layout/notifications-menu.tsx`): **0 errors, 0 warnings**. Pre-existing unrelated `features/fees/components/collect-payment-dialog.tsx:40-41` ESLint issue (1 error, 1 warning) preserved untouched.
- **Database & runtime:** Verified all local Supabase migrations through `20261228046000` (`com_be_27`–`com_be_36`) are applied; backend running on `:4000` (`/health` ok); CRM dev server running on `:3000` (`200`); simulated communication worker started with `onlySimulated: true` (omitting blank optional `COMMUNICATION_CREDIT_PURCHASE_*` env strings). Confirmed no `COM-BE-38` report exists in `../studentconnect-backend/docs/features/`.
- **Live API contracts & isolation:** **16/21** live endpoints returned `HTTP 200 ZOD_OK` against CRM Zod schemas (`notification-preferences`, `notifications`, `unread-count`, `providers/supported`, `providers`, `sender-identities`, `sender-identities/defaults`, `templates`, `templates/variables`, `requests`, `announcements`, `deliveries`, `usage`, `credits/balance`, `credits/ledger`, `credits/purchases`). The remaining **5/21** (`settings`, `events`, `reminders`, `entitlements`, `prices`) returned `HTTP 500` due to the backend blocker below. Notification query filters verified: `read_status=unread|read|all` and `notification_type=enquiry_created` all returned `200`. Cross-tenant denial: **13/13** returned `403 INSTITUTE_ACCESS_DENIED`. Unsubscribed institute returned `403 SUBSCRIPTION_REQUIRED`.
- **Mandatory Website Enquiry E2E Regression (PASS):** Submitted `POST /v1/public/websites/bright/enquiries` (`201`, `ENQ-4F7328E5`, `source: website`, `assigned_member_id: null`) → `shared_outbox_events` (`enquiry.created`) processed by worker in **~1.3 seconds** (`12:32:50.106Z` → `12:32:51.432Z`) → 2 `institute_notifications` created (`notification_type: "enquiry_created"`, `title: "New website enquiry"`, `read_at: null`, `action_data: { action: "view", resource_type: "enquiry", resource_id: "..." }`). Previously queued `ENQ-49780D07` (`Viraj Jagtap`) was also picked up and notified at worker startup (`12:28:01.269Z`).
- **Critical Backend Blocker Discovered (Read-Only Diagnosis; Backend Not Modified):** `com_be_36` added `"subscription"` to the `category` enum in `src/modules/communication/settings/policy.ts`, while `storedPolicySchema` strictly enforces `z.record(category, z.boolean())`. **174 of 180** existing local `communication_settings` rows (including `active-academic` `f44d2483-...` and `Bright Academy` `ae022b7e-...`) lack the `"subscription"` key in `categories` JSONB, causing `HTTP 500 COMMUNICATION_DATABASE_ERROR` on `GET /communication/settings`, `/communication/events`, `/communication/reminders`, `/communication/entitlements`, and `/communication/prices`, as well as repeating `ERROR Communication scheduler tick failed` logs.

## COM-FE-28 Notification Center & Operational Notification Integration — 2026-12-28

**Updated**

- Extended `features/communication/notifications.utils.ts` with canonical COM-BE-36 resource routing (`platform_subscription` → `/settings/subscription`, `communication_credit_ledger` → `/communication/settings/usage/credits`, `communication_provider_config` → `/communication/settings/channels/providers`, `communication.delivery_terminal_failure` → `/communication/history`, `academic_exam_reward` → `/examinations`) plus legacy compatibility (`student_enquiry_followup`, `fee_installment`) and centralized `getNotificationActionLabel`.
- Extended `features/communication/components/notification-visual.ts` for `Subscription`, `Operational`, and `Reminder` notification types/categories using existing CRM icons and tokens, keeping safe generic fallback for unknown notification types.
- Added a compact `Preferences` footer link (`/communication/settings/notifications`) to the global header bell dropdown (`components/layout/notifications-menu.tsx`) and passed `notification_type` into destination resolution.
- Simplified `NotificationCenterView` primary tabs to `All` and `Unread`, added a compact server-side `notification_type` filter dropdown covering verified enquiry, website, subscription, credit, provider, delivery-failure, and invitation types, and replaced generic `Open` buttons with human-readable action labels (`View enquiry`, `Renew subscription`, `View credits`, `View providers`, `View history`, etc.).
- Added COM-FE-28 regression tests in `features/communication/notifications.test.ts`. No backend code was modified; live website enquiry E2E verification requires restarting the local backend & worker after the server restart.

## COM-FE-27 Contextual Communication Across CRM Modules — 2026-12-28

**Built**

- Extended `features/communication/requests.schema.ts`, `requests.utils.ts`, `errors.ts`, and `contextual.utils.ts` to match backend COM-BE-35 (`contextual-context.service.ts` & `contracts.ts`): added `CONTEXTUAL_RESOURCE_METADATA` for all 10 resource types (including exact `batch.category === "student"`, fixing the previous `"academic"` mismatch), optional `context` response envelopes on preview/cost-estimate, empty `targets`/`recipient_categories` and omitted mapped system template IDs when `source_reference` is supplied, deep-link `context_type`/`context_id` support, and COM-BE-35 error classification/messages (`CONTEXT_*`, `FEE_INSTALLMENT_SETTLED`, etc.).
- Added reusable `ContextualCommunicationSheet` wrapping the single unified `MessagesComposerWorkspace` (with `contextual` summary card, locked `source_reference`/`category`/`request_type`, hidden manual audience selector, inline channel & guardian controls, `enquiry` in-app blocking, mapped system default template banner, authoritative backend-resolved preview context variables, and acceptance toast that keeps employees on the originating business screen).
- Integrated permission-gated contextual communication actions across all 10 supported business modules: Enquiries (`enquiry-details-sheet.tsx`, `enquiry-management-view.tsx`), Students (`student-profile-page.tsx`), Fees (`student-finance-account-page.tsx` per outstanding installment; settled rows excluded), Batches (`batch-details-sheet.tsx` with `category: "student"`), Attendance (`attendance-workspace.tsx`, `lecture-attendance-detail.tsx` for finalized `absent` rows only), Lectures (`lecture-details-sheet.tsx` excluding `cancelled`), Holidays (`holiday-details-dialog.tsx`, `holiday-management-view.tsx` preserving exact scope), Assignments (`assignment-management-view.tsx` for `published`/`closed`), Examinations (`examination-detail-page.tsx` for `scheduled`), and Published Results (`examination-results-view.tsx` strictly when `is_published === true`).
- Added focused COM-FE-27 regression tests in `features/communication/contextual.test.ts` (all 89/89 communication tests pass).
- Noted backend limitation: COM-BE-35 accepts one `source_reference` per request, so distinct per-installment bulk fee reminders across multiple installments remain unsupported until backend adds multi-reference resolution.

## COM-FE-22 Final Branch Approval & Phase 02 Closure — 2026-12-27

**Closed**

- Milestone 06, Phase 02 — CRM Communication Frontend (`COM-FE-01`–`COM-FE-22`) implementation is **COMPLETED** and merged into `features/notification`.
- Retained `COM-FE-04` notification preferences fix and regression test (`14250b1`: `preferences.schema.ts`, `notification-preferences-view.tsx`, `preferences.test.ts`).
- Local runtime verification is **partially complete** (Workflows A, B with `recipient_count: 1`, C, E, H, `COM-FE-04` round-trip, cross-tenant `9/9` denials, and unsubscribed `403` passed; Workflows D, G, F and live restricted-role login remain blocked/deferred and are **not** marked passed). Production activation remains **NOT READY**.
- Outstanding release requirements retained in `docs/STATE.md`: automated fee reminder verification, genuine multi-recipient bulk communication verification, simulated external delivery/reconciliation verification, external channel entitlement/provider config, credential encryption config, restricted-role/branch-level auth verification, Razorpay test credentials/payment verification, approved credit purchase limits/tax policies, prepaid-credit-eligible subscription plan config, optional numeric env-var validation issue, production external delivery worker activation, live provider config/verification, existing unrelated website test failures (3), and existing unrelated fee ESLint failure (1 error + 1 warning).

## COM-FE-22 Remaining Runtime Verification & Branch Finalization — 2026-12-27

**Verified Live (Simulated Local Worker/Scheduler)**

- Started the local communication worker entrypoint (`src/modules/communication/worker/main.ts`) with `COMMUNICATION_SIMULATED_PROVIDERS_ENABLED=true`, `COMMUNICATION_WORKER_ENABLED=true`, `COMMUNICATION_SCHEDULER_ENABLED=true`, `COMMUNICATION_DELIVERY_WORKER_ENABLED=true` (without editing `.env`; `deliveryWorkerConfig.onlySimulated` is hardcoded `true`). Confirmed `src/config/env.ts` rejects empty strings for `COMMUNICATION_CREDIT_PURCHASE_MIN_MICRO_PAISE`, `MAX_MICRO_PAISE`, and `TAX_BPS` when loaded via `scripts/local.mjs`, so blank optional keys were omitted at launch while leaving policy values unset.
- Reconciled prior authenticated endpoint matrix count: **25** live `200` checks (**24** Zod-validated `200 ZOD_OK` + **1** status-only `200` for `communication/templates/variables` returning 24 variables; supersedes the earlier `22/22` wording).
- **COM-FE-04 preferences round-trip (PASS):** `GET` empty defaults (`{ channels: {}, categories: {}, version: 1, updated_at: null }`, `zod: true`) → `PATCH` `{ channels: { email: false }, categories: { website: false } }` → `GET` persisted `false` (`zod: true`) → `PATCH` back to `true` → `GET` persisted `true`.
- **Workflow A — Individual in-app (PASS):** `POST /communication/requests` → `201 queued`, idempotent replay → `200 already_exists: true`, worker processed to `completed` (`processed_count: 1`, `failed_count: 0`, notification delivered).
- **Workflow B — Bulk in-app (PASS):** `all_members` request → `201 queued`, worker processed to `completed` (`processed_count: 1`, `failed_count: 0`, notification delivered).
- **Workflow C — Scheduled, Quiet-Hours, Reschedule, Cancel & Execution (PASS):** Quiet-hours deferral verified (`22:14 IST` deferred to `2026-12-28T02:30:00+00:00` = `08:00 IST`), reschedule bumped `schedule_revision` `1 → 2`, cancel returned `cancelled` (`already_cancelled: false`) and replay returned `already_cancelled: true`. After temporarily disabling quiet hours and restoring `{ enabled: true, start: "21:00", end: "08:00" }` (`v: 2`), scheduler executed a due request (`completed`, `processed_count: 1`, `executed_at` populated).
- **Workflow E — Announcement publication & isolation (PASS):** Created draft (`rev: 1`), published (`revision: 2`, `publication_revision: 1`, `recipient_count: 1`), delivered notification, cross-tenant read returned `403 INSTITUTE_ACCESS_DENIED`.
- **Workflow H — Notification lifecycle (PASS):** `unread_count` `3` → `PATCH /:id/read` → `2` → `POST /read-all` (`updated_count: 2`) → `0`.
- **Workflow D (BLOCKED):** `active-academic` has `0` fee agreements/installments, `0` configured events, and `0` reminders.
- **Workflow G (BLOCKED):** Simulated email request accepted (`201 submitted`, `external_simulation_only: true`, `suppressed_count: 1`, `deliveries: 0`) because `email` entitlement is `default_disabled` (`CHANNEL_ENTITLEMENT_DISABLED`), `active-academic` has `0` institute-owned providers, and `COMMUNICATION_CREDENTIAL_ENCRYPTION_KEY` is blank in `.env`.
- **Workflow F / Razorpay (DEFERRED):** Confirmed no existing Razorpay subscription integration in CRM or backend; `.env` has `RAZORPAY_MODE=disabled`, `COMMUNICATION_CREDIT_PURCHASES_ENABLED=false`, empty Razorpay keys, empty purchase/tax policy vars, and `active-academic` has `prepaid_credits_eligible: false`.
- **Restricted-role auth (PARTIAL / BLOCKED):** Confirmed default roles (`Accountant`: 23 perms, `Professor`: 23 perms, `Receptionist`: 29 perms) hold `0` communication/announcement/notification permissions, and only the owner exists on `active-academic`. Created and invited an isolated branch-scoped `Receptionist` QA member (`2b32b238-885e-4710-a471-2048114a7ba3`), then deactivated and archived it after cleanup; invitation email did not reach local Mailpit (`0` messages) because `SMTP_HOST` is non-empty in `.env` and preserved by `scripts/local-env.mjs`.
- **Automated checks:** `90/90` communication+auth+proxy tests (`18` suites) pass; `npx tsc --noEmit` 0 errors; focused communication ESLint 0 errors/0 warnings; `npm run build` 72/72 routes. Pre-existing unrelated failures unchanged (`features/websites/` 3 test failures; `features/fees/components/collect-payment-dialog.tsx:40-41` 1 ESLint error + 1 warning).

## COM-FE-22 Runtime Verification & Finalization — 2026-12-27

**Fixed**

- Fixed live runtime `ZodError` on `GET /members/me/communication-preferences` (`COM-FE-04`): updated `features/communication/preferences.schema.ts` to match backend `z.partialRecord` semantics (`{ channels: {}, categories: {} }` for new members) and updated `notification-preferences-view.tsx` to treat omitted flags as enabled (`!== false`, matching `eligibility.service.ts`). Added regression test in `features/communication/preferences.test.ts`.

**Verified Live**

- Stopped stale backend `PID 31177` (started `Dec 26 13:25`) and restarted local backend at `4186f7a` (`npm run dev`). All 20 previously probed endpoints (incl. `/communication/usage`, `/credits/balance`, `/credits/ledger`, `/credits/purchases`) are now live.
- Authenticated against `.local/frontend-accounts.json` (`active-academic` and `unsubscribed`): 22/22 communication endpoints returned `200 ZOD_OK` (incl. `audience-preview`, `preview`, `cost-estimate`, `templates` 32 records, `template vars` 24, `credits/balance` `{"avail":"0","res":"0","consistent":true}`).
- Cross-tenant isolation: 9/9 probes from `unsubscribed` token to `active-academic` institute returned `403 INSTITUTE_ACCESS_DENIED`. Unsubscribed institute entitlement/balance checks returned `403 SUBSCRIPTION_REQUIRED`. Unconfigured Razorpay purchase POST returned `503 CREDIT_PURCHASES_UNAVAILABLE`; negative amount returned `400 VALIDATION_ERROR`.
- Confirmed zero diff on `features/websites` and `features/fees` between `9b00368` and `HEAD`, proving the 3 website test failures and 1 fees lint error are pre-existing unrelated issues.

## COM-FE-22 Final CRM Communication Integration & End-to-End Verification — 2026-12-27

**Verified**

- Completed static security/hygiene audit across `features/communication/`, `lib/razorpay-checkout.ts`, `app/(crm)/communication/`, and `app/(crm)/settings/communication/` (zero `localStorage`/`sessionStorage`, `console.log`, `TODO`/`FIXME`/`HACK`, `rzp_live_`, `RAZORPAY_KEY_SECRET`, or `dangerouslySetInnerHTML`).
- Confirmed all 16 leaf communication/settings routes render real views (only `/settings/communication/page.tsx` hub uses `CommunicationRouteFoundation`).
- Ran full-repo verification: `269/272` tests passed (all 17 communication test files passed; 3 unrelated pre-existing failures in `features/websites/`), `npx tsc --noEmit` (0 errors), focused communication ESLint (0 errors, 0 warnings; full repo has 1 pre-existing error + 1 warning in `features/fees/components/collect-payment-dialog.tsx`), and `npm run build` (72/72 routes).
- Probed local backend `http://localhost:4000`: older endpoints return `401` (live); COM-BE-17/18 routes (`/usage`, `/credits/*`) return `404` on stale `PID 31177` (started `Sat Dec 26 13:25:42`), and `../studentconnect-backend/.env` lacks worker/simulation/Razorpay test env keys. Outcome: **CONDITIONALLY READY**.

## COM-FE-21 Contextual Communication Integration Across CRM Modules — 2026-12-27

**Built**

- Added privacy-safe contextual composer bridge in `features/communication/contextual.utils.ts` (UUIDs, backend enums, and validated relative `returnTo` paths only — zero PII/amounts in URLs), wrapped `/communication/messages` in `<Suspense>`, and updated `MessagesManagementView` / `MessagesComposerWorkspace` to initialize the single unified composer from `?compose=1`.
- Integrated permission-gated contextual entry points (all requiring `communication.requests.send` and reusing the single Audience → Compose → Review composer): Student Profile (`Send message` & `Contact guardian`), Students Directory (page checkbox bulk selection + `Send message`), Student Fee Account (`Send fee reminder` per outstanding agreement), Batch Details (`Send message`), and Enquiry Details (`Send follow-up`, covering both standard and website-attributed enquiries).
- Added unit tests in `features/communication/contextual.test.ts` and exported contextual helpers from `features/communication/index.ts`. No duplicate composers, backend changes, dependencies, or mock data were added.

## COM-FE-20 Communication Overview & Operational Summary — 2026-12-27

**Built**

- Added `features/communication/overview.utils.ts` and `CommunicationOverviewView` on `/communication`, replacing the COM-FE-02 foundation placeholder with a real-data operational summary reusing existing hooks (`useCommunicationRequestsList`, `useDeliveriesList`, `useAnnouncementsList`, `useCommunicationEvents`, `useCommunicationReminders`, `useCommunicationEntitlements`, `useCommunicationUsage`, `useCommunicationCreditBalance`, `useCommunicationCreditPurchases`, and `AddCreditsDialog`).
- Includes timezone-aware reporting period filtering (`Last 7 days`, `Last 30 days`, `This month`) scoped to request/delivery activity counts only, recent & upcoming scheduled communication, channel readiness, configured automation counts, recent announcements, monthly allowance bars, prepaid credit balance with inline `Add credits`, deduplicated backend-derived attention items, and permission-gated quick actions. Omits fabricated time-series charts, channel percentages, and pending template approval counts where no institute aggregate API exists.
- Added unit tests in `features/communication/overview.test.ts` and exported all new symbols from `features/communication/index.ts`. No backend changes, dependencies, or mock data were added.

## COM-FE-19 Razorpay Communication Credit Purchase Integration — 2026-12-27

**Built**

- Added reusable `lib/razorpay-checkout.ts` dynamic script loader and single-instance Checkout launcher (no secret keys, no browser signature verification).
- Extended `features/communication/credits.{schema,types,api,utils}.ts`, `hooks/use-credits.ts`, `constants.ts` (confirmed exact `communication.credits.purchase` permission), and `keys.ts` (`creditsPurchaseDetail`) for `POST /communication/credits/purchases` (with `Idempotency-Key`), `GET /:purchaseId`, `POST /:purchaseId/verify`, and `POST /:purchaseId/reconcile`.
- Added `CreditsOverviewView` on `/settings/communication/credits` and `AddCreditsDialog` (exact `BigInt` INR whole-paise input, server-authoritative order review before Checkout, Checkout dismissal/failure/pending/bounded-poll recovery, backend-verified success view fetching fresh balance), added `Credits` tab to `CommunicationUsageSubNav`, and linked insufficient-credit state in `MessageReviewStep` to `/settings/communication/credits` (new tab to preserve draft).
- Added COM-FE-19 unit tests in `features/communication/credits.test.ts` and exported all new symbols from `features/communication/index.ts`. No backend changes, dependencies, or mock data were added.

## COM-FE-18 Prepaid Communication Credits & Transaction History — 2026-12-27

**Built**

- Added `features/communication/credits.schema.ts`, `credits.types.ts`, `credits.api.ts`, `credits.utils.ts`, `hooks/use-credits.ts`, and `creditsBalance` / `creditsLedger` / `creditsPurchases` query keys integrating `GET /communication/credits/balance`, `GET /communication/credits/ledger` (`communication.accounting.read`), and read-only `GET /communication/credits/purchases` (`communication.credits.read`).
- Added shared `CommunicationUsageSubNav` (`Usage & allowances` | `Pricing` | `Credits & transactions`), `CreditsTransactionsView` on `/settings/communication/transactions` (available/reserved/accounting-consistency overview, delta-derived transaction directions with text labels, type & date filtering, pagination, ledger & purchase detail sheets, and `/communication/deliveries?request_id=` navigation), and a compact prepaid credit summary card on `/settings/communication/usage`.
- Added unit tests in `features/communication/credits.test.ts` and exported all new symbols from `features/communication/index.ts`. No purchase initiation, Razorpay checkout, backend changes, dependencies, or mock data were added.

## COM-FE-17 Communication Entitlements, Pricing & Monthly Allowances — 2026-12-27

**Built**

- Added `features/communication/usage-pricing.schema.ts`, `usage-pricing.types.ts`, `usage-pricing.api.ts`, `usage-pricing.utils.ts`, `hooks/use-usage-pricing.ts`, and `usageList` / `priceLookup` query keys integrating `GET /communication/usage` (`communication.accounting.read`) and `GET /communication/prices` (`communication.requests.read`), reusing `useCommunicationEntitlements`, `useInstituteEntitlementSnapshot`, and `formatMicroPaiseInr`.
- Added `UsageAllowancesView` on `/settings/communication/usage` (subscription & period card distinguishing trial vs active, per-channel monthly allowance cards with progress bars, communication entitlements strictly separated from channel configuration, and calendar-month usage breakdown table) and `ChannelPricingView` on `/settings/communication/pricing` (live managed-provider selling prices with unavailable handling and institute-owned billing disclosure).
- Added unit tests in `features/communication/usage-pricing.test.ts` and exported all new symbols from `features/communication/index.ts`. No backend, dependency, or mock-data changes were made.

## COM-FE-16 Communication Delivery History & Reconciliation — 2026-12-27

**Built**

- Added `features/communication/deliveries.schema.ts`, `deliveries.types.ts`, `deliveries.api.ts`, `deliveries.utils.ts`, `hooks/use-deliveries.ts`, and `deliveries_*` query keys integrating all 7 documented delivery endpoints (`list`, `detail`, `attempts`, `events`, `retry`, `reconcile`, `cancel`).
- Added `DeliveriesManagementView` on `/communication/deliveries` (status pills, collapsible backend filters, masked scannable rows, clean 2-column detail view with real-timestamp timeline, attempt history, provider events, retry/reconcile/cancel confirmation dialogs, and strict `provider_accepted` vs `delivered` vs `uncertain` distinction).
- Added `View delivery history` cross-link in `MessageDetailSheet` passing `?request_id=<id>` to Delivery History. Added unit tests in `features/communication/deliveries.test.ts` and exported all new symbols from `features/communication/index.ts`. No backend, dependency, or mock-data changes were made.

## COM-FE-15 Automated Communication & Reminder Configuration — 2026-12-27

**Built**

- Added `features/communication/automations.schema.ts`, `automations.types.ts`, `automations.api.ts`, `automations.utils.ts`, and `hooks/use-automations.ts` integrating `GET/PATCH /communication/events` (partial merge) and `GET/PUT /communication/reminders` (full map replace) with shared optimistic `expected_version` checking.
- Added `AutomationsManagementView` on `/communication/automations` covering all 37 configurable `OUTBOX_EVENT_TYPES` grouped by business purpose and all 5 backend reminder rules (`enquiry_follow_up`, `fee_upcoming`, `fee_overdue`, `assignment_deadline`, `exam_schedule`), enforcing category recipient allowlists, guardian external-channel requirement, and integer offset limits.
- Added unit tests in `features/communication/automations.test.ts` and exported all new symbols from `features/communication/index.ts`. No backend, dependency, or mock-data changes were made.

## COM-FE-14 Institute Announcements & Audience Targeting — 2026-12-27

**Built**

- Added `features/communication/announcements.schema.ts`, `announcements.types.ts`, `announcements.api.ts`, `announcements.utils.ts`, and `hooks/use-announcements.ts` covering all 11 documented announcement endpoints (`list`, `detail`, `create`, `update`, `delete`, `schedule`, `cancel-schedule`, `publish`, `withdraw`, `correct`, `archive`) with optimistic `expected_revision` handling and institute-scoped cache invalidation.
- Added `AnnouncementsManagementView`, `AnnouncementEditorView` (reusing COM-FE-10 `AudienceSelector`/`AudienceSummary` with `allowEnquiries={false}`, plain-text preview, priority, optional future expiration in institute timezone), and `AnnouncementDetailSheet` (full lifecycle controls, read-only attachments, publication notification summary, and explicit `pending_scheduler_com_be_10` / `external_delivery_status: "not_enabled"` notices).
- Replaced `/communication/announcements` placeholder, added unit tests in `features/communication/announcements.test.ts`, and exported all new symbols from `features/communication/index.ts`. No backend, dependency, or mock-data changes were made.

## COM-FE-13 Message Management & Scheduled Communication — 2026-12-27

**Built**

- Extended `features/communication/requests.schema.ts`, `requests.types.ts`, `requests.api.ts`, `requests.utils.ts`, and `keys.ts` for `GET /communication/requests`, `GET /communication/requests/:id`, `POST /communication/requests/:id/reschedule` (with `expected_schedule_revision`), `POST /communication/requests/:id/cancel`, optional `scheduled_at` on submission, lifecycle guards, and zero-dependency `Intl.DateTimeFormat` institute-timezone helpers.
- Added `useCommunicationRequestsList`, `useCommunicationRequestDetail`, `useRescheduleCommunicationRequest`, and `useCancelCommunicationRequest` (refreshing request, detail, usage, credits, and entitlements on success and conflict errors).
- Added `MessagesManagementView` (status tabs, backend type/channel/category/date filters, limit/offset pagination, `New message` toggle opening the unified composer) and `MessageDetailSheet` (communication info, processing counts, institute + device timezone display, reschedule dialog, cancel confirmation dialog, announcement redirect notice) on `/communication/messages`.
- Extended `MessageReviewStep` and `MessagesComposerWorkspace` with `Send now` vs `Schedule for later` inside Step 3 using institute timezone conversion and explicit execution-time audience re-resolution notice.
- Extended unit tests in `features/communication/requests.test.ts` and exported all new symbols from `features/communication/index.ts`. No backend, dependency, or mock-data changes were made.

## COM-FE-12 Communication Review, Cost Estimation & Message Submission — 2026-12-27

**Built**

- Extended `features/communication/requests.schema.ts`, `requests.types.ts`, `requests.api.ts`, and `requests.utils.ts` for `POST /communication/cost-estimate` and `POST /communication/requests`, including exact `BigInt` INR micro-paise formatting (`1 INR = 100000000 micro-paise`), `generateIdempotencyKey`, `hasUnfundedCredits`, and `isAmbiguousSubmissionError`.
- Added abortable `useCommunicationEstimate` and non-retrying `useSubmitCommunication` (invalidates `requests`, `usage`, `credits`, `entitlements`, and `notifications` when `in_app` is included).
- Added `MessageReviewStep` and wired it into `MessagesComposerWorkspace` (Step 3 `Review & Submit`): revalidates eligibility + pricing, distinguishes managed vs institute-owned billing, never renders missing prices as `₹0.00`, surfaces monthly allowance & prepaid credit warnings, requires explicit external execution choice (`simulate_external` / `allow_partial_channels`), uses one confirmation dialog, preserves idempotency keys across ambiguous retries, and displays accepted status separately from delivery.
- Extended unit tests in `features/communication/requests.test.ts` and exported all new symbols from `features/communication/index.ts`. No backend, dependency, or mock-data changes were made.

## COM-FE-11 Individual & Bulk Message Composition Workspace — 2026-12-27

**Built**

- Added `features/communication/requests.schema.ts`, `requests.types.ts`, `requests.api.ts`, `requests.utils.ts`, and `hooks/use-communication-preview.ts` aligned strictly to `POST /v1/institutes/:instituteId/communication/preview` (no submission, cost-estimate, or scheduling calls).
- Added `MessageCompositionStep` (reusable audience summary, permission-gated channel readiness and read-only default sender display, exact 9 backend category enums, `individual`/`bulk` selector, template vs custom composition blocking custom SMS/WhatsApp, active template search & read-only content preview, authoritative vs manual variables, sandboxed HTML preview, backend `sms_estimate`, and masked `sample_recipients`).
- Added unified 3-step `MessagesComposerWorkspace` (`1. Audience` → `2. Compose` → `3. Review (COM-FE-12)`) on `/communication/messages`, reusing COM-FE-10 `AudienceSelector`/`AudienceSummary`, resetting state cleanly on institute switch, invalidating incompatible selections on channel change, exposing `CommunicationComposerDraft` for COM-FE-12, and supporting optional initial props for COM-FE-21.
- Added unit tests in `features/communication/requests.test.ts` and exported all new symbols from `features/communication/index.ts`. No backend, dependency, or mock-data changes were made.

## COM-FE-10 Communication Audience Selection & Recipient Eligibility — 2026-12-27

**Built**

- Added `features/communication/audience.schema.ts`, `audience.types.ts`, `audience.api.ts`, `audience.utils.ts`, and `hooks/use-audience-preview.ts` using `lib/http.ts` and abortable, race-safe `POST /v1/institutes/:instituteId/communication/audience-preview` calls.
- Added reusable `AudienceSelector` (channel/category context, all-branch-gated institute-wide targets, branch/course/batch targets, debounced server-side paginated search for students, staff/members, and enquiries, canonical deduplicated target chips with `MAX_AUDIENCE_TARGETS = 100` limit) and `AudienceSummary` (authoritative backend counts, per-channel breakdown, formatted exclusion reasons, loading/empty/stale/error/deferred states).
- Replaced `/communication/messages` placeholder with `MessagesAudienceWorkspace` (permission-gated via `communication.requests.read`/`send`, separate subscription restriction banner, explicit Resolve action, stale-result hiding on selection/institute changes).
- Preserved backend contract boundary: enquiry targets/categories and callers without `communication.announcements.read` remain in descriptor-building mode until composition-backed `POST /communication/preview` in COM-FE-11/12.
- Added unit tests in `features/communication/audience.test.ts` and exported audience symbols from `features/communication/index.ts`. No backend, dependency, or mock-data changes were made.

## WEB-CRM-07 Contact, Lead Generation & SEO Settings — 2026-12-24

**Built**

- Added `/website/settings` with Contact, Lead Generation and SEO tabs, routed through the existing Website navigation. Settings edit the shared complete website draft with expected-revision Save Draft behavior; no settings automatically publish.
- Added website contact, WhatsApp, supported social links, enquiry form display toggles, success message, header enquiry CTA and plain-text privacy policy editing/preview. Required visitor name and affirmative contact/privacy acknowledgement are described from the actual public enquiry contract.
- Added global and fixed-page SEO overrides, social image selection through WEB-CRM-06, indexing preference, Google verification token validation, and an illustrative result/canonical preview using the backend effective hostname.
- Added course SEO fields to the existing course profile form and displayed allowlisted website attribution in existing CRM enquiry details. Updated `docs/api/enquiries.md` for current attribution fields and response omissions.
- No backend, enquiry lifecycle, database, or dependency changes were made.

**Verification**

- Website and enquiry regression contracts: 35/35 passed. Changed-file ESLint, `npx tsc --noEmit`, `npm run build -- --webpack`, and `git diff --check` passed; `/website/settings` returned HTTP 200.
- Full `npm run lint` still reports the existing unrelated fee collection dialog error and dependency warning at `features/fees/components/collect-payment-dialog.tsx:40–41`.
- Authenticated settings/course saves and public enquiry submissions were not performed. No website was published or operational data changed.
- Implemented on `feature/web-crm-07-contact-lead-generation-seo`, based on synchronized `features/website` at `f27dce7`. Changes await user review; no commit, push, or merge has been performed.

## WEB-CRM-06 Website Media Management — 2026-12-24

**Built**

- Added a reusable, institute-scoped website media picker and image field for website logo, favicon, hero and About images, course covers, faculty photos, and branch covers.
- Added backend-contract schemas and clients for image listing, raw-byte upload, short-lived authenticated preview, asset metadata editing, unreferenced removal, and immediate revocation. Client checks match documented MIME, extension, file-size, image-axis, decoded-pixel, and favicon constraints.
- Integrated picker selection into existing draft/profile save flows. Asset-level alternative text remains shared across usages; metadata changes refresh a clean editor or require an explicit reload when the editor has unsaved changes. Faculty image selection remains separate from consent.
- Documented backend limitations and UI behavior in `docs/features/website-media-management.md`; no backend or dependency changes were needed.

**Verification**

- Website and achievement contract suites: 30/30 passed. Changed-file ESLint and `npx tsc --noEmit` passed. `npm run build -- --webpack` passed; `/website/editor` auth redirect resolved to HTTP 200.
- Authenticated upload, preview, edit, removal, revocation, and publication were not performed. No live website data was mutated.
- Implemented on `feature/web-crm-06-website-media-management`, based on synchronized `features/website` at `1a5bd1c`. Changes await user review; no commit, push, or merge has been performed.

## WEB-CRM-05 Achievements, Testimonials & Marketing Content — 2026-12-24

**Built**

- Extended `/website/content` with Achievements and Testimonials tabs, reusing eligible website achievement selection, the existing academic external achievement create/verify API, testimonial CRUD and consent endpoints, draft revision handling, and website emergency revocation.
- Added explicit consent and publication state messaging, reasoned withdrawal/revocation dialogs, no-photo restrictions, and links to the existing Academic Achievements workflow for student-linked approval and consent operations.
- Reused existing editor fields for highlights, About content, facilities, Why Choose Us, and admissions. The editor preview now renders configured marketing content and only consent-cleared visible testimonials.
- Added WEB-CRM-05 API/schema contract tests and documented workflow/limitations. Updated synchronized `docs/api/student-achievements.md` for external record endpoints and current filters.

**Verification**

- Website and achievement contract suites: 24/24 passed. Changed-file ESLint, `npx tsc --noEmit`, and `npm run build -- --webpack` pass. The existing dev route returned HTTP 200. Full `npm run lint` reports the existing unrelated `react-hooks/set-state-in-effect` error and dependency warning in `features/fees/components/collect-payment-dialog.tsx:40–41`. Authenticated browser and live mutation workflows were not verified; no test data was mutated or website published.
- Implemented on `feature/web-crm-05-achievements-testimonials-marketing`, based on synchronized `features/website`; user approved finalization into the aggregation branch.

## WEB-CRM-04 Public Course, Faculty & Branch Management — 2026-12-23

**Built**

- Added `/website/content` with Courses, Faculty and Branches tabs backed by the combined paginated operational/profile APIs. Added public profile forms, server-side search, eligibility and draft visibility states, consent confirmation/withdrawal, revision-aware profile removal, and authorized emergency revocation.
- Added existing homepage section selection controls for Featured Courses, Faculty Showcase and Branches using the complete revision-checked configuration save. Connected Website Overview and sidebar navigation.
- Added strict request and response schemas for supported course marketing price, faculty consent, branch public contact/opening hours and revocation contracts. Operational fees, private records and operational CRUD remain outside the workspace.

**Verification**

- Public website schema/editor tests: 15/15 pass; changed-file ESLint and `npx tsc --noEmit` pass; `npm run build -- --webpack` passes; `http://localhost:3001/website/content` returns HTTP 200. `npm run lint` is blocked by existing `react-hooks/set-state-in-effect` error and a dependency warning in `features/fees/components/collect-payment-dialog.tsx:40`. No authenticated local mutation, consent withdrawal, revocation or publication was performed.
- Implemented on `feature/web-crm-04-public-content-management`, based on `features/website`; task changes remain uncommitted and unpushed.

## WEB-CRM-03 Pages, Sections, Navigation, Header & Footer — 2026-12-23

**Built**

- Extended the existing `/website/editor` with Pages & Sections, Navigation, Header, and Footer panels using the backend's fixed page types, per-page section allowlists, layouts, and exact configuration fields.
- Added optional page visibility with required Home protection, preserved disabled page configuration, supported section enable/disable and accessible ordering, section-specific text/list/CTA editing, fixed navigation label/visibility/order controls, and supported header/footer settings.
- Unified all panels with the complete schema-v2 draft form and existing revision-checked Save Draft workflow. Extended the desktop/mobile illustrative preview to reflect selected page, enabled sections, navigation, header, and footer.
- No backend APIs or dependencies changed. Student Portal visibility remains a Header setting because no Footer field exists in the backend schema.

**Verification**

- Website suite: 11/11 passed; full CRM regression: 160/160 passed.
- Focused ESLint, `npx tsc --noEmit`, `npm run build`, and `git diff --check` passed. Full lint reports the existing unrelated fee collection dialog error/warning.
- Local route returned HTTP 200. Authenticated editor/save E2E was not available because no CRM login was available; no backend configuration was mutated or published.
- Implemented on `feature/web-crm-03-pages-sections-navigation` and merged into CRM aggregation branch `features/website` (merge `9c6e74b`); CRM `dev` and backend `dev` remain untouched.

## WEB-CRM-02 Website Editor, Branding & Appearance — 2026-12-23

**Built**

- Added `/website/editor` with institute-scoped template/configuration queries and revision-aware full draft configuration saves.
- Added template, branding, and appearance panels for the actual `modern` template, website display name, registered colors and font, with logo/favicon reference fallbacks and a lightweight desktop/mobile preview.
- Preserved unedited configuration fields, gated edits by website permissions and entitlement, protected unsaved changes, and added explicit revision-conflict reload handling.
- Connected the Website overview's Customize action and sidebar navigation to the editor. No backend endpoints or dependencies changed.

**Verification**

- Website tests: 10/10 passed; full CRM regression: 159/159 passed.
- Focused ESLint, `npx tsc --noEmit`, `npm run build`, and `git diff --check` passed.
- Browser route check confirmed unauthenticated redirect to login. Authenticated editor/save E2E remains pending because no agent-controlled CRM login was available; no website data was changed or published.
- Implemented on `feature/web-crm-02-website-editor` and merged into CRM aggregation branch `features/website` (merge `39fc6b9`); CRM `dev` and backend `dev` remain untouched.

## WEB-CRM-00 Website API Documentation Synchronization — 2026-12-23

**Documentation**

- Added CRM API references for website foundation/configuration/lifecycle/domains, public content profiles, website media, achievements/testimonials/marketing, and public website APIs. Source: backend `feat/websites` at `963747d87a70a6f4c75c1dfa52ca5774cff3cd4b`; backend `dev` remains intentionally untouched and does not contain WEB-BE-01–12.
- Updated API discovery, website permissions and entitlements, and the existing enquiry contract to identify current and retained legacy public intake routes. Expanded website profile validation and response guidance to match the CRM batch API reference detail.
- Recorded the 50 implemented website handlers as 42 authenticated management routes and 8 public routes.

**Verification**

- Verified website route counts and implementation source against backend route files and synchronized the public endpoint, permission, entitlement, lifecycle, hostname, and Vercel behavior documentation.
- Documentation-only diff; no application code or dependencies changed. Pushed task branch `feature/web-crm-00-api-documentation-sync` and integrated it into CRM website aggregation branch `features/website`; `dev` remains unchanged.

## FE-19 Final CRM Academic Integration Verification — 2026-12-20

**Feature**

- `docs/features/fe-19-final-academic-integration-verification.md`

**Fixed and verified**

- Aligned the BE-13 course report parser and batch comparison UI with the backend `batches[].batch_id` field.
- Added `instant = false` to the client-rendered achievements route after Next.js DevTools flagged unsupported instant-navigation validation for that page; reloaded the route successfully.
- Added a contract test for the exact course-report batch shape and clarified the API reference.
- Generated course summary and two-batch comparison reports in the authenticated local CRM.

**Verification status**

- Focused schema test, changed-file ESLint, TypeScript, and Webpack production build pass.
- Full lint reports an existing unrelated error in the fee collection dialog; the default Turbopack build is blocked by sandbox port binding.
- Created isolated `FE19 QA` subject, course, batch, student, resumable admission draft, question-bank MCQ, and online exam draft through the local CRM. Confirmed the exam is saved as Draft and left unpublished.
- Broader lifecycle checks remain partial: no admission completion, financial mutation, attendance, assignment evaluation, exam publication/results, attempt, ranking/reward, or authorization isolation test was performed. The isolated records remain in the local fixture; no data was reset.

## FE-18 Academic Performance & Examination Analytics — 2026-12-19

**Feature**

- `docs/features/academic-performance-examination-analytics.md`

**Built**

- Extended `/performance` with Overview, Examinations, Subject Analysis, Student Analysis, and Reports tabs. Added branch, course, batch, date, status, and search filters where the API supports them; short filter lists use compact selectable cards.
- Added an enrollment-separated Academic Performance tab to student profiles with published exam history, subject results, daily and lecture attendance, and assignment completion/evaluation measures.
- Exposed BE-12 offline result summaries through the existing Analytics & Results workspace and added BE-16 per-option selection counts to online question analytics.
- Added student academic report contract coverage; kept date ranges in place of unsupported academic year/term selectors.

**Verification**

- Authenticated local CRM verified the five-tab performance workspace, examination search/status list, student academic summary, and question analytics empty state. Existing data has no published online attempts or published offline result summary, so result analytics could not be exercised with populated results. No academic records were changed.
- 6 academic reporting, exam analytics, and result schema tests pass. TypeScript, changed-file ESLint, `next build --webpack`, and `git diff --check` pass.
- Full `npm run lint` remains blocked by the pre-existing `react-hooks/set-state-in-effect` error in `features/fees/components/collect-payment-dialog.tsx:40`.

**Known limitations**

- BE-11 examination list has no branch filter; when a branch is selected, staff must also select a batch to filter examinations accurately. BE-13 course reports also lack branch filtering.
- BE-12 does not return score distributions, high/low scores, or overall exam averages. BE-13 has no academic year/term or historical trend filters. Practice attempts are student-authenticated and unavailable to CRM staff analytics.

## Academic Performance & Reports UI — 2026-12-19

**Feature**

- `docs/features/academic-performance-reporting-ui.md`

**Built**

- Added the `/performance` workspace with Overview, Subject Analysis, Student Performance, and Reports views, using the BE-13 academic reporting endpoints.
- Added Academic Performance to the existing Academics sidebar group. Reorganized sidebar links by parent area, separating academic setup from teaching and learning tasks. Added compact selectable course and batch cards for short option lists, date filters, report generation, and CSV export from fetched data.
- Added report views for performance summaries, selected batch comparisons, subject aggregates, and student aggregates.

**Verification**

- Authenticated local CRM verified `/performance`, the Academics sidebar link, active institute totals, course and batch options, date filters, navigation tabs, and report choices with local backend data. No records were changed.
- Feature ESLint, TypeScript, `next build --webpack`, and `git diff --check` pass.

**Known limitations**

- BE-13 has no term filter, score-band distribution, historical trend series, top/lowest score metrics, or server-side export endpoint. Date filters are used instead of terms, and CSV files are generated from fetched responses.
- BE-13 aggregates only completed exams with officially published results and does not include online competitive attempt or practice-test scores.

# Changelog

Newest entry at the top.

This records meaningful completed work, not every code change.

Never edit old entries.

## WEB-CRM-01 Website Workspace, Initialization & Overview — 2026-12-23

**Feature**

- `docs/features/website-workspace-initialization.md`

**Built**

- Added the permission-gated `/website` route and sidebar entry, institute-scoped overview/domain queries, explicit website initialization, server-checked slug editing, and backend-authoritative lifecycle, entitlement, and availability states.
- Refined the welcome, initialization and configured overview layouts to follow the supplied WEB-CRM-01 three-state reference, including the default hostname suffix and setup checklist. Omitted the template value because the documented overview API does not return it; future website workflows remain unavailable from this page.
- Based `feature/web-crm-01-website-workspace` on `features/website`, preserving WEB-CRM-00's website API references in the branch.

**Verification**

- Focused website tests: 7/7 pass; all feature and proxy tests: 156/156 pass.
- TypeScript, focused ESLint, and production build pass. Full lint remains blocked by an existing unrelated fee dialog error at `features/fees/components/collect-payment-dialog.tsx:40`.
- Local app/backend health checks return HTTP 200. The user confirmed the authenticated local page loads API data and provided the UI reference for the final layout refinement; no independent authenticated E2E was run. No database changes or reset.

## FE-17 Student Achievements & Topper Showcase — 2026-12-19

**Feature**

- `docs/features/student-achievements-showcase.md`

**Built**

- Added an authenticated `/achievements` workspace with All Achievements, Top Performers, Achievement History, and Topper Showcase views, server filters/pagination, a public sanitized preview, and a detail drawer for approval, consent, publication, and visibility controls.
- Added private student achievement history to student profiles and an idempotent generation action for eligible finalized offline examination rankings.
- Added the Student achievements entry under Examinations. Matched the provided reference with a compact table-first workspace and short option sets displayed as selectable cards.
- Added separate runtime schemas for staff list/detail, reduced student history, public results, filters, and consent/publication payloads.

**Verification**

- Authenticated local CRM verified navigation, all four workspace views, real branch/course/batch filters, empty achievements state, and the Achievements tab on an existing local test student profile. Local backend data has no achievement records, so detail, approval, consent, publication, feature ordering, and generation mutations were not run.
- 4 achievement contract tests and 10 relevant examination tests pass. TypeScript, changed-file ESLint, `next build --webpack`, and `git diff --check` pass.
- Full `npm run lint` is blocked by the pre-existing unrelated `react-hooks/set-state-in-effect` error in `features/fees/components/collect-payment-dialog.tsx:40`. Default Turbopack build is blocked by a sandbox process/port restriction; the webpack production build succeeds.

**Known limitations**

- Online competitive attempt results are not connected to official rankings/achievements; practice tests are excluded from generation.
- The backend rejects public photo publishing, and adult student consent is available only through authenticated student routes.
- Staff detail/list responses do not provide complete achievement event history or the configured reward name; UI displays only the available status timestamps and does not invent missing details.

## FE-16 Examination Rankings & Rewards — 2026-12-19

**Feature**

- `docs/features/examination-rankings-rewards.md`

**Built**

- Added a Rankings & rewards tab to non-practice examination details with compact scope filters, search, persisted server rank display, top-rank cards, snapshot metadata, and pagination.
- Added draft batch/branch/institute ranking configuration, result-gated finalization/refinalization, reward configuration CRUD, and reasoned cancellation for published rewards.
- Added API response validation for leaderboard and reward records. Added explicit practice and online-competitive limitations and permissions-aware states.

**Verification**

- Authenticated local CRM opened the completed online exam and verified the Rankings & rewards tab, online results limitation, and the disabled-after-scheduling state. No examination or reward records were changed. Local data has no offline finalized ranking snapshot to exercise leaderboard rows, configuration, or reward mutations.
- 17 examination contract tests pass; focused ESLint, TypeScript, production `next build --webpack`, and `git diff --check` pass.
- Full-project lint remains blocked by the existing unrelated `react-hooks/set-state-in-effect` error in `features/fees/components/collect-payment-dialog.tsx:40`.

**Known limitations**

- Backend online attempt scores are not integrated with official results, so online rankings cannot be finalized.
- The leaderboard omits reward award IDs; award confirmation/distribution actions cannot be safely called through the current response contract.
- No offline finalized ranking snapshot is present in local data, so populated leaderboard and reward lifecycle mutations could not be verified through the browser.

## FE-15 Examination Results & Grading — 2026-12-19

**Feature**

- `docs/features/examination-results-grading.md`

**Built**

- Added BE-12 results, summary, event history, marks entry, review, publication, and correction clients with runtime response validation.
- Added an offline Results workspace with subject selection, server-side batch filter and pagination, marks staging/bulk save, absent/pending distinction, validation, unsaved warning, result details/history, review readiness, publication confirmation, and authorized corrections.
- Added official published result history to student profiles, scoped to exam read permissions and the backend-provided historical enrollment.
- Explicitly surfaced that online competitive attempt evaluations are not connected to official result APIs. Practice results stay separate.

**Verification**

- 15 examination contract tests pass (3 added for result payloads/response fields); TypeScript, changed-file ESLint, `git diff --check`, and `next build --webpack` pass.
- Authenticated local browser verified the offline Results tab and roster-not-created state, and the online competitive result boundary. Screenshots were captured. Local data has no completed offline roster, so marks/review/publication/correction mutations and non-empty student history were not exercised; no exam/result data was changed.
- Full-project lint reports the existing unrelated `react-hooks/set-state-in-effect` error in `features/fees/components/collect-payment-dialog.tsx:40`.

**Known limitations**

- Backend does not expose official CRM results for online attempts, average-score summary, grades, or search filters on results. Student search is limited to the currently loaded server page.

## FE-14 Supported Examination Analytics — 2026-12-19

**Feature**

- `docs/features/examination-monitoring-practice-management.md`

**Built**

- Added a compact Question Analytics view to published online exams and practice tests, with backend-backed all/first/latest attempt basis, unique student and completed attempt totals, question response rates, manual refresh, and active-exam polling.
- Added contract validation and tests, plus loading, empty, error and retry states.

**Verification**

- Authenticated local CRM created, published and started a test competitive exam with two existing questions; analytics navigation, latest-attempt filter, true zero-attempt state, manual refresh, and 30-second active polling were verified.
- 12 relevant tests pass; feature-scoped ESLint, TypeScript and `next build --webpack` pass. Default Turbopack build is blocked by a sandbox process/port permission error.

**Known limitations**

- Attempt roster/details/actions, teacher-facing practice history and notification administration are unsupported by current CRM-facing API contracts. Local data had no completed attempts, so non-empty rates could not be browser-verified.

## FE-13 Examination Question Bank & Builder — 2026-12-19

**Feature**

- `docs/features/question-bank-examination-builder.md`

**Built**

- Added a permission-gated question bank route in the Examinations sidebar group, with search, subject/type filters, preview, and local paging over the API's latest 100 questions.
- Added a compact MCQ editor and a Questions step for online competitive exams and practice tests. Teachers can create questions directly or select existing questions, configure per-question marking, reorder/remove selections, and review per-paper totals.
- Added course-subject compatibility checks and guarded publishing until each paper has at least one selected question.
- Corrected online publish response handling and populated paper schedule dates from the online availability window required by the backend.
- Kept online draft audience, schedule, and paper structure locked during edit because the API cannot return draft question links.

**Verification**

- Live CRM: question creation, competitive publication, practice publication, practice draft creation, and online draft edit guard verified. Focused contract tests, focused ESLint, TypeScript, and production build verified. Repository-wide lint remains blocked by an unrelated pre-existing fee dialog error.

**Known limitations**

- The API provides no question edit/archive operation, answer key in question-list responses, saved-draft question-link read endpoint, or question-list pagination beyond 100. It also lacks media/equation and chapter/topic/difficulty fields. Branch/role-denied behavior was not verified with the available owner account.

## examination-workspace — 2026-12-19

**Feature**

- `docs/features/examination-workspace.md`

**Built**

- Added a permission-gated `/examinations` workspace with purpose tabs, server-side search/status/category/course/batch/date filters, pagination, and real batch/course selectors.
- Added the three-step offline/competitive/practice draft flow, institute-timezone schedule conversion, offline subject-paper scheduling, online availability/attempt/visibility settings, and optional ranking/reward draft configuration.
- Refined the listing and wizard to follow the supplied reference: compact filter toolbar, side-by-side examination type and Details form, subject selection in Details, numbered progress steps, and a configuration summary beside type-specific settings.
- Added type-aware examination details, draft metadata/batch/paper/config editing, and backend-supported schedule/start/complete/cancel transitions.
- Added strict Zod request schemas and contract tests. Omitted unsupported duplicate, reschedule/reopen, archive, and delete actions; online publication remains gated on FE-13 question selection.
- Added a dedicated permission-gated Examinations sidebar group and Suspense-safe CRM shell boundaries for the dynamic detail route.
- Normalized top-level backend online-exam fields and corrected configuration acknowledgement parsing so competitive drafts appear in the right listing and detail views.

**Verification**

- 5 examination contract tests pass; TypeScript, focused ESLint, and `next build --webpack` pass.
- Authenticated browser verified live listing rows, navigation, search/status filters, competitive/practice configuration, draft detail/edit, and successful offline plus competitive draft creation with two subject papers each. Both clearly labeled test drafts remain unpublished. The updated multi-paper offline and competitive flows were visually checked without creating additional records.
- Full-project lint reports the existing unrelated `react-hooks/set-state-in-effect` error in `features/fees/components/collect-payment-dialog.tsx:40`.

**Known limits**

- Examination list API has no branch filter; branch/course scoping is available while selecting participating batches.
- FE-13 question selection is required before online competitive/practice publication. Per-question positive/negative marking is part of that integration.
- The backend has no duplicate, reschedule/reopen, archive, or delete endpoints.

## assignment-evaluation — 2026-12-19

**Feature**

- `docs/features/assignment-evaluation.md`

**Built**

- Added evaluation and correction controls to assignment submissions with zero/null marks, feedback, return-to-student handling, status/late filters, previous/next navigation, and unsaved-change protection.
- Added submission performance summaries only when all pages are loaded and the denominator is explicit.
- Added a permission-gated Assignments tab to student profiles using the BE-10 student assignment lookup.
- Documented missing API capabilities for student-specific submission results, evaluation history, and private file transfer.

**Verification**

- Authenticated local CRM showed zero assignments, actual batch/enrollment target options, working required-title validation, 14 students, and a successful student assignment lookup with its documented empty state. No persistent test records were created.
- Evaluation actions could not be exercised because no assignment/submission records exist. TypeScript, feature-scoped lint, FE-10/FE-08 contract tests, production build, and `git diff --check` pass.
- Full-project lint remains blocked by an existing fee dialog `react-hooks/set-state-in-effect` error at `features/fees/components/collect-payment-dialog.tsx:40`.

**Known gaps**

- BE-10 does not expose private file upload/resolution/preview/download or student-specific submission results. Evaluation changes overwrite the current evaluation and are not auditable through an API.

## assignment-submissions — 2026-12-18

**Feature**

- `docs/features/assignment-submissions.md`

**Built**

- Added `/assignments` with the BE-10 assignment lifecycle, batch and individual-enrollment targeting, institute-scoped search/filtering, summary counts, and submission list/detail views.
- Added permission and entitlement checks, date/time handling in the institute timezone, and human-readable target and student context using existing CRM APIs.
- Recorded API limits in the interface: no eligible roster/pending count, private file transfer, submission creation, or evaluation controls.

**Verification**

- Authenticated local CRM route and new-assignment form loaded; actual batch and enrollment choices were shown. No assignment or submission existed, so no persistent data was created and lifecycle/submission flows could not be exercised.
- Contract tests (4/4), TypeScript, targeted ESLint, `git diff --check`, and `npm run build -- --webpack` pass. Full lint is blocked by the existing `react-hooks/set-state-in-effect` error in `features/fees/components/collect-payment-dialog.tsx:40`.

**Known gaps**

- BE-10 has no authoritative eligible-student roster/pending-count endpoint or private file upload, resolution, preview, or download APIs.
- Live lifecycle and submission review need existing assignment/submission records.

## timetable-calendar-redesign — 2026-12-18

**Feature**

- `docs/features/timetable-management.md`

**Built**

- Reshaped the timetable week view into a dark calendar workspace with a mini month, selected-day agenda, time grid, and distinct class blocks.
- Kept the existing API filters, week/list switch, holiday markers, schedule details, and real-data empty states.

**Known gaps**

- Live class-card and overlap review remains blocked by the current local data having no eligible timetable teacher assignments.

## timetable-management — 2026-12-18

**Feature**

- `docs/features/timetable-management.md`

**Built**

- Added the `/timetables` academic workspace with weekly and list views, branch/course/batch/teacher/status filters, institute-timezone dates, and holiday context.
- Integrated the documented timetable, lecture, and holiday APIs with validated contracts, institute-scoped queries, lifecycle controls, detail views, rolling 30-day generation feedback, and query invalidation.
- Added timetable navigation under Academics and focused API payload/date-window schema tests.
- Live CRM review found selected resource controls displayed UUIDs; changed them to show human-readable labels and added an explanation when no eligible teacher assignment exists.

**Known gaps**

- The authenticated CRM page, weekly/list views, filters, and create form were checked live without browser errors. Current local data has no timetables and no compatible active teacher assignment for the checked batch/date, so create/lifecycle/generation flows could not be exercised.

## Entry Format

- Use feature slug or area as heading.
- Include enough detail to understand scope.
- Link/reference the feature document.
- Reference decisions.
- Note known bugs or gaps explicitly.

## reception-attendance — 2026-12-18 (unified attendance)

**Feature**

- `docs/features/reception-attendance.md`

**Built**

- Replaced the reception-only mode selector and occupancy view with the unified scan workflow: one card request resolves/reuses the visit, selected lecture attendance, fee eligibility and matching daily attendance through the documented backend transaction.
- Added branch lecture context, independent rapid HID scan processing, manual attendance with the same backend validations, explicit lecture/enrollment selection, duplicate/no-lecture/finalized states, and scoped overdue-fee approve/deny controls.
- Added confirmed student/photo/course/batch/lecture/timestamp feedback, today's reception visit history, focus restoration, and a browser-leave warning for pending or unresolved operations.
- Updated the FE-03 feature doc with API limitations: roll-number search, durable recent lecture activity and lecture attendance counts are not provided by current documented endpoints.

**Verification**

- TypeScript, changed-file ESLint, four unified-contract schema tests, `git diff --check` and `next build --webpack` pass. Simulated HID typing submitted on Enter, cleared the input and restored scanner focus. The invalid-card request returned a generic server error; no visit or academic record was created.
- Full lint still fails only at the existing `react-hooks/set-state-in-effect` in `features/fees/components/collect-payment-dialog.tsx:40`. The local institute has no lectures today, so successful lecture attendance, selection, fees, manual entry and other academic scenarios remain unverified.
- Earlier local issued-card check-in/duplicate/check-out covered reception only; it did not verify academic attendance. The synced unified API implementation is not in backend `dev` commit `ab6f7e788b653085e52d66d07ce704f837c302d9`.

**Known gaps**

- Current docs do not provide roll-number filtering, lecture attendance counts, or a recent lecture roster endpoint. The physical scanner itself was not tested.

## reception-attendance — 2026-12-18

**Feature**

- `docs/features/reception-attendance.md`

**Built**

- Added `/attendance` with a permission-gated sidebar item, institute entitlement check, authorized branch selection, explicit check-in/check-out modes and a keyboard-wedge scan input.
- Integrated documented reception visit list, on-premises list, check-in, check-out and manual visit APIs through `lib/http.ts` and TanStack Query. Card tokens go directly to the backend transaction resolver.
- Added sequential scan queueing that preserves each scan's branch/mode, actionable API errors, no automatic mutation retries, active student lookup with a required manual reason, today's activity and open-visit occupancy.
- Added a focused unit test for ordered queue processing and failure continuation. Local CRM verified an issued Reception Test Student card check-in, duplicate rejection, and check-out; occupancy returned to zero.
- TypeScript and changed-file ESLint pass. Full ESLint still reports the pre-existing `react-hooks/set-state-in-effect` error in `features/fees/components/collect-payment-dialog.tsx`. The default Turbopack build was blocked by sandbox port binding; `next build --webpack` passes.

**Decisions**

- Follow documented reception APIs without client-side card pre-resolution. Keep reception attendance separate from academic attendance.

**Known bugs**

- Manual visit, inactive/replaced cards, branch mismatch and permission cases remain unverified. Physical scanner hardware was not tested; the keyboard-wedge flow was simulated in the browser.

## additional-institutes — 2026-12-10

**Feature**

- `docs/features/additional-institutes.md`

**Built**

- Extended `features/institutes/` (`keys.ts`, `schema.ts`, `types.ts`, `errors.ts`, `api.ts`, `store.ts`, `service.ts`, `index.ts`) with account-level `GET /institutes/onboarding/status`, `POST /institutes`, `refreshAccessibleInstitutes` (including unscoped-token discovery fallback), strict form/payload validation, and documented error-code mapping.
- Added `useOnboardingStatus`, `useAdditionalInstituteEligibility` (using `can_create_additional_institute` and owner-level `institutes.limit` context without deriving quota from accessible institute counts), `useCreateAdditionalInstitute`, and `CreateInstituteSheet`.
- Integrated eligibility display, restriction handling, institute creation, list refresh, and post-creation switching into `components/layout/institute-switcher.tsx`.
- Added unit tests in `features/institutes/additional-institutes.test.ts` (83/83 passing across 14 suites).

**Decisions**

- None (implemented per FE-21 requirements and `docs/api/additional-institutes.md`, `docs/api/institutes.md`, `docs/api/authentication.md`, `docs/api/permissions.md`).

**Known gaps**

- Live authenticated verification against `http://localhost:4000/v1` (eligible creation, restricted creation, exhausted quotas, duplicate slug handling, and switching to the newly created institute) is blocked pending local test account credentials.

## academic-sessions — 2026-12-10

**Feature**

- `docs/features/academic-sessions.md`

**Built**

- Built `features/sessions/` (`types.ts`, `schema.ts`, `keys.ts`, `errors.ts`, `permissions.ts`, `api.ts`, `hooks/*`, `components/*`, `sessions.test.ts`, `index.ts`) integrating all seven documented academic session APIs (`GET /academic-sessions`, `GET /academic-sessions/:sessionId`, `POST /academic-sessions`, `PATCH /academic-sessions/:sessionId`, `POST /academic-sessions/:sessionId/activate|complete|archive`).
- Wired `app/(crm)/sessions/page.tsx` to `AcademicSessionManagementView` and removed unused prototype `features/sessions/session-columns.tsx`.
- Implemented server-side search, status/`include_archived`, start/end date range filters, and `limit`/`offset` pagination without global branch filters, supporting overlapping sessions, server-authoritative statuses (`upcoming`, `active`, `completed`, `archived`), and `SESSION_NAME_CONFLICT` field-level form error handling.
- Enforced `academic.sessions.read` / `academic.sessions.manage`, all-branch mutation authorization (`is_owner` or `branch_access_type: "all"`), and `academic.enabled` subscription entitlement with post-mutation query invalidation.
- Added unit tests in `features/sessions/sessions.test.ts` (53/53 passing across 8 feature suites).

**Decisions**

- None (implemented per FE-13 requirements and `docs/api/academic-sessions.md`, `docs/api/permissions.md`).

**Known gaps**

- Live owner E2E verification passed in `agent-browser` across both seeded institutes (`Herossix Demo Institute` and `Herossix Demo Institute 2`) with 0 console/page errors; restricted-member live verification is blocked because no authenticated restricted-member login fixture exists locally (covered by unit tests).

## professors-management — 2026-12-10

**Feature**

- `docs/features/professors-management.md`

**Built**

- Built `features/professors/` (`schema.ts`, `types.ts`, `keys.ts`, `errors.ts`, `permissions.ts`, `api.ts`, `hooks/*`, `components/*`, `professors.test.ts`, `index.ts`) integrating all seven documented professor APIs (`GET /professors`, `GET /professors/:professorId`, `POST /professors`, `PATCH /professors/:professorId`, `POST /professors/:professorId/deactivate|reactivate|archive`).
- Wired `app/(crm)/professors/page.tsx` to `ProfessorManagementView`, narrowed `/professors` navigation access in `config/navigation.ts` to `professors.read` / `professors.manage`, and removed unused `features/professors/professor-columns.tsx`.
- Reused `MemberSelector`, `MemberPersonalFields`, `MemberBranchAccessFields`, `MemberInitialRolesFields`, `MemberNotificationPreferencesFields`, and `MemberFormSheet` (`PATCH /members/:memberId` for personal details), exported reusable employee status/formatting helpers from `features/employees/index.ts`, and added bidirectional query invalidation across professor, employee, and member mutations.
- Enforced strict professor-only `PATCH` payloads (`qualifications`, `teaching_experience_months` as JSON integer `0–1200` with `0` preserved, `bio`), `selectedBranchId` branch filtering, `is_employee` / `min_experience_months` filters, independent professor/employee/member/CRM status display, and nullable `employee_profile` rendering.
- Added unit tests in `features/professors/professors.test.ts` (48/48 passing across 7 feature suites).

**Decisions**

- None (implemented per FE-12 requirements and `docs/api/professors.md`, `docs/api/members.md`, `docs/api/employees.md`, `docs/api/permissions.md`).

**Known gaps**

- Live owner E2E verification passed in `agent-browser` across both seeded institutes (`Herossix Demo Institute` and `Herossix Demo Institute 2`) with 0 console/page errors; non-owner (`professors.read`-only / selected-branch `BRANCH_ACCESS_DENIED`) live fixtures and live `ENTITLEMENT_LIMIT_EXCEEDED` triggering (not enforced for external professors on the active 14-day trial) remain verified via unit tests.

## employees-management — 2026-12-09

**Feature**

- `docs/features/employees-management.md`

**Built**

- Built `features/employees/` (`schema.ts`, `types.ts`, `keys.ts`, `errors.ts`, `permissions.ts`, `api.ts`, `hooks/*`, `components/*`, `employees.test.ts`, `index.ts`) integrating all eight documented employee APIs (`GET /employees`, `GET /employees/:employeeId`, `POST /employees`, `PATCH /employees/:employeeId`, `POST /employees/:employeeId/deactivate|reactivate|terminate|archive`).
- Wired `app/(crm)/staff/page.tsx` to `EmployeeManagementView`, narrowed `/staff` navigation access in `config/navigation.ts` to `employees.read` / `employees.manage`, and added the Staff management card in `features/settings/settings-sections.tsx`.
- Extracted reusable `MemberPersonalFields`, `MemberBranchAccessFields`, `MemberInitialRolesFields`, `MemberNotificationPreferencesFields`, and `MemberSelector` in `features/members/`, reused `MemberFormSheet` for editing linked personal details via `PATCH /members/:memberId`, and added bidirectional invalidation across employee, member, and subscription quota queries.
- Enforced strict employment-only `PATCH` payloads, `selectedBranchId` branch filtering, per-institute `employees.limit` entitlement checks (`ENTITLEMENT_LIMIT_EXCEEDED`), independent member/CRM status display, and nullable `professor_profile` rendering.
- Added unit tests in `features/employees/employees.test.ts` (43/43 passing across 6 feature suites).

**Decisions**

- None (implemented per FE-11 requirements and `docs/api/employees.md`, `docs/api/members.md`, `docs/api/permissions.md`).

**Known gaps**

- Live owner E2E verification passed in `agent-browser` across both seeded institutes (`Herossix Demo Institute` and `Herossix Demo Institute 2`) with 0 console/page errors; non-owner (`employees.read`-only / selected-branch `BRANCH_ACCESS_DENIED`) live fixtures remain untested outside unit tests.

## roles-permissions — 2026-12-09

**Feature**

- `docs/features/roles-permissions.md`

**Built**

- Built `features/roles/` (`schema.ts`, `types.ts`, `keys.ts`, `errors.ts`, `permissions.ts`, `api.ts`, `hooks/use-permissions-catalog.ts`, `hooks/use-roles.ts`, `hooks/use-role-details.ts`, `hooks/use-role-mutations.ts`, `components/*`, `roles.test.ts`, `index.ts`) integrating all seven documented roles & permissions APIs (`GET /permissions`, `GET /roles`, `GET /roles/:roleId`, `POST /roles`, `PATCH /roles/:roleId`, `PUT /roles/:roleId/permissions`, `POST /roles/:roleId/archive`).
- Added `components/ui/checkbox.tsx` (`@base-ui/react/checkbox` with indeterminate support) for module-level and individual permission selection in `PermissionCatalogSelector`.
- Added `/roles` (`app/(crm)/roles/page.tsx`), wired into `PROTECTED_CRM_PREFIXES`, `config/navigation.ts`, and `features/settings/settings-sections.tsx`.
- Configured `refreshRoleRelatedQueries` to invalidate role queries and invalidate + await refetch of `GET /institutes/:instituteId/me/authorization` after every role or permission mutation.
- Added unit tests in `features/roles/roles.test.ts` (32/32 passing across all 4 suites).

**Decisions**

- None (implemented per FE-09 requirements and `docs/api/permissions.md`).

**Known bugs**

- Live E2E verification against `http://localhost:4000/v1` with local seeded accounts is blocked because valid authenticated test credentials are not present in this workspace.

## centralized-permissions — 2026-12-09

**Feature**

- `docs/features/centralized-permissions.md`

**Built**

- Extended `features/institutes/` with pure and hook-bound authorization utilities (`authorization.ts`, `hooks/use-authorization.ts`: `hasPermission`, `hasAnyPermission`, `hasAllPermissions`, `isOwner`, `hasAllBranchAccess`, `hasBranchAccess`, `canAccess`), single-fetch caching (`staleTime: Infinity` in `hooks/use-self-authorization.ts`), and switch-time target-authorization cache clearing in `service.ts`.
- Added `RouteAuthorizationGuard` (`features/institutes/components/route-authorization-guard.tsx`) inside `app/(crm)/layout.tsx` to protect direct URL access and institute switches, denying protected routes by default while authorization is loading or errored.
- Added declarative `access` requirements in `config/navigation.ts` and applied them across `SidebarNav`, `AppSidebar` (`SidebarSettingsGroup`), `QuickCreate`, `NavUser`, `AddButton` (across all 9 module pages), `QuickActions`, and `SettingsSections`.
- Refactored `features/branches/permissions.ts` to reuse centralized authorization helpers while keeping permission checks, branch scope, and subscription entitlements independent.
- Added unit tests in `features/institutes/authorization.test.ts` (27/27 passing across authorization, institute context, and branch management suites).

**Decisions**

- Restricted pending prototype modules without documented backend permission keys (`/enquiries`, `/students`, `/fees`) to `isOwner()` until backend permission keys are documented.

**Known bugs**

- Live E2E verification with owner, administrator, and restricted-member accounts is blocked because valid authenticated test fixtures/credentials are not present in this workspace.

## branch-management — 2026-12-09

**Feature**

- `docs/features/branch-management.md`

**Built**

- Added self-authorization integration (`GET /institutes/:instituteId/me/authorization`) in `features/institutes/` (`schema.ts`, `types.ts`, `api.ts`, `hooks/use-self-authorization.ts`, `index.ts`).
- Built `features/branches/` (`schema.ts`, `types.ts`, `keys.ts`, `errors.ts`, `permissions.ts`, `api.ts`, `hooks/use-branches.ts`, `hooks/use-branch-details.ts`, `hooks/use-branch-mutations.ts`, `components/*`, `branches.test.ts`, `index.ts`) integrating all eight branch endpoints with institute-isolated query keys, strict validation, nullable `PATCH` clearing, replacement branch selection, permission/scope/subscription/limit enforcement, and loading/empty/error/success states.
- Added `components/ui/dialog.tsx`, added `Archived` status tone in `components/shared/status-badge.tsx`, created `app/(crm)/branches/page.tsx`, added `Branches` to `config/navigation.ts`, and linked Settings → Branches in `features/settings/settings-sections.tsx`.

**Decisions**

- None (implemented per FE-06 requirements, `docs/api/branches.md`, and `docs/api/permissions.md`).

**Known bugs**

- Live authenticated E2E verification against `http://localhost:4000/v1` with seeded accounts is blocked pending local test credentials and Chrome remote debugging.

## institute-context — 2026-12-09

**Feature**

- `docs/features/institute-context.md`

**Built**

- Built centralized multi-tenant institute context in `features/institutes/` (`api.ts`, `schema.ts`, `types.ts`, `errors.ts`, `keys.ts`, `persistence.ts`, `store.ts`, `service.ts`, `hooks/use-institute.ts`, `hooks/use-institute-entitlements.ts`, `components/institute-guard.tsx`, `components/institute-scoped-content.tsx`, `institute-context.test.ts`).
- Extended `lib/http.ts` with centralized `X-Institute-Id` injection, transition blocking (`INSTITUTE_CONTEXT_TRANSITIONING`), UUID mismatch rejection, epoch-bound `AbortSignal` cancellation, and stale response/retry discarding.
- Coordinated `features/auth/session.ts` with institute switching, in-flight refresh serialization, `INSTITUTE_ACCESS_DENIED` scope recovery, and logout/session-clear cleanup.
- Isolated `features/subscriptions/` query keys and query execution per active, non-transitioning `(accountId, instituteId)`.
- Integrated `components/layout/institute-switcher.tsx` with `useInstitute()`, wired `<InstituteGuard>` and `<InstituteScopedContent>` in `app/(crm)/layout.tsx`, and removed mock `getUserInstitutes()` usage from `components/layout/app-sidebar.tsx`.

**Decisions**

- None (implemented per FE-05 requirements and `docs/api/institutes.md` / `docs/api/authentication.md`).

**Known bugs**

- Live end-to-end verification against `http://localhost:4000/v1` with single- and multi-institute test accounts is blocked pending authorized local test fixtures.

## sidebar-trial-banner — 2026-12-09

**Feature**

- `docs/features/sidebar-trial-banner.md`

**Built**

- Refactored `features/subscriptions/` into a full feature layer aligned with `docs/api/subscriptions.md`: `schema.ts`, `types.ts`, `keys.ts`, `api.ts` (`/subscriptions/current`, `/subscriptions/history`, `/subscriptions/entitlements`, `/subscriptions/usage`), account-scoped TanStack Query hooks (`useCurrentSubscription`, `useSubscriptionEntitlements`, `useSubscriptionUsage`), and pure selectors/view models (`selectors.ts`).
- Built `SidebarTrialBanner` (`features/subscriptions/components/subscription-status/sidebar-trial-banner.tsx`) and rendered it inside `AppSidebar`'s `SidebarFooter` above `NavUser`, supporting expanded, collapsed desktop icon-rail tooltip, mobile `Sheet`, light/dark mode, loading skeleton, and silent error/non-trial handling.
- Refactored `TrialWelcomeModal` (`features/dashboard/trial-welcome-modal.tsx`) to consume the shared `useCurrentSubscription` hook and selectors while preserving account-scoped one-time dismissal in `localStorage`.

**Decisions**

- None (followed existing `features/*` architecture and `docs/api/subscriptions.md`).

**Known bugs**

- None. Checkout/billing flows remain intentionally out of scope.

## auth-login-activation — 2026-12-07

**Feature**

- `docs/features/auth-login-activation.md`

**Built**

- Login page at `/` (email or mobile + password with show/hide, Forgot password, Register your institute), replacing the Stage 3 root preview.
- Single-page Account Activation & Set Password at `/activate-account` with valid / expired (resend) / invalid / already-activated / success states.
- `features/auth/` (schemas, types, API service, TanStack Query hooks, components) and `app/(auth)/` layout; added shadcn `label`, `field`, `input-group`, `alert` (+ `textarea` dependency).
- Temporary in-memory mock API until the backend contract is available.
- Register institute page at `/register` with a smooth form/panel side swap between Sign in and Register; logo and theme toggle pinned to the top corners.

**Decisions**

- None (backend auth/session decisions pending).

**Known bugs**

- None. Known gaps: backend integration, session/route protection, and 404 targets for forgot-password, register and institute-setup.

## Design System — 2026-12-07

**Feature**

- `N/A` (Stage 3 — Design System)

**Built**

- Updated `docs/DESIGN.md` to match the existing `shadcn/ui` (`base-nova`), `Geist`/`Geist_Mono`, OKLCH semantic tokens (`app/globals.css`), and `sidebar-08` inset application shell (`<Sidebar variant="inset" collapsible="icon">` + `<SidebarInset>`).
- Added `components/common/theme-mode-switcher.tsx` for explicit Light / Dark / System switching via `next-themes`.
- Updated `app/page.tsx` into a minimal root preview showing the StudentConnect CRM brand mark, `ThemeModeSwitcher`, and navigation to `/design-system` and `/dashboard`.
- Created `/design-system` showcase (`app/design-system/page.tsx`, `app/design-system/design-system-showcase.tsx`) covering the `sidebar-08` shell preview, OKLCH colors, status badges, typography, spacing/radius, buttons/menus/tooltips, inputs/select/validation, cards/data table, and Loading/Empty/Error/Sonner toast states.
- Preserved all existing preliminary `(crm)` product pages untouched.

**Decisions**

- None.

**Known bugs**

- None. Note: Automated Chrome DevTools browser verification could not connect (`DevToolsActivePort` not present); TypeScript, ESLint, production build, and HTTP 200 SSR checks passed.

## Foundation — 2026-12-07

**Feature**

- `N/A` (Stage 2 — Project / Code Setup)

**Built**

- Preserved existing Next.js 16.5 / React 19.3 / Tailwind CSS v4 / shadcn (`base-nova`) / `next-themes` / `lucide-react` setup and preliminary CRM UI shell.
- Installed missing Standard Foundation dependencies: `axios`, `@tanstack/react-query`, `zustand`, `zod`, `react-hook-form`, `@hookform/resolvers`, `sonner`, `date-fns`.
- Added `lib/env.ts` (Zod env validation), `lib/http.ts` (shared Axios instance + `HttpError` normalization), `lib/query-client.ts` (TanStack Query v5 client factory), `components/providers/query-provider.tsx`, and `components/ui/sonner.tsx`, and wired `QueryProvider` and `Toaster` in `app/layout.tsx`.

**Decisions**

- None yet (`ARCHITECTURE.md` backend/auth/tenancy contracts pending clarification before recording `DECISIONS.md` `[001]`).

**Known bugs**

- None. Note: Centralized backend URL, auth headers/cookies, and tenant headers are intentionally unconfigured in `lib/http.ts` until backend contracts are specified.

## [feature-slug] — [YYYY-MM-DD]

**Feature**

- `docs/features/[feature-slug].md`

**Built**

- [What was implemented.]

**Decisions**

- [None / → DECISIONS.md [NNN]]

**Known bugs**

- [None / known issues.]

## FE-04 Attendance History, Corrections & Reports — 2026-12-18

**Feature**

- `docs/features/attendance-history-reports.md`

**Built**

- Added separate Daily Attendance, Lecture Attendance, and Reception History routes and grouped them with the existing Reception Scanner in the Attendance sidebar section.
- Integrated backend session history, rosters, event history, batch/subject summaries, student history, and reasoned correction APIs.
- Added reception visit pagination, event details and timestamp corrections; retained `/attendance` as the FE-03 scanner.
- Added a separate Daily/Lecture Attendance tab to student profiles, joined to visible enrollment/course context.
- Added a dedicated lecture detail route with professor/time/session metadata, attendance counts and a gender-grouped roster layout; clarified why the daily page is empty when no sessions exist.
- Added daily session creation, draft student marking and guarded finalization so staff can populate a batch/date from the CRM.
- Reworked Daily Attendance into a date and branch scoped overview across accessible batches, with real eligible, present, absent, late, and unrecorded counts plus a roster action per started batch.
- Fixed reception scan/manual/fee-decision mutations to invalidate academic attendance queries as well as reception visit queries.

**Known limitations**

- Historical fee decision search, several requested filters, and a dedicated aggregate attendance API are not supported by documented APIs. The CRM composes the daily overview from documented batch, participant, session, and roster reads. See the feature record.
- Gender grouping is awaiting a user-approved addition to the attendance roster API; the current response omits gender.

## FE-08 Academic Materials & Resources — 2026-12-18

**Feature**

- `docs/features/academic-materials-resources.md`

**Built**

- Added the permission-gated Materials workspace with BE-09 list filters, pagination, draft creation/editing, course/batch audience selection, details, and publication lifecycle controls.
- Added links from course, batch, and subject details to filtered materials views.
- Added contract validation and tests for source pairing, HTTPS links, draft patches, and target shapes.
- Verified local draft create/edit/detail/archive. Backend authorization rejected the current account's unassigned batch and course targets; publish/unpublish verification needs an account with eligible audience scope.

**Known limitations**

- BE-09 has no file upload, file picker/listing, preview, download, signed URL, or private-file resolution endpoint. Document/image materials can only reference an existing `shared_files` UUID.
- Repository-wide lint has an existing unrelated error in the fee collection dialog. The feature files pass targeted lint; production build passes using Webpack because the default Turbopack build is blocked by the sandbox's port-binding restriction.
# WEB-CRM-08 — Domain Management

- Added `/website/domains` for the default hostname, custom domain state, DNS instructions, ownership/routing/SSL checks, verification refresh, primary domain, fallback and disconnection/cleanup state.
- Reused the WEB-CRM-01 slug editor and institute-scoped website API/query infrastructure; added no dependencies or backend changes.
- Added contract tests for domain route scoping, hostname input shape and backend lifecycle states.
- Live Vercel, DNS, SSL, public serving and authenticated mutation verification were not performed.

# WEB-CRM-09 — Draft Preview & Publication Workflow

- Connected the editor to the authenticated, institute-scoped backend draft preview and reused its lightweight desktop/mobile renderer for saved snapshots, validation, suppressed-content and availability feedback, eligible content summaries, and short-lived authorized asset previews.
- Added revision-confirmed first publication, publish changes and republication, with compact confirmation, backend validation/error details, conflict reload guidance, and query refresh after confirmed mutation.
- Added permission-gated overview unpublication with explicit preservation messaging and backend expected revision.
- Added lifecycle API contract coverage and documented the preview/public-renderer boundary and unverified deployment-dependent behavior in `docs/features/website-draft-preview-publication.md`.
- No authenticated local backend lifecycle, customer website publication, DNS/domain mutation, or public serving verification was performed.

## WEB-CRM-09 verification follow-up

- Closed the publication-preflight gap: publish confirmation now requires a successful, publishable preview for the exact saved revision; failed preview requests keep confirmation disabled and provide retry.
- Added exact-revision preflight contract coverage. All 37 website tests, changed-file lint, typecheck, and production build pass; full lint still reports the existing unrelated fees-file error.
- Verified the authenticated local backend lifecycle on the isolated seeded `active-academic` fixture: draft persistence/revision, saved preview, first publication, changed-draft tracking without replacing the published revision, unpublication with draft preservation, republication, stale-publication conflict rejection with the published revision preserved, and manually-unpublished availability. The fixture was left unpublished.
- Anonymous preview was rejected (401), and cross-institute access was rejected (403). Authenticated CRM browser verification confirmed the saved preview, desktop/mobile and page controls, inert contact/enquiry interactions, and that failed preview validation blocks publication until retry succeeds. The complete subscription, permissions, and immediate-safety matrix remains pending; no remote website, DNS, or deployment was changed.

## WEB-CRM-11 — Production Website Preview Integration

- Added revision-bound WEB-BE-13 preview ticket issuance through the existing institute-aware HTTP client, strict validation against `NEXT_PUBLIC_WEBSITE_PREVIEW_ORIGIN`, and transient launch of the website-owned single-use exchange in the existing preview iframe.
- Replaced the saved-draft illustrative renderer with the production website renderer while preserving the unsaved configuration sketch, editor save workflow and authenticated snapshot publication preflight.
- Preserved desktop/mobile controls without recreating the iframe session; added loading, origin/backend failure, retry and relaunch states.
- Synchronized `docs/api/websites.md`, the API environment handoff and WEB-CRM-09 preview notes; added `docs/features/website-production-preview-integration.md`.
- Local authenticated browser verification remains blocked: backend port 4000 returns `NOT_FOUND` for preview ticket issuance and website port 3002 uses `frame-ancestors 'none'`. No dependency repository was modified.

## WEB-CRM-10 — Final CRM Website Integration Verification

- Reused WEB-CRM-09, WEB-BE-12/13, WEB-FE-08/10 and WEB-CRM-11 evidence; confirmed local migration parity through the WEB-BE-13 migration without resetting the database.
- Re-ran the full CRM suite (188/188), website-focused ESLint, typecheck and production build. Full lint still fails only on the existing unrelated fees dialog rule violation.
- Confirmed authenticated end-to-end checks remain blocked by missing CRM test session, backend listener returning `NOT_FOUND` for WEB-BE-13 ticket issuance, and website CSP denying CRM framing.
- Documented the backend preview-ticket response gap: issue response omits the session ID required by the explicit revocation endpoint. No backend or website source was changed.
- Added PR-01 through PR-05 traceability and classified CRM readiness as CONDITIONALLY READY in `docs/features/website-final-integration-verification.md`.

## M05-FINAL — Milestone 05 integration recovery

- Restarted local backend and website processes from current source/configuration, resolving stale backend listener and preview-specific framing allowlist issues. Verified authenticated single-institute preview launch through CRM, website ticket exchange and production renderer.
- With user approval, synchronized WEB-BE-13 ticket response `session_id` locator and CRM explicit close/relaunch/unmount revocation over the existing authenticated route. No access authority is granted by the identifier.
- Fixed the production preview dialog breakpoint width so desktop/mobile controls render 1152px/390px viewports in the local browser. Backend 85/282 tests and gates pass; CRM 189 tests and gates pass, plus 5/5 lifecycle contracts after final correction. Full CRM lint retains its unrelated fees dialog error.
- Two-institute authenticated verification remains blocked by the inconsistent existing local seed scenario; no DB reset was performed. See `docs/features/m05-final-integration-recovery.md`. No push, merge, remote DB or production infrastructure operation was performed.

### M05-FINAL active-account verification follow-up

- Corrected the prior fixture-only browser check after the user identified the account mismatch. Authenticated a fresh ephemeral browser with the user-supplied account, loaded its CRM website editor, launched its saved draft in the production website iframe, and observed issue `201` plus authenticated close/revoke `204`.
- No save, publish, enquiry, or contact action was performed. The ephemeral browser was closed; credentials are not recorded in repository files. Cross-tenant and restricted-user checks remain pending.


# 2026-12-26

- Completed COM-FE-01 communication API documentation synchronization. Added CRM-only references for institute notifications, announcements, requests, scheduling/reminders, settings/consent, providers, senders, templates, deliveries, pricing, allowances/credits, Razorpay purchases, and email/SMS/WhatsApp provider behavior. Updated `docs/api/README.md` and added `communication-overview.md`. Platform administration and Student Portal endpoint specifications are excluded. Backend route review found incomplete API-doc DTO detail for several provider, sender, template approval and purchase response contracts; these are called out without inferred fields.
- Completed COM-FE-02 communication architecture and integration foundation. Added `features/communication/` (types, Zod schemas, 15 documented permissions without inventing the unspecified credit-purchase write key, institute-scoped query keys, error classification separating permission denials from subscription restrictions, HTTP helper utilities, access hook, reusable foundation view, and unit tests). Added the `Communication` sidebar group and 6 `/communication/*` routes, added `/communication` to `PROTECTED_CRM_PREFIXES`, extended Settings with Communication settings and Communication usage & credits cards plus 9 nested `/settings/communication/*` routes, and documented shared component reuse and COM-FE-03 notification integration points in `docs/features/communication-foundation.md`.
- Completed COM-FE-03 global CRM notification bell and notification dropdown. Added `features/communication/notifications.{schema,types,api,utils,test}.ts` and `hooks/use-notifications.ts` integrating all 5 documented member-scoped endpoints (`GET /notifications`, `GET /notifications/unread-count`, `PATCH /notifications/:id/read`, `POST /notifications/read`, `POST /notifications/read-all`), institute-scoped React Query keys, 60s foreground-only unread count polling with focus/open/mutation refresh, and strict `action_data` destination validation against verified backend resource types. Updated `AppHeader` and `NotificationsMenu` to remove mock header notification data, preserve header layout, display unread counts (`99+` cap), support individual and bulk read synchronization, render accessible loading/empty/error states, and route "View all notifications" safely to `/communication` when permitted.
- Completed COM-FE-04 notification center and personal notification preferences. Added `features/communication/preferences.{schema,types,api,test}.ts`, `hooks/use-notification-preferences.ts`, `components/notification-visual.ts`, `components/notification-center-view.tsx`, and `components/notification-preferences-view.tsx`. Added `/communication/notifications` and replaced `/settings/communication/preferences` placeholder with the live personal channels/categories form. Enabled explicit self-scoped access for both routes in `RouteAuthorizationGuard` (matching backend `requireSubscription: false` active-membership scope), added header titles in `PageTitle`, routed dropdown `"View all notifications"` directly to `/communication/notifications`, and added a `Notifications` link in `NavUser`.
- Completed COM-FE-05 communication channel settings and availability. Added `features/communication/channel-settings.{schema,types,api,utils,test}.ts`, `hooks/use-channel-settings.ts`, and `components/channel-settings-view.tsx`, and replaced the `/settings/communication/channels` placeholder. Integrates `GET/PATCH /communication/settings` (optimistic concurrency via `expected_version`), `GET /communication/entitlements` (conditionally when `communication.requests.read` is held), and read-only `GET /communication/providers/supported` (when `communication.providers.read`/`manage` is held). Distinctly displays institute enablement, subscription entitlement, effective availability (including `Simulated only` vs live), provider ownership, and contextual links to Providers, Sender identities, Preferences, and Subscription without adding provider credential forms or mock data.
- Completed COM-FE-06 platform-managed and institute-owned provider configuration on `feature/com-fe-06-provider-configuration`. Added `features/communication/providers.{schema,types,api,utils,test}.ts`, `hooks/use-providers.ts`, `components/communication-settings-sub-nav.tsx`, `components/provider-form-dialog.tsx`, `components/provider-credentials-dialog.tsx`, and `components/providers-settings-view.tsx`, and replaced `/settings/communication/providers` placeholder. Integrates managed/institute provider lists, draft creation, non-secret updates, encrypted credential replacement (`PUT /:id/credentials`), validate/simulate-verify, activate/disable, and confirmed channel selection (`POST /select`) with channel/entitlement cache sync and zero plaintext secret exposure.
- Completed COM-FE-07 communication sender identity management on `feature/com-fe-07-sender-identity-management`. Added `features/communication/senders.{schema,types,api,utils,test}.ts`, `hooks/use-senders.ts`, `components/sender-form-dialog.tsx`, and `components/sender-identities-view.tsx`, and replaced `/settings/communication/senders` placeholder. Integrates all 10 institute sender identity endpoints (`available`, list, detail, create, update, simulate-verification, activate, disable, defaults get/put) with channel-specific forms, read-only assigned managed identities, per-`(channel, provider_config_id)` defaults, and readiness/entitlement cache invalidation.
- Completed COM-FE-08 institute communication preferences and recipient consent on `feature/com-fe-08-institute-policies-consent`. Added `features/communication/policies-consent.{schema,types,api,test}.ts`, `hooks/use-policies-consent.ts`, `components/institute-policies-view.tsx`, `components/student-communication-consent-section.tsx`, and `/settings/communication/policies` (keeping `/settings/communication/preferences` dedicated to COM-FE-04 personal preferences). Integrates institute-wide categories, guardian targeting, and quiet hours (`PATCH /communication/settings`), plus student/guardian consent inspection, evidence-backed consent recording, revoke, and opt-out inside a permission-gated `Communication` tab on `StudentProfilePage`.
- Completed COM-FE-09 message template management and provider approval status on `feature/com-fe-09-message-templates`. Added `features/communication/templates.{schema,types,api,utils,test}.ts`, `hooks/use-templates.ts`, `components/template-editor-dialog.tsx`, `components/template-preview-dialog.tsx`, `components/template-approvals-dialog.tsx`, and `components/templates-view.tsx`, and replaced `/communication/templates` placeholder. Integrates all 13 institute template endpoints (variables, list, detail, customize, update draft, create version, preview, activate, archive, restore default, approvals list/create/simulate-outcome) with channel-adapted editors, sandboxed iframe HTML preview, and clear system vs institute ownership rules.
