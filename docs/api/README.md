# StudentConnect CRM — API Reference

This directory documents the REST APIs consumed by StudentConnect CRM, a multi-tenant SaaS for coaching institutes. Each institute has its own members, branches and operational data. Accounts may access multiple institutes. Subscriptions belong to the primary owner's account.

The API is responsible for authentication, authorization, validation, business rules and persistence. CRM clients use the REST API, not direct database access.

Academic Operations contracts synchronized against backend examination integration source `feat/be16-examination-attempt-engine` at `08217c2` (BE-11 through BE-20). The local backend `dev` ref was stale at BE-14 during this synchronization; see the relevant examination documents for source and verification limits. Platform-admin-only routes are called out as outside the CRM institute API where relevant.

Website management and public website contracts were initially synchronized against backend `feat/websites` at `963747d87a70a6f4c75c1dfa52ca5774cff3cd4b` (WEB-BE-01 through WEB-BE-12). Those routes are now included in backend `dev` revision `3aae363ebc4bc0ace2a3f831a894cca595a8c265`, which also includes SUB-BE-14 website subscription suspension behavior.

Subscription, entitlement, quota, storage and communication allowance contracts synchronized against backend `dev` at `3aae363ebc4bc0ace2a3f831a894cca595a8c265` (SUB-BE-01 through SUB-BE-16). This covers the CRM-facing eight subscription/catalog reads and the subscription/quota behavior of existing CRM module APIs. Backend feature records are the source for route-specific counting and enforcement details; the public plan catalog is published and verified, while billing and payment APIs remain outside this contract.

## 1. API documentation index

| Document                               | Contents                                                                                                                            | Contract status                                                                            |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| [authentication.md](authentication.md) | Login, token refresh, cookies, current account, logout, account activation and resend activation; request/response types and errors | Detailed                                                                                   |
| [institutes.md](institutes.md)         | Registration, onboarding status, initial setup, institute discovery, switching, institute DTOs and tenant context                   | Detailed for listed operations; authorization, entitlements and branches are overview only |
| [subscriptions.md](subscriptions.md)   | Public plans, owner and institute subscription status, effective entitlements, usage, commercial catalog, lifecycle, quotas and errors | Detailed for eight CRM-facing GET APIs; platform administration is backend-only           |
| [branches.md](branches.md)             | Branch listing, creation, updates, lifecycle and branch context rules                                                              | Detailed                                                                                   |
| [permissions.md](permissions.md)       | Authorization, permission catalog, roles, member roles and branch access                                                           | Detailed                                                                                   |
| [members.md](members.md)               | Member CRUD, lifecycle and invitations                                                                                             | Detailed                                                                                   |
| [employees.md](employees.md)           | Employee CRUD, lifecycle and employment fields                                                                                     | Detailed                                                                                   |
| [professors.md](professors.md)         | Professor CRUD, lifecycle and faculty fields                                                                                       | Detailed                                                                                   |
| [academic-sessions.md](academic-sessions.md) | Academic session CRUD and lifecycle                                                                                           | Detailed                                                                                   |
| [subjects.md](subjects.md)             | Subject CRUD and lifecycle                                                                                                         | Detailed                                                                                   |
| [courses.md](courses.md)               | Course CRUD, branch availability, pricing and subject relationships                                                                 | Detailed                                                                                   |
| [batches.md](batches.md)               | Batch CRUD, branch/course/session relationships and lifecycle                                                                       | Detailed                                                                                   |
| [classrooms.md](classrooms.md)         | Classroom CRUD, branch relationship and lifecycle                                                                                  | Detailed                                                                                   |
| [professor-assignments.md](professor-assignments.md) | Professor expertise and batch teaching assignments                                                    | Detailed                                                                                   |
| [enquiries.md](enquiries.md)         | Enquiry CRUD, course interests, branch-scoped assignment and follow-up lifecycle                         | Detailed for seven FE-01 endpoints; persistence discrepancies documented |
| [timetables-lectures.md](timetables-lectures.md) | Recurring timetables, lecture generation, scheduling and lecture lifecycle | Detailed; BE-01 |
| [holidays.md](holidays.md) | Institute-wide and branch academic holiday configuration | Detailed; BE-02 |
| [attendance.md](attendance.md) | Reception visits, unified lecture scanning, fee decisions, lecture attendance and daily batch attendance | Detailed; BE-04/05/07/08; unified reception-to-academic writes |
| [academic-materials.md](academic-materials.md) | Academic resource metadata, audiences and lifecycle | Detailed; file transfer is not implemented |
| [academic-assignments.md](academic-assignments.md) | Assignments, CRM submission recording, evaluation and summary | Detailed; student portal/file transfer are not implemented |
| [examinations.md](examinations.md) | Examination lifecycle, participating batches, papers, scheduling and eligibility | BE-11 |
| [exam-results.md](exam-results.md) | Result roster, marks, review, grading, publication, correction and history | BE-12 |
| [academic-reporting.md](academic-reporting.md) | Overview, student, batch, course and subject reports | BE-13 |
| [exam-practice-notifications.md](exam-practice-notifications.md) | Student practice discovery/history/review and notifications; CRM question analytics | BE-17; student write-attempt runtime is not implemented |
| [exam-rankings-rewards.md](exam-rankings-rewards.md) | CRM ranking configuration/finalization, leaderboards, rewards and student rank view | BE-18; online official-result integration has a documented gap |
| [student-achievements.md](student-achievements.md) | CRM achievement approvals/publication, student consent, public toppers | BE-19; photo storage and custom domain gaps |
| [websites.md](websites.md) | Website identity, configuration, templates, lifecycle, preview/publication, revocation, SEO and domain management | WEB-BE-01/02/06/07/10/11; source branch and commit recorded above |
| [website-content-profiles.md](website-content-profiles.md) | Public course, faculty and branch profile management | WEB-BE-03 |
| [website-media.md](website-media.md) | Website asset management, upload, preview and public media delivery | WEB-BE-04 |
| [website-achievements-testimonials.md](website-achievements-testimonials.md) | Eligible achievements, testimonials, consent and marketing configuration | WEB-BE-05 |
| [public-websites.md](public-websites.md) | Hostname resolution and anonymous published website, catalogue, media, sitemap and enquiry APIs | WEB-BE-07/08/09/10; separate public contract |
| [communication-overview.md](communication-overview.md) | CRM communication API map, auth/entitlement rules, simulation limits and known backend gates | COM-BE-01–37 source synchronized; COM-BE-38 report absent; external release NOT READY |
| [communication-refinement-handoff.md](communication-refinement-handoff.md) | Verified COM-BE-26–37 defaults, automatic notifications/reminders, contextual request delta, frontend impact and release blockers | Source inspected; COM-BE-38 final report absent; external delivery remains blocked |
| [crm-notifications.md](crm-notifications.md) | Member-scoped CRM notification inbox, unread count and read-state endpoints | Detailed; COM-BE-03 |
| [announcements.md](announcements.md) | Announcement audience preview and lifecycle | Detailed; COM-BE-05/10 |
| [communication-requests.md](communication-requests.md) | Preview, cost estimate, individual/bulk communication requests and recipient history | Detailed; COM-BE-09/10 |
| [communication-scheduling.md](communication-scheduling.md) | Scheduled requests, announcement execution and reminder framework | Detailed; scheduling runtime is disabled by default |
| [communication-settings-consent.md](communication-settings-consent.md) | Institute settings, event/reminder policies, member preferences and staff consent | Detailed for institute routes; eligibility fails closed for external delivery |
| [communication-providers.md](communication-providers.md) | Managed-provider selection and institute-owned provider configuration | Detailed institute routes; real dispatch disabled |
| [communication-senders.md](communication-senders.md) | Available sender identities, defaults and simulated verification | Detailed institute routes; remote verification unavailable |
| [communication-templates.md](communication-templates.md) | Institute template customization, versions, previews and approval records | Detailed institute routes; remote approval sync unavailable |
| [communication-deliveries.md](communication-deliveries.md) | Masked delivery history, attempts, retry, cancel and reconciliation requests | Detailed; external dispatch and accounting reservation wiring incomplete |
| [communication-pricing.md](communication-pricing.md) | Institute channel entitlements, prices and estimate dependencies | Detailed read contracts |
| [communication-accounting.md](communication-accounting.md) | Allowance usage, credit balance, ledger and accounting semantics | Detailed reads; COM-BE-17 reservation wiring incomplete |
| [communication-credit-purchases.md](communication-credit-purchases.md) | Razorpay order, checkout verification and purchase history | Detailed; test/live payment operations remain deployment-gated |
| [communication-email.md](communication-email.md), [communication-sms.md](communication-sms.md), [communication-whatsapp.md](communication-whatsapp.md) | Channel adapter, provider and simulation constraints | Provider behavior reference; not frontend provider API contracts |

### Documented endpoints

Paths are relative to the API base URL (`/v1`).

| Method | Endpoint                         | Authentication                           | Success |
| ------ | -------------------------------- | ---------------------------------------- | ------- |
| POST   | `/auth/institute/login`          | Public                                   | 200     |
| POST   | `/auth/institute/refresh`        | Refresh cookie or token                  | 200     |
| GET    | `/auth/institute/me`             | Bearer                                   | 200     |
| POST   | `/auth/institute/logout`         | Bearer                                   | 204     |
| POST   | `/institutes/activate`           | Activation token in body                 | 200     |
| POST   | `/institutes/resend-activation`  | Public                                   | 200     |
| POST   | `/institutes/register`           | Public                                   | 201     |
| GET    | `/institutes/onboarding/status`  | Bearer                                   | 200     |
| POST   | `/institutes/:instituteId/setup` | Bearer, institute context, primary owner | 200     |
| GET    | `/institutes`                    | Bearer                                   | 200     |
| POST   | `/auth/institute/switch`         | Bearer                                   | 200     |
| GET    | `/subscriptions/current`         | Bearer, primary owner                   | 200     |
| GET    | `/subscriptions/history`         | Bearer, primary owner                   | 200     |
| GET    | `/subscriptions/entitlements`    | Bearer, primary owner                   | 200     |
| GET    | `/subscriptions/usage`            | Bearer, primary owner                   | 200     |
| GET    | `/institutes/:instituteId/entitlements` | Institute member context; usage values permission-filtered | 200 |
| GET    | `/institutes/:instituteId/usage`   | Institute context plus an allowed institute usage permission | 200 |
| GET    | `/plans` | Public | 200 |
| GET    | `/plans/:planCode` | Public | 200 |
| GET    | `/institutes/:instituteId/enquiries` | Bearer, subscription, enquiry read/manage | 200 |
| GET    | `/institutes/:instituteId/enquiries/:enquiryId` | Bearer, subscription, enquiry read/manage | 200 |
| POST   | `/institutes/:instituteId/enquiries` | Bearer, subscription, enquiry manage | 201 |
| PATCH  | `/institutes/:instituteId/enquiries/:enquiryId` | Bearer, subscription, enquiry manage | 200 |
| GET    | `/institutes/:instituteId/enquiries/:enquiryId/followups` | Bearer, subscription, enquiry read/manage | 200 |
| POST   | `/institutes/:instituteId/enquiries/:enquiryId/followups` | Bearer, subscription, enquiry manage | 201 |
| PATCH  | `/institutes/:instituteId/enquiries/:enquiryId/followups/:followupId` | Bearer, subscription, enquiry manage | 200 |

Website routes are documented in grouped form in the linked module documents: 42 authenticated management handlers under `/institutes/:instituteId/website` (identity, configuration, profiles, assets, achievements/testimonials, preview/publication/revocation and domains); and 8 public handlers under `/public/websites` (hostname resolve, shell, sitemap, page, course list/detail, asset delivery and enquiry submission). This is 50 implemented website API handlers total. The public paths do not use institute-authenticated CRM context.

## 2. Module availability

Backend availability and documentation coverage are separate. An available module without a detailed contract is not yet fully documented for frontend integration.

| Module                                               | API status | Documentation                                                          |
| ---------------------------------------------------- | ---------- | ---------------------------------------------------------------------- |
| Authentication                                       | Available  | [authentication.md](authentication.md) — listed endpoints              |
| Registration and activation                          | Available  | [institutes.md](institutes.md), [authentication.md](authentication.md) |
| Onboarding and institute switching                   | Available  | [institutes.md](institutes.md)                                         |
| Institute profile and additional institute creation  | Available  | Detailed contract pending                                              |
| Branch management                                    | Available  | [branches.md](branches.md)                                             |
| Roles and permissions                                | Available  | [permissions.md](permissions.md)                                       |
| Members and invitations                              | Available  | [members.md](members.md)                                               |
| Employees and professors                             | Available  | [employees.md](employees.md), [professors.md](professors.md)           |
| Subscription plans and entitlements                  | Available  | [subscriptions.md](subscriptions.md) — owner read APIs; plan administration is backend-only |
| Academic sessions, courses and subjects              | Available  | [academic-sessions.md](academic-sessions.md), [courses.md](courses.md), [subjects.md](subjects.md) |
| Batches and classrooms                               | Available  | [batches.md](batches.md), [classrooms.md](classrooms.md)               |
| Professor teaching assignments                       | Available  | [professor-assignments.md](professor-assignments.md)                   |
| Student enquiries, admissions and student management | Enquiries available | [enquiries.md](enquiries.md) — FE-01; admissions/student profiles remain separate |
| Student finance                                      | Pending    | Not available                                                          |
| Timetables, lectures and academic holidays            | Available  | [timetables-lectures.md](timetables-lectures.md), [holidays.md](holidays.md) — BE-01/02 |
| Reception, lecture and daily attendance               | Available  | [attendance.md](attendance.md) — BE-04/05/07/08; reception scans can record selected lecture and daily marks atomically |
| Student ID cards                                       | Available  | [students.md](students.md) — BE-03; CRM staff only |
| Student Portal account lifecycle                      | Available  | [students.md](students.md) — activation, status, membership access and recovery |
| Academic materials and assignments                     | Available  | [academic-materials.md](academic-materials.md), [academic-assignments.md](academic-assignments.md) — BE-09/10; no binary transfer/student auth |
| Examinations, online configuration and question bank | CRM APIs documented; online student runtime incomplete | [examinations.md](examinations.md) — offline lifecycle, online config, question create/list/link/publish; no online attempt write lifecycle |
| Results and grading | Offline/official results documented; online attempt reconciliation unavailable | [exam-results.md](exam-results.md) — privileged CRM routes |
| Practice tests and notifications | Student read APIs documented; attempt writes and scheduled reminders unavailable | [exam-practice-notifications.md](exam-practice-notifications.md) |
| Rankings, leaderboards and rewards | CRM and student read APIs documented; online result integration unavailable | [exam-rankings-rewards.md](exam-rankings-rewards.md) |
| Student achievements and public toppers | APIs documented with photo/custom-domain limitations | [student-achievements.md](student-achievements.md) |
| Institute website management and public website APIs | Available | [websites.md](websites.md), [website-content-profiles.md](website-content-profiles.md), [website-media.md](website-media.md), [website-achievements-testimonials.md](website-achievements-testimonials.md), [public-websites.md](public-websites.md) — 42 authenticated management and 8 public handlers |
| Academic reporting | Offline published examination results documented; practice/online attempt metrics unavailable | [academic-reporting.md](academic-reporting.md) — BE-13 |
| CRM communication | API contracts available; backend acceptance NOT READY; external delivery disabled | [communication-overview.md](communication-overview.md) and linked COM-BE API references |
| Live SaaS payments and external email delivery       | Pending    | Not available                                                          |

Availability reflects the current CRM API handoff, not production deployment certification. Do not infer undocumented request or response schemas from endpoint names.

## 3. API base URL and connectivity

Frontend environment variable:

```dotenv
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/v1
NEXT_PUBLIC_WEBSITE_PREVIEW_ORIGIN=http://localhost:3002
```

Local CRM origin: `http://localhost:3001`. Backend must include this actual origin in `CORS_ORIGINS`. `NEXT_PUBLIC_WEBSITE_PREVIEW_ORIGIN` must match the exact `preview_origin` returned by the backend; deployed CRM and website origins must use HTTPS. The website build must separately allow the CRM origin through `CRM_PREVIEW_ALLOWED_ORIGINS` for iframe embedding. CORS supports credential-enabled API requests when origins are configured.

All paths in these documents are relative to the API base URL (which already includes `/v1`). The health endpoint is an exception:

```http
GET http://localhost:4000/health
```

Expected response: HTTP 200, `{"data":{"status":"ok"}}`.

If the backend is running on a teammate's computer, frontend `localhost` is not that computer. Use the reachable API address and configure CORS for the actual frontend origin. Do not expose the database or its credentials. Browser refresh cookies also require compatible deployment origins; see [authentication.md](authentication.md).

## 4. Common request conventions

```http
Content-Type: application/json
Authorization: Bearer ACCESS_TOKEN
X-Institute-Id: INSTITUTE_UUID
```

Use `Content-Type` for JSON bodies. Include the bearer header only for authenticated calls. Institute context header is optional for institute-scoped routes and must match the route and scoped JWT. Do not attach stale institute context to unrelated authentication or discovery requests.

Use `credentials: "include"` with browser requests so the backend can set and receive HttpOnly refresh cookies. Never expose Supabase service-role keys, database passwords or JWT signing secrets in the frontend.

## 5. Common response contracts

```typescript
interface ApiResponse<T> {
  data: T
}

interface Pagination {
  total: number
  limit: number
  offset: number
}

interface PaginatedResponse<T> {
  data: T
  pagination: Pagination
}

interface ApiErrorResponse {
  error: {
    code: string
    message: string
  }
}
```

Success example:

```json
{ "data": { "sent": true } }
```

Paginated example:

```json
{
  "data": { "institutes": [] },
  "pagination": { "total": 0, "limit": 50, "offset": 0 }
}
```

Collection keys vary by resource. Some collections are not paginated. Use limit/offset, not page number. A page beyond the available results can be empty while `total` remains nonzero. Do not calculate total from the current page length.

Error example:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Invalid request data" } }
```

| HTTP status | Meaning                                                                              |
| ----------- | ------------------------------------------------------------------------------------ |
| 200         | Success                                                                              |
| 201         | Created                                                                              |
| 204         | Success, no body; do not parse as JSON                                               |
| 400         | Invalid request / validation error                                                   |
| 401         | Missing, invalid, expired or revoked authentication; may also be invalid credentials |
| 403         | Permission, account, tenant or entitlement restriction                               |
| 404         | Resource not found                                                                   |
| 409         | Conflict or lifecycle restriction                                                    |
| 429         | Rate limit or cooldown                                                               |
| 500         | Internal server error                                                                |

Use `error.code` for programmatic decisions, not message text. Validation errors currently have a generic message, not a guaranteed field-by-field error map. Handle network failures and non-JSON infrastructure responses independently. Backend emits `X-Request-ID` for diagnostics; do not assume cross-origin JavaScript can read it unless the deployment exposes that header.

## 6. Authentication and institute context

Institute CRM bearer tokens are distinct from platform administrator and student authentication tokens. Login and refresh return access tokens; refresh tokens rotate and are also delivered using an HttpOnly cookie. See [authentication.md](authentication.md) for token lifetime, cookie attributes and error handling.

Institute-specific routes use the institute UUID. Route ID, optional `X-Institute-Id` header and scoped access token must agree. See [institutes.md](institutes.md) for switching and tenant context. Authorization and subscription restrictions are enforced by the API.

## 7. Development scenarios

Development accounts are available for setup-pending, active unsubscribed and active academic-enabled institutes. Obtain credentials securely from the API provider. Do not store credentials in this documentation or commit them. External communication dispatch and payment processing are disabled unless backend test-mode/runtime gates are explicitly provisioned. CRM communication API coverage and known blockers are summarized in [communication-overview.md](communication-overview.md).
