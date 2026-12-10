# Professor Batch Assignments API

## Overview

Teaching assignments connect professors to batches for an effective date range, optionally for a particular subject. They are separate from professor subject expertise. Expertise is not a required prerequisite in the documented HTTP contract. Assignments do not grant CRM permissions. There is no assignment archive or delete endpoint.

Base URL: `http://localhost:4000/v1`.
All paths below are relative to that base URL. All institute and resource IDs are UUIDs, not human-readable codes.

## Authentication and authorization

Use `Authorization: Bearer <access_token>` with an institute-scoped access token. Use `Content-Type: application/json` for JSON request bodies. If supplied, `X-Institute-Id` must match the route institute. Follow the existing authentication and institute context contracts.

- Reads: either `academic.professor_assignments.read` or `academic.professor_assignments.manage`; no active subscription requirement.
- Mutations: `academic.professor_assignments.manage`, active business-operation subscription, `academic.enabled` feature entitlement, and active institute.
- Branch visibility is enforced by the backend. There is no blanket all-branch-access requirement in the assignment service. A selected-branch member may operate only within authorized scope; database checks remain authoritative.
- A branch filter outside visible scope returns `403 BRANCH_ACCESS_DENIED` for restricted members, or `404 BRANCH_NOT_FOUND` for an owner/all-branch actor if not found.

## Endpoints

All paths are prefixed by `/institutes/:instituteId`.

| Method | Path                                              | Success | Purpose                      |
| ------ | ------------------------------------------------- | ------: | ---------------------------- |
| GET    | `/professor-assignments`                          |     200 | List assignments             |
| GET    | `/professor-assignments/:assignmentId`            |     200 | Assignment detail            |
| POST   | `/professor-assignments`                          |     201 | Create assignment            |
| PATCH  | `/professor-assignments/:assignmentId`            |     200 | Edit assignment              |
| POST   | `/professor-assignments/:assignmentId/deactivate` |     200 | Deactivate                   |
| POST   | `/professor-assignments/:assignmentId/reactivate` |     200 | Reactivate                   |
| POST   | `/professor-assignments/:assignmentId/complete`   |     200 | Complete                     |
| POST   | `/professor-assignments/:assignmentId/cancel`     |     200 | Cancel                       |
| GET    | `/professors/:professorId/assignments`            |     200 | Professor-scoped assignments |
| GET    | `/batches/:batchId/professors`                    |     200 | Batch-scoped assignments     |

## Response types

```ts
type ProfessorAssignmentStatus = "active" | "inactive" | "completed" | "cancelled"
type AcademicBatchStatus = "upcoming" | "active" | "completed" | "cancelled" | "archived"
type AcademicSubjectStatus = "active" | "inactive" | "archived"

interface AcademicProfessorSummary {
  id: string
  professor_code: string
  member_id: string
  first_name: string
  last_name: string | null
  status: "active" | "inactive" | "archived"
}
interface AssignmentBatchSummary {
  id: string
  branch_id: string
  course_id: string
  code: string
  name: string
  status: AcademicBatchStatus
}
interface AssignmentSubjectSummary {
  id: string
  code: string
  name: string
  status: AcademicSubjectStatus
}
interface ProfessorBatchAssignment {
  id: string
  institute_id: string
  professor_id: string
  batch_id: string
  subject_id: string | null
  start_date: string
  end_date: string | null
  status: ProfessorAssignmentStatus
  created_at: string
  updated_at: string
  professor: AcademicProfessorSummary | null
  batch: AssignmentBatchSummary
  subject: AssignmentSubjectSummary | null
}
interface Pagination {
  total: number
  limit: number
  offset: number
}
```

Dates are calendar strings (`YYYY-MM-DD`); timestamps are backend-returned strings. The professor summary may be null even when professor_id exists. Subject summary may also be null; use subject_id to distinguish a general assignment from a missing summary. Batch summary is required. Branch/course IDs are nested under `batch`, not top-level assignment fields.

## 1. List assignments

`GET /institutes/:instituteId/professor-assignments`

All query parameters are optional:

| Parameter    | Type / validation                      |
| ------------ | -------------------------------------- |
| professor_id | UUID                                   |
| batch_id     | UUID                                   |
| branch_id    | UUID                                   |
| course_id    | UUID                                   |
| subject_id   | UUID                                   |
| status       | active, inactive, completed, cancelled |
| effective_on | Valid YYYY-MM-DD date                  |
| limit        | Integer 1–100; default 50              |
| offset       | Nonnegative integer; default 0         |

The backend filters branch/course through visible batches. `effective_on` matches `start_date <= effective_on` and (`end_date` is null or `end_date >= effective_on`), inclusive of both boundaries. It does NOT automatically filter to active status; supply `status=active` as well when required. There is no search, include_archived, session_id or null-subject filter in the schema. Default ordering is start_date descending, created_at descending, id ascending. Without status, all four statuses are eligible.

Response 200:

```ts
{ data: { assignments: ProfessorBatchAssignment[] }, pagination: Pagination }
```

Empty results return an empty array and pagination; no matching visible batches gives total 0.

## 2. Get assignment

`GET /institutes/:instituteId/professor-assignments/:assignmentId`

Response 200: `{ data: { assignment: ProfessorBatchAssignment } }`.
Missing or invisible assignment returns `404 ASSIGNMENT_NOT_FOUND`.

## 3. Create assignment

`POST /institutes/:instituteId/professor-assignments`

```ts
interface CreateAssignmentInput {
  professor_id: string // UUID, required
  batch_id: string // UUID, required
  subject_id?: string | null // UUID or null
  start_date: string // required YYYY-MM-DD
  end_date?: string | null // YYYY-MM-DD or null
  status?: "active" | "inactive" // default active
}
```

Example (illustrative UUIDs; use real selected resource IDs):

```json
{
  "professor_id": "11111111-1111-4111-8111-111111111111",
  "batch_id": "22222222-2222-4222-8222-222222222222",
  "subject_id": null,
  "start_date": "2026-12-15",
  "end_date": null,
  "status": "active"
}
```

`subject_id: null` or omission represents a general batch teaching assignment. For subject-specific assignments choose an active subject associated with the batch course. Use active professors and upcoming/active batches. Completed, cancelled and archived batches are not assignable. An end date, if provided, must not precede start_date. Omitted/null end_date is open-ended. Body is strict; no extra fields (including branch_id, course_id or member_id).

Response 201: `{ data: { assignment: ProfessorBatchAssignment } }`.

## 4. Update assignment

`PATCH /institutes/:instituteId/professor-assignments/:assignmentId`

```ts
interface UpdateAssignmentInput {
  subject_id?: string | null
  start_date?: string
  end_date?: string | null
}
```

At least one supported field must be present. Omitted fields remain unchanged. Explicit null clears subject_id or end_date. start_date cannot be null. Date validation uses valid calendar dates; when both dates are supplied end_date must be on or after start_date. Validate against the existing opposite date on partial edits; backend remains authoritative. Do not send professor_id, batch_id, status or other fields; strict schema rejects them. To change professor or batch, use appropriate lifecycle operations and create a new assignment instead.

Example: `{ "end_date": "2027-03-31" }`.

Response 200: `{ data: { assignment: ProfessorBatchAssignment } }`.

## 5–8. Lifecycle operations

All paths below are under `/institutes/:instituteId/professor-assignments/:assignmentId`.

| Action     | Path (POST)   | Body                          | Intended status |
| ---------- | ------------- | ----------------------------- | --------------- | --------- |
| Deactivate | `/deactivate` | None                          | inactive        |
| Reactivate | `/reactivate` | None                          | active          |
| Complete   | `/complete`   | Optional `{ end_date?: string | null }`         | completed |
| Cancel     | `/cancel`     | None                          | cancelled       |

All return 200 `{ data: { assignment: ProfessorBatchAssignment } }`.

Completion accepts an omitted body, `{}`, or an explicit end_date (valid date or null). The repository distinguishes omitted end_date from explicit null through a set flag. The SQL completion-date default behavior has not been verified; use the returned date and status, not a client-invented default. If supplying a date, validate it against start_date.

Normal UI actions: active -> deactivate; inactive -> reactivate; complete/cancel nonterminal assignments where permitted by the backend. Completed and cancelled assignments are terminal and cannot be modified according to the error mappings. Repeated activation/deactivation can return already-active/inactive conflicts. Exact complete/cancel state guards are database-enforced; do not assume every nonterminal transition succeeds. No generic status PATCH, archive or delete route exists.

### Overlap validation

Backend exclusion-constraint mappings return `409 ASSIGNMENT_OVERLAP` for overlapping active assignments of the same professor, batch and subject, or same professor and batch for subject-less assignments. Do not impose a global rule preventing a professor from teaching multiple batches or subjects. The precise SQL range boundaries and cross-category overlap rules were not independently inspected; handle server conflicts on create, edit and reactivation.

## 9. Professor-scoped list

`GET /institutes/:instituteId/professors/:professorId/assignments`

Same query parameters and pagination as the general list. Path professorId overrides any professor_id query parameter. Professor visibility is checked first; missing/invisible professor returns `404 PROFESSOR_NOT_FOUND`.

Response 200:

```ts
{ data: { professor_id: string, assignments: ProfessorBatchAssignment[] }, pagination: Pagination }
```

## 10. Batch-scoped list

`GET /institutes/:instituteId/batches/:batchId/professors`

Same query parameters and pagination as the general list. Path batchId overrides any batch_id query parameter. Batch visibility is checked first; missing/invisible batch returns `404 BATCH_NOT_FOUND`.

Response 200:

```ts
{ data: { batch_id: string, assignments: ProfessorBatchAssignment[] }, pagination: Pagination }
```

This endpoint returns teaching assignment records, NOT a deduplicated list of professor profiles. A professor may appear multiple times with different subjects or date ranges.

## Error contract

Standard error envelope: `{ "error": { "code": "...", "message": "..." } }`.

Relevant codes from the HTTP service and shared academic error mapper (SQL conditions determine when each mapped error occurs):

| HTTP | Code                          | Meaning                                         |
| ---- | ----------------------------- | ----------------------------------------------- |
| 400  | VALIDATION_ERROR              | Invalid UUID, payload, dates, status or query   |
| 400  | INSTITUTE_CONTEXT_REQUIRED    | Institute context missing                       |
| 400  | CONFLICTING_INSTITUTE_CONTEXT | Conflicting institute context                   |
| 401  | UNAUTHENTICATED               | Authentication required                         |
| 403  | CROSS_TENANT_ACCESS_DENIED    | Token belongs to another institute              |
| 403  | INSTITUTE_ACCESS_DENIED       | Institute membership/access denied              |
| 403  | PERMISSION_DENIED             | Required permission absent                      |
| 403  | BRANCH_ACCESS_DENIED          | Branch or assignment scope denied               |
| 403  | SUBSCRIPTION_REQUIRED         | Business operation requires active subscription |
| 403  | ENTITLEMENT_DISABLED          | academic.enabled unavailable                    |
| 404  | ASSIGNMENT_NOT_FOUND          | Assignment missing or not visible               |
| 404  | PROFESSOR_NOT_FOUND           | Professor missing or not visible                |
| 404  | BATCH_NOT_FOUND               | Batch missing or not visible                    |
| 404  | SUBJECT_NOT_FOUND             | Subject missing                                 |
| 404  | BRANCH_NOT_FOUND              | Branch missing                                  |
| 409  | INSTITUTE_NOT_ACTIVE          | Institute inactive                              |
| 409  | BRANCH_ARCHIVED               | Resource belongs to archived branch             |
| 409  | BRANCH_NOT_ACTIVE             | Active branch required                          |
| 409  | PROFESSOR_NOT_ACTIVE          | Active professor required                       |
| 409  | PROFESSOR_ARCHIVED            | Archived professor cannot be modified           |
| 409  | BATCH_NOT_ASSIGNABLE          | Completed, cancelled or archived batch          |
| 409  | SUBJECT_NOT_ACTIVE            | Active subject required                         |
| 409  | SUBJECT_NOT_IN_BATCH_COURSE   | Subject not linked to batch course              |
| 409  | ASSIGNMENT_OVERLAP            | Overlapping active teaching assignment          |
| 409  | ASSIGNMENT_COMPLETED          | Completed assignment cannot be modified         |
| 409  | ASSIGNMENT_CANCELLED          | Cancelled assignment cannot be modified         |
| 409  | ASSIGNMENT_ALREADY_INACTIVE   | Already inactive                                |
| 409  | ASSIGNMENT_ALREADY_ACTIVE     | Already active                                  |
| 409  | CONFLICT                      | Academic resource conflict                      |

Handle unexpected errors through the shared API error handler. Never treat a 403 as a token-refresh trigger. Do not assume validation errors contain field-level details.

## Related API contracts

- `professors.md`: professor selection and details.
- `batches.md`: batch selection and branch/course relationships.
- `courses.md`: `GET /institutes/:instituteId/courses/:courseId/subjects` for course-specific subject selection.
- `subjects.md`: subject catalog.
- `professor-subjects.md`: informational expertise, separate from assignments.
- `permissions.md`, `branches.md`, `authentication.md`: shared authorization and context.

## Contract verification

HTTP contracts reviewed against the backend routes, schema, types, controller, service, repository and shared academic error mapper, on `codex/milestone-remediation-closure` of `vinaycreative/studentconnect-backend`. Database functions and live API tests were not independently executed or reviewed in full. Exact SQL-only branch restrictions, overlap boundary semantics and completion default dates remain backend-authoritative. No lecture scheduling, student enrollment, classroom allocation or new expertise endpoints are included in this reference.
