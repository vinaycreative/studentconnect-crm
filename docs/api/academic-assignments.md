# Academic Assignments & Submissions API

Source: StudentConnect backend `dev` commit `ab6f7e788b653085e52d66d07ce704f837c302d9`; `src/modules/academic/assignments/`, `docs/features/academic-assignments-submissions.md` (BE-10).

## Scope, authentication and authorization

All paths include `/v1`. These endpoints are institute staff APIs under the academic assignments module. A `studentId` path identifies a student for an authorized staff lookup; it does not authenticate as that student. Student Portal authentication is not implemented, so students cannot call these routes directly.

- All routes require institute Bearer authentication and matching institute context.
- Staff reads require `academic.assignments.read` or `academic.assignments.manage`.
- Mutations require `academic.assignments.manage`, active subscription, `academic.enabled`, active institute and authorized branch scope.
- Professor access is limited to effective teaching assignments for the batch/subject and relevant academic date.
- Student lookup additionally requires `student.enrollments.read` or `.manage` and branch/enrollment visibility.
- Authorization, subscription, entitlement and branch access are independent checks.

## Endpoint index

| Method | Path | Purpose | Success |
|---|---|---|---:|
| GET | `/v1/institutes/:instituteId/academic-assignments` | Filtered staff assignment list | 200 |
| POST | `/v1/institutes/:instituteId/academic-assignments` | Create draft | 201 |
| GET | `/v1/institutes/:instituteId/academic-assignments/:assignmentId` | Detail and targets | 200 |
| PATCH | `/v1/institutes/:instituteId/academic-assignments/:assignmentId` | Edit draft | 200 |
| PUT | `/v1/institutes/:instituteId/academic-assignments/:assignmentId/targets` | Replace target audience | 200 |
| POST | `/v1/institutes/:instituteId/academic-assignments/:assignmentId/publish` | Publish assignment | 200 |
| POST | `/v1/institutes/:instituteId/academic-assignments/:assignmentId/close` | Close submissions | 200 |
| POST | `/v1/institutes/:instituteId/academic-assignments/:assignmentId/cancel` | Cancel assignment | 200 |
| POST | `/v1/institutes/:instituteId/academic-assignments/:assignmentId/archive` | Archive assignment | 200 |
| GET | `/v1/institutes/:instituteId/academic-assignments/:assignmentId/submissions` | Paginated submissions | 200 |
| POST | `/v1/institutes/:instituteId/academic-assignments/:assignmentId/submissions` | CRM records online/offline work | 201 |
| GET | `/v1/institutes/:instituteId/academic-assignments/:assignmentId/submissions/:submissionId` | Submission detail | 200 |
| POST | `/v1/institutes/:instituteId/academic-assignments/:assignmentId/submissions/:submissionId/evaluation` | Evaluate/return submission | 200 |
| GET | `/v1/institutes/:instituteId/academic-assignments/:assignmentId/summary` | Submission summary counts | 200 |
| GET | `/v1/institutes/:instituteId/students/:studentId/academic-assignments` | Staff lookup for student | 200 |

## Request and response types

```ts
type AssignmentStatus = "draft" | "published" | "closed" | "cancelled" | "archived"
type SubmissionMode = "online" | "offline" | "either"
type SubmissionType = "online" | "offline"
type SubmissionStatus = "submitted" | "evaluated" | "returned"
interface AssignmentAttachment { file_id: string; name: string }
interface AssignmentTarget {
  id: string; institute_id: string; assignment_id: string
  batch_id: string | null; enrollment_id: string | null
}
interface AcademicAssignment {
  id: string; institute_id: string; title: string; description: string | null
  attachments: AssignmentAttachment[]; submission_mode: SubmissionMode
  subject_id: string | null; max_marks: number | null; due_at: string | null
  status: AssignmentStatus; published_at: string | null
  created_by: string; created_at: string; updated_at: string
}
interface AssignmentSubmission {
  id: string; institute_id: string; assignment_id: string; enrollment_id: string
  submission_type: SubmissionType; submission_text: string | null
  attachments: AssignmentAttachment[]; status: SubmissionStatus
  submitted_at: string; marks_obtained: number | null; feedback: string | null
  evaluated_by: string | null; evaluated_at: string | null
  // GET/list also adds is_late, computed from submitted_at and assignment due_at
  is_late?: boolean
}
```

Assignment list/detail rows include `targets`. List envelope: `{ data: { assignments: [...] }, pagination: { total, limit, offset } }`. Detail returns `{ data: { assignment } }`. Create/update/target/lifecycle RPC results are wrapped in `{ data: ... }` and may include both the assignment and target list. Submission list returns `{ data: { submissions: [...] }, pagination: { total, limit, offset } }`; detail returns `{ data: { submission } }`. Summary returns `{ data: { summary: { total_submitted, submitted, evaluated, returned, late } } }`.

## List and retrieve assignments

`GET /v1/institutes/:instituteId/academic-assignments`

Optional query:

| Field | Validation | Default |
|---|---|---|
| `status` | `draft`, `published`, `closed`, `cancelled`, `archived` | — |
| `subject_id` | UUID | — |
| `batch_id` | UUID target filter | — |
| `enrollment_id` | UUID target filter | — |
| `search` | Trimmed title substring, max 100 chars | — |
| `limit` | Integer 1–100 | 50 |
| `offset` | Integer >=0 | 0 |

Example: `GET /v1/institutes/<instituteId>/academic-assignments?status=published&batch_id=<batchId>&limit=25&offset=0`. Results are ordered by `updated_at` descending, then ID. Search removes wildcard punctuation before matching title. When batch and enrollment filters are both supplied, the backend intersects target filters. `total` counts filtered rows before pagination.

`GET /v1/institutes/:instituteId/academic-assignments/:assignmentId` returns `{ data: { assignment } }`, with target rows. Missing assignment returns `404 ASSIGNMENT_NOT_FOUND`.

## Create and update assignment

`POST /v1/institutes/:instituteId/academic-assignments` requires a strict JSON body:

```ts
interface CreateAssignmentInput {
  title: string                     // required, trimmed, 1..200
  description?: string | null       // max 4000
  attachments?: { file_id: string; name: string }[] // default [], max 20
  submission_mode: "online" | "offline" | "either" // required
  subject_id?: string | null        // UUID or null
  max_marks?: number | null         // positive, <= 999999.99
  due_at?: string | null            // offset-aware ISO datetime
}
```

Each attachment requires UUID `file_id` and trimmed `name` of 1–200 characters. Unknown fields are rejected. Marks must be positive at assignment creation; null means ungraded work. Example:

```json
{
  "title":"Unit 2 worksheet", "description":"Show your working",
  "attachments":[], "submission_mode":"either",
  "subject_id":"<subject UUID>", "max_marks":20,
  "due_at":"2027-01-15T18:00:00+05:30"
}
```

Create returns 201 `{ data: ... }`, with the new draft assignment and its targets (initially empty). Do not send status, `published_at`, IDs, ownership or audit fields.

`PATCH /v1/institutes/:instituteId/academic-assignments/:assignmentId` accepts a nonempty subset of create fields. All supplied values follow the same validation. It does not allow `status` or identity fields. Content edits are restricted by lifecycle; use the action endpoints for transitions. Returns 200 `{ data: ... }`.

## Set targets and lifecycle

`PUT .../:assignmentId/targets` requires `{ "targets": [...] }`, max 500 entries. Each entry is exactly one of `{ "batch_id":"<UUID>" }` or `{ "enrollment_id":"<UUID>" }`; an empty array is valid while draft. The operation replaces the configured target set. Example:

```json
{"targets":[{"batch_id":"<batch UUID>"},{"enrollment_id":"<enrollment UUID>"}]}
```

Publishing requires at least one valid target. Duplicate/overlapping recipients are deduplicated. Batch audience is evaluated against effective batch participation at `published_at` in institute timezone. Explicit enrollment targets permit authorized individual additions. Published instructions, subject, submission mode and current target audience are immutable except adding an explicit enrollment target. Target mutation returns `{ data: ... }`.

The `publish`, `close`, `cancel` and `archive` POST routes take no body (or `{}`) and return the resulting assignment in `{ data: ... }`:

- `draft` → `published`: requires target(s), records publication time.
- `published` → `closed`: stops further submissions.
- `published` → `cancelled`: stops active assignment work.
- `closed` or `cancelled` → `archived`; archive is terminal.
- Published assignments accept late submissions until closed. There is no delete, reopen, or draft transition endpoint.

Use the returned status; do not simulate lifecycle transitions locally.

## Submissions and evaluation

`GET .../:assignmentId/submissions` supports `limit` integer 1–100 default 50 and `offset` >=0 default 0. It returns `{ data: { submissions }, pagination }`, ordered by submission time; each item contains computed `is_late` based on `submitted_at > due_at`.

`POST .../:assignmentId/submissions` is a staff CRM operation, not a student self-service endpoint. Required body fields: `enrollment_id` UUID and `submission_type` (`online|offline`). Optional fields: `submission_text` trimmed max 20000 or null; `attachments` default `[]`, max 20 `{ file_id, name }` references. Unknown fields are rejected.

```json
{
  "enrollment_id":"<enrollment UUID>",
  "submission_type":"online",
  "submission_text":"My answer...",
  "attachments":[]
}
```

The assignment's `submission_mode` must permit that type. The request creates a logical submission for that assignment/enrollment; duplicate requests do not create a second logical submission. A returned submission may be updated in place. There is no attempts/version-history table. Successful recording returns 201 `{ data: ... }` with the resulting submission.

`GET .../:assignmentId/submissions/:submissionId` returns `{ data: { submission } }` or `404 SUBMISSION_NOT_FOUND`.

`POST .../:assignmentId/submissions/:submissionId/evaluation` accepts a strict body:

| Field | Rules |
|---|---|
| `marks_obtained` | Optional number 0–999999.99 or null; cannot exceed assignment `max_marks` |
| `feedback` | Optional trimmed text 1–4000 or null |
| `return_to_student` | Boolean, default false |

```json
{"marks_obtained":18,"feedback":"Good reasoning; check step 3.","return_to_student":false}
```

Evaluation returns `{ data: ... }` with updated submission status, marks, feedback, `evaluated_by`, `evaluated_at`, and a top-level `late` boolean. A return marks the submission as returned so staff can update it. Evaluation edits overwrite the current result; no prior evaluation snapshot is retained. Only authorized staff/professors can evaluate or record offline work. `marks_obtained: 0` is a valid evaluated value; do not interpret it as unevaluated. The backend does not expose evaluation draft/publish or separate publication-to-student operations.

`GET .../:assignmentId/summary` returns counts for all submissions: `total_submitted`, current `submitted`, `evaluated`, `returned`, and `late`. These are backend-derived values; late count compares each `submitted_at` with assignment `due_at`. There is no eligible-student denominator, pending-submission count, pending-evaluation aggregate, average/highest/lowest marks, or performance percentage API. Summary reads the complete submission table under the caller's RLS scope. If the client derives marks statistics from the paginated submission endpoint, it must first load every page successfully and exclude null marks and non-evaluated records.

## Student assignment lookup

`GET /v1/institutes/:instituteId/students/:studentId/academic-assignments` is a CRM staff lookup. Optional query: `status` (`published|closed`), `limit` 1–100 default 50, `offset` >=0 default 0. It returns `{ data: { assignments: [{ assignment, targets }] }, pagination }` from the effective student/enrollment audience resolver. The assignment has its normal assignment fields; `targets` are the configured batch/enrollment target rows. This response does not include the student's submission row, submission status, marks, or feedback. Those cannot be inferred from this endpoint. It does not grant the student direct API access and does not expose a student authentication contract.

## Files, errors and frontend integration

Assignments and submissions accept references to existing private file metadata: `{ file_id, name }`. Upload bytes through the separate institute-authenticated `PUT /v1/institutes/:instituteId/academic-files` endpoint, then attach the returned `file_id`; download through `GET /v1/institutes/:instituteId/academic-files/:fileId/download?type=assignment|submission&id=<uuid>`. See [academic-materials.md](academic-materials.md#access-files-and-errors) for headers, validation, permissions, private signed URL behavior and storage quota errors. Do not send bytes to assignment JSON endpoints or expose permanent public file URLs. Student Portal auth and self-service submission are separate contracts.

Errors use the common `{ "error": { "code": "...", "message": "..." } }` envelope. Relevant codes include:

- 400 `VALIDATION_ERROR`, `SUBMISSION_CONTENT_REQUIRED`, `INVALID_MARKS`, `FILE_NOT_AVAILABLE`, `BATCH_ASSIGNMENT_MISMATCH`.
- 401 `UNAUTHENTICATED`; 403 `PERMISSION_DENIED`, `BRANCH_ACCESS_DENIED`, `SUBSCRIPTION_REQUIRED`, `SUBSCRIPTION_READ_ONLY`, `ENTITLEMENT_DISABLED`, `ENTITLEMENT_LIMIT_EXCEEDED` (draft/published assignment quota), `PROFESSOR_ASSIGNMENT_REQUIRED`, `ENROLLMENT_NOT_ELIGIBLE`.
- 404 `ASSIGNMENT_NOT_FOUND`, `SUBMISSION_NOT_FOUND`, `NOT_FOUND` for missing related academic resources.
- 409 `SUBMISSION_ALREADY_EXISTS`, `ASSIGNMENT_MUST_BE_DRAFT`, `ASSIGNMENT_TARGETS_LOCKED`, `PUBLISHED_BATCH_TARGETS_LOCKED`, `ASSIGNMENT_TARGET_REQUIRED`, `ASSIGNMENT_TARGET_NOT_ELIGIBLE`, `INVALID_ASSIGNMENT_TRANSITION`, `ASSIGNMENT_NOT_OPEN`, `SUBMISSION_MODE_MISMATCH`, and `UNGRADED_ASSIGNMENT`.

Use codes rather than parsing messages. HTTP error envelope and general status conventions are described in [README.md](README.md).

After target/publish/close/cancel/archive mutations, invalidate assignment list/detail and affected student lookup queries. After submission/evaluation, invalidate that assignment's submission list/detail and summary. Keep failed form values for correction; do not mark evaluation or assignment state optimistically before server success.

Sources: backend `assignments.routes.ts`, `assignments.schema.ts`, `assignments.controller.ts`, `assignments.service.ts`, `assignments.repository.ts`, feature specification and BE-10 unit/integration tests. The feature source lists a dedicated professor-token/branch-scope integration scenario as pending; the current API checks remain server-enforced, but that test evidence is incomplete.
