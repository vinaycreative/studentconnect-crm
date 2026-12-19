# Academic Performance & Reporting API

Source: StudentConnect backend BE-13 reporting implementation in `src/modules/academic/reporting/` and migration `20261216200032_be13_academic_reporting_rpcs.sql`. The reports are read-only aggregates over attendance, assignments, official examinations, enrollment and batch data. They do not expose financial metrics. Local backend `dev` remains at BE-14 (`baa633d`); local BE-16–BE-20 branch reports no online competitive result integration. See the source-snapshot note in [examinations.md](examinations.md).

## Scope, authentication and authorization

All paths include `/v1` and are privileged institute CRM routes. These are not student-facing endpoints. Every request requires institute Bearer authentication and matching institute context. Reads require at least one of `academic.attendance.read`, `academic.attendance.manage`, `academic.assignments.read`, `academic.assignments.manage`, `academic.exams.read`, `academic.exams.manage`, `academic.courses.read`, or `academic.batches.read`.

The routes do not attach active-subscription or `academic.enabled` middleware. Report queries still enforce institute membership, authorized branch scope and, for a restricted professor, effective teaching assignment scope. A professor's reports include only batches the professor is assigned to teach for the selected date window. Branch restrictions apply to all reports. Do not treat a report permission as bypassing resource scope.

## Endpoint index

| Method | Path | Purpose | Success |
|---|---|---|---:|
| GET | `/v1/institutes/:instituteId/academic-reports/overview` | Institute/branch operational summary | 200 |
| GET | `/v1/institutes/:instituteId/academic-reports/students/:studentId` | Per-enrollment student performance | 200 |
| GET | `/v1/institutes/:instituteId/academic-reports/batches/:batchId` | Batch aggregates and paginated student breakdown | 200 |
| GET | `/v1/institutes/:instituteId/academic-reports/courses/:courseId` | Course aggregates across authorized batches | 200 |
| GET | `/v1/institutes/:instituteId/academic-reports/subjects/:subjectId` | Subject performance grouped by course | 200 |

## Common filters and response rules

All query schemas are strict: unknown query fields are rejected. UUID filters must be valid UUIDs. `from_date` and `to_date` are ISO date-only strings (`YYYY-MM-DD`); when both are provided, `to_date` must be on or after `from_date`. Date intervals are inclusive.

Attendance includes finalized sessions only. Assignment reports include `published` and `closed` assignments. Examination reports include completed exams with published results only, except overview's examination counts, which include all lifecycle states. Returned ratios are percentages rounded to two decimal places. Where the denominator is zero, percentages are `null`; aggregate sums/counts return zero and collections return `[]`. Batch report student pagination is `limit` 1–100 (default 50), `offset` >=0 (default 0), ordered by last name (nulls last), first name, enrollment code. The outer response has `{data: report, pagination:{total,limit,offset}}`; other reports return `{data: report}` without pagination.

## Institute and branch overview

`GET /v1/institutes/:instituteId/academic-reports/overview`

| Query | Type / rule |
|---|---|
| `branch_id` | Optional UUID; must be in caller's authorized branches |
| `from_date`, `to_date` | Optional inclusive ISO date range |

Returns `{data:{branch_id,active_courses,active_batches,eligible_students,lectures,daily_attendance,lecture_attendance,assignments,examinations}}`.

- `active_courses` counts active courses institute-wide; for branch scope, a course is counted when available to all branches or explicitly to that branch.
- `active_batches` counts active batches in the authorized/selected branch scope and, for professors, assigned batches.
- `eligible_students` counts distinct active or on-hold enrollments in authorized/selected branches. Professor scope further requires an assignment to a scoped batch.
- `lectures` is a count object with `scheduled`, `in_progress`, `completed`, `cancelled`; its date range uses the lecture start timestamp converted to institute timezone.
- Each attendance object has `sessions`, `present`, `late`, `absent`, `excused`, `attended`, `eligible_marks`, `attendance_percentage`. `attended = present + late`; `eligible_marks = present + late + absent`; excused is omitted from the percentage denominator.
- `assignments` reports `published`, `closed`, and `pending_evaluations`. Assignment date filtering uses `published_at` converted to institute timezone. Pending evaluations count submitted submissions for scoped/visible students.
- `examinations` counts `draft`, `scheduled`, `in_progress`, `completed`, `cancelled`, and `published` (completed exams with non-null `results_published_at`). Date filtering uses exam date overlap. A selected branch only includes exams linked to a batch in that branch; exams spanning unauthorized/out-of-scope batches are excluded to avoid leaking cross-branch totals.

An institute-wide overview with no matching rows returns zero counts; attendance percentages are null when no eligible marks exist.

## Student academic performance

`GET /v1/institutes/:instituteId/academic-reports/students/:studentId`

| Query | Type / rule |
|---|---|
| `course_id`, `batch_id`, `subject_id` | Optional UUID filters |
| `from_date`, `to_date` | Optional inclusive ISO dates |

Returns `{data:{student:{id,student_code,first_name,last_name,status},enrollments:[...]}}`. The response is separated by course enrollment; different course enrollments are never combined. Each enrollment includes `enrollment_id`, `enrollment_code`, status/admission/completion dates, `branch_id`, nested `course:{id,code,name}`, effective `batch_allocations`, `daily_attendance`, `lecture_attendance`, `assignments`, and `examinations`.

Attendance objects include session and status counts, attended/eligible mark counts, percentage, and (for lecture attendance) `by_subject` rows with subject identity and the same metrics. Only finalized daily/lecture sessions count. Present and late count as attended; present, late and absent form the denominator; excused does not. A zero denominator yields null percentage.

Assignment metrics include `eligible_assignments`, `submitted_assignments`, `pending_assignments`, `overdue_assignments`, `on_time_submissions`, `late_submissions`, `completion_percentage`, `evaluated_assignments`, `pending_evaluations`, `awarded_marks`, `max_marks`, and `grading_percentage`. Eligible assignment targets are evaluated for the enrollment at the assignment publication date using institute-local date and effective batch assignment. Published/closed assignment dates are filtered by local publication date. Pending means no submission and no due date or due date >= current server time; overdue means no submission and due date < current server time. Completion is submitted/eligible × 100. Grading percentage is total evaluated marks / corresponding max marks × 100, only for evaluated submissions with a configured max; zero denominator yields null.

Examination metrics include `published_exams`, `passed`, `failed`, `excused`, total obtained/max marks, percentage, `history`, and `by_subject`. History is per published completed exam, with exam identity/type/dates/publication timestamp, totals/percentage/status, and paper details. Only published exam results are included; exam date filters use date overlap. Absent papers contribute zero marks and max marks and fail; excused papers are excluded from totals; pending or ungraded present marks are not included because only published complete exams are selected. Percentages use weighted totals, not an average of per-exam percentages. `by_subject` groups papers by subject and returns paper count and weighted marks/percentage. No eligible enrollments returns `enrollments: []`; a valid student with no performance rows still returns the student and an empty enrollment array. Unknown student returns `404 STUDENT_NOT_FOUND`.

## Batch performance

`GET /v1/institutes/:instituteId/academic-reports/batches/:batchId`

| Query | Type / rule |
|---|---|
| `exam_id`, `subject_id` | Optional UUID filters for examination metrics; subject also filters lecture attendance and assignments |
| `from_date`, `to_date` | Optional inclusive date range |
| `limit` | Integer 1–100, default 50 |
| `offset` | Integer >=0, default 0 |

Returns `{data:{batch,eligible_student_count,daily_attendance,lecture_attendance,assignments,examinations,students},pagination}`. The pagination object is also present inside the RPC report but the HTTP controller removes it from `data` and returns it at the top level.

`batch` contains ID, code, name, status, branch ID and course identity. Eligible student count and student rows are based on effective batch allocations overlapping the requested date range. Student rows contain student/enrollment identity/status plus `daily_attendance_percentage`, `lecture_attendance_percentage`, `assignment_completion_percentage`, and `exam_percentage`; unavailable denominator yields null.

Batch attendance aggregates finalized sessions, with `sessions`, status counts, attended, eligible marks and percentage. Lecture attendance honors `subject_id`; daily attendance does not. Assignment aggregate fields: `eligible_pairs`, `submitted`, `pending`, `overdue`, `on_time`, `late`, `completion_percentage`, `evaluated`, `pending_evaluations`, `awarded_marks`, `max_marks`, `grading_percentage`. Assignment targets are batch-target rows; effective enrollments at the local publication date form target pairs. Exams include only completed/published exams; `exam_id` and `subject_id` filter this set. Examination aggregate fields are `published_exams`, `participation_count`, `result_distribution:{passed,failed,excused}`, total obtained/max marks, and weighted percentage. The student page is selected after the aggregate is calculated, so aggregate values describe the full filtered batch dataset, not just the current page.

Unknown batch returns `404 BATCH_NOT_FOUND`; inaccessible branch or professor scope returns 403. Empty batch datasets return zero counts, empty students and null percentages as appropriate.

## Course performance

`GET /v1/institutes/:instituteId/academic-reports/courses/:courseId`

Filters: optional `subject_id` UUID, `from_date`, `to_date`.

Returns `{data:{course,participating_batch_count,eligible_student_count,daily_attendance,lecture_attendance,examinations,batches}}`. `course` is `{id,code,name,status}`. Batches contains authorized/teaching-scope batch summaries ordered by name then ID. Eligible student count is distinct effective enrollment assignments in the scoped batches that overlap the date filter.

Attendance fields use the common attendance metric definition above. Subject filter affects lecture attendance and examinations. Examination summary contains `published_exams`, weighted `total_obtained_marks`, `total_max_marks`, and `percentage`; only completed exams with published results contribute. This report does not include assignment metrics. A valid course with no matching batches returns zero counts, empty batches and null percentages when denominators are zero. Unknown course returns `404 COURSE_NOT_FOUND`.

## Subject performance

`GET /v1/institutes/:instituteId/academic-reports/subjects/:subjectId`

Filters: optional `course_id`, `batch_id` UUIDs, and `from_date`, `to_date`.

Returns `{data:{subject:{id,code,name,status},by_course:[...]}}`. Results are grouped strictly by course so separate courses are not combined. Each `by_course` row contains `course:{id,code,name}`, `lecture_attendance` metrics, and `examinations:{published_exams,total_obtained_marks,total_max_marks,percentage}`. Lecture attendance includes finalized lecture sessions for this subject; examinations include completed published exam papers for this subject. Batch filter scopes both. No assignment or daily-attendance metrics are returned by this endpoint. Courses with no matching data still appear in the course catalog association with zero session/exam counts and null percentages. Unknown subject returns `404 SUBJECT_NOT_FOUND`.

## Error handling and limitations

Errors use the common `{error:{code,message}}` envelope described in [README.md](README.md). Relevant reporting codes include `VALIDATION_ERROR`, `INVALID_DATE_RANGE`, `PAGINATION_INVALID`, `INSTITUTE_ACCESS_DENIED`, `PERMISSION_DENIED`, `BRANCH_ACCESS_DENIED`, `PROFESSOR_BATCH_SCOPE_DENIED`, `STUDENT_NOT_FOUND`, `BATCH_NOT_FOUND`, `COURSE_NOT_FOUND`, and `SUBJECT_NOT_FOUND`. Invalid inputs map to 400, missing resources to 404, and authorization/scope failures to 403.

These reports are live database aggregations; no historical snapshot or trend-series endpoint exists. Dates select records according to each metric's documented event date (attendance date, assignment publication local date, lecture start local date, or examination date overlap). Current assignment pending/overdue values depend on current server time. Some metrics are not directly comparable: overview counts assignment lifecycle totals, while student/batch assignment metrics use effective target pairs; student exam history weights all counted papers across published exams. No report exposes finance metrics, assignment submission content, or unpublished exam marks.

### Online and practice examination boundary (BE-16–BE-20)

BE-13 examination metrics read completed exams with published official result rows (`academic_student_exam_results`). Online competitive attempt evaluation is not linked to these rows in the inspected BE-16–BE-20 source, so it does not currently appear in reporting. Practice attempts are separate learning data and are excluded from official exam reporting. The practice progress and per-exam question analytics endpoints are documented in [academic-practice-notifications.md](academic-practice-notifications.md); they are not substitutes for these official academic reports.

## Examples

```http
GET /v1/institutes/{instituteId}/academic-reports/batches/{batchId}?from_date=2027-01-01&to_date=2027-03-31&limit=25&offset=0
Authorization: Bearer {token}
```

```json
{
  "data": {
    "batch": {"id":"<uuid>","code":"B-01","name":"Morning","status":"active","branch_id":"<uuid>","course_id":"<uuid>","course_code":"MATH","course_name":"Mathematics"},
    "eligible_student_count": 0,
    "daily_attendance": {"sessions":0,"present":0,"late":0,"absent":0,"excused":0,"attended":0,"eligible_marks":0,"attendance_percentage":null},
    "lecture_attendance": {"sessions":0,"present":0,"late":0,"absent":0,"excused":0,"attended":0,"eligible_marks":0,"attendance_percentage":null},
    "assignments": {}, "examinations": {}, "students": []
  },
  "pagination": {"total":0,"limit":25,"offset":0}
}
```

The example abbreviates assignment/examination fields; response keys and calculation behavior above reflect the backend RPC implementation. CRM must render null percentages as unavailable, not as 0%.
