# Attendance APIs

Source: StudentConnect backend `dev` commit `ab6f7e788b653085e52d66d07ce704f837c302d9`; reception (`src/modules/institutes/attendance/`), academic attendance (`src/modules/academic/attendance/`), and BE-04/05/07/08 feature specifications.

## Three separate workflows

This API directory exposes three distinct kinds of attendance data. They must not be combined into one daily “attendance” state:

1. **Reception attendance** records a physical visit/check-in at an institute branch. It can contain several visits in one day and a visit can remain open across days.
2. **Lecture attendance** records one roster for a scheduled lecture occurrence.
3. **Daily attendance** records one batch roster for a selected institute-local date, independent of whether a lecture exists.

Reception visits never create, imply, or reconcile lecture/daily academic attendance. Academic holidays do not suppress reception or explicitly requested daily attendance.

All IDs are UUIDs. All routes require institute Bearer authentication and institute context. `X-Institute-Id`, if supplied, must match the route and scoped token.

## Reception attendance authorization

Routes are under `/v1/institutes/:instituteId/attendance`.

- Every reception route requires active subscription and `academic.enabled`.
- Reads require any one of `institute.attendance.read`, `institute.attendance.manage`, or `institute.attendance.correct`.
- Check-in, check-out and manual visit creation require `institute.attendance.manage`.
- Visit correction requires `institute.attendance.correct`.
- Branch access is enforced on branch-bound writes and optional branch filters. Starting a visit requires an active branch. Checkout remains possible at the original branch if that branch became inactive after check-in.
- Card scans use the BE-03 card resolver inside the visit transaction; they do not require a second client-side card-resolution call.

## Reception endpoint index

| Method | Path | Purpose | Success |
|---|---|---|---:|
| POST | `/v1/institutes/:instituteId/attendance/check-in` | Scan card and open visit | 201 |
| POST | `/v1/institutes/:instituteId/attendance/check-out` | Close open visit | 200 |
| POST | `/v1/institutes/:instituteId/attendance/manual` | Record manual visit | 201 |
| GET | `/v1/institutes/:instituteId/attendance/visits` | List visits for local date | 200 |
| GET | `/v1/institutes/:instituteId/attendance/on-premises` | List currently open visits | 200 |
| GET | `/v1/institutes/:instituteId/attendance/students/:studentId/visits` | Student visit history for staff | 200 |
| GET | `/v1/institutes/:instituteId/attendance/visits/:visitId/events` | Visit event history | 200 |
| PATCH | `/v1/institutes/:instituteId/attendance/visits/:visitId/correction` | Correct timestamps or void | 200 |

## Reception request and response contracts

A card scan request is the same for check-in and checkout:

```json
{"branch_id":"<branch UUID>","card_token":"<scanner identifier>"}
```

`branch_id` is required. `card_token` is trimmed, 1–256 characters. Check-in returns 201 `{ data: { visit } }`; check-out returns 200 with the same envelope. The visit DTO contains `id`, `institute_id`, `branch_id`, `student_id`, institute-local `attendance_date`, `checked_in_at`, nullable `checked_out_at`, `status` (`open|closed|voided`), `source` (`card_scan|manual`), actor IDs, void metadata and timestamps. The scan endpoints return the visit, not the student card token.

`POST .../manual` requires `branch_id`, `student_id`, and `reason` (trimmed 1–1000). Optional `checked_in_at` and `checked_out_at` are offset-aware ISO timestamps; when both are provided, checkout must be after check-in. Omitted check-in/out times use server action defaults. Example:

```json
{
  "branch_id":"<branch UUID>", "student_id":"<student UUID>",
  "checked_in_at":"2026-12-18T09:05:00+05:30",
  "checked_out_at":"2026-12-18T12:15:00+05:30",
  "reason":"Reception register correction"
}
```

Success returns 201 `{ data: { visit } }`.

`PATCH .../visits/:visitId/correction` requires `reason` (trimmed 1–1000) and one of: `checked_in_at`, `checked_out_at`, or `void: true`. A void request cannot also change timestamps. Supplied timestamps require offset-aware ISO format and checkout must follow check-in. Example: `{ "checked_out_at":"2026-12-18T12:15:00+05:30", "reason":"Corrected from signed register" }`. Void example: `{ "void":true, "reason":"Duplicate visit recorded" }`. Success returns `{ data: { visit } }`; changes append immutable before/after event snapshots.

## Reception list and events

`GET .../visits` requires `attendance_date=YYYY-MM-DD`; accepts optional `branch_id`, `limit` integer 1–100 (default 50), and `offset` integer >=0 (default 0). Date is a calendar date, not a timestamp. Example:

```http
GET /v1/institutes/<instituteId>/attendance/visits?attendance_date=2026-12-18&branch_id=<branchId>&limit=50&offset=0
```

`GET .../on-premises` accepts optional `branch_id`, `limit` (1–100, default 50), `offset` (default 0). `GET .../students/:studentId/visits` accepts limit/offset only. These lists return `{ data: { visits: [...] }, pagination: { total, limit, offset } }`. Each item is `{ visit, student: { id, student_code, name, photo_url }, branch: { id, code, name } }`. `on-premises` only includes open visits. A student history list is institute-staff access, not a student API.

`GET .../visits/:visitId/events` takes no query and returns `{ data: { events: [...] } }` in creation order. Event rows include `event_type` (`checked_in|checked_out|manually_recorded|corrected|voided`), actor, reason, before/after state, visit ID and timestamp. This route is not paginated.

## Reception business rules

- Only active student profiles with active institute enrollment are eligible for a card scan visit.
- A student may make multiple visits on a local date; only one open visit at a time is allowed institute-wide.
- Checkout must close the student's open visit at the branch where it began. The `branch_id` in checkout must identify that same branch.
- Checkout does not fabricate a check-in or close another branch's visit. Missing checkout remains open across local date boundaries.
- Manual visits can be historical. All time changes and voids require authorized correction and a reason; voided visits cannot be changed again.
- Holiday configuration does not suppress visits. Card revocation/replacement does not remove historical visit rows.

## Academic attendance authorization

Academic attendance routes are mounted at `/v1/institutes/:instituteId`.

- Reads require one of `academic.attendance.read`, `.manage`, or `.correct`.
- Session creation, marking and finalization require `academic.attendance.manage`, active subscription and `academic.enabled`.
- Reopening a finalized session or correcting a finalized record requires `academic.attendance.correct`, active subscription and `academic.enabled`.
- Institute context, branch authorization and effective professor assignment are enforced. A professor may only manage eligible attendance for lectures/batches where the teaching assignment is effective on the attendance date.
- The student history/summary routes are still staff-authenticated CRM routes.

## Academic attendance endpoint index

These endpoints are shared by lecture and daily sessions where indicated.

| Method | Path | Applies to | Purpose |
|---|---|---|---|
| POST | `/v1/institutes/:instituteId/lectures/:lectureId/attendance-session` | Lecture | Create or return the lecture session |
| POST | `/v1/institutes/:instituteId/batches/:batchId/daily-attendance-sessions` | Daily | Create or return batch/date session |
| GET | `/v1/institutes/:instituteId/attendance-sessions` | Both | Filtered session list |
| GET | `/v1/institutes/:instituteId/attendance-sessions/:sessionId` | Both | Session detail |
| GET | `/v1/institutes/:instituteId/attendance-sessions/:sessionId/roster` | Both | Date-effective roster and marks |
| GET | `/v1/institutes/:instituteId/attendance-sessions/:sessionId/events` | Both | Append-only event history |
| PUT | `/v1/institutes/:instituteId/attendance-sessions/:sessionId/records/:batchAssignmentId` | Both | Upsert one mark |
| PUT | `/v1/institutes/:instituteId/attendance-sessions/:sessionId/records` | Both | Atomic bulk marks |
| POST | `/v1/institutes/:instituteId/attendance-sessions/:sessionId/finalize` | Both | Finalize after complete roster |
| POST | `/v1/institutes/:instituteId/attendance-sessions/:sessionId/reopen` | Both | Reopen with correction permission/reason |
| PATCH | `/v1/institutes/:instituteId/attendance-sessions/:sessionId/records/correction` | Both | Correct a finalized mark |
| GET | `/v1/institutes/:instituteId/students/:studentId/attendance-history` | Both | Finalized student history |
| GET | `/v1/institutes/:instituteId/batches/:batchId/attendance-summary` | Both | Batch summary |
| GET | `/v1/institutes/:instituteId/subjects/:subjectId/attendance-summary` | Lecture | Subject summary only |

## Lecture versus daily session creation

A lecture session is tied to one existing lecture, created by `POST .../lectures/:lectureId/attendance-session`. It accepts no body. First call returns 201 `{ data: { session } }`; repeated request returns the existing session (200). A cancelled lecture cannot receive attendance. A session may be prepared before the lecture starts, but marks/finalization require the lecture to be in progress or completed.

A daily session is tied to one batch and an institute-local date, created by `POST .../batches/:batchId/daily-attendance-sessions`:

```json
{"attendance_date":"2026-12-18"}
```

Date must be valid `YYYY-MM-DD`. Past dates are allowed; future local dates are rejected. A repeated institute + batch + date returns the existing session (200); a new row returns 201. Holidays do not prevent creating a daily session. Response is `{ data: { session } }`.

## Academic attendance DTOs

```ts
type AttendanceType = "lecture" | "daily"
type AttendanceSessionStatus = "draft" | "finalized" | "cancelled"
type AttendanceMark = "present" | "absent" | "late" | "excused"
interface AttendanceSession {
  id: string; institute_id: string; batch_id: string; lecture_id: string | null
  attendance_date: string; attendance_type: AttendanceType
  status: AttendanceSessionStatus; marked_by: string
  finalized_by: string | null; finalized_at: string | null
  created_at: string; updated_at: string
}
interface AttendanceRecord {
  id: string; institute_id: string; attendance_session_id: string
  batch_assignment_id: string; status: AttendanceMark; remarks: string | null
  marked_by: string; marked_at: string; updated_at: string
}
interface AttendanceRosterEntry {
  batch_assignment_id: string; enrollment_id: string; student_id: string
  student_code: string; first_name: string; last_name: string | null
  photo_url: string | null; roll_number: string | null
  attendance: null | Pick<AttendanceRecord, "id" | "status" | "remarks" | "marked_by" | "marked_at" | "updated_at">
}
```

Session detail is `{ data: { session } }`. Roster returns `{ data: ... }` containing date-effective entries and marks. Session list returns `{ data: { sessions }, pagination: { total, limit, offset } }`. Single/bulk mark returns `{ data: { records: [...] } }`; finalization/reopening returns `{ data: { session } }`; correction returns `{ data: { record } }`. Events response is `{ data: { events }, pagination: { total } }` (total only; no limit/offset parameters). Student history returns `{ data: ... , pagination: { limit, offset } }`. Summary is `{ data: ... }`.

## Session list and reporting filters

`GET /v1/institutes/:instituteId/attendance-sessions` supports:

| Query | Values/validation | Default |
|---|---|---|
| `attendance_type` | `lecture|daily` | `lecture` |
| `batch_id` | UUID | — |
| `subject_id` | UUID; lecture attendance only | — |
| `from_date`, `to_date` | Valid date-only values; from <= to | — |
| `status` | `draft|finalized|cancelled` | — |
| `limit` | Integer 1–100 | 50 |
| `offset` | Integer >=0 | 0 |

`GET .../students/:studentId/attendance-history` accepts `attendance_type`, date range, limit and offset. `attendance_type` also defaults to `lecture` for compatibility. `GET .../batches/:batchId/attendance-summary` accepts type and date range; daily summaries are batch-scoped. `GET .../subjects/:subjectId/attendance-summary` is lecture-only; `attendance_type=daily` returns `400 INVALID_ATTENDANCE_TYPE`. Date filters are inclusive. Daily list/history rejects `subject_id`.

## Marking, correction and lifecycle

Single mark route body does not include the assignment ID; that ID is the final path segment. Body:

```json
{"status":"present","remarks":"Arrived before roll call"}
```

`status` is required and one of `present|absent|late|excused`; `remarks` is optional/null, trimmed max 1000. The route is an upsert for one eligible effective `batch_assignment_id`.

Bulk body:

```json
{
  "records":[
    {"batch_assignment_id":"<assignment UUID>","status":"present","remarks":null},
    {"batch_assignment_id":"<assignment UUID>","status":"late","remarks":"5 minutes late"}
  ]
}
```

`records` has 1–500 unique students/assignment IDs. A duplicate invalidates the request; the operation is atomic, so a failed bulk does not partially apply marks. Marking is allowed only while session is draft. A cancelled session is immutable.

Finalize takes no body. Every roster-eligible student must have a mark; missing students are not automatically marked absent. Reopen requires `{ "reason":"..." }`, trimmed 1–1000, and correction permission. Correction requires `{ "record_id":"<UUID>", "status":"present|absent|late|excused", "remarks":null, "reason":"..." }`; record ID, status and reason required, remarks optional/null. Correction and reopen actions are added to immutable attendance events.

## Academic roster and calculation rules

- Roster uses effective-dated student batch assignment and enrollment start/admission date on the lecture's or daily session's institute-local date. Current enrollment status does not erase historical eligibility.
- Draft roster remains dynamic until finalization. Finalized attendance preserves its original assignment/batch identity and cannot be invalidated by retroactive membership changes.
- Reports include finalized sessions only; cancelled sessions are excluded.
- `present` and `late` count as attended. `excused` is excluded from the percentage denominator.
- Attendance percentage = `(present + late) / (present + late + absent)`. It is null when denominator is zero.
- Subject summary applies only to lecture attendance. Daily percentage is batch-level; the API does not compute cross-batch student percentages.
- A lecture with marks cannot be rescheduled. An unmarked draft session follows a rescheduled lecture. Cancelling a lecture cancels its draft session and retains draft marks; finalized attendance remains finalized.
- BE-07 protects finalized attendance history while permitting valid future transfer/enrollment-completion boundaries.

## Errors

All errors use the common `{ "error": { "code": "...", "message": "..." } }` response. Relevant reception errors include:

- 400 `VALIDATION_ERROR` for malformed body/timestamp; 401 `UNAUTHENTICATED`.
- 403 `PERMISSION_DENIED`, `BRANCH_ACCESS_DENIED`; 404 `CARD_NOT_FOUND`, `BRANCH_NOT_FOUND`, `VISIT_NOT_FOUND`.
- 409 `BRANCH_INACTIVE`, `STUDENT_NOT_ELIGIBLE`, `VISIT_ALREADY_OPEN`, `VISIT_TIME_OVERLAP`, `OPEN_VISIT_NOT_FOUND`, `VISIT_BRANCH_MISMATCH`, `VISIT_VOIDED`, `VISIT_REOPEN_NOT_ALLOWED`.
- 500 `ATTENDANCE_OPERATION_FAILED` for unexpected persistence failure.

Relevant academic attendance errors include `INVALID_ATTENDANCE_TYPE`, `FUTURE_ATTENDANCE_DATE`, `SESSION_NOT_FOUND`, `RECORD_NOT_FOUND`, `LECTURE_NOT_FOUND`, `BATCH_NOT_FOUND`, `PROFESSOR_ASSIGNMENT_REQUIRED`, `LECTURE_CANCELLED`, `LECTURE_NOT_MARKABLE`, `SESSION_NOT_DRAFT`, `SESSION_NOT_FINALIZABLE`, `SESSION_CANCELLED`, `UNMARKED_ROSTER`, `STUDENT_NOT_ELIGIBLE`, `DUPLICATE_ENROLLMENT`, `DUPLICATE_BULK_ROW`, `REOPEN_NOT_ALLOWED`, `LECTURE_HAS_ATTENDANCE`, `FINALIZED_HISTORY_IMMUTABLE`, `ATTENDANCE_CONFLICT`, and `ATTENDANCE_OPERATION_FAILED`. Status codes follow the common API contract: validation errors 400, permission 403, missing resources 404, and lifecycle/conflict errors 409.

## Frontend integration

Keep three separate query keys and user-facing histories for visits, lecture attendance and daily attendance. After reception scan, invalidate open visits, daily visit list and student visit history. After marking/finalizing/correcting academic attendance, invalidate session detail, roster, events, student history, and relevant batch/subject summaries. Use server status and finalized calculation values; do not infer an absence from a missing mark. Use institute timezone for daily date selection, and send date-only strings rather than UTC timestamps.

Sources: `attendance.routes.ts`, schemas, controllers, services, repositories, DTO types, BE-04/05/07/08 feature specs and integration tests. In particular BE-07 authenticated tests cover history/session listing, transfer boundaries, bulk rollback, corrections/reopen and separation from reception visits. No backend or frontend runtime behavior was changed by this docs task.
