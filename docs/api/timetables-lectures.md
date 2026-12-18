# Timetables & Lectures API

Source: StudentConnect backend `dev` commit `ab6f7e788b653085e52d66d07ce704f837c302d9`; `src/modules/academic/timetables/`, `docs/features/timetable-lecture-management.md`, and `docs/features/academic-backend-stabilization.md` (BE-01, BE-07).

## Authorization and scope

All routes require institute authentication and context. Institute IDs, timetable IDs and lecture IDs are UUIDs. Include the selected institute's scoped Bearer token. `X-Institute-Id` is optional under the shared API convention and, if sent, must agree with route and token context.

- Timetable reads require either `academic.timetables.read` or `academic.timetables.manage`.
- Lecture reads require either `academic.lectures.read` or `academic.lectures.manage`.
- Writes require the corresponding `.manage` permission, active subscription, `academic.enabled`, active institute and authorized access to the affected batch branch.
- Professors are restricted to their effective batch/subject teaching assignments. Branch access and academic permissions are independent checks.
- Reads do not use the active-subscription/`academic.enabled` write gates. No student-facing timetable or lecture API is implemented.

## Endpoint index

Paths include `/v1`; omit the prefix if the configured API base already ends in `/v1`.

| Method | Path | Purpose | Success |
|---|---|---|---:|
| GET | `/v1/institutes/:instituteId/timetables` | Filtered timetable list | 200 |
| GET | `/v1/institutes/:instituteId/timetables/:timetableId` | Timetable detail | 200 |
| POST | `/v1/institutes/:instituteId/timetables` | Create recurring timetable | 201 |
| PATCH | `/v1/institutes/:instituteId/timetables/:timetableId` | Update schedule fields | 200 |
| POST | `/v1/institutes/:instituteId/timetables/:timetableId/deactivate` | Deactivate schedule | 200 |
| POST | `/v1/institutes/:instituteId/timetables/:timetableId/reactivate` | Reactivate schedule | 200 |
| POST | `/v1/institutes/:instituteId/timetables/:timetableId/archive` | Archive schedule | 200 |
| POST | `/v1/institutes/:instituteId/timetables/:timetableId/generate` | Generate occurrences | 200 |
| GET | `/v1/institutes/:instituteId/lectures` | Filtered lecture list | 200 |
| GET | `/v1/institutes/:instituteId/lectures/:lectureId` | Lecture detail | 200 |
| POST | `/v1/institutes/:instituteId/lectures` | Create one-off lecture | 201 |
| POST | `/v1/institutes/:instituteId/lectures/:lectureId/reschedule` | Reschedule occurrence | 200 |
| POST | `/v1/institutes/:instituteId/lectures/:lectureId/substitute` | Substitute professor | 200 |
| POST | `/v1/institutes/:instituteId/lectures/:lectureId/cancel` | Cancel lecture | 200 |
| POST | `/v1/institutes/:instituteId/lectures/:lectureId/start` | Start lecture | 200 |
| POST | `/v1/institutes/:instituteId/lectures/:lectureId/complete` | Complete lecture | 200 |

## Shared response shapes

List endpoints return `{ data: { timetables: [...] }, pagination: { total, limit, offset } }` or the analogous `lectures` property. Detail and ordinary mutations return `{ data: { timetable } }` or `{ data: { lecture } }`.

```ts
interface Timetable {
  id: string; institute_id: string; batch_id: string; professor_id: string
  subject_id: string | null; classroom_id: string | null
  day_of_week: number // ISO weekday: Monday=1 ... Sunday=7
  start_time: string; end_time: string // local wall time
  effective_from: string; effective_until: string | null
  status: "active" | "inactive" | "archived"
  created_by: string; created_at: string; updated_at: string
}
interface Lecture {
  id: string; institute_id: string; timetable_id: string | null
  batch_id: string; professor_id: string; subject_id: string | null
  classroom_id: string | null; title: string | null
  starts_at: string; ends_at: string
  original_starts_at: string | null; original_local_date: string | null
  topic: string | null; notes: string | null
  status: "scheduled" | "in_progress" | "completed" | "cancelled"
  cancellation_reason: string | null; created_at: string; updated_at: string
}
```

Server-owned IDs, status, audit fields and generated lecture identity are response-only. Use the returned timetable/lecture object as canonical state.

## List and retrieve timetables

`GET /v1/institutes/:instituteId/timetables`

Optional query parameters:

| Field | Type and validation | Default |
|---|---|---|
| `batch_id` | UUID | — |
| `professor_id` | UUID | — |
| `status` | `active`, `inactive`, `archived`; without it, archived rows are excluded | — |
| `effective_on` | Real date `YYYY-MM-DD` | — |
| `limit` | Integer 1–100 | 50 |
| `offset` | Integer >=0 | 0 |

Example: `GET /v1/institutes/<instituteId>/timetables?batch_id=<batchId>&effective_on=2026-12-18&limit=25&offset=0`.

`GET /v1/institutes/:instituteId/timetables/:timetableId` returns `{ data: { timetable } }`. A record outside the caller's institute/scope is not exposed as another tenant's data. Missing records return `404 TIMETABLE_NOT_FOUND`.

## Create and update timetables

`POST /v1/institutes/:instituteId/timetables` requires:

```ts
interface CreateTimetableInput {
  batch_id: string                 // UUID, required
  professor_id: string             // UUID, required
  subject_id?: string | null       // UUID, nullable
  classroom_id?: string | null     // UUID, nullable
  day_of_week: number              // integer 1..7
  start_time: string               // HH:mm or HH:mm:ss local time
  end_time: string                 // HH:mm or HH:mm:ss, strictly after start_time
  effective_from: string           // valid YYYY-MM-DD
  effective_until?: string | null  // valid date >= effective_from
}
```

Example request:

```json
{
  "batch_id":"<batch UUID>", "professor_id":"<professor UUID>",
  "subject_id":"<subject UUID>", "classroom_id":null,
  "day_of_week":1, "start_time":"09:00", "end_time":"10:00",
  "effective_from":"2026-06-01", "effective_until":null
}
```

Unknown fields are rejected. Day uses ISO weekday numbering (Monday=1). `subject_id`, `classroom_id` and `effective_until` may be omitted; null is accepted for nullable fields. The backend validates that the batch, professor, optional subject/classroom and institute/branch relationships are valid and accessible. Initial status is assigned by the backend.

`PATCH /v1/institutes/:instituteId/timetables/:timetableId` accepts a non-empty strict object containing a subset of: `professor_id`, `subject_id`, `classroom_id`, `day_of_week`, `start_time`, `end_time`, `effective_from`, `effective_until`. Fields retain the create validation rules. `batch_id`, status, identity and timestamps cannot be patched; use lifecycle routes for status. A PATCH body with no allowed fields or unknown fields is rejected.

Both mutations return `{ data: { timetable } }`. Scheduling writes are transaction-backed; overlapping batch, professor or classroom use is rejected instead of silently creating conflicting occurrences.

## Timetable lifecycle and generation

The lifecycle routes take no body; send no body or `{}` if the HTTP client requires JSON. Each returns `{ data: { timetable } }`.

- `POST .../:timetableId/deactivate` stops future use of the recurring schedule.
- `POST .../:timetableId/reactivate` makes an eligible inactive schedule usable again.
- `POST .../:timetableId/archive` archives it; archive is a terminal lifecycle state.

`POST .../:timetableId/generate` takes no body. It returns:

```json
{
  "data": {
    "lectures": [],
    "generated_count": 0,
    "skipped_occurrences": [
      {"local_date":"2027-03-14","reason":"nonexistent_local_time"}
    ]
  }
}
```

Generation is an idempotent rolling 30-day operation. Repeating it does not duplicate an occurrence. It respects each timetable's effective dates, active status, the institute's IANA timezone, current holiday rows and existing scheduling conflicts. A nonexistent local wall time during a spring DST jump is skipped and reported; ambiguous fall-back wall times resolve to the earlier instant. Schedule edits reconcile untouched future generated occurrences but preserve completed, in-progress, cancelled, manual and rescheduled lectures. Existing lecture timestamps do not shift when institute timezone changes; the local recurrence date remains the occurrence identity.

## List and retrieve lectures

`GET /v1/institutes/:instituteId/lectures`

| Query | Type and validation | Default |
|---|---|---|
| `batch_id` | UUID | — |
| `professor_id` | UUID | — |
| `status` | `scheduled`, `in_progress`, `completed`, `cancelled` | — |
| `starts_after` | Offset-aware ISO timestamp | — |
| `starts_before` | Offset-aware ISO timestamp, exclusive upper bound; must be later than `starts_after` | — |
| `limit` | Integer 1–100 | 50 |
| `offset` | Integer >=0 | 0 |

Example: `GET /v1/institutes/<instituteId>/lectures?status=scheduled&starts_after=2026-12-18T00:00:00%2B05:30&starts_before=2026-12-19T00:00:00%2B05:30&limit=50`. Results are ordered by `starts_at` ascending; `starts_before` is exclusive.

`GET /v1/institutes/:instituteId/lectures/:lectureId` returns `{ data: { lecture } }`; absent or inaccessible lecture returns `404 LECTURE_NOT_FOUND`.

## One-off lectures and lifecycle mutations

`POST /v1/institutes/:instituteId/lectures` creates a one-off lecture; it is not attached to a timetable. Required fields: `batch_id`, `professor_id`, `starts_at`, `ends_at` (offset-aware timestamps; end strictly after start). Optional: nullable `subject_id`, nullable `classroom_id`, nullable `title` (trimmed max 200), nullable `topic` (trimmed max 500), nullable `notes` (trimmed max 4000). Unknown fields are rejected.

```json
{
  "batch_id":"<batch UUID>", "professor_id":"<professor UUID>",
  "subject_id":"<subject UUID>", "classroom_id":null,
  "title":"Algebra", "starts_at":"2026-12-18T09:00:00+05:30",
  "ends_at":"2026-12-18T10:00:00+05:30", "topic":"Linear equations"
}
```

`POST .../:lectureId/reschedule` requires new `starts_at` and `ends_at`; accepts optional `professor_id` and nullable `classroom_id`. The interval rule is the same. Reschedule is blocked when attendance marks exist; an unmarked draft attendance session follows a valid reschedule.

`POST .../:lectureId/substitute` requires `{ "professor_id":"<UUID>", "reason":"..." }`; reason is trimmed, 1–1000 characters. The substitute must have an active teaching assignment for the batch and matching subject, or the eligible no-subject assignment. The reason is recorded in lecture notes.

`POST .../:lectureId/cancel` requires `{ "reason":"..." }`, trimmed 1–1000 characters. Start and complete take no fields and request the corresponding lifecycle transition. Each returns `{ data: { lecture } }`. A cancelled lecture cannot be started/completed. Cancelling a lecture cancels its draft attendance session but does not change a finalized session.

## Errors and frontend integration

Errors use `{ "error": { "code": "...", "message": "..." } }`; see [README.md](README.md) for common HTTP status behavior. Relevant responses include:

- 400 `VALIDATION_ERROR` for malformed request/query values or missing cancellation/substitution reasons; 401 `UNAUTHENTICATED`.
- 403 `PERMISSION_DENIED`, `BRANCH_ACCESS_DENIED`, `SUBSCRIPTION_REQUIRED`, `ENTITLEMENT_DISABLED`, `PROFESSOR_ASSIGNMENT_REQUIRED`.
- 404 `TIMETABLE_NOT_FOUND`, `LECTURE_NOT_FOUND`, and related academic resource `*_NOT_FOUND` results.
- 409 `INSTITUTE_NOT_ACTIVE`, `SCHEDULE_CONFLICT`, `TIMETABLE_ARCHIVED`, `TIMETABLE_NOT_ACTIVE`, `TIMETABLE_NOT_INACTIVE`, `LECTURE_NOT_CANCELLABLE`, `LECTURE_NOT_SCHEDULED`, `LECTURE_NOT_IN_PROGRESS`, `LECTURE_NOT_RESCHEDULABLE`, `LECTURE_HAS_ATTENDANCE`, `CLASSROOM_NOT_AVAILABLE`, `CLASSROOM_NOT_ACTIVE`, `SUBJECT_NOT_IN_BATCH_COURSE`, `BATCH_NOT_ASSIGNABLE`, and `BRANCH_NOT_ACTIVE`.

The API error code is intended for client mapping; message text is descriptive and may change.

Use the selected branch and institute timezone from current context. Do not derive generated lecture IDs or timestamps client-side. After timetable writes or generation, invalidate timetable and affected lecture queries; after lecture writes, invalidate lecture detail/list and related attendance-session queries. Use lecture timestamps as absolute instants for display and the returned local-date identity for recurrence behavior.

Sources: backend route/schema/controller/service/repository modules named above and the BE-01 unit/integration tests. Source review was against the commit recorded at the top; no CRM runtime test was needed for this documentation update.
