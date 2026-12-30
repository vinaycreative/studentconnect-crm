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

## Online configuration and question bank (BE-15; implemented contracts in BE-16 branch)

The following CRM APIs are under `/v1/institutes/:instituteId`. They require institute authentication/context, active subscription, `academic.enabled`, and `academic.exams.manage`, except question analytics, which requires `academic.exams.read` or `academic.exams.manage` plus exam read scope.

| Method | Path | Contract |
|---|---|---|
| GET | `/academic-questions?subject_id=` | Active bank questions, optional subject filter, max 100, newest updated first; not paginated |
| POST | `/academic-questions` | Create a question |
| PUT | `/academic-exams/:examId/configuration` | Set online configuration on a draft |
| PUT | `/academic-exams/:examId/papers/:paperId/questions` | Replace all linked questions on one draft paper |
| POST | `/academic-exams/:examId/publish-online` | Snapshot questions and transition a configured online exam to scheduled |
| GET | `/academic-exams/:examId/question-analytics?attempts=all|first|latest` | Read aggregated evaluated/expired attempt answers |

`exam_type` remains the classification (`unit_test|monthly_test|mock_test|midterm|final|other`). Online status is selected by the configuration's `purpose` (`competitive|practice`); offline exams have no online configuration. Configuration body fields are all required: `purpose`, offset timestamps `availability_starts_at` and `availability_ends_at` (end later than start), nullable positive integer `duration_minutes`, integer `max_attempts` (default 1; zero means unlimited practice attempts), `shuffle_questions`, `shuffle_options`, `result_visibility` (`immediate_score|after_closing|after_publication`, API default `immediate_score`), and `answer_visibility` (`after_submission|after_closing|after_publication|never`, default `after_submission`). The database currently forces competitive attempts to one. Send both visibility fields explicitly because the database column default for result visibility differs from the API default.

Question create accepts strict `{subject_id,question_type,content,options,correct_option_ids,explanation?,default_marks?,default_negative_marks?}`. Types are `single_choice|multiple_choice`; options have UUID `id` and arbitrary JSON-object `content` (2–10 options). Correct IDs must be unique and refer to options; single choice requires exactly one. Marks default to 1, negative marks to 0. No edit/archive/delete endpoint or question image/equation/media contract is implemented. Selection accepts `{questions:[{question_id,question_order,marks,negative_marks?}]}` with 1–300 entries; it replaces the complete paper selection. Publication requires availability and at least one linked question on every paper. It snapshots question content, options, correct IDs, explanation, marks, and ordering. Draft links use current bank records; published snapshots are immutable.

Question analytics returns `{data:{attempt_basis,unique_participants,participating_students,completed_attempts,questions}}`. Each question includes snapshot identity/order/type/content, attempt count, correct/incorrect/unanswered counts, nullable accuracy, and option-selection counts. It is aggregate analytics, not live participation monitoring.

## Online runtime implementation boundary (BE-16 through BE-20)

The inspected backend source does **not** expose online student attempt start/resume, question delivery, answer save/clear, review marking, submit, or expiry-worker routes. Student credential issuance is also absent. Practice discovery, progress, own attempt history, and completed attempt review are read-only routes; see [exam-practice-notifications.md](exam-practice-notifications.md). Online attempt evaluation is not integrated into official `academic_student_exam_results`, so online results cannot currently feed official marks publication, rankings, rewards, achievements, or academic reports. Do not represent these as available CRM workflows.

Other unsupported examination operations: duplication, reschedule/reopen, archive/delete, editing or archiving bank questions, question-media uploads, and direct question creation inside an exam. Scheduling an exam creates supported in-app notification events; reminder scheduling and reschedule/cancel notices are not implemented.

**Source verification:** these BE-15–BE-20 routes and limitations were checked in local cached backend ref `origin/feat/be16-examination-attempt-engine` at `08217c2`. The local backend `dev` ref remains `baa633d` (BE-14); remote refs could not be refreshed in this workspace. Confirm the merge commit on backend `dev` before treating this as a direct `dev`-branch audit.

## Response shapes

The list endpoint returns `{data:{exams:ExamWithRelations[]},pagination:{total,limit,offset}}`; detail returns `{data:{exam:ExamWithRelations}}`; create/update/replace/action returns `{data:{...rpc_result,exam:ExamWithRelations}}`; eligibility returns `{data:{students:EligibilityRow[],snapshot:boolean},pagination:{total,limit,offset}}`.

`ExamWithRelations` is the examination row plus `batches`, `courses`, and `papers`. Batch/course entries are backend summaries; paper entries are `academic_exam_subjects` rows ordered by `sort_order`, then ID. Eligibility rows include `exam_subject_id`, `enrollment_id`, `batch_assignment_id`, `batch_id`, `student_id`, enrollment code, student names, and attendance status for non-drafts. Draft eligibility is live (`snapshot:false`); after scheduling, the persisted roster is returned (`snapshot:true`). Empty collections are arrays and totals are zero.

## Field validation reference

| Field | Validation and behavior |
|---|---|
| `name` | Required on create; trimmed 1–200 characters |
| `description` | Optional, nullable, max 4000 characters |
| `exam_type` | Required on create; `unit_test|monthly_test|mock_test|midterm|final|other` |
| `start_date`, `end_date` | Required ISO calendar dates; end on/after start |
| `batches` | Replacement requires an array of at most 100 unique UUIDs |
| `papers` | Replacement requires an array of at most 100 papers |
| Paper `subject_id` | Optional UUID or null; when set must be active and compatible with every participating course |
| Paper `title` | Required, trimmed 1–200 characters |
| Paper `max_marks` | Required positive number, max 999999.99 |
| Paper `passing_marks` | Optional nullable number from zero through `max_marks` |
| Paper `starts_at`, `ends_at` | Nullable offset timestamps supplied together; end later than start; required before scheduling |
| Paper `instructions` | Optional nullable text, max 4000 characters |
| Paper `sort_order` | Optional integer >= 0; defaults to zero |
| Cancel `reason` | Optional nullable string, max 1000 characters |

Requests are strict: unknown body/query keys fail with `400 VALIDATION_ERROR`. Use the institute timezone for user-facing schedule entry, then send explicit-offset timestamps. Backend timezone conversion and scheduling validation are authoritative.

## Lifecycle prerequisites

| Transition/action | Prerequisites |
|---|---|
| Create | Creates a draft; does not create roster rows |
| Edit / replace batches / replace papers | Draft only |
| Offline schedule | At least one batch and paper; every paper has start/end; batches are active/upcoming in active courses; subjects are active and shared by all participating courses; paper timestamps fall within the exam period in institute local time |
| Start | Exam must be `scheduled` |
| Complete | Exam must be `in_progress` |
| Cancel | Allowed from `draft`, `scheduled`, or `in_progress`; optional reason is stored with actor/time |
| Reschedule / reopen / archive / delete | No endpoint exists |

Successful scheduling atomically snapshots eligible enrollments per paper. Eligibility requires an active/on-hold course enrollment and a batch assignment effective on the paper's institute-local start date. Later batch changes do not rewrite the scheduled roster. Transitions outside the supported path return a conflict; do not locally simulate a lifecycle change.

## Error contract

Errors use the common `{error:{code,message}}` envelope. Relevant exam codes include `EXAM_NOT_FOUND`, `EXAM_ACTION_INVALID`, `EXAM_TRANSITION_INVALID`, `EXAM_IMMUTABLE`, `EXAM_BATCHES_REQUIRED`, `EXAM_BATCHES_INVALID`, `EXAM_BATCH_INVALID`, `DUPLICATE_EXAM_BATCH`, `EXAM_PAPERS_REQUIRED`, `EXAM_PAPERS_INVALID`, `EXAM_PAPER_NOT_FOUND`, `EXAM_PAPER_OUTSIDE_PERIOD`, `EXAM_PAPER_TIME_INVALID`, `EXAM_PAPER_TIME_REQUIRED`, `EXAM_SUBJECT_INVALID`, `EXAM_SUBJECT_COURSE_MISMATCH`, `BATCH_ASSIGNMENT_MISMATCH`, `BRANCH_ACCESS_DENIED`, `PROFESSOR_BATCH_SCOPE_DENIED`, and `EXAM_SCOPE_DENIED`. Mutations can also return `403 SUBSCRIPTION_REQUIRED`, `403 SUBSCRIPTION_READ_ONLY`, `403 ENTITLEMENT_DISABLED`, or `403 ENTITLEMENT_LIMIT_EXCEEDED` when the institute's counted examination quota is reached. Request validation returns 400; invalid lifecycle/resource state generally returns 409; unauthorized scope returns 403. Preserve useful backend messages and do not expose data after authorization failures.

## Online configuration example

```http
PUT /v1/institutes/{instituteId}/academic-exams/{examId}/configuration
Authorization: Bearer {institute_access_token}
Content-Type: application/json
```

```json
{
  "purpose": "practice",
  "availability_starts_at": "2027-02-01T09:00:00+05:30",
  "availability_ends_at": "2027-02-07T21:00:00+05:30",
  "duration_minutes": null,
  "max_attempts": 0,
  "shuffle_questions": false,
  "shuffle_options": false,
  "result_visibility": "immediate_score",
  "answer_visibility": "after_submission"
}
```

This saves configuration on a draft. It does not publish the exam or create student attempts. Online publication is a separate action and is rejected until backend question and eligibility requirements pass.
