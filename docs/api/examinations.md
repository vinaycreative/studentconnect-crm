# Examinations & Scheduling API (BE-11)

All paths are relative to `/v1`. These are privileged CRM institute routes, not student-facing APIs. All require institute bearer authentication and institute context; optional `X-Institute-Id` must agree with route and token. Reads require either `academic.exams.read` or `academic.exams.manage`. Mutations additionally require active subscription, `academic.enabled`, and `academic.exams.manage`. Standard envelope/errors and pagination follow [README.md](README.md).

## Routes

| Method | Path | Success | Permission |
|---|---|---:|---|
| GET | `/institutes/:instituteId/academic-exams` | 200 | exams read/manage |
| GET | `/institutes/:instituteId/academic-exams/:examId` | 200 | exams read/manage |
| GET | `/institutes/:instituteId/academic-exams/:examId/eligibility` | 200 | exams read/manage |
| POST | `/institutes/:instituteId/academic-exams` | 201 | exams manage + subscription + academic.enabled |
| PATCH | `/institutes/:instituteId/academic-exams/:examId` | 200 | same |
| PUT | `/institutes/:instituteId/academic-exams/:examId/batches` | 200 | same |
| PUT | `/institutes/:instituteId/academic-exams/:examId/papers` | 200 | same |
| POST | `/institutes/:instituteId/academic-exams/:examId/schedule` | 200 | same |
| POST | `/institutes/:instituteId/academic-exams/:examId/start` | 200 | same |
| POST | `/institutes/:instituteId/academic-exams/:examId/complete` | 200 | same |
| POST | `/institutes/:instituteId/academic-exams/:examId/cancel` | 200 | same |

List query: `status` (`draft|scheduled|in_progress|completed|cancelled`), `exam_type` (`unit_test|monthly_test|mock_test|midterm|final|other`), `batch_id`, `course_id`, `start_from`, `start_through` (ISO dates; through >= from), `search` (trimmed, max 100), `limit` (1–100, default 50), `offset` (>=0, default 0). Eligibility supports limit/offset with the same defaults. Unknown query/body keys are rejected.

Create body: `{name, description?, exam_type, start_date, end_date}`. Name 1–200 chars, description nullable/max 4000, dates ISO and end_date >= start_date. Update accepts a nonempty subset of those fields. Batch replacement body `{batches: UUID[]}` allows up to 100 unique batch IDs. Paper replacement body `{papers: Paper[]}` allows up to 100 papers. Paper fields: `subject_id?` (UUID or null), `title` (1–200), `max_marks` (>0, <=999999.99), `passing_marks?` (nullable, 0..max_marks), `starts_at?`/`ends_at?` (nullable offset timestamps supplied together; end > start), `instructions?` (nullable, max 4000), `sort_order?` (integer >=0, default 0). Cancel body `{reason?: string|null}` max 1000.

List returns `{data:{exams:[ExamWithRelations]},pagination:{total,limit,offset}}`; detail returns `{data:{exam:ExamWithRelations}}`. `ExamWithRelations` is the `academic_exams` row plus `batches`, `courses`, and `papers` arrays. `batches`/`courses` contain backend academic summaries; papers are `academic_exam_subjects` rows ordered by `sort_order`, then ID. Create/update/replace/action returns `{data:{...rpc_result,exam:ExamWithRelations}}`. Eligibility returns `{data:{students:[EligibilityRow],snapshot:boolean},pagination:{total,limit,offset}}`; each row contains `exam_subject_id`, `enrollment_id`, `batch_assignment_id`, `batch_id`, `student_id`, `enrollment_code`, `first_name`, `last_name`, and, for a non-draft exam, `attendance_status`. For draft exams eligibility is computed live from configured batches/papers, active or on-hold course enrollments, and batch-assignment effective date on each paper's institute-local start date. After scheduling, the eligibility endpoint returns the frozen result roster and `snapshot:true`; draft returns `snapshot:false`. Empty lists return arrays and total 0. List order is start_date ascending, then ID; filters for date overlap include exams with `end_date >= start_from` and `start_date <= start_through`. Search is sanitized title substring. `batch_id` and `course_id` filters intersect through linked exam batches.

Lifecycle transitions are enforced atomically by `manage_academic_exam`. `draft → scheduled → in_progress → completed` is the supported progression; cancellation is allowed from draft, scheduled or in-progress and yields `cancelled`. Scheduling requires at least one participating batch and paper, paper start/end timestamps, active/upcoming batches in active courses, active subjects compatible with every participating course, and each paper time within the exam period using the institute timezone. It creates one result roster row per eligible enrollment and paper. Eligibility requires an active/on-hold enrollment in the batch's course, with an effective batch assignment on the paper start date. The resulting roster is the snapshot used after scheduling. Start requires scheduled status; complete requires in-progress status. Edits, batch replacement, and paper replacement are draft-only; there is no reschedule, reopen, delete or uncancel endpoint. Cancellation reason is optional and stored with actor/time. Published-result state is tracked separately on the exam, and completed status is required before publication. Invalid transitions return 409.

Example:

```http
POST /v1/institutes/{instituteId}/academic-exams
Authorization: Bearer {token}
Content-Type: application/json
```

```json
{"name":"Midterm 1","description":null,"exam_type":"midterm","start_date":"2027-02-01","end_date":"2027-02-03"}
```

```json
{"data":{"exam_id":"<uuid>","exam":{"id":"<uuid>","status":"draft","batches":[],"courses":[],"papers":[]}}}
```

The example intentionally abbreviates database row fields; use the returned `exam` row as authoritative. Relevant database errors include `EXAM_NOT_FOUND`, `EXAM_ACTION_INVALID`, `EXAM_TRANSITION_INVALID`, `EXAM_IMMUTABLE`, `EXAM_BATCHES_REQUIRED`, `EXAM_BATCHES_INVALID`, `EXAM_BATCH_INVALID`, `DUPLICATE_EXAM_BATCH`, `EXAM_PAPERS_REQUIRED`, `EXAM_PAPERS_INVALID`, `EXAM_PAPER_NOT_FOUND`, `EXAM_PAPER_OUTSIDE_PERIOD`, `EXAM_PAPER_TIME_INVALID`, `EXAM_PAPER_TIME_REQUIRED`, `EXAM_SUBJECT_INVALID`, `EXAM_SUBJECT_COURSE_MISMATCH`, `BATCH_ASSIGNMENT_MISMATCH`, `BRANCH_ACCESS_DENIED`, `PROFESSOR_BATCH_SCOPE_DENIED`, and `EXAM_SCOPE_DENIED`. Validation errors from Zod return `400 VALIDATION_ERROR`; lifecycle and resource conflicts return 409. Authentication/context failures are `401 UNAUTHENTICATED` and `400 INSTITUTE_CONTEXT_REQUIRED`. Backend source: routes, schemas, controllers, service/repository and migration `20261216200029_be11_academic_exams.sql`.
