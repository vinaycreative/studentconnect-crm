# Practice Learning & Examination Notifications (BE-17, in progress)

Student endpoints require a student-scoped bearer token. Institute-scoped student endpoints resolve the active profile from that token and institute; callers cannot provide a student ID.

## Student practice endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/v1/student/institutes/:instituteId/practice-tests` | Eligible online practice tests; filters `subject_id`, `search`, `status` (`available`, `in_progress`, `completed`, `unattempted`), `limit`, `offset` |
| GET | `/v1/student/institutes/:instituteId/practice-progress` | Whole-dataset attempt counts, distinct completed tests, average percentage, accuracy, answer counts and recent attempts |
| GET | `/v1/student/institutes/:instituteId/practice-tests/:examId/attempts` | This student's attempt history for an authorized practice test |
| GET | `/v1/student/institutes/:instituteId/practice-tests/:examId/attempts/:attemptId/review` | Completed practice attempt result, saved answers, correct answers and explanations |

Progress uses completed attempt percentage as a per-attempt normalized value. Accuracy is `correct / (correct + incorrect)`; unanswered questions do not count as attempted. Empty denominators return `null`. Attempt history pages through the full attempt set before aggregating; recent activity is capped to 20 items in the response.

Practice discovery is scoped by the frozen BE-11 roster, active profile and active/on-hold enrollment. It returns no answer keys. Practice review verifies the attempt belongs to the authenticated student's profile and that the exam purpose is `practice` before returning answer keys.

Scores and answer keys follow the exam's configured `result_visibility` and `answer_visibility` policies. Until released, score fields in discovery/history/progress are `null`, and answer review returns `403 PRACTICE_REVIEW_NOT_AVAILABLE`. Practice review can reveal correct answers and explanations. The question bank does not prevent reuse of a disclosed practice question in a competitive exam; that reuse integrity policy remains unresolved and such reuse carries an inherent disclosure risk.

## Student notifications

| Method | Path | Purpose |
|---|---|---|
| GET | `/v1/student/notifications` | Paginated own notifications; optional `unread_only=true|false` |
| GET | `/v1/student/notifications/unread-count` | Own unread count |
| PATCH | `/v1/student/notifications/:notificationId/read` | Mark one own notification read |
| POST | `/v1/student/notifications/read` | Mark up to 100 own notification IDs read |
| POST | `/v1/student/notifications/read-all` | Mark all own notifications read |

Database RLS scopes reads and `read_at` writes to linked profiles. Notification navigation data is a resource pointer and does not grant access.

## CRM analytics endpoint

`GET /v1/institutes/:instituteId/academic-exams/:examId/question-analytics?attempts=all|first|latest` requires `academic.exams.read` or `academic.exams.manage` and existing exam RLS scope. It reports distinct students separately from attempt counts, question correctness/unanswered counts, accuracy and option-selection counts. Default is all completed attempts; first/latest choose one completed attempt per student. Question analytics reads immutable snapshots, not current question-bank content.

## Notifications implemented

Scheduling an exam creates one in-app event per active linked student in the frozen eligible roster. Practice publication uses `practice_test_available`; online competitive uses `online_exam_published`; offline uses `exam_scheduled`. Official result publication emits `results_published`. Stable per-student event keys and unique partial indexes make retries idempotent; notification insertion shares the schedule/result transaction.

Reminders, reschedule/cancel notices and practice attempt completion notices are not implemented yet. Student sign-in/token issuance and transactional attempt start/answer/submit APIs are still required for end-to-end Student Portal use.

## Request and response details

All endpoints are relative to `/v1`. Query parameters are strict; unknown keys are rejected. `limit` defaults to 50 and is 1–100; `offset` defaults to 0 and must be nonnegative. Practice discovery additionally accepts a UUID `subject_id`, trimmed `search`, and status `available|in_progress|completed|unattempted`. Notification list accepts `unread_only` as a boolean.

The practice list response is `{data:{exams:[...], ...},pagination:{total,limit,offset}}`; progress is `{data:{...}}`; attempt history is `{data:{exam:{id,name},attempts:[...]}}`; review is `{data:{exam:{id,name},attempt,result,questions:[...]}}`. Review question entries contain snapshot question/paper/order/type/content/options/correct IDs/explanation/marks/negative marks and the student's answer (or null). These projections are not administrative attempt monitoring APIs.

A notification list returns `{data:{notifications:[...]},pagination:{total,limit,offset}}`; unread count returns `{data:{unread_count:number}}`. Mark-one uses `PATCH` with no body; mark-many accepts `{notification_ids:[UUID,...]}` with 1–100 unique IDs; mark-all accepts an empty JSON body or no body. Mutations return updated notification rows/count in `{data:...}`. A notification is private to the authenticated student profile; submitting another student's ID is not supported.

Question analytics accepts only `attempts=all|first|latest` (default `all`) and returns no pagination. `unique_participants` counts students with evaluated/expired attempts in the exam; `participating_students` counts students in the selected attempt basis; `completed_attempts` counts selected attempts. Per-question accuracy is `correct / selected attempts * 100`; unanswered includes selected attempts with no answer row or an answer not counted correct/incorrect. Option counts count selected answers containing each option ID. These are aggregates over immutable published question snapshots.

## Visibility and error handling

Result metrics are hidden until `result_visibility` permits release; hidden score fields are null. Correct answers and explanations are returned only when `answer_visibility` permits review. A review blocked by either policy returns `403 PRACTICE_REVIEW_NOT_AVAILABLE`. Missing or ineligible practice exams return `404 PRACTICE_TEST_NOT_FOUND`; an attempt not owned by the caller or not complete returns `404 PRACTICE_ATTEMPT_NOT_FOUND`. The API requires an existing linked student profile; student identity comes from the token, never a request parameter.

The notification read/write routes enforce ownership with row-level security. Resource pointers in notification payloads are navigation hints only and do not grant access to the referenced resource. No public notification API, CRM notification administration API, scheduled reminder API, or attempt-completion notification is implemented.

## Examples

```http
GET /v1/student/institutes/{instituteId}/practice-tests?status=available&limit=20&offset=0
Authorization: Bearer {student_access_token}
```

```json
{"data":{"exams":[]},"pagination":{"total":0,"limit":20,"offset":0}}
```

```http
POST /v1/student/notifications/read
Authorization: Bearer {student_access_token}
Content-Type: application/json
```

```json
{"notification_ids":["<notification UUID>"]}
```

The backend has no student sign-in/token issuance contract in this module, so these APIs cannot currently be exercised end to end without an independently provisioned student session.
