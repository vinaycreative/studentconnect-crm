# Examinations, Online Configuration & Question Bank API (BE-11, BE-15, BE-16)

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

These offline lifecycle, eligibility and authorization rules follow approved `DEC-2026-041`. Online purpose/configuration, result/answer release defaults, competitive attempt policy, negative-score reconciliation, and question reuse are BE-15 proposals with unresolved approval recorded in the backend architecture review. The implementation defaults below describe current API behavior; they are not product approval.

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

## Online exam configuration and question bank (BE-15/16)

The following CRM endpoints are also available under `/v1/institutes/:instituteId`. They require institute authentication/context, active subscription, `academic.enabled`, and `academic.exams.manage`.

| Method | Path | Success | Contract |
|---|---|---:|---|
| GET | `/institutes/:instituteId/academic-questions?subject_id=` | 200 | Active question bank entries, optionally filtered by subject; maximum 100, newest updated first; not paginated |
| POST | `/institutes/:instituteId/academic-questions` | 201 | Create an active question |
| PUT | `/institutes/:instituteId/academic-exams/:examId/configuration` | 200 | Set online purpose, availability, duration, attempt and visibility policies on a draft |
| PUT | `/institutes/:instituteId/academic-exams/:examId/papers/:paperId/questions` | 200 | Replace all question links for one draft paper |
| POST | `/institutes/:instituteId/academic-exams/:examId/publish-online` | 200 | Snapshot linked questions, schedule the exam and freeze configuration |
| GET | `/institutes/:instituteId/academic-exams/:examId/question-analytics?attempts=` | 200 | Aggregates completed/expired attempt answer data; `attempts=all|first|latest` (default `all`); read permission |

The existing `POST .../:examId/schedule` remains the offline scheduling action. `publish-online` is the online publish/schedule action and invokes the same exam eligibility snapshot flow.

### Online configuration request

`PUT .../:examId/configuration` takes a strict body; all fields below are required unless a default is stated:

```json
{
  "purpose": "practice",
  "availability_starts_at": "2027-02-01T09:00:00+05:30",
  "availability_ends_at": "2027-02-07T21:00:00+05:30",
  "duration_minutes": 45,
  "max_attempts": 0,
  "shuffle_questions": false,
  "shuffle_options": false,
  "result_visibility": "after_closing",
  "answer_visibility": "after_submission"
}
```

`purpose` is `competitive|practice`; availability timestamps require an explicit offset and end must be later than start. `duration_minutes` is a positive integer or `null` (nullable for both purposes in the current validator). `max_attempts` is an integer >=0, default 1; `0` represents unlimited practice attempts. The database procedure currently forces competitive exams to one attempt, regardless of the supplied value. Shuffle flags default false. Result visibility is `immediate_score|after_closing|after_publication` and defaults to `immediate_score` in the API; answer visibility is `after_submission|after_closing|after_publication|never` and defaults to `after_submission`. The database column default for result visibility differs (`after_publication`), so clients must send both visibility fields explicitly until this contract is reconciled.

Configuration and question links are draft-only. The existing BE-11 `exam_type` (`unit_test|monthly_test|mock_test|midterm|final|other`) is an exam classification; it is not a delivery mode or purpose. An exam remains offline unless configured with the online endpoint. Online publish requires an online draft, an availability window, at least one linked question, and at least one linked question for every paper. The online publish transaction snapshots question content, options, correct option IDs, explanation, marks and order, then transitions the exam to scheduled. The existing batch/paper eligibility rules still apply.

### Question bank request and schema

`POST /academic-questions` accepts the following strict shape:

```json
{
  "subject_id": "<uuid>",
  "question_type": "single_choice",
  "content": {"text": "Which value is prime?"},
  "options": [
    {"id": "<uuid>", "content": {"text": "4"}},
    {"id": "<uuid>", "content": {"text": "5"}}
  ],
  "correct_option_ids": ["<uuid>"],
  "explanation": {"text": "5 has only two factors."},
  "default_marks": 1,
  "default_negative_marks": 0
}
```

`question_type` supports `single_choice` and `multiple_choice`. Options must number 2–10; option IDs and correct-option IDs must be unique; correct IDs must refer to supplied options; single-choice questions require exactly one correct ID. `content` and each option `content` are arbitrary JSON objects. `explanation` is an optional JSON object or null. Positive `default_marks` defaults to 1; nonnegative `default_negative_marks` defaults to 0. The response is `{data:{question}}` and includes identity, institute/subject IDs, type, content/options/explanation, defaults, status/version and timestamps. List returns `{data:{questions:[...]}}`; only active records are returned. No question edit, archive, delete, chapter/topic/difficulty filter, or question-version management route is exposed.

To attach questions, send `PUT .../:examId/papers/:paperId/questions` with `{ "questions": [{"question_id":"<uuid>","question_order":0,"marks":1,"negative_marks":0}] }`. `questions` is required, has 1–300 strict entries, order is an integer >=0, marks >0, and negative marks >=0 (default 0). This replaces the full paper selection. Database uniqueness prevents duplicate order positions within a paper. The response reports exam ID, paper ID and question count.

Question text and options are JSON content. The API does not define a mathematical equation format, image object schema, upload endpoint, storage provider, or signed media access contract. Do not assume image URLs or binary upload support. Draft links reference the current bank question; published snapshot content is immutable and later bank edits (no edit route is currently exposed) do not alter it.

### Database relationships

`academic_exams` is the exam aggregate. `academic_exam_subjects` stores its papers and subject relationship; participating batches are a many-to-many exam relation. Scheduling persists eligible enrollment/student/batch-assignment identity per paper in `academic_student_exam_results`, which is the frozen roster consumed by staff eligibility, official results and student discovery. Online bank records are institute/subject scoped in `academic_questions`; draft paper selection is stored in `academic_exam_question_links`; online publication copies question/option/correct-answer/explanation/marking data into immutable `academic_exam_question_snapshots`. Attempt and answer tables exist in the schema, but the student runtime routes/RPCs to write or serve them are not exposed in the inspected branch.

### Supported scope and unavailable operations

| Requested operation | Current contract |
|---|---|
| Offline exam creation/scheduling/results | Supported by BE-11/12 endpoints above and [exam-results.md](exam-results.md) |
| Online competitive/practice configuration | Supported by configuration endpoint; competitive attempts are hard-coded to one, practice can use `max_attempts: 0` for unlimited |
| Question creation/listing and paper selection | Supported as above; listing is subject-filtered only and capped at 100 |
| Exam duplication, question editing/archive, direct authored exam questions | No route is implemented |
| Rescheduling or reopening scheduled/published exams | No route; lifecycle edits are draft-only; cancellation is supported by BE-11 |
| Competitive student discovery/question delivery, attempt start/resume, answer save/clear/review markers, submit, expiry, or official result/history | No route is implemented in the inspected backend source. Practice discovery/history and completed-attempt review GETs exist; they cannot create or update attempts |
| Scheduled expiry worker or attempt invalidation/reattempt | No route/worker is implemented |

The question analytics endpoint returns `{data:{attempt_basis,unique_participants,participating_students,completed_attempts,questions}}`; question entries include snapshot question identity/order/type/content, attempt count, correct/incorrect/unanswered counts, nullable accuracy percentage and option selection counts. It is not a live attempt monitor and is not a substitute for a participation endpoint.

## Backend source snapshot and integration note

The newer contracts above were inspected in local backend branch `feat/be16-examination-attempt-engine` at `08217c2` (BE-20). The local backend `dev`/`origin/dev` ref remains at `baa633d` (BE-14), and GitHub was unreachable from this environment; this document therefore records the available BE-16–BE-20 branch contracts and does not certify that the remote `dev` branch contains them. `docs/features/be-20-final-examination-integration-verification.md` on that branch reports online attempt lifecycle and end-to-end/load verification as incomplete.
