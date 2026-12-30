# Students API --- Profiles, Guardians & Documents

## Overview

Base URL: `http://localhost:4000/v1`. Resource:
`/institutes/:instituteId/students`. All IDs are UUIDs. Use the existing
authenticated HTTP client and institute context. Profiles are
institute-wide; there is no branch filter or branch field in this
contract. Enrollment, batch and fee data belong to separate modules.

## Authorization

All routes require institute authentication, institute context and
active subscription. Mutations additionally require an active institute.

---

Operation Permission

---

List, detail, export `student.profiles.read` OR
`student.profiles.manage`

Create, update, import `student.profiles.manage`

List documents `student.documents.read` OR
`student.documents.manage`

Register document metadata, `student.documents.manage`
verify/reject

---

Use backend authorization, not hardcoded role names. Tenant isolation
remains server-enforced.

## Endpoints

Paths relative to the resource above.

---

Method Path HTTP Response

---

GET `/` 200 `{ data: { students }, pagination }`

GET `/:studentId` 200 `{ data: { student } }`

GET `/:studentId/overview` 200 `{ data: { student, enrollment_summary, financial_summary, document_summary, enquiries } }`. Summary sections are permission- and feature-scoped; unavailable financial or enquiry data is returned as `null`.

POST `/` 201 `{ data: { student } }`

PATCH `/:studentId` 200 `{ data: { student } }`

POST `/import` 201 `{ data: { created, students } }`

GET `/export` 200 `text/csv`

GET `/:studentId/documents` 200 `{ data: { documents } }`

POST `/:studentId/documents` 201 `{ data: { document } }`

PATCH `/:studentId/documents/:documentId` 200 `{ data: { document } }`

---

No DELETE, binary upload, signed download URL, separate guardian CRUD, or
student account provisioning endpoint is provided on this profile resource.
CRM Student Portal account lifecycle routes are documented below.

## Request types

```ts
type StudentStatus = "active" | "inactive" | "archived"
type Gender = "male" | "female" | "other" | "unspecified"
type VerificationStatus = "pending" | "verified" | "rejected"
interface GuardianInput {
  name: string // trimmed, 1–200
  relationship: string // trimmed, 1–80
  phone?: string | null // max 40
  email?: string | null // valid email
  occupation?: string | null // max 120
  is_primary?: boolean // default false
}
interface EducationInput {
  school_name?: string | null // max 240
  board?: string | null // max 120
  qualification?: string | null // max 120
  passing_year?: number | null // integer 1900–2200
  percentage?: number | null // 0–100
}
interface CreateStudentInput {
  first_name: string // trimmed, 1–200
  last_name?: string | null // max 200
  date_of_birth?: string | null // YYYY-MM-DD
  gender?: Gender | null
  email?: string | null // valid email
  phone?: string | null // max 40
  photo_url?: string | null // max 2048; text validator
  blood_group?: string | null // max 20
  address?: string | null // max 500
  city?: string | null // max 120
  state?: string | null // max 120
  postal_code?: string | null // max 30
  guardian_details?: GuardianInput[] // default [], max 10
  education_details?: EducationInput // default {}
  notification_preferences?: Record<string, boolean> // default {}
  notes?: string | null // max 4000
}
type UpdateStudentInput = Partial<CreateStudentInput> & { status?: StudentStatus }
```

All body objects are strict. At most one primary guardian is allowed.
Only first name is required for creation; do not impose enquiry contact
requirements. PATCH requires at least one field. Do not send generated
codes, auth IDs or branch IDs. Nested guardian and education data are
JSON fields, not separate resources. Preserve existing nested values
when editing. The repository maps omitted and explicit null values to
the same RPC arguments for many fields; verify clearing behavior before
promising it. Do not assume PATCH merges nested objects.

## Response fields

List/detail select the following student fields; mutations return the
profile RPC result. The following is a frontend representation of
selected fields (JSON objects reflect the validated input shapes, not a
separately exported backend DTO).

```ts
interface Student {
  id: string
  institute_id: string
  auth_id: string | null
  student_code: string
  first_name: string
  last_name: string | null
  date_of_birth: string | null
  gender: Gender | null
  email: string | null
  phone: string | null
  photo_url: string | null
  blood_group: string | null
  address: string | null
  city: string | null
  state: string | null
  postal_code: string | null
  guardian_details: GuardianInput[]
  education_details: EducationInput
  notification_preferences: Record<string, boolean>
  notes: string | null
  status: StudentStatus
  created_by: string | null
  created_at: string
  updated_at: string
}
interface StudentListResponse {
  data: { students: Student[] }
  pagination: { total: number; limit: number; offset: number }
}
interface StudentDocument {
  id: string
  institute_id: string
  student_id: string
  file_id: string
  document_type: string
  name: string
  description: string | null
  verification_status: VerificationStatus
  verified_by: string | null
  verified_at: string | null
  uploaded_by: string | null
  created_at: string
  updated_at: string
}
```

## 1. List and detail

GET `/` accepts:

---

Query Validation

---

`search` Optional trimmed text, max 120;
matches code, first/last name,
email or phone case-insensitively

`status` Optional StudentStatus

`email` Optional valid email;
case-insensitive match

`phone` Optional trimmed text max 40; exact
match

`limit` Integer 1--100, default 50

`offset` Nonnegative integer, default 0

---

Filters combine; order is created_at descending then id ascending. No
implicit status exclusion is implemented in the repository. Use
pagination.total rather than page length. GET `/:studentId` returns a
single profile or STUDENT_NOT_FOUND.

## 2. Create and update

POST `/` example:

```json
{
  "first_name": "Aarav",
  "last_name": "Patil",
  "guardian_details": [
    { "name": "Meera Patil", "relationship": "Mother", "phone": "9000000000", "is_primary": true }
  ],
  "education_details": { "school_name": "Example School", "passing_year": 2026 }
}
```

Backend generates STU-XXXXXXXX codes. Strong duplicate detection rejects
active profiles matching normalized name, date of birth and email or
phone. Contact-only matches are not sufficient; shared family contacts
are legitimate. Do not merge profiles automatically.

PATCH `/:studentId` example: `{"status":"archived"}`. Lifecycle uses the
status field; retain historical records. Do not invent dedicated
archive/restore routes or assume unverified transition rules.

## 3. Import

POST `/import` with
`{"rows":[{"first_name":"Aarav"},{"first_name":"Diya"}]}`. Rows use the
create schema; minimum 1, maximum 1000. Success:
`{ data: { created: number, students: Student[] } }`.

This is synchronous JSON, not multipart CSV upload. A client-side CSV
parser may transform rows into the documented shape using existing
capabilities. The service creates rows sequentially; the operation is
not atomic across rows. If a later row fails, earlier rows may already
exist. Refresh the list after failure and do not blindly retry the whole
batch. No per-row error report or import job endpoint exists.

## 4. Export

GET `/export` returns raw `text/csv`, not a JSON envelope. Supports list
filters; controller forces limit 100 and offset 0. Columns:
`student_code,first_name,last_name,email,phone,status`. At most 100
matching records are exported. Do not label this as unlimited/full
export. Use authenticated HTTP with text/blob response handling and a
client-side download filename. Do not expose student PII in logs.

## 5. Documents

GET `/:studentId/documents` returns metadata ordered by created_at
descending, without pagination. POST to the same path registers an
existing private storage reference:

```ts
interface CreateDocumentInput {
  file: {
    storage_provider: string // trimmed 1–80
    storage_key: string // trimmed 1–1024
    original_filename: string // trimmed 1–255
    mime_type: string // trimmed 1–160
    size_bytes: number // nonnegative integer
    checksum?: string | null // max 256
  }
  document_type: string // trimmed 1–80
  name: string // trimmed 1–200
  description?: string | null // max 2000
}
interface VerifyDocumentInput {
  verification_status: "verified" | "rejected"
}
```

PATCH `/:studentId/documents/:documentId` with
`{"verification_status":"verified"}` or `rejected`. The server manages
verification attribution and timestamps. Pending is a response status,
not an accepted verification PATCH value.

The backend stores private file metadata and verification records, not
file bytes. No upload/download adapter is established by these
endpoints. Only register real authorized storage references; never
fabricate storage keys, use public URLs, expose service credentials or
claim binary upload works. If no existing approved storage flow exists,
implement document listing/verification and report metadata registration
as dependent on valid references; test registration with legitimate
local fixtures.

## Errors

Standard `{ error: { code, message } }` envelope and shared
auth/subscription/context handling apply.

HTTP Code

---

400 VALIDATION_ERROR
400 INVALID_GUARDIANS
400 INVALID_REFERENCE
400 STUDENT_OPERATION_FAILED
403 STUDENT_ACCESS_DENIED
404 STUDENT_NOT_FOUND
404 DOCUMENT_NOT_FOUND
409 STUDENT_DUPLICATE_SUSPECTED
409 DUPLICATE_RESOURCE

Student profile creation and activation/reactivation can also return `409 ENTITLEMENT_LIMIT_EXCEEDED` when the institute's active-student quota is full. Subscription/entitlement failures remain distinct 403 errors, and authorized student reads are available in subscription read-only mode; mutations return `403 SUBSCRIPTION_READ_ONLY`. See [subscriptions.md](subscriptions.md) for effective limits and access modes.

## Frontend integration

Reuse existing CRM shell, HTTP client, query infrastructure, permissions
and design system. Scope cache keys to institute; do not attach a branch
filter to student profile queries. Replace mock student data in the
student feature only. Do not fabricate enrollment, batch, fee or
attendance data. Invalidate relevant queries after mutations, including
partial import failure. Keep profile and document permissions
independent. Verify all nine endpoints with local authorized fixtures
and report unsupported storage operations honestly.

## Student ID cards (BE-03)

Base: `/institutes/:instituteId` relative to `/v1`. These are CRM staff routes, not student-facing endpoints. Every route requires institute Bearer authentication, institute context, an active subscription and the matching institute scope. Reads (`GET` and scanner resolution) require `student.profiles.read` or `student.profiles.manage`; mutations require `student.profiles.manage`.

- `POST /student-id-cards/issue` body `{ "cards": [{ "student_id": "<uuid>", "external_identifier": "optional scanner value" }] }`; `cards` is required, 1–100, unique student IDs, all-or-nothing. Omit `external_identifier` to generate a StudentConnect token. Supplied identifier is exact, 1–256 nonblank characters, and cannot be reused (including after revocation).
- `GET /students/:studentId/id-cards` returns `{ data: { cards: [{ card, student, institute }] } }`, newest first. This is both active-card retrieval and card history; no separate history route exists. Active card includes its scanner token; revoked history has `card_token: null`. A student with no cards returns an empty `cards` array.
- `POST /student-id-cards/:cardId/replace` accepts `{}` or `{ "external_identifier": "optional scanner value" }`, returns 201 `{ data: { card: { card, student, institute } } }`; replacement atomically revokes the current active ID and issues a new identifier. Reprint an existing active card using its current token; do not replace just to reprint.
- `POST /student-id-cards/:cardId/revoke` body `{ "reason": "..." }` (trimmed, 1–500 chars); returns 200 `{ data: { card } }`. Revocation is permanent.
- `POST /student-id-cards/resolve` body `{ "card_token": "..." }` (trimmed, 1–256 nonblank chars) returns `{ data: { student: { student_id, student_code, name, photo_url } } }`. Lookup is exact and restricted to active cards and active, non-archived student profiles in this institute. This endpoint is for authenticated scanner integrations, not student sign-in.

The card-ready object includes card source (`studentconnect|external`), status (`active|revoked`), issue/revocation metadata, student name/code/photo, and institute name/logo/contact details. Only `card.card_token` is suitable for barcode/QR encoding. Do not encode permanent student code or UUID. Bulk issuance is capped at 100 and rejects the full request if a student is inactive, already has an active card, or an identifier is already in use. Errors include `CARD_ALREADY_ACTIVE`, `CARD_NOT_ACTIVE`, `CARD_IDENTIFIER_IN_USE`, `STUDENT_NOT_ACTIVE`, `STUDENT_NOT_FOUND`, and `CARD_NOT_FOUND`; common validation/auth/permission failures use the standard error envelope.

Single issuance uses a one-element `cards` array; bulk issuance uses multiple entries in the same endpoint. Successful issuance returns `{ "data": { "cards": [{ "card": { "id":"<uuid>", "card_token":"<scanner-token>", "status":"active" }, "student": { "id":"<uuid>", "name":"Asha Rao", "student_code":"SC-0001", "photo_url":null }, "institute": { "id":"<uuid>", "name":"Example Institute", "logo_url":null } }] } }`. Generated tokens are opaque scanner credentials; don't derive or reconstruct them client-side.

## Student Portal account lifecycle (SP-BE-01/SP-BE-04)

These routes manage Student Portal credentials for an existing student
profile. They do not create a student profile or link identities by email
or phone. Base path (all IDs are UUIDs):

```text
/v1/institutes/:instituteId/students/:studentId
```

| Method | Canonical route | Body |
| --- | --- | --- |
| GET | `/v1/institutes/:instituteId/students/:studentId/access` | None |
| POST | `/v1/institutes/:instituteId/students/:studentId/access/activate` | None |
| POST | `/v1/institutes/:instituteId/students/:studentId/access/activation/regenerate` | None |
| PATCH | `/v1/institutes/:instituteId/students/:studentId/access/restriction` | `{ "restricted": boolean }` |
| POST | `/v1/institutes/:instituteId/students/:studentId/access/recovery` | None |

Every route requires an institute Bearer access token, an active institute
member context for `:instituteId`, an active subscription, and the
`student.profiles.manage` permission. The institute ID in the URL selects
the tenant; the access token must be authorized for that institute. If the
optional `X-Institute-Id` header is sent, it must match the path ID. The
backend resolves the student by both `studentId` and `instituteId`, so a
student UUID from another institute cannot access that record. Use the
currently selected authorized institute context when constructing these
requests. Responses use `{ "data": ... }`; errors use
`{ "error": { "code", "message" } }`.

### Activate a student account

`POST /v1/institutes/:instituteId/students/:studentId/access/activate` —
no request body. The linked student profile must exist in this institute
and be active. Returns `201`. The generated
`login_code` uses the format `SC` followed by 16 uppercase hex
characters.

```json
{
  "data": {
    "account_status": "pending",
    "login_code": "SC7A9E0123456789AB",
    "activation_sent": true
  }
}
```

When the student profile has no email, the response also includes
`activation_token`; deliver it through the approved staff-assisted
channel. When an email exists, the backend attempts to email a link and
does not return the token. `activation_sent` reflects that an email
address was available; delivery failure is logged but does not change
the `201` response. Activation credentials expire after 24 hours.
Successful account creation is atomic with linking the profile.

Student completes setup with `POST /v1/auth/student/activate` using
`{ "token": "...", "password": "..." }`. Password length is 10–128
characters; token length is at least 20 characters. It returns
`200 { "data": { "activated": true } }` and does not log the student in.
That route returns `400 ACTIVATION_INVALID` for an expired, reused, or
unknown credential and `400 VALIDATION_ERROR` for an invalid request.

### Regenerate activation credential

`POST /v1/institutes/:instituteId/students/:studentId/access/activation/regenerate` —
no request body; returns `200`. Only a pending account can be regenerated (returns
`404 STUDENT_NOT_FOUND` if no portal account is linked, or
`409 ACCOUNT_NOT_PENDING` if already active or disabled). This endpoint
does not check the student profile `status`. The old credential is
replaced and a new 24-hour credential is issued.

```json
{
  "data": {
    "sent": true,
    "expires_at": "2026-12-20T12:00:00.000Z"
  }
}
```

When no email exists, the response includes `activation_token` instead
of an email handoff. As with initial activation, `sent` indicates an
email address was available and delivery was attempted. Activation
credential expiry is not returned by the account status route.

### Retrieve account status

`GET /v1/institutes/:instituteId/students/:studentId/access` — no request body; returns `200`.

```json
{
  "data": {
    "id": "<student-profile-uuid>",
    "auth_id": "<student-auth-uuid-or-null>",
    "status": "active",
    "student_auth": {
      "id": "<student-auth-uuid>",
      "login_code": "SC7A9E...",
      "email": "student@example.com",
      "status": "active",
      "email_verified_at": "2026-12-20T12:00:00.000Z",
      "last_login_at": "2026-12-20T12:10:00.000Z"
    }
  }
}
```

`status` is the institute-specific student profile status (`active`,
`inactive`, or `archived`). `student_auth` is `null` when no portal
account is linked; otherwise it represents the global student
authentication identity, whose `status` can be `pending`, `active`, or
`disabled`. The status route requires `student.profiles.manage` (not
`student.profiles.read`). It does not expose password hashes, activation
token hashes, or credential expiry timestamps, and does not reveal
whether the global identity is linked to other institutes.

### Restrict or restore one membership

`PATCH /v1/institutes/:instituteId/students/:studentId/access/restriction`
returns `200`.

```json
{ "restricted": true }
```

`true` sets this institute's student profile status to `inactive`;
`false` restores it to `active` (including from `archived` if called).

```json
{
  "data": {
    "student_id": "<student-profile-uuid>",
    "restricted": true
  }
}
```

This changes only the selected institute membership. It does not disable
the global student authentication identity or the student's membership
in another institute. Subsequent access to this institute's context is
rejected until restored.

### Institute-assisted password recovery

`POST /v1/institutes/:instituteId/students/:studentId/access/recovery` —
no request body; returns `200` with a one-hour, single-use credential and revokes
current student sessions immediately.

```json
{
  "data": {
    "credential": "<single-use-token>",
    "expires_at": "2026-12-20T13:00:00.000Z",
    "single_use": true
  }
}
```

The student submits the credential to `POST /v1/auth/student/reset-password`
with a new `password` (10–128 characters). Recovery checks that the
linked portal account (`student_auth.status`) is `active` (not the
institute profile status), returning `409 ACCOUNT_INACTIVE` for
`pending` or `disabled` accounts and `404 STUDENT_NOT_FOUND` when no
portal account is linked. Recovery is rejected if the global identity
has a verified email (`USE_EMAIL_RECOVERY`), and is blocked for
identities linked to more than one institute
(`SHARED_IDENTITY_RECOVERY_BLOCKED`). Shared identities without a
verified email therefore have no institute-assisted recovery route
today.

### Errors

| Status | Code | Meaning |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Invalid UUID or request body |
| 400 | `INSTITUTE_CONTEXT_REQUIRED` | Missing institute context |
| 400 | `CONFLICTING_INSTITUTE_CONTEXT` | Route `:instituteId` and `X-Institute-Id` header do not match |
| 401 | `UNAUTHENTICATED` | Missing institute Bearer token or authentication context |
| 401 | `INVALID_TOKEN`, `TOKEN_EXPIRED`, `SESSION_INVALID`, `SESSION_REVOKED`, `SESSION_EXPIRED` | Invalid, expired, or revoked institute authentication |
| 403 | `INSTITUTE_ACCESS_DENIED` | No active institute membership or institute access unavailable |
| 403 | `CROSS_TENANT_ACCESS_DENIED` | Institute token is scoped to a different institute |
| 403 | `SUBSCRIPTION_REQUIRED` | Institute has no active subscription for business operations |
| 403 | `PERMISSION_DENIED` | Caller lacks `student.profiles.manage` |
| 404 | `STUDENT_NOT_FOUND` | Student (or linked portal account for regenerate/recovery) is unavailable in the selected institute, or profile is not active on activate |
| 409 | `ACCOUNT_EXISTS` | Student already has a linked portal account |
| 409 | `ACCOUNT_NOT_PENDING` | Activation credential can only be regenerated while pending |
| 409 | `ACCOUNT_INACTIVE` | Recovery requested for a non-active (`pending` or `disabled`) portal account |
| 409 | `USE_EMAIL_RECOVERY` | Verified email recovery is required |
| 409 | `SHARED_IDENTITY_RECOVERY_BLOCKED` | Identity belongs to multiple institutes |
| 500 | `STUDENT_AUTH_FAILURE` | Unexpected account data operation failure |

These routes enforce the institute's active business subscription through
`requireActiveSubscription`; they do not separately require the
`student_portal.enabled` feature entitlement. Student Portal context
access is governed by its own endpoint and entitlement checks.

Shared institute auth/context and validation errors use the common error
envelope. No bulk account lifecycle, public student registration, or
admin-triggered recovery for shared identities is available.
