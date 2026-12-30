# Enquiries & Follow-ups API

## Overview

Milestone 02 — BE-01 (STU-28). Enquiries track prospective students, course interests, counselor assignments and follow-up history. Admission conversion belongs to FE-03.

Base URL: `http://localhost:4000/v1` (configured through `NEXT_PUBLIC_API_BASE_URL`).

Resources: `/institutes/:instituteId/enquiries` for CRM operations, `/public/websites/:slug/enquiries` for current website submissions, and the retained `/public/institutes/:instituteSlug/enquiries` legacy public endpoint. All IDs are UUIDs. Use the existing `lib/http.ts`, institute-scoped bearer token and credential handling described in `authentication.md` for CRM operations. If supplied, `X-Institute-Id` must match the route and scoped token.

## Authentication, subscription and authorization

All routes require an institute-scoped bearer token, matching institute context, an active business-operation subscription, and branch-access middleware. Reads are available in an authenticated institute context; create/update operations additionally require the institute status to be `active`. The route middleware does not require an explicit branch identifier (`required: false`), so omitting `branch_id` is not a request to bypass branch visibility.

| Operation | Required permission |
| --- | --- |
| List enquiries, get an enquiry, list follow-ups | `student.enquiries.read` or `student.enquiries.manage` |
| Create/update enquiries, create/update follow-ups | `student.enquiries.manage` |

Owners bypass the permission-key check through the shared RBAC middleware. Non-owners need the listed effective institute permission. The predefined backend roles grant read access to read roles and manage access to administrators, receptionists and counselors; effective roles remain authoritative.

### Branch restrictions

- The route uses `requireBranchAccess({ required: false, bodyField: "branch_id" })` for every endpoint. An explicit branch may come from `branch_id` in the body, the `branch_id` query parameter, `X-Branch-Id`, or a route parameter; conflicting values fail with `CONFLICTING_BRANCH_CONTEXT`.
- An explicit branch must be a UUID, visible to the member, and active. Owners/all-branch members receive `BRANCH_NOT_FOUND` for an unknown branch; selected-branch members receive `BRANCH_ACCESS_DENIED` for a branch outside their access. Inactive explicit branches return `BRANCH_INACTIVE`.
- Listing without a branch filter still returns only rows visible through PostgreSQL RLS. The selected-branch filter is not an authorization mechanism.
- Create and follow-up mutations authorize against the enquiry branch (or the requested new branch for enquiry updates); members with selected-branch access can operate only within that scope. The database helper also permits institute-wide/no-branch enquiries where the stored branch is `null`.
- Enquiry reads/list-follow-ups can be reached without an explicit branch, but invisible rows are filtered or reported as not found by the backend.

## Endpoints

Paths below are relative to `/institutes/:instituteId/enquiries`.

| Method | Path                                | Success | Response             |
| ------ | ----------------------------------- | ------- | -------------------- |
| GET    | `/`                                 | 200     | EnquiryListResponse  |
| GET    | `/:enquiryId`                       | 200     | EnquiryResponse      |
| POST   | `/`                                 | 201     | EnquiryResponse      |
| PATCH  | `/:enquiryId`                       | 200     | EnquiryResponse      |
| GET    | `/:enquiryId/followups`             | 200     | FollowupListResponse |
| POST   | `/:enquiryId/followups`             | 201     | FollowupResponse     |
| PATCH  | `/:enquiryId/followups/:followupId` | 200     | FollowupResponse     |

No DELETE, separate interaction-history, global follow-up listing or dedicated conversion endpoint exists in this module.

## Response types

```ts
export type EnquiryStatus = "new" | "contacted" | "interested" | "follow_up" | "converted" | "lost"
export type EnquirySource = "walk_in" | "website" | "phone" | "referral" | "social_media" | "other"
export type FollowupStatus = "pending" | "completed" | "cancelled"
export type InteractionType = "call" | "meeting" | "email" | "message" | "note" | "other"

export interface StudentEnquiry {
  id: string
  institute_id: string
  branch_id: string | null
  student_id: string | null
  enquiry_code: string
  student_name: string
  email: string | null
  phone: string | null
  guardian_name: string | null
  guardian_phone: string | null
  source: EnquirySource
  source_details: Record<string, unknown>
  website_attribution: Record<string, unknown> | null
  assigned_member_id: string | null
  message: string | null
  status: EnquiryStatus
  lost_reason: string | null
  converted_at: string | null
  created_by: string | null
  created_at: string
  updated_at: string
  course_ids: string[]
}

export interface StudentEnquiryFollowup {
  id: string
  institute_id: string
  enquiry_id: string
  member_id: string
  interaction_type: InteractionType
  notes: string | null
  outcome: string | null
  followup_at: string | null
  completed_at: string | null
  status: FollowupStatus
  created_at: string
  updated_at: string
}

export interface EnquiryListResponse {
  data: { enquiries: StudentEnquiry[] }
  pagination: { total: number; limit: number; offset: number }
}
export interface EnquiryResponse {
  data: { enquiry: StudentEnquiry }
}
export interface FollowupListResponse {
  data: { followups: StudentEnquiryFollowup[] }
}
export interface FollowupResponse {
  data: { followup: StudentEnquiryFollowup }
}
```

Course interests are UUIDs, not embedded course objects. `website_attribution` is null for non-website enquiries and contains the accepted website hostname, landing path, referrer and UTM attribution fields for website-originated records. The current allowlist is `hostname`, `landing_path`, `referrer`, `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, and `utm_term`; any field can be null. Consent timestamps and policy reference are not returned. Member and branch names are not hydrated. Resolve labels using existing authorized APIs. `created_by` is the current institute member for created enquiries; it is nullable in the response type for existing data.

## 1. List enquiries

`GET /institutes/:instituteId/enquiries`

| Query parameter      | Type          | Default / validation                      |
| -------------------- | ------------- | ----------------------------------------- |
| `search`             | string        | Optional; trimmed, max 120; empty ignored |
| `status`             | EnquiryStatus | Optional                                  |
| `branch_id`          | UUID          | Optional                                  |
| `assigned_member_id` | UUID          | Optional                                  |
| `source`             | EnquirySource | Optional                                  |
| `limit`              | integer       | 50; 1–100                                 |
| `offset`             | integer       | 0; nonnegative                            |

Search is sent to the database as case-insensitive `ILIKE` matching against student name, email, phone and enquiry code. Filters combine. Results are ordered by `created_at` descending, then `id` ascending. Pagination total is the filtered count, not page length. The response contains only rows visible to the caller's RLS/branch scope.

Example: `GET /institutes/:instituteId/enquiries?status=new&limit=20&offset=0`.

Empty response: `{ "data": { "enquiries": [] }, "pagination": { "total": 0, "limit": 20, "offset": 0 } }`.

## 2. Get enquiry

`GET /institutes/:instituteId/enquiries/:enquiryId`

Returns 200 `EnquiryResponse`. Missing or invisible records return `ENQUIRY_NOT_FOUND` (404), subject to middleware authorization.

## 3. Create enquiry

`POST /institutes/:instituteId/enquiries`

```ts
export interface CreateEnquiryInput {
  student_name: string
  email?: string | null
  phone?: string | null
  guardian_name?: string | null
  guardian_phone?: string | null
  source?: EnquirySource
  source_details?: Record<string, unknown>
  branch_id?: string | null
  assigned_member_id?: string | null
  message?: string | null
  course_ids?: string[]
}
```

| Field                             | Validation / default                                   |
| --------------------------------- | ------------------------------------------------------ |
| `student_name`                    | Trimmed, 1–200 characters                              |
| `email`                           | Trimmed, max 320; schema does not enforce email format |
| `phone`, `guardian_phone`         | Trimmed, max 40                                        |
| `guardian_name`                   | Trimmed, max 200                                       |
| `message`                         | Trimmed, max 4000                                      |
| `source`                          | Defaults to `other`                                    |
| `source_details`                  | Object with string keys; defaults to `{}`              |
| `branch_id`, `assigned_member_id` | Optional nullable UUIDs                                |
| `course_ids`                      | Unique UUIDs, max 50; defaults to `[]`                 |

At least one nonblank email, phone or guardian phone is required. Unknown body fields are rejected. The backend generates the enquiry code and attaches course interests atomically. References must belong to the institute and satisfy authorization; assigned members must be active.

The nullable text schemas have no minimum length: blank strings are accepted after trimming, and the RPC persists them as `null`. The contact-method refinement still rejects a create request when all three contact values are blank or null.

Example:

```json
{
  "student_name": "Example Student",
  "phone": "9000000000",
  "source": "walk_in",
  "course_ids": []
}
```

Returns 201 `EnquiryResponse`.

## 4. Update enquiry

`PATCH /institutes/:instituteId/enquiries/:enquiryId`

```ts
export interface UpdateEnquiryInput {
  student_name?: string
  email?: string | null
  phone?: string | null
  guardian_name?: string | null
  guardian_phone?: string | null
  source?: EnquirySource
  source_details?: Record<string, unknown>
  branch_id?: string
  assigned_member_id?: string
  message?: string | null
  status?: EnquiryStatus
  lost_reason?: string | null
  course_ids?: string[]
}
```

At least one field is required; unknown fields are rejected. Same text limits as creation; `lost_reason` is trimmed, max 2000. Branch and assignee IDs are not nullable in the PATCH validator. Course IDs must be unique, max 50. The validator accepts `status: "converted"`, but the persistence RPC rejects that transition with `CONVERSION_OUT_OF_SCOPE` (409); admissions/BE-03 performs conversion. Lost enquiries require a nonblank loss reason at the database constraint. Persisted contact and lifecycle constraints remain authoritative.

```json
{ "status": "lost", "lost_reason": "Student chose another institute" }
```

Returns 200 `EnquiryResponse` when the RPC succeeds. Do not use this operation to create admissions or convert an enquiry.

**Persistence discrepancy — null semantics:** the repository maps both omitted and explicit `null` values to null RPC parameters. The enquiry RPC uses `coalesce`/`CASE` semantics, so omitted values remain unchanged and explicit null generally does not clear an existing nullable value. `branch_id` and `assigned_member_id` also cannot be cleared through this contract. Do not expose clear-field actions until the backend behavior is corrected and verified. If an update would violate the stored contact or lost-reason checks, PostgreSQL returns `INVALID_ENQUIRY_STATE` (400).

## 5. List follow-ups

`GET /institutes/:instituteId/enquiries/:enquiryId/followups`

Returns 200 `FollowupListResponse`, ordered by `created_at` descending. Includes historical interactions and scheduled activities. No pagination or documented query filters. Upcoming work is derived from pending records; do not infer institute-wide totals from a single enquiry or page.

## 6. Create follow-up / interaction

`POST /institutes/:instituteId/enquiries/:enquiryId/followups`

```ts
export interface CreateFollowupInput {
  member_id: string
  interaction_type: InteractionType
  notes?: string | null
  outcome?: string | null
  followup_at?: string | null
  completed_at?: string | null
  status?: FollowupStatus
}
```

| Field                         | Validation / default                    |
| ----------------------------- | --------------------------------------- |
| `member_id`                   | Required UUID; active institute member  |
| `interaction_type`            | Required enum                           |
| `notes`                       | Trimmed, max 4000                       |
| `outcome`                     | Trimmed, max 2000                       |
| `followup_at`, `completed_at` | ISO 8601 datetime with offset; nullable |
| `status`                      | Defaults to `pending`                   |

The Zod validator accepts nullable/missing scheduling timestamps, but PostgreSQL enforces the actual lifecycle invariants: pending records require `followup_at`; completed records require `completed_at`. Violations surface as `INVALID_ENQUIRY_STATE` (400). Unknown fields are rejected. Use this endpoint for both interaction history and scheduled follow-ups.

```json
{
  "member_id": "11111111-1111-4111-8111-111111111111",
  "interaction_type": "call",
  "notes": "Discuss course options",
  "followup_at": "2027-01-12T10:00:00+05:30",
  "status": "pending"
}
```

Example UUID must be replaced with an actual authorized member ID. Returns 201 `FollowupResponse`.

## 7. Update follow-up

`PATCH /institutes/:instituteId/enquiries/:enquiryId/followups/:followupId`

```ts
export type UpdateFollowupInput = Partial<CreateFollowupInput>
```

At least one field required; same field validation as creation. Unknown fields rejected. Use to revise, complete or cancel follow-ups. Preserve historical records. The database enforces pending/completed timestamp requirements, while the validator alone does not.

```json
{
  "status": "completed",
  "completed_at": "2027-01-12T10:15:00+05:30",
  "outcome": "Course options discussed"
}
```

Returns 200 `FollowupResponse`.

**Known persistence discrepancies:** `member_id` is accepted by the PATCH validator but is not forwarded by `updateFollowup` to the RPC, so follow-up reassignment is not functional. The RPC also uses `coalesce`/`CASE` for nullable fields, so explicit null cannot reliably clear `notes`, `outcome`, `followup_at` or `completed_at`. Do not expose reassignment or clear-field actions until backend behavior is corrected and verified.

## Errors

Standard envelope: `{ "error": { "code": "...", "message": "..." } }`. Use error codes, not message text, for programmatic handling.

| HTTP | Code                       | Meaning                                   |
| ---- | -------------------------- | ----------------------------------------- |
| 400  | `VALIDATION_ERROR`         | Invalid request data                      |
| 400  | `CONFLICTING_INSTITUTE_CONTEXT` | Route/header institute IDs differ     |
| 400  | `INSTITUTE_CONTEXT_REQUIRED` | Institute context is missing             |
| 400  | `CONFLICTING_BRANCH_CONTEXT` | Branch identifiers disagree             |
| 400  | `INVALID_MEMBER`           | Invalid/inactive member                   |
| 400  | `INVALID_COURSE`           | Invalid course reference                  |
| 400  | `INVALID_ENQUIRY_STATE`    | Database check rejected contact, loss-reason, status or follow-up lifecycle state |
| 400  | `INVALID_REFERENCE`        | Invalid tenant-contained reference        |
| 400  | `ENQUIRY_OPERATION_FAILED` | Operation failed                          |
| 401  | `UNAUTHENTICATED`          | Missing or invalid institute authentication |
| 403  | `BRANCH_ACCESS_DENIED`     | Branch access denied                      |
| 403  | `BRANCH_INACTIVE`           | Explicit branch is not active             |
| 403  | `CROSS_TENANT_ACCESS_DENIED` | Token is scoped to another institute    |
| 403  | `PERMISSION_DENIED`         | Required enquiry permission is missing   |
| 403  | `SUBSCRIPTION_REQUIRED`     | Active business-operation subscription is required |
| 403  | `SUBSCRIPTION_READ_ONLY`   | Subscription ended; enquiry mutation is restricted |
| 403  | `ENTITLEMENT_DISABLED`     | `enquiries.limit` is disabled or unavailable       |
| 403  | `ENTITLEMENT_LIMIT_EXCEEDED` | Open enquiry quota is exhausted                  |
| 404  | `BRANCH_NOT_FOUND`          | Explicit branch is not in the institute |
| 404  | `ENQUIRY_NOT_FOUND`        | Enquiry not found or invisible            |
| 404  | `FOLLOWUP_NOT_FOUND`       | Follow-up not found for enquiry           |
| 409  | `CONVERSION_OUT_OF_SCOPE`  | Enquiry conversion belongs to admissions/BE-03 |
| 409  | `DUPLICATE_RESOURCE`       | Unique-resource conflict                  |
| 500  | `ENQUIRY_OPERATION_FAILED` | Create operation could not return enquiry |

Standard authentication, institute context, subscription and permission errors also apply. Reuse existing shared error handling. Validation errors do not guarantee field-level error details.

## Frontend integration rules

- Replace mock-driven data in `app/(crm)/enquiries/page.tsx` and `features/enquiries/enquiry-columns.tsx`; inspect consumers of `lib/data/enquiries.ts` before removing it.
- Use API field names and enums; map display labels separately. Mock `name`, `course`, `date` and title-cased statuses are not API fields.
- Reuse existing HTTP client, query infrastructure, tenant-aware cache keys, authorization, branch context, course/member selectors and design system.
- Implement server-side filtering and pagination. Do not derive institute-wide status counts from one page of results.
- Invalidate relevant enquiry and follow-up queries after successful mutations. Keep the backend authoritative.
- Handle loading, empty, error, validation and permission states. Do not add unsupported delete, conversion or follow-up reassignment actions.
- Keep admission conversion outside FE-01.

## Verification limits

The CRM enquiry and follow-up contract above is based on backend `dev` routes, schemas, controllers, types, service, repository, migration/RPC definitions, focused unit tests and BE-01 documentation reviewed on 2026-12-11. Website public-intake and attribution extensions are synchronized separately from backend `feat/websites` at `963747d87a70a6f4c75c1dfa52ca5774cff3cd4b`; see [public-websites.md](public-websites.md). No new live authenticated requests were executed during this handoff. The validator/RPC discrepancies and database-enforced lifecycle behavior above are documented from source inspection; hosted deployment remains unconfirmed.

## Website enquiry submission

The current public website endpoint is `POST /v1/public/websites/:slug/enquiries`; the backend also retains `POST /v1/public/institutes/:instituteSlug/enquiries` for the earlier institute-slug integration. Both are unauthenticated. The website route resolves the published website and institute, checks current public availability and website entitlement, validates configured contact consent/privacy acknowledgement and submitted course/branch references, then creates a normal CRM enquiry with website attribution (including supported UTM values). The exact current request schema, limits, idempotency and error behavior are in [public-websites.md](public-websites.md). The legacy route remains separately documented there. Successful submissions do not create students or admissions.

Website-created records appear in the existing enquiry list/detail, pipeline, assignment, status, follow-up, and FE-10/FE-11 admission-conversion flows. The CRM does not duplicate the anonymous endpoint or create a parallel enquiry record type.
