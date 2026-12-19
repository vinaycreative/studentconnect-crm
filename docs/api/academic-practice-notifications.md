# Practice Learning & Examination Notifications (BE-17)

This document separates student-token APIs from institute CRM APIs. The CRM can configure online practice exams through [examinations.md](examinations.md), but there are no staff APIs to create attempts, save answers, submit, or manage practice history.

## Student authentication and eligibility

All `/v1/student/...` endpoints below require the separate student-scoped bearer token. Institute-scoped practice routes resolve the active student profile from the token and `instituteId`; callers cannot pass a `studentId`. Profile lookup uses `students.auth_id`. Student account/JWT issuance is not part of the inspected backend branch, so these endpoints require that authentication foundation to exist.

Practice discovery uses the BE-11 frozen exam roster and active or on-hold enrollments. Practice attempt rows are separate from official `academic_student_exam_results` and do not enter academic reporting or official grades.

## Practice read APIs

| Method | Path | Query | Response |
|---|---|---|---|
| GET | `/student/institutes/:instituteId/practice-tests` | `subject_id`, `search` (trimmed, max 100), `status` (`available|in_progress|completed|unattempted`), `limit` 1–100 default 20, `offset` >=0 default 0 | `{data:{practice_tests:[...]},pagination}` |
| GET | `/student/institutes/:instituteId/practice-progress` | None | `{data:{practice_test_count,attempt_count,completed_attempt_count,average_percentage,accuracy_percentage,correct,incorrect,unanswered,recent_attempts}}` |
| GET | `/student/institutes/:instituteId/practice-tests/:examId/attempts` | None | Own attempt history for that online practice exam |
| GET | `/student/institutes/:instituteId/practice-tests/:examId/attempts/:attemptId/review` | None | Completed attempt, result summary, question snapshots, answer selections, correct option IDs and explanations when released |

Discovery items include exam identity/name/description, subjects, total question count, maximum marks, duration and availability, attempt limit/count, remaining attempts, personal best/latest percentage and current practice status. `max_attempts: 0` is returned as `attempt_limit: null` and `remaining_attempts: null` (unlimited). This endpoint lists scheduled/in-progress online practice exams whose availability has not ended and the student has an eligible frozen roster row.

Progress aggregates all the student's practice attempts. `average_percentage` averages visible completed-attempt percentages; `accuracy_percentage` is correct divided by correct plus incorrect, excluding unanswered questions. A zero denominator returns `null`. Recent attempts are capped at 20. Until results are visible, score/answer fields are `null`; this endpoint does not page through history.

Attempt history fields include attempt ID/number/status, start/deadline/submission/evaluation timestamps, question counts, correct/incorrect/unanswered counts and marks/percentage. It returns the authenticated student's attempts only. If result policy has not released scores, all score/count fields are null. Review requires evaluated/expired status, matching student and practice purpose. It returns `403 PRACTICE_REVIEW_NOT_AVAILABLE` until both result and answer visibility policies allow review. Otherwise question rows include snapshot content/options/correct IDs/explanation/marks and the saved answer row.

The backend exposes no practice `POST` attempt-start, resume, answer-save, bulk-save, clear-answer, review-marker, submit, expiry, or retry endpoint. The history/review GET routes only read persisted records; they cannot create those records.

## Student notifications

| Method | Path | Query/body | Response |
|---|---|---|---|
| GET | `/student/notifications` | `unread_only=true|false` (default false), `limit` 1–100 default 30, `offset` >=0 default 0 | `{data:{notifications:[...]},pagination}` |
| GET | `/student/notifications/unread-count` | None | `{data:{unread_count}}` |
| PATCH | `/student/notifications/:notificationId/read` | None | `{data:{notification:{id,read_at}}}` |
| POST | `/student/notifications/read` | `{notification_ids: UUID[]}`; 1–100 | `{data:{updated_count}}` |
| POST | `/student/notifications/read-all` | Empty/omitted body | `{data:{updated_count}}` |

Notification rows include `id`, `institute_id`, `notification_type`, `title`, `message`, `action_data`, `read_at`, `created_at`, and `expires_at`. Student RLS scopes reads and writes to the linked profile. A notification action pointer does not itself authorize access to its target.

Implemented in-app exam events are `exam_scheduled` for offline scheduling, `online_exam_published` for competitive exam publication, `practice_test_available` for practice publication, and `results_published` for official result publication. Notification writes share the triggering transaction and use per-student idempotency keys. Reminder scheduling, reschedule/cancel notices, and practice attempt completion notifications are not implemented. Notification preference schema in the CRM student profile is not currently used as a configurable exam reminder contract.

## CRM question analytics

`GET /v1/institutes/:instituteId/academic-exams/:examId/question-analytics?attempts=all|first|latest` requires institute auth/context and either `academic.exams.read` or `academic.exams.manage`. The strict `attempts` value defaults to `all`; it selects all completed/expired attempts, the first attempt per student, or latest attempt per student. Response: `{data:{attempt_basis,unique_participants,participating_students,completed_attempts,questions:[...]}}`. Each question includes snapshot identity/order/type/content, attempt and correctness counts, unanswered count, nullable accuracy percentage and option-selection counts. This is aggregate analytics, not administrative live participation monitoring. It relies on answer data but no supported attempt-writing API is currently exposed.

## Result and answer visibility

Configured `result_visibility` values are `immediate_score|after_closing|after_publication`; configured `answer_visibility` values are `after_submission|after_closing|after_publication|never`. Only completed practice attempts can show results/review. `after_closing` releases when the exam is completed or its availability end has passed; `after_publication` requires `results_published_at`. Discovery/history/progress null protected score fields before release. Review also requires answer release and withholds answer keys/explanations until then.

There is a default mismatch in the inspected backend: the configuration API defaults result visibility to `immediate_score`, but the database column default is `after_publication`. CRM should send both policy values explicitly. Practice `after_publication` has no separate practice publication endpoint and can therefore remain unavailable. Answer key exposure in practice review also has no question-reuse guard for later competitive exams.

## Current backend source note

The detailed BE-16–BE-20 contract is from the locally available backend branch `feat/be16-examination-attempt-engine` at `08217c2`. Local backend `dev`/`origin/dev` remains `baa633d` (BE-14); GitHub was unreachable during this task. See [examinations.md](examinations.md) for the provenance limitation.
