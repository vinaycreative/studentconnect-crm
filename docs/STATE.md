# Project State

**This is a snapshot of NOW, not project history. Keep it short.**

> `STATE.md` is a navigation snapshot. Validate it against the actual repository before consequential work. It does not override code, approved decisions, or architecture documentation.

## Workflow Status

- **Foundation:** READY (Standard Foundation libraries installed; `lib/env.ts`, `lib/http.ts`, `lib/query-client.ts`, `QueryProvider`, and Sonner `Toaster` configured; existing UI shell preserved)
- **Architecture:** PARTIAL (Frontend foundation ready; centralized backend API/auth/tenancy contracts `[PENDING CLARIFICATION]` before API-backed features)
- **Design System:** READY (`docs/DESIGN.md` updated to `sidebar-08` + `base-nova` + `Geist` + OKLCH tokens; `/` root preview and `/design-system` showcase built; interactive Chrome browser check blocked by missing Chrome remote debugging)
- **Current Task:** FE-08 Academic Materials & Resources — BE-09 materials workspace, targeting, and lifecycle integration
- **Current Phase:** FE-08 implemented on `feature/academic-materials-resources`; authenticated local API verification pending; BE-09 upload/download capabilities are absent
- **Human Approval Required:** NO
- **Blocked:** Live authenticated verification for FE-21 (eligible creation, restricted creation, exhausted quotas, duplicate slug, and post-creation switch) pending local test account credentials

## Foundation

**Status:** Ready

Preserved the existing Next.js 16.5 / React 19.3 / Tailwind CSS v4 / shadcn (`base-nova`) / `next-themes` / `lucide-react` setup and preliminary CRM pages. Added missing Standard Foundation dependencies and plumbing (`lib/env.ts`, `lib/http.ts`, `lib/query-client.ts`, `QueryProvider`, `Toaster`), updated `docs/DESIGN.md`, built `/` root preview with `ThemeModeSwitcher`, and built `/design-system` showcase.

## What's Done / In Progress / Next

| Feature / Stage | Status | Branch | Doc | Note |
| --- | --- | --- | --- | --- |
| Project Understanding (Stage 1) | Completed (Scope) | `feature/crm-dashboard-ui` | `PROJECT.md`, `ARCHITECTURE.md` | `PROJECT.md` populated; backend API/auth specs deferred until feature work |
| Project / Code Setup (Stage 2) | Completed | `feature/crm-dashboard-ui` | `ARCHITECTURE.md`, `CHANGELOG.md` | Missing foundation libs + HTTP/Query/Toast plumbing configured and verified |
| Design System (Stage 3) | Completed (UI/Build Verified) | `feature/crm-dashboard-ui` | `DESIGN.md`, `CHANGELOG.md` | `DESIGN.md` aligned (`sidebar-08`), `/` & `/design-system` built; Chrome DevTools unavailable for live click check |
| Login & Account Activation | In Progress (API-backed auth/password flows) | `feature/auth-login-activation` | `features/auth-login-activation.md` | Auth flows integrated with `docs/api/authentication.md` & `institutes.md` |
| Sidebar Trial Status Banner | Completed (Verified) | `feature/auth-login-activation` | `features/sidebar-trial-banner.md` | `features/subscriptions/` layer + `SidebarTrialBanner` + shared query with `TrialWelcomeModal` |
| Institute Context & Switching (FE-05) | Implemented (Live Multi-Institute E2E Blocked) | `feature/institute-context` | `features/institute-context.md` | Centralized `features/institutes/`, `lib/http.ts` tenant enforcement, subscription cache isolation, real `InstituteSwitcher`; 14 unit tests + build pass |
| Branch Management & API Integration (FE-06) | Implemented (Live Seeded E2E Blocked) | `feature/branch-management` | `features/branch-management.md` | All 8 branch APIs + `me/authorization`, `/branches` route & sidebar nav, pagination/filtering, details/form/lifecycle dialogs; 5 branch + 14 institute unit tests + build pass |
| Centralized Permissions & Authorization | Implemented (Live Fixture E2E Blocked) | `feature/centralized-permissions` | `features/centralized-permissions.md` | Reusable helpers + `useAuthorization`, `RouteAuthorizationGuard`, gated sidebar/QuickCreate/QuickActions/Settings/AddButton, switch cache purge & revalidation, centralized branch perms; 27 unit tests + build pass |
| Roles & Permissions Management (FE-09) | Implemented (Live Seeded E2E Blocked) | `feature/roles-permissions` | `features/roles-permissions.md` | All 7 permissions/roles APIs, `/roles` route & sidebar/Settings nav, grouped catalog & module/individual selection, system & Admin role protection, authorization refetch after mutations; 32 unit tests + build pass |
| Members & Invitations Management (FE-10) | Implemented (Auth & Email E2E Blocked) | `feature/roles-permissions` | `features/members-invitations.md` | All member & invitation APIs + `permissions.md` member role/branch endpoints, `/members` route & sidebar/Settings nav, `/activate` `sc_inv_` inspect/accept (`create_account` & `link_existing_account`) + login token preservation; 38 unit tests + build pass |
| Employees Management (FE-11) | Verified Live (Owner E2E) | `feature/roles-permissions` | `features/employees-management.md` | All 8 employee APIs, `/staff` route & Settings card, reusable `MemberSelector` & `MemberFormFields`, `selectedBranchId` filter, `employees.limit` quota, nullable `professor_profile`, bidirectional member/employee invalidation; 43 unit tests + build + live owner E2E pass |
| Professors Management (FE-12) | Verified Live (Owner E2E) | `feature/professors-management` | `features/professors-management.md` | All 7 professor APIs, `/professors` route, reused `MemberSelector`/`MemberFormFields`/`MemberFormSheet`, server-side filters (`search`, `status`, `is_employee`, `branch_id`, `min_experience_months`), nullable `employee_profile`, 0-month preservation, bidirectional professor/employee/member invalidation; 48 unit tests + build + live owner E2E pass |
| Academic Sessions Management (FE-13) | Verified Live (Owner E2E) | `feature/academic-sessions` | `features/academic-sessions.md` | All 7 academic session APIs, `/sessions` route, institute-wide scope (no global branch filter), server-side search/status/date-range/pagination filters, overlapping sessions, `SESSION_NAME_CONFLICT` field error, backend status display, `academic.enabled` & all-branch mutation enforcement; 53 unit tests + build + live owner E2E pass |
| Subjects Management (FE-14) | Implemented | `feature/subjects-management` | — | All 7 subject APIs, `/subjects` route, institute-wide catalog, reusable `SubjectSelector`; 58 unit tests + build pass |
| Courses Management (FE-15) | Implemented | `feature/subjects-management` | — | All 14 course/branch-pricing/subject APIs, `/courses` route; 63 unit tests + build pass |
| Classrooms Management (FE-16) | Verified Live (Owner E2E) | `feature/classrooms-management` | `features/classrooms.md` | All 7 classroom APIs, `/classrooms` route, branch-scoped auth (`academic.classrooms.*` + `academic.enabled`), selected branch filter, immutable `branch_id` on PATCH, structured amenities & equipment (max 30, case-insensitive unique), lifecycle transitions; 68 unit tests + build + live owner E2E pass |
| Batches Management (FE-17) | Verified Live (Owner E2E) | `feature/batches-management` | `features/batches.md` | All 8 batch APIs, `/batches` route, branch-scoped auth (`academic.batches.*` + `academic.enabled`), server-side search/branch/course/session/status/pagination, immutable `branch_id`/`course_id` on PATCH, branch-filtered active course picker, optional assignable sessions, lifecycle transitions (`activate`/`complete`/`cancel`/`archive`), error mapping; 73 unit tests + build + live owner E2E pass |
| Enquiry Management & Follow-ups (FE-01) | Implemented (Static/Unit/Build Verified; Live E2E Pending) | `feature/enquiry-management` | `features/enquiries.md` | All 7 enquiry/follow-up APIs, `/enquiries` live listing with server-side filters/pagination, create/edit/details, course/branch/member assignment, lifecycle-safe follow-ups; 4 focused unit tests + `tsc` + lint + build pass; backend unavailable for authenticated E2E |
| Additional Institute Creation (FE-21) | Implemented (Live Integration Verified by User) | `feature/additional-institutes` | `features/additional-institutes.md` | `GET /institutes/onboarding/status`, `POST /institutes`, `GET /institutes` refresh (with scoped-JWT fallback), `can_create_additional_institute` + owner `institutes.limit` eligibility, `CreateInstituteSheet` integrated in `InstituteSwitcher`, post-creation switch flow; 83 unit tests + `tsc` + `lint` + `build` pass |
| Student Profiles & Guardian Information (FE-02) | In Progress | `feature/student-profiles` | `features/student-profiles.md` | Replaced the mock `/students` page with institute-scoped profile/document API integration, server-side search/status/pagination, profile forms, guardian/education data, JSON import, CSV export, and document verification; lint, typecheck, and build pass; live API verification and executable test-runner setup remain pending |
| Student ID Card Management & Printing (FE-01, FE-02) | Implemented with documented API gaps | `feature/student-id-cards` | `features/student-id-cards.md` | `/id-cards` uses documented issue/history/replace/revoke routes; live student/card data and Code 128/QR previews work; student paging and cross-page selection; grouped 100-card issuance. Institute-shared format and branch/batch/roll filters lack API contracts; embedded browser does not expose print output |
| Admissions & Course Enrollment (FE-03) | In Progress | `feature/admissions-course-enrollment` | `features/admissions-course-enrollment.md` | Added documented admission create/list/detail integration, atomic shared admission form, enquiry conversion action, `/admissions` list/detail route, and branch/session/course/fee context; verification pending |
| Reception Attendance & Scanner Terminal (FE-03) | Implemented; preserved as standalone scanner page | `feature/reception-attendance` | `features/reception-attendance.md` | Scanner remains at `/attendance`; FE-04 history pages are separate destinations |
| Attendance History, Corrections & Reports (FE-04) | Implemented; daily entry and lecture detail added | `feature/reception-attendance` | `features/attendance-history-reports.md` | Daily create/mark/finalize flow and separate lecture detail route; current roster API omits gender, so true Male/Female grouping awaits user approval for the API field |
| Timetable Management (FE-05) | Implemented; automated checks and live page review pass | `feature/timetable-management` | `features/timetable-management.md` | Weekly/list views, filters and form work in CRM; no recurring schedules or compatible teacher assignment exists in current local data to exercise writes/generation |
| Lecture Management (FE-06) | Implemented; recurrence added | `feature/lecture-management` | `features/lecture-management.md` | Calendar/list filters, one-off and weekly recurring creation, per-day schedule overrides, details, attendance roster, scanner context; recurring live write verification remains pending |
| Academic Holiday Management (FE-07) | Implemented; local CRUD verified, fixture cleanup pending | `feature/academic-holiday-management` | `features/academic-holiday-management.md` | `/holidays` CRUD workspace, branch/scope/date filters, confirmed delete flow, and clickable details in timetable/lecture calendars; create/edit/branch scope/overlap/date filtering/detail verified locally; generation and permanent cleanup not run |
| Academic Materials & Resources (FE-08) | Implemented; local API verification partial | `feature/academic-materials-resources` | `features/academic-materials-resources.md` | Local list/create/edit/detail/archive passed; target attempts were denied for the current account (assignment/permission); 5 contract tests, build, and targeted lint pass; BE-09 file transfer APIs are absent |
| Admission Drafts & Resume (FE-11) | Implemented locally | `dev` | `features/admission-drafts.md` | BE-11 draft API clients, autosave/manual save, drafts tab with filters/resume/discard, restored three-step state, revision-aware completion and price-change confirmation; live verification pending |
| Enquiry Pipeline & Follow-up (FE-12) | Implemented locally | `dev` | `features/enquiries.md` | Existing enquiry module improved with table/pipeline views, `@dnd-kit/core` drag-and-drop stage movement, filtered authoritative stage counts, inline status changes/lost-reason enforcement, follow-up state labels, website-source documentation, and unified admission conversion; live verification pending |
| Student Batch Allocation (FE-04) | Implemented locally | `feature/student-batch-allocation` | `features/student-batch-allocation.md` | Added assignment/transfer and lifecycle API clients, enrollment detail controls, compatible batch selection, batch roster with effective-date filtering and pagination; live assignment verification passed, transfer returned backend `ADMISSION_OPERATION_FAILED` |
| Fee Agreements & Installments (FE-05) | Implemented locally | `feature/fee-agreements-installments` | `features/fee-agreements-installments.md` | Replaced mock Fees page with all three BE-05 read APIs, server-side filters/pagination, agreement detail sheet, backend-authoritative installment and financial fields, and enrollment fee integration; live authenticated verification pending |
| Fee Collections & Receipts (FE-06) | Implemented locally | `feature/fee-collections-receipts` | `features/fee-collections-receipts.md` | Added BE-06 collection API clients, payment/report queries, idempotent collection form, payment history and backend receipt detail presentation; live authenticated mutation verification pending |
| Fee Adjustments & Refunds (FE-07) | Implemented locally | `feature/fee-adjustments-refunds` | `features/fee-adjustments-refunds.md` | Added all seven BE-07 API clients, append-only adjustment/refund history, confirmed-payment refund/void actions, explicit confirmation and idempotent mutation handling; live mutation verification pending |
| Finance Operations (FE-16) | Implemented locally | `codex/fe-16-finance-operations` | `features/finance-operations.md` | Added receptionist-first collection desk and dedicated student fee accounts with balance, installment, batch and paginated payment history views |
| Expense Management (FE-08) | Implemented locally | `feature/expense-management` | `features/expense-management.md` | Added all five BE-08 API clients, expense list/report/detail, approved categories/payment methods, idempotent creation and confirmed void correction workflow; live mutation verification pending |
| CRM UI Shell & Mock Pages | Preliminary Prototype | `feature/crm-dashboard-ui` | None (`features/*`) | Outside setup stages; worked on individually during feature development |

## Current Focus

FE-08 Academic Materials & Resources is implemented on `feature/academic-materials-resources`; local API verification passed for list, draft create/edit/detail/archive. Audience replacement was rejected by BE-09 for the current account (unassigned batch and course permission), leaving publish/unpublish and authorized audience checks pending. The existing BE-09 documentation matches backend `dev` commit `ab6f7e7`. Upload, download, signed URLs, and file resolution are not present, so these cannot be implemented in the CRM without a backend contract. FE-07 implementation is in `dev`; two synthetic local holiday test records from its verification remain pending action-time delete confirmation.

## Next

1. Review the Login, Register & Activation UI.
2. Share backend auth contract (endpoints, password rules, session mechanism) → replace placeholders in `features/auth/api.ts` / `schema.ts`, delete `mock-api.ts`.
3. Build Forgot password and Institute setup screens (currently 404 targets).

## Do NOT Touch / Already Locked

- `docs/WORKFLOW.md`, `docs/AI_RULES.md`, `docs/features/_TEMPLATE.md` (protected workflow files)
- Existing preliminary UI shell in `app/(crm)/*`, `components/layout/*`, `components/shared/*`, `features/*`, `lib/data/*` (worked on individually per feature)

## Blockers

- For API-backed features: Centralized backend API base URL/protocol, authentication/RBAC boundary, and multi-tenant request scoping contract remain `[PENDING CLARIFICATION]` in `docs/ARCHITECTURE.md`.
- Note on verification: Automated headless Chrome DevTools check could not connect (`DevToolsActivePort` missing). TypeScript, ESLint, production build, and HTTP 200 responses on `/`, `/design-system`, and `/dashboard` passed.
