# Examination Results & Grading API (BE-12)

This document covers the official BE-11/12 examination result rows. Online configuration and question snapshots are described in [examinations.md](examinations.md). Practice read APIs and result visibility are described in [academic-practice-notifications.md](academic-practice-notifications.md).

These are privileged CRM institute endpoints; no student-authenticated endpoints are exposed. Every route requires institute bearer authentication and context. Reads require either `academic.exams.read` or `academic.exams.manage`. Mark entry/review requires active subscription, `academic.enabled`, and `academic.exams.manage`; publication requires `academic.exams.publish`; corrections require `academic.exams.correct` (plus subscription and feature). Paths are relative to `/v1`.

| Method | Path | Success | Access |
|---|---|---:|---|
| GET | `/institutes/:instituteId/academic-exams/:examId/results` | 200 | read |
| GET | `/institutes/:instituteId/academic-exams/:examId/results/summary` | 200 | read |
| GET | `/institutes/:instituteId/academic-exams/:examId/results/events` | 200 | read |
| PUT | `/institutes/:instituteId/academic-exams/:examId/results/marks` | 200 | manage |
| PUT | `/institutes/:instituteId/academic-exams/:examId/papers/:paperId/results` | 200 | manage |
| PUT | `/institutes/:instituteId/academic-exams/:examId/papers/:paperId/results/:enrollmentId` | 200 | manage |
| POST | `/institutes/:instituteId/academic-exams/:examId/results/review` | 200 | manage |
| POST | `/institutes/:instituteId/academic-exams/:examId/results/publish` | 200 | publish |
| POST | `/institutes/:instituteId/academic-exams/:examId/results/:resultId/correct` | 200 | correct |
| GET | `/institutes/:instituteId/students/:studentId/exam-results` | 200 | read |
| GET | `/institutes/:instituteId/students/:studentId/exam-results/:examId` | 200 | read |

Results filters: `branch_id`, `course_id`, `batch_id`, `subject_id`, `exam_subject_id`, `enrollment_id`, `student_id`, `attendance_status` (`pending|present|absent|excused`), `result_status` (`incomplete|passed|failed|excused`), `limit` 1–100 default 50, `offset` >=0 default 0. Events filters: `result_id`, `event_type` (`marks_entered|reviewed|corrected|published`), limit/offset. Student published history filters: `course_id`, `enrollment_id`, `exam_type` (BE-11 values), limit/offset.

Marks bodies are `{entries:[...]}` (1–200 entries). Exam-wide entries include `exam_subject_id`, `enrollment_id`, `attendance_status`, optional nullable `marks_obtained`, optional nullable `remarks`; paper entries omit `exam_subject_id`. Duplicate subject/enrollment pairs (or enrollment IDs within a paper request) are rejected. Individual paper entry takes one mark object without enrollment ID. Marks must be finite, 0..999999.99 and at most 2 decimal places. Non-present attendance requires marks absent or null; present may have missing/null marks, which is distinct from zero. Attendance values are pending, present, absent, excused.

Review accepts optional `{result_ids: UUID[]}` (1–200 unique when present). Publish accepts optional nullable `{reason}` max 1000. Correction requires `{attendance_status, reason}`; attendance must be present/absent/excused, reason 1–1000, and present requires marks (including explicit numeric value); other statuses cannot carry non-null marks. Correction remarks are nullable max 1000.

Roster response: `{data:{exam,results:[EnrollmentResult]},pagination:{total,limit,offset}}`; result summary `{data:{summary:{exam_id,exam_status,results_published_at,results_published_by,is_published,can_publish,total_enrollments,incomplete,passed,failed,excused,total_paper_rows,pending_paper_rows,ungraded_present_rows,papers}}}`. Each paper summary includes `exam_subject_id,subject_id,title,max_marks,passing_marks,total_students,pending,present,ungraded_present,absent,excused,reviewed`. `EnrollmentResult` includes enrollment/student/batch/course identifiers and names, counts (`total_papers`, `resolved_papers`, `pending_papers`, `ungraded_present_papers`, `absent_papers`, `excused_papers`), nullable totals and percentage, `result_status`, and evaluated `papers`. Paper fields include paper metadata, attendance, marks, `effective_obtained_marks`, `counted_in_totals`, `outcome`, remarks and review/entry actors/timestamps. Event list returns `{data:{events:[academic_exam_result_events rows]},pagination:{total,limit,offset}}`, newest first. Student history returns `{data:{results:[{exam,enrollment_result}]},pagination}` newest publication first; detail returns `{data:{exam,enrollments:[EnrollmentResult]}}`. It includes only completed exams with published results. Empty collections are `[]`; no enrollment rows produce total 0. `can_publish` requires completed exam, not previously published, at least one result row, no pending attendance, and no present row without marks.

Calculation rules follow approved `DEC-2026-042` (marks use integer hundredths internally): per-paper absent is failed and contributes zero obtained out of max; excused is excluded from numerator and denominator; present with null marks is incomplete; pending is incomplete. A scored paper passes if `passing_marks` is set and marks >= threshold, otherwise fails; with no threshold its outcome is `scored`. Overall result remains `incomplete` if there are no papers, any pending paper, or an ungraded present paper. If all resolved rows are excused, totals are 0 and percentage null, with overall `excused`. Otherwise percentage is obtained/max × 100 rounded half-up to two decimals; overall is failed if any paper failed, else passed. No letter grade is produced. Zero marks is a real score and can pass only when passing threshold is zero.

Bulk marks are submitted to a single database RPC (`manage_academic_exam_results`) per request, which applies the operation transactionally; any RPC failure returns an error with the database transaction rolled back. Mark entry is only permitted before publication and must reference an exam paper and eligible participating enrollment. Review with omitted `result_ids` reviews all eligible results; supplied IDs select a subset. Publication is a one-way action and requires a completed exam with complete results; reason is optional. Corrections are for published results and require a nonempty reason, preserve an event record, and recalculate the affected enrollment result. Published student history is not a student-facing API; authorization remains staff CRM permission.

Example bulk request:

```json
{"entries":[{"exam_subject_id":"<paper UUID>","enrollment_id":"<enrollment UUID>","attendance_status":"present","marks_obtained":18.5,"remarks":null}]}
```

## Online automatic evaluation boundary (BE-16/20)

The backend branch inspected for BE-16/20 has an automatic evaluator for single-choice and multiple-choice snapshot questions: the selected option ID set must exactly match the correct set; correct answers earn configured positive marks, incorrect answers deduct configured negative marks, and unanswered answers score zero. It returns answer counts, subject totals, total obtained/max marks and percentage. The evaluator does not clamp negative totals.

This evaluator is not currently connected to a supported student attempt start/save/submit API or to `academic_student_exam_results`. No CRM endpoint exposes online attempt submission, instant competitive results, official online result linkage, authorized reevaluation, attempt invalidation or reattempt. Do not send evaluator output to the BE-12 marks API as an implied integration contract. BE-12 marks validation remains `0..max_marks`, while the standalone online evaluator can calculate a negative total; the integration requires a backend contract/migration decision.

The BE-12 result roster and history represent official result rows entered and managed through these endpoints. There is no automatic online-attempt-to-official-result integration; manual CRM marks are not a contract for online automatic grading. Practice attempt records are separate and are not included in official BE-12 results or BE-13 academic reports. The CRM-authenticated `/students/:studentId/exam-results` endpoints are staff lookup endpoints and do not provide student-token access.

The inspected BE-16–BE-20 contracts came from local backend branch `feat/be16-examination-attempt-engine` at `08217c2`; local `dev`/`origin/dev` remains at `baa633d`. See the source-snapshot note in [examinations.md](examinations.md).

Mutation responses wrap the RPC result in `{data:...}`. Database error codes include `EXAM_NOT_FOUND`, `EXAM_NOT_COMPLETED`, `EXAM_NOT_GRADABLE`, `EXAM_RESULTS_ALREADY_PUBLISHED`, `EXAM_RESULTS_NOT_PUBLISHED`, `EXAM_RESULTS_INCOMPLETE`, `EXAM_ROSTER_EMPTY`, `EXAM_RESULT_NOT_FOUND`, `EXAM_RESULT_STATUS_INVALID`, `EXAM_RESULT_ENTRIES_INVALID`, `EXAM_RESULT_ACTION_INVALID`, `EXAM_PAPER_NOT_FOUND`, `STUDENT_NOT_IN_EXAM_ROSTER`, `DUPLICATE_RESULT_ENTRY`, `MARKS_NOT_ALLOWED_FOR_STATUS`, `INVALID_MARKS`, `CORRECTION_REASON_REQUIRED`, `EXAM_RESULT_EVENT_IMMUTABLE`, `EXAM_RESULT_IDENTITY_IMMUTABLE`, `PROFESSOR_SUBJECT_SCOPE_DENIED`, and `EXAM_SCOPE_DENIED`. Request-schema failures return `400 VALIDATION_ERROR`; database lifecycle and roster conflicts map to 409, scope/permission failures to 403. Student detail returns `404 PUBLISHED_EXAM_RESULT_NOT_FOUND` if the exam is not published/completed or the student has no result. Backend source: result routes/schemas/controllers/service/repository/calculator and migration `20261216200031_be12_academic_exam_results.sql`.
