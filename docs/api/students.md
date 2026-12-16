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

No DELETE, binary upload, signed download URL, separate guardian CRUD or
student account provisioning endpoint is provided here.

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

## Frontend integration

Reuse existing CRM shell, HTTP client, query infrastructure, permissions
and design system. Scope cache keys to institute; do not attach a branch
filter to student profile queries. Replace mock student data in the
student feature only. Do not fabricate enrollment, batch, fee or
attendance data. Invalidate relevant queries after mutations, including
partial import failure. Keep profile and document permissions
independent. Verify all nine endpoints with local authorized fixtures
and report unsupported storage operations honestly.
