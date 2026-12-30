# Admissions & Course Enrollment API

Source: StudentConnect backend `dev`, `src/modules/students/admissions/` and `docs/features/admissions-course-enrollment.md`. This reference covers FE-03; subsequent batch transfers and lifecycle mutations belong to FE-04.

## Authorization

All routes require institute authentication, institute context and active subscription. Admission creation additionally requires an active institute, `student.enrollments.manage`, `academic.enabled` and `fees.enabled`. Enrollment reads require either `student.enrollments.read` or `student.enrollments.manage`. Tenant and branch visibility are enforced by backend authorization/RLS. IDs are UUIDs. Paths below include `/v1`; use the existing HTTP client's base URL convention to avoid duplicating it.

| Method | Path                                                    | Purpose                     |
| ------ | ------------------------------------------------------- | --------------------------- |
| POST   | `/v1/institutes/:instituteId/admissions`                | Create admission atomically |
| GET    | `/v1/institutes/:instituteId/enrollments`               | List enrollments            |
| GET    | `/v1/institutes/:instituteId/enrollments/:enrollmentId` | Enrollment detail           |

## Create admission

```ts
type UUID = string
type DateOnly = string // YYYY-MM-DD
interface AdmissionStudent {
  first_name: string
  last_name?: string | null
  date_of_birth?: DateOnly | null
  gender?: "male" | "female" | "other" | "unspecified" | null
  email?: string | null
  phone?: string | null
  photo_url?: string | null
  blood_group?: string | null
  address?: string | null
  city?: string | null
  state?: string | null
  postal_code?: string | null
  guardian_details?: { name: string; relationship: string; phone?: string | null; email?: string | null; occupation?: string | null; is_primary?: boolean }[]
  education_details?: Record<string, unknown>
  notification_preferences?: Record<string, boolean>
  notes?: string | null
}
interface CreateAdmissionInput {
  course_id: UUID
  branch_id: UUID
  session_id?: UUID | null
  enquiry_id?: UUID | null
  student_id?: UUID | null
  student?: AdmissionStudent
  admission_date?: DateOnly
  start_date?: DateOnly | null
  expected_end_date?: DateOnly | null
  notes?: string | null
  idempotency_key: string
  discount_type?: "fixed" | "percentage" | null
  discount_value?: number
  scholarship_amount?: number
  additional_charges?: { name: string; amount: number }[]
  installments?: { amount: number; due_date: DateOnly; name?: string }[]
  batch_id?: UUID | null
  roll_number?: string | null
}
```

Strict objects: do not send extra fields. Direct admission requires `student` if neither `student_id` nor `enquiry_id` is supplied. Existing student admission uses `student_id`; conversion uses `enquiry_id` and optionally an existing matching student ID. Reuse a linked student, never create a duplicate manually. Admission student input is narrower than the profile API: no address, photo, blood group or city fields. Use the existing profile editor for additional details. Reuse profile guardian/education validation in UI even though the admission schema accepts loose JSON shapes.

Validation: first_name trimmed 1–200; last_name max 200; phone max 40; email valid; guardians max 10; notes max 4000; idempotency key trimmed 8–160; roll number max 80. Dates are date-only. Expected end cannot precede start. Discount and scholarship nonnegative with two decimal places, default 0. Additional charges default []; names 1–120, amounts positive with two decimal places. Explicit installments require at least one entry, positive two-decimal amounts, valid due dates and optional names 1–120. Student guardian/education/notification defaults are [], {}, {}.

Example (replace UUID placeholders with actual selected IDs):

```json
{
  "student_id": "<student UUID>",
  "course_id": "<course UUID>",
  "branch_id": "<branch UUID>",
  "session_id": "<session UUID>",
  "idempotency_key": "<stable unique submission key>",
  "discount_type": "fixed",
  "discount_value": 1000,
  "scholarship_amount": 0,
  "additional_charges": []
}
```

HTTP 201 `{ data: ... }`: the response includes `enrollment`, `student_id`, `student`, `fee_agreement_id`, `fee_agreement`, `installments`, optional `batch_assignment`, and `replayed`. The frontend uses the returned identifiers for the success state and any optional payment collection, then refreshes canonical list/detail queries.

### Business rules

- One request creates one course enrollment, fee agreement, applicable installments, optional initial batch and enquiry conversion atomically. No separate profile creation, fee creation or status patch is required.
- Enquiry conversion may be partial: first successful admission marks the enquiry converted; other interested courses remain available for subsequent admissions. Do not universally disable converted enquiries. Selected course must be an enquiry interest; linked student mismatch is rejected.
- Duplicate active/on-hold enrollment for same student/course/branch/session is rejected; null session conflicts with any active enrollment in that course/branch. Completed/cancelled history supports readmission.
- Course and branch must be active and compatible; session must be assignable. Optional batch must be active/upcoming and match course, branch and session constraints; capacity and roll-number overlap are checked by backend.
- Effective base fee is branch override when present, otherwise course base fee. Backend calculates and snapshots discount, scholarship and charges using two-decimal arithmetic. Preview is not authoritative. Explicit installment amounts must reconcile with agreed amount. Omitted schedule creates one full installment due on admission date for positive fees; zero-fee agreement has no installments.
- No payment or portal activation is required. Initial batch assignment is optional. Keep the same admission idempotency key and payload for retries of the same submission; use a separate payment idempotency key for an optional initial collection. Backend returns the original identifiers on an idempotent admission retry.

## List enrollments

GET `/v1/institutes/:instituteId/enrollments`

Optional query: `student_id`, `course_id`, `branch_id`, `session_id` (UUIDs), `status` (`active`, `on_hold`, `completed`, `cancelled`), `limit` integer 1–100 default 50, `offset` integer >=0 default 0. No text search parameter. Ordered created_at descending then id ascending.

```ts
type EnrollmentStatus = "active" | "on_hold" | "completed" | "cancelled"
interface Enrollment {
  id: UUID
  institute_id: UUID
  student_id: UUID
  course_id: UUID
  branch_id: UUID
  session_id: UUID | null
  enquiry_id: UUID | null
  enrollment_code: string
  admission_date: string
  start_date: string | null
  expected_end_date: string | null
  completed_at: string | null
  cancelled_at: string | null
  cancellation_reason: string | null
  status: EnrollmentStatus
  notes: string | null
  admitted_by: UUID | null
  idempotency_key: string
  created_at: string
  updated_at: string
}
interface EnrollmentListResponse {
  data: { enrollments: Enrollment[] }
  pagination: { total: number; limit: number; offset: number }
}
```

List returns IDs, not hydrated names. Resolve labels through authorized existing student/course/branch/session queries; do not invent fields or fetch unbounded lists. Use student_id filter for student profile enrollment history. Respect branch context for enrollment queries, not student profile queries.

## Enrollment detail

GET `/v1/institutes/:instituteId/enrollments/:enrollmentId`

HTTP 200 `{data:{enrollment: ...}}`. Enrollment fields above plus:

```ts
interface FeeAgreement {
  id: UUID
  currency: string
  base_amount: number
  discount_type: "fixed" | "percentage" | null
  discount_value: number
  discount_amount: number
  scholarship_amount: number
  additional_charges: unknown
  agreed_amount: number
  agreed_by: UUID | null
  agreed_at: string
}
interface Installment {
  id: UUID
  installment_number: number
  name: string | null
  amount: number
  due_date: string
  superseded_at: string | null
}
interface BatchAssignment {
  id: UUID
  batch_id: UUID
  roll_number: string | null
  start_date: string
  end_date: string | null
  change_reason: string | null
  assigned_by: UUID | null
  created_at: string
}
interface EnrollmentDetail extends Enrollment {
  fee_agreement: FeeAgreement | null
  installments: Installment[]
  batch_assignments: BatchAssignment[]
}
```

These are frontend reference shapes from selected repository fields; verify database nullability against generated types/local responses. Installments ordered by installment_number; historical assignments ordered by start_date descending. Do not treat superseded installments as current obligations. No paid/outstanding fields are returned here. Fee collections and adjustments are later modules.

## Errors

Use existing HTTP error handling and backend codes. Relevant mapped errors:

- 403: `STUDENT_ACCESS_DENIED`.
- 404: `COURSE_NOT_FOUND`, `BRANCH_NOT_FOUND`, `STUDENT_NOT_FOUND`, `ENQUIRY_NOT_FOUND`, `BATCH_NOT_FOUND`, `ENROLLMENT_NOT_FOUND`.
- 409: `DUPLICATE_ACTIVE_ENROLLMENT`, `COURSE_NOT_AVAILABLE_AT_BRANCH`, `COURSE_NOT_ACTIVE`, `BRANCH_NOT_ACTIVE`, `SESSION_NOT_ASSIGNABLE`, `COURSE_NOT_IN_ENQUIRY`, `ENQUIRY_STUDENT_MISMATCH`, `BATCH_INCOMPATIBLE`, `BATCH_BRANCH_MISMATCH`, `BATCH_SESSION_MISMATCH`, `BATCH_ASSIGNMENT_OVERLAP`, `BATCH_ROLL_NUMBER_CONFLICT`, `BATCH_CAPACITY_EXCEEDED`, `BATCH_NOT_ASSIGNABLE`, `ENROLLMENT_NOT_ASSIGNABLE`, `DUPLICATE_RESOURCE`.
- 400: `IDEMPOTENCY_KEY_REQUIRED`, `INVALID_INSTALLMENT`, `INSTALLMENTS_DO_NOT_RECONCILE`, `INVALID_DISCOUNT`, `NEGATIVE_AGREEMENT`, `INVALID_ENROLLMENT_DATES`, `ADMISSION_OPERATION_FAILED`.

Quota and subscription contracts: `403 SUBSCRIPTION_REQUIRED` or `403 ENTITLEMENT_DISABLED` can reject gated admissions; an exhausted `enrollments.limit` or `students.limit` returns `409 ENTITLEMENT_LIMIT_EXCEEDED` and atomically leaves admission/enquiry state unchanged. `403 SUBSCRIPTION_READ_ONLY` rejects mutation after expiry while permitted reads remain available. Keep form data on failure; never optimistically mark enquiry converted before success. See [subscriptions.md](subscriptions.md) for entitlement values and lifecycle semantics.

## Frontend integration

One shared admission form with direct, enquiry and existing-student entry points. Prefill enquiry data and linked student where available; allow remaining interested courses after first conversion. Select compatible branch/course/session and optional batch. Preview fees from documented course pricing; backend result authoritative. After success invalidate institute-scoped enquiry list/detail, student list/detail and enrollment list/detail queries, and affected batch/fee queries where present. Show actual enrollment confirmation. Do not implement separate lifecycle or batch-transfer mutations in FE-03.

Sources: `admissions.routes.ts`, `admissions.schema.ts`, `admissions.controller.ts`, `admissions.service.ts`, `admissions.repository.ts`, `docs/features/admissions-course-enrollment.md`. Source-level review only; verify live local contracts before completion.

## Admission drafts (BE-11)

The FE-11 workspace uses the institute-scoped draft endpoints:

- `POST /v1/institutes/:instituteId/admission-drafts`
- `GET /v1/institutes/:instituteId/admission-drafts`
- `GET /v1/institutes/:instituteId/admission-drafts/:draftId`
- `PATCH /v1/institutes/:instituteId/admission-drafts/:draftId`
- `POST /v1/institutes/:instituteId/admission-drafts/:draftId/discard`
- `POST /v1/institutes/:instituteId/admission-drafts/:draftId/complete`

Draft payloads preserve the entry type, references, current step, student profile fields, fee configuration, and non-sensitive intended payment fields. Updates and discard send `expected_revision`; completion sends the draft idempotency key, revision, and expected fee amounts. The backend remains authoritative for live course pricing, availability, batch assignability, and final admission data.
