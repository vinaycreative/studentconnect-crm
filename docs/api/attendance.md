# Attendance APIs

Source: StudentConnect backend attendance implementation in `src/modules/institutes/attendance/`, academic attendance in `src/modules/academic/attendance/`, unified attendance migrations `20261216200022`–`20261216200028`, tests and BE-04/05/07/08 specifications. The locally available backend `dev` commit is `ab6f7e788b653085e52d66d07ce704f837c302d9`; the unified attendance changes are present in the shared backend worktree but are not part of that commit. The GitHub `dev` branch could not be checked from this environment.

## Three separate workflows

This API directory exposes three distinct kinds of attendance data. They must not be combined into one daily “attendance” state:

1. **Reception attendance** records a physical visit/check-in at an institute branch. It can contain several visits in one day and a visit can remain open across days.
2. **Lecture attendance** records one roster for a scheduled lecture occurrence.
3. **Daily attendance** records one batch roster for a selected institute-local date, independent of whether a lecture exists.

Reception visits, lecture attendance, and daily attendance remain separate records and reports. A unified reception check-in or manual attendance request that resolves one lecture writes that lecture's mark and attempts the matching batch's daily mark in the same transaction. A visit-only outcome (for example, lecture selection required) does not write academic marks. Check-out does not alter academic attendance. Academic holidays do not suppress reception or explicitly requested daily attendance.

All IDs are UUIDs. All routes require institute Bearer authentication and institute context. `X-Institute-Id`, if supplied, must match the route and scoped token.

## Reception attendance authorization

Routes are under `/v1/institutes/:instituteId/attendance`.

- Every reception route requires active subscription and `academic.enabled`.
- Reads require any one of `institute.attendance.read`, `institute.attendance.manage`, or `institute.attendance.correct`.
- Check-in, check-out, manual attendance, and fee decisions require `institute.attendance.manage`.
- Visit correction requires `institute.attendance.correct`.
- Branch access is enforced on branch-bound writes and optional branch filters. Starting a visit requires an active branch. Checkout remains possible at the original branch if that branch became inactive after check-in.
- Card scans use the BE-03 card resolver inside the visit transaction; they do not require a second client-side card-resolution call.

## Reception endpoint index

| Method | Path | Purpose | Success |
|---|---|---|---:|
| POST | `/v1/institutes/:instituteId/attendance/check-in` | Scan card and resolve lecture attendance | 200 or 201 |
| POST | `/v1/institutes/:instituteId/attendance/check-out` | Close open visit | 200 |
| POST | `/v1/institutes/:instituteId/attendance/manual` | Record manual visit and eligible academic attendance | 200 or 201 |
| POST | `/v1/institutes/:instituteId/attendance/fee-decisions` | Approve or deny one overdue-fee attendance request | 200 or 201 |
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
- A student may make multiple visits on a local date; only one open visit at a time is allowed institute-wide. A subsequent lecture scan reuses that open visit instead of opening a duplicate.
- Checkout must close the student's open visit at the branch where it began. The `branch_id` in checkout must identify that same branch.
- Checkout does not fabricate a check-in or close another branch's visit. Missing checkout remains open across local date boundaries.
- Manual visits can be historical. All time changes and voids require authorized correction and a reason; voided visits cannot be changed again.
- Holiday configuration does not suppress visits. Card revocation/replacement does not remove historical visit rows.

## Unified reception and lecture attendance

`POST /v1/institutes/:instituteId/attendance/check-in` scans a card, creates or reuses a reception visit, resolves one eligible lecture and enrollment, checks that enrollment's fees, then records the selected lecture and applicable daily mark atomically. `POST .../manual` runs the same academic and fee validation using `student_id` and a required reason. The selected lecture is the only lecture recorded by that request. Overlapping eligible lectures may each be recorded by their own explicitly selected request.

### Scan request

```ts
interface CheckInRequest {
  branch_id: string                 // required UUID; active branch in institute scope
  card_token: string                // required, trimmed, 1–256 characters
  lecture_id?: string               // UUID; explicitly select one lecture when known
  enrollment_id?: string            // UUID; required when the selected course has multiple eligible enrollments
}
```

The object is strict; unknown fields are rejected. If `lecture_id` is omitted, the backend searches for active, eligible lectures for this student, branch and institute-local scan date. One match is selected; multiple matches return `lecture_selection_required` and candidates without an academic mark; none return `no_applicable_lecture`. If the selected lecture has multiple eligible enrollments and `enrollment_id` is omitted, the response is `enrollment_selection_required`. Clients should send known lecture and enrollment IDs to avoid a selection round trip.

Eligibility is checked against the active student profile, active course and batch, exact lecture branch/course/batch, active enrollment, and an effective `student_batch_assignments` row on the lecture's institute-local start date. The enrollment's `start_date` (or `admission_date` when null) must also be on or before that date. Wrong enrollment returns `409 ENROLLMENT_MISMATCH`; wrong batch allocation returns `409 BATCH_MISMATCH`; wrong branch returns `409 BRANCH_MISMATCH`. These are hard failures; the endpoint does not record a lecture mark.

The lecture must be `in_progress` or `completed`, and its start date in the institute timezone must match the scan's local date. There is no clock-based scan window. A scheduled lecture discovered without an explicit match returns `attendance_window_restricted` with candidates; explicitly selecting a scheduled lecture returns `409 ATTENDANCE_WINDOW_RESTRICTED`. Cancelled lectures return `409 LECTURE_CANCELLED`.

### Successful scan response

The controller returns HTTP 201 when it creates a reception visit or the outcome is `recorded`; other outcomes return HTTP 200. A successful response is shaped as follows (IDs and values are illustrative):

```json
{
  "data": {
    "outcome": "recorded",
    "reception": { "outcome": "checked_in", "visit_created": true },
    "visit": {
      "id": "<visit UUID>", "institute_id": "<institute UUID>", "branch_id": "<branch UUID>",
      "student_id": "<student UUID>", "attendance_date": "2026-12-18",
      "checked_in_at": "2026-12-18T09:02:00Z", "checked_out_at": null,
      "status": "open", "source": "card_scan"
    },
    "student": { "id": "<student UUID>", "student_code": "STU-0001", "name": "Asha Rao", "photo_url": null },
    "branch": { "id": "<branch UUID>", "code": "MAIN", "name": "Main Branch" },
    "lecture": {
      "id": "<lecture UUID>", "title": "Algebra", "course_id": "<course UUID>",
      "course_name": "Foundation Mathematics", "batch_id": "<batch UUID>",
      "batch_name": "Morning Batch", "branch_id": "<branch UUID>",
      "starts_at": "2026-12-18T03:30:00Z", "ends_at": "2026-12-18T04:30:00Z", "status": "in_progress"
    },
    "fee_eligibility": {
      "eligibility": "clear", "fee_agreement_id": null, "currency": null,
      "overdue_amount": 0, "installments": [], "evaluated_on": "2026-12-18"
    },
    "attendance": { "recorded": true, "session_id": "<lecture session UUID>", "record_id": "<lecture record UUID>", "status": "present" },
    "daily_attendance": {
      "outcome": "marked", "reason": null, "attendance_date": "2026-12-18",
      "attendance_session_id": "<daily session UUID>", "record_id": "<daily record UUID>", "status": "present"
    },
    "approval": null
  }
}
```

The lecture session is created if needed. The daily session is created/reused for the selected lecture's batch and local date. The matching effective assignment is marked `present` in the same transaction. If the daily session is finalized or not draft, or an existing mark is present, the lecture scan still succeeds and the existing daily mark is preserved; `daily_attendance` reports `skipped` or `already_marked`. Check-in and academic writes roll back together if the transaction fails.

### Duplicate scan

An already recorded student/lecture assignment is not overwritten, and another open visit is not created. The response is HTTP 200 with `outcome: already_recorded`; `daily_attendance` is not attempted again:

```json
{
  "data": {
    "outcome": "already_recorded",
    "reception": { "outcome": "existing_visit_reused", "visit_created": false },
    "visit": { "id": "<existing visit UUID>", "status": "open", "source": "card_scan" },
    "lecture": { "id": "<lecture UUID>", "title": "Algebra", "course_id": "<course UUID>", "batch_id": "<batch UUID>" },
    "attendance": { "recorded": false, "session_id": "<lecture session UUID>", "record_id": "<record UUID>", "status": "present" },
    "daily_attendance": { "outcome": "not_attempted", "reason": "lecture_already_recorded" }
  }
}
```

Other non-error `data.outcome` values are `enrollment_selection_required` (candidate enrollments are returned and no lecture mark is made), `attendance_window_restricted` (scheduled lecture candidates are returned), `no_applicable_lecture` (no eligible lecture on that local date), `attendance_finalized` (the lecture session is already finalized; no mark is added), `fee_approval_required`, and `attendance_denied` (fee-decision result). Daily outcomes are `marked`, `already_marked`, `skipped`, and `not_attempted`; skip reasons currently include `no_effective_assignment`, `finalized_session`, `session_not_draft`, and `existing_manual_mark`, while a repeated lecture mark returns `not_attempted` / `lecture_already_recorded`.

### Academic enrollment mismatch

Sending an enrollment that does not belong to the scanned student, lecture course, lecture branch, or effective lecture batch returns HTTP 409 and writes no academic record:

```json
{
  "error": {
    "code": "ENROLLMENT_MISMATCH",
    "message": "Student does not have an active effective enrollment for this lecture"
  }
}
```

Other hard failures include `STUDENT_INACTIVE`, `CARD_INVALID`, `BRANCH_MISMATCH`, `BATCH_MISMATCH`, `LECTURE_DATE_MISMATCH`, and `LECTURE_CANCELLED`.

### Multiple matching lectures

When the request omits `lecture_id` and more than one eligible in-progress/completed lecture matches, the endpoint does not choose one. It returns candidates and records no academic mark. Reception visit creation/reuse is still reported. The HTTP status is 201 if the request created a visit, otherwise 200.

```json
{
  "data": {
    "outcome": "lecture_selection_required",
    "reception": { "outcome": "checked_in", "visit_created": true },
    "visit": { "id": "<visit UUID>", "status": "open", "source": "card_scan" },
    "lecture_candidates": [
      { "lecture_id": "<lecture A UUID>", "title": "Algebra", "course_id": "<course UUID>", "course_name": "Mathematics", "batch_id": "<batch A UUID>", "batch_name": "Morning", "branch_id": "<branch UUID>", "starts_at": "2026-12-18T03:30:00Z", "ends_at": "2026-12-18T04:30:00Z", "status": "in_progress" },
      { "lecture_id": "<lecture B UUID>", "title": "Physics", "course_id": "<course B UUID>", "course_name": "Physics", "batch_id": "<batch B UUID>", "batch_name": "Morning", "branch_id": "<branch UUID>", "starts_at": "2026-12-18T03:45:00Z", "ends_at": "2026-12-18T04:45:00Z", "status": "in_progress" }
    ],
    "attendance": { "recorded": false }
  }
}
```

Send a new scan with the chosen `lecture_id`; if that lecture has multiple effective enrollments for the student, also send the chosen `enrollment_id`. An explicitly selected overlapping lecture is treated independently; the endpoint never marks the other lecture automatically.

### Course-specific overdue fee check

When the institute owner's effective plan has `fees.enabled`, the backend evaluates only the selected enrollment's effective fee agreement and installments. Only positive outstanding amounts on non-superseded installments whose `due_date` is earlier than the current UTC date count as overdue. Paid allocations and adjustments reduce outstanding amounts; future-due installments do not block attendance. Without `fees.enabled`, the fee check does not block academic attendance.

An overdue balance returns `outcome: fee_approval_required`, with no lecture mark. It includes the overdue amount and installment snapshot, plus an approval request bound to exactly this visit, lecture, and enrollment:

```json
{
  "data": {
    "outcome": "fee_approval_required",
    "reception": { "outcome": "existing_visit_reused", "visit_created": false },
    "visit": { "id": "<visit UUID>", "status": "open", "source": "card_scan" },
    "student": { "id": "<student UUID>", "student_code": "STU-0001", "name": "Asha Rao", "photo_url": null },
    "lecture": { "id": "<lecture UUID>", "title": "Algebra", "course_id": "<course UUID>", "course_name": "Mathematics", "batch_id": "<batch UUID>", "batch_name": "Morning", "branch_id": "<branch UUID>", "status": "in_progress" },
    "fee_eligibility": {
      "eligibility": "overdue", "fee_agreement_id": "<fee agreement UUID>", "currency": "INR",
      "overdue_amount": 500,
      "installments": [{ "installment_id": "<installment UUID>", "name": "December installment", "due_date": "2026-12-01", "amount": 500, "outstanding_amount": 500, "overdue_days": 17 }],
      "evaluated_on": "2026-12-18"
    },
    "attendance": { "recorded": false },
    "approval_request": { "required": true, "visit_id": "<visit UUID>", "lecture_id": "<lecture UUID>", "enrollment_id": "<enrollment UUID>" }
  }
}
```

### Receptionist approval or denial

`POST /v1/institutes/:instituteId/attendance/fee-decisions` requires `institute.attendance.manage`, an active subscription, `academic.enabled`, and branch access. It revalidates the visit, student/card, branch, selected lecture, enrollment, effective batch assignment and current fee ledger. It never approves a student's fees generally or carries approval to another lecture. A subsequent lecture scan runs a new eligibility check.

Exactly one of `card_token` or `student_id` is required. All other fields are required. `decision` is `approve|deny`; `reason` is trimmed, 1–1,000 characters; `idempotency_key` is a UUID. Unknown fields are rejected.

```json
{
  "branch_id": "<branch UUID>",
  "card_token": "<active card token>",
  "visit_id": "<visit UUID>",
  "lecture_id": "<lecture UUID>",
  "enrollment_id": "<enrollment UUID>",
  "decision": "approve",
  "reason": "Institute manager approved attendance after reviewing the payment receipt",
  "idempotency_key": "<UUID>"
}
```

Approval returns HTTP 201 when it creates the academic mark (otherwise HTTP 200). The selected lecture is recorded, the matching daily mark is attempted, and `approval` returns the decision, reason and audit event ID:

```json
{
  "data": {
    "outcome": "recorded",
    "attendance": { "recorded": true, "session_id": "<lecture session UUID>", "record_id": "<lecture record UUID>", "status": "present" },
    "daily_attendance": { "outcome": "marked", "reason": null, "attendance_date": "2026-12-18", "attendance_session_id": "<daily session UUID>", "record_id": "<daily record UUID>", "status": "present" },
    "approval": { "decision": "approved", "reason": "Institute manager approved attendance after reviewing the payment receipt", "event_id": "<audit event UUID>" }
  }
}
```

Denial returns HTTP 200, records an immutable denial decision, and leaves academic attendance unmarked:

```json
{
  "data": {
    "outcome": "attendance_denied",
    "student": { "id": "<student UUID>", "student_code": "STU-0001", "name": "Asha Rao", "photo_url": null },
    "lecture": { "id": "<lecture UUID>", "title": "Algebra", "course_id": "<course UUID>", "batch_id": "<batch UUID>" },
    "fee_eligibility": { "eligibility": "overdue", "fee_agreement_id": "<fee agreement UUID>", "currency": "INR", "overdue_amount": 500, "installments": [], "evaluated_on": "2026-12-18" },
    "attendance": { "recorded": false },
    "approval": { "decision": "denied", "reason": "Payment proof could not be verified", "event_id": "<audit event UUID>" }
  }
}
```

Both outcomes write an `academic_attendance_events` audit event containing the staff actor, database timestamp, reason, idempotency key, selected branch/lecture/enrollment, and the overdue-fee snapshot. Reusing the same key and same decision returns the recorded response; reusing it for another scope or decision returns `409 IDEMPOTENCY_KEY_REUSE`. If payment/adjustment clears the overdue balance before the decision is processed, the ledger is re-evaluated and attendance may proceed without a fee override. Approval does not change financial records.

### Manual attendance

`POST /v1/institutes/:instituteId/attendance/manual` accepts `branch_id`, `student_id`, required `reason`, optional offset-aware `checked_in_at` / `checked_out_at`, and optional `lecture_id` / `enrollment_id`. The reason is trimmed, 1–1,000 characters; checkout must be later than check-in. Omitted timestamps use server action time. The same academic eligibility, lecture status/date and fee checks apply as card scans. A provided checkout is optional and closes the visit created by the manual request.

```json
{
  "branch_id": "<branch UUID>",
  "student_id": "<student UUID>",
  "checked_in_at": "2026-12-18T09:05:00+05:30",
  "checked_out_at": "2026-12-18T11:00:00+05:30",
  "reason": "Card reader unavailable; verified the student against the register",
  "lecture_id": "<lecture UUID>",
  "enrollment_id": "<enrollment UUID>"
}
```

The response uses the same unified result envelope as card scanning; `visit.source` is `manual`. If overdue fees are found, manual attendance returns `fee_approval_required` and must use the explicit fee-decision endpoint before academic attendance is recorded.

## Academic attendance authorization

Academic attendance routes are mounted at `/v1/institutes/:instituteId`.

- Reads require one of `academic.attendance.read`, `.manage`, or `.correct`.
- Academic session creation, staff marking and finalization require `academic.attendance.manage`, active subscription and `academic.enabled`. Unified reception scanning/manual entry and fee decisions use `institute.attendance.manage` instead.
- Reopening a finalized session or correcting a finalized record requires `academic.attendance.correct`, active subscription and `academic.enabled`.
- Institute context and branch/resource authorization are enforced. Professors have attendance read access only and cannot perform routine marking or verification. Receptionists scan and enter manual attendance through the unified reception endpoints with `institute.attendance.manage`.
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

A lecture session is tied to one existing lecture, created by `POST .../lectures/:lectureId/attendance-session`. It accepts no body. First call returns 201 `{ data: { session } }`; repeated request returns the existing session (200). A cancelled lecture cannot receive attendance. A session may be prepared before the lecture starts, but marks/finalization require the lecture to be in progress or completed. Routine scan-based marking uses the unified reception routes above; academic mark endpoints are staff operations subject to `academic.attendance.manage`.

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
- The unified scan attempts a daily mark only for the selected lecture's batch and matching effective enrollment assignment. It does not write another batch's daily record. The current implementation still targets that selected batch assignment when a student has other effective assignments; see the API limitations note below.
- Missing marks do not become absences automatically. Finalization remains explicit and requires all eligible students to be marked; reports include finalized sessions only. No background job closes sessions or assigns absences.

## Errors

All errors use the common `{ "error": { "code": "...", "message": "..." } }` response. Relevant reception errors include:

- 400 `VALIDATION_ERROR` for malformed body/timestamp; 401 `UNAUTHENTICATED`.
- 403 `PERMISSION_DENIED`, `BRANCH_ACCESS_DENIED`; 404 `CARD_NOT_FOUND`, `BRANCH_NOT_FOUND`, `VISIT_NOT_FOUND`.
- 409 `BRANCH_INACTIVE`, `STUDENT_NOT_ELIGIBLE`, `VISIT_ALREADY_OPEN`, `VISIT_TIME_OVERLAP`, `OPEN_VISIT_NOT_FOUND`, `VISIT_BRANCH_MISMATCH`, `VISIT_VOIDED`, `VISIT_REOPEN_NOT_ALLOWED`.
- 500 `ATTENDANCE_OPERATION_FAILED` for unexpected persistence failure.

Unified reception/academic errors include `CARD_NOT_FOUND`, `CARD_INVALID`, `STUDENT_INACTIVE`, `BRANCH_INACTIVE`, `BRANCH_ACCESS_DENIED`, `LECTURE_NOT_FOUND`, `BRANCH_MISMATCH`, `LECTURE_DATE_MISMATCH`, `LECTURE_CANCELLED`, `ATTENDANCE_WINDOW_RESTRICTED`, `ENROLLMENT_MISMATCH`, `BATCH_MISMATCH`, `SESSION_CANCELLED`, `IDEMPOTENCY_KEY_REUSE`, and `ATTENDANCE_OPERATION_FAILED`. These map to 400 for malformed input, 403 for permission/scope, 404 for missing/invalid resources, 409 for eligibility/lifecycle conflicts, and 500 for unexpected persistence errors. `attendance_window_restricted` represents the lecture status rule (`scheduled` is not markable); there is no clock-based attendance window.

Existing academic attendance errors also include `INVALID_ATTENDANCE_TYPE`, `FUTURE_ATTENDANCE_DATE`, `SESSION_NOT_FOUND`, `RECORD_NOT_FOUND`, `BATCH_NOT_FOUND`, `SESSION_NOT_DRAFT`, `SESSION_NOT_FINALIZABLE`, `UNMARKED_ROSTER`, `STUDENT_NOT_ELIGIBLE`, `DUPLICATE_ENROLLMENT`, `DUPLICATE_BULK_ROW`, `REOPEN_NOT_ALLOWED`, `LECTURE_HAS_ATTENDANCE`, `FINALIZED_HISTORY_IMMUTABLE`, `ATTENDANCE_CONFLICT`, and `ATTENDANCE_FINALIZED_ASSIGNMENT_IMMUTABLE` (409 when a student batch-assignment boundary conflicts with finalized attendance history). Reception visit operations retain `VISIT_ALREADY_OPEN`, `VISIT_TIME_OVERLAP`, `OPEN_VISIT_NOT_FOUND`, `VISIT_BRANCH_MISMATCH`, `VISIT_VOIDED`, and `VISIT_REOPEN_NOT_ALLOWED` where applicable.

## Frontend integration

Keep separate query keys and histories for reception visits, lecture attendance and daily attendance, while treating the unified scan response as one transaction. After scan/manual attendance or a fee decision, invalidate open visits, the local-date visit list, student visit history, the affected lecture session/roster/events, daily session/roster, student history and batch/subject summaries. Check-out only changes the visit. Use server status and finalized calculation values; do not infer an absence from a missing mark. Use institute timezone for dates and send date-only strings rather than UTC timestamps.

## API limitations and source status

- The implemented daily auto-mark targets the selected lecture's exact batch assignment even when the student has another effective batch assignment. An earlier reception-stage product answer said not to auto-mark when a student has multiple effective batches. The lecture selection removes branch ambiguity, but the current transaction does not count other effective assignments before writing the daily mark. Reconcile this rule before relying on multi-batch daily attendance.
- The locally available backend `dev` ref is commit `ab6f7e788b653085e52d66d07ce704f837c302d9`; the unified API implementation reviewed here exists as uncommitted changes in the shared `codex/reception-daily-attendance-enhancement` worktree. The remote GitHub `dev` branch could not be reached from this environment, so its latest commit was not independently verified.

Sources: `attendance.routes.ts`, schemas, controllers, services, repositories, DTO types, migrations `20261216200022`–`20261216200028`, BE-04/05/07/08 feature specs and integration tests. In particular BE-07 authenticated tests cover history/session listing, transfer boundaries, bulk rollback, corrections/reopen and separation from reception visits. No backend or frontend runtime behavior was changed by this docs task.
