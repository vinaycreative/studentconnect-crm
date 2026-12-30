# Batches API

## Overview

Batches belong to one institute, one branch and one course. An academic session is optional. The API generates batch codes. Capacity and dates are optional; batch status is managed explicitly, not derived from dates.

Base URL: `http://localhost:4000/v1`

Resource: `/institutes/:instituteId/batches` (relative to base URL).

All path IDs and reference IDs are UUIDs. Send `Authorization: Bearer <access_token>` using the institute-scoped session. If supplied, `X-Institute-Id` must match the path. Use the existing authentication client and credential handling described in `authentication.md`. Send JSON for request bodies.

## Authorization

| Operation                 | Permission                                                  | Additional requirements                                                                                                |
| ------------------------- | ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| List, detail              | Either `academic.batches.read` or `academic.batches.manage` | Authenticated institute context; backend branch visibility applies                                                     |
| Create, update, lifecycle | `academic.batches.manage`                                   | Active institute, business operations enabled by subscription, `academic.enabled` entitlement, authorized branch scope |

Read routes do not require an active subscription or academic feature entitlement. All-branch authorization is not required for batch mutations; selected-branch members may manage batches within their authorized scope. Creation explicitly requires an accessible active branch. Other mutations resolve the batch's branch in the database. Use the existing centralized authorization and branch context; the server remains authoritative.

## Endpoints

All paths below are relative to `/institutes/:instituteId/batches`.

| Method | Path                 | Success | Response          |
| ------ | -------------------- | ------- | ----------------- |
| GET    | `/`                  | 200     | BatchListResponse |
| GET    | `/:batchId`          | 200     | BatchResponse     |
| POST   | `/`                  | 201     | BatchResponse     |
| PATCH  | `/:batchId`          | 200     | BatchResponse     |
| POST   | `/:batchId/activate` | 200     | BatchResponse     |
| POST   | `/:batchId/complete` | 200     | BatchResponse     |
| POST   | `/:batchId/cancel`   | 200     | BatchResponse     |
| POST   | `/:batchId/archive`  | 200     | BatchResponse     |

No DELETE endpoint exists. Archive via the lifecycle action.

## Response types

```ts
export type AcademicBatchStatus = "upcoming" | "active" | "completed" | "cancelled" | "archived"
export type BatchBranchSummary = {
  id: string
  code: string
  name: string
  status: "active" | "inactive" | "archived"
}
export type BatchCourseSummary = {
  id: string
  code: string
  name: string
  status: "active" | "inactive" | "archived"
}
export type BatchSessionSummary = {
  id: string
  name: string
  start_date: string
  end_date: string
  status: "upcoming" | "active" | "completed" | "archived"
}
export interface AcademicBatch {
  id: string
  institute_id: string
  branch_id: string
  course_id: string
  session_id: string | null
  code: string
  name: string
  description: string | null
  capacity: number | null
  start_date: string | null
  end_date: string | null
  status: AcademicBatchStatus
  created_at: string
  updated_at: string
  branch: BatchBranchSummary
  course: BatchCourseSummary
  session: BatchSessionSummary | null
}
export interface BatchResponse {
  data: { batch: AcademicBatch }
}
export interface BatchListResponse {
  data: { batches: AcademicBatch[] }
  pagination: { total: number; limit: number; offset: number }
}
```

Dates are calendar strings (`YYYY-MM-DD`); timestamps are strings. Nested branch and course summaries are returned with each record. Session summary can be null, including when a linked summary cannot be hydrated. These summaries contain no fee, classroom, professor or student-count fields. Do not infer occupancy or calculate remaining seats from capacity alone.

## 1. List batches

`GET /institutes/:instituteId/batches`

| Query parameter    | Type                | Default / validation                                 |
| ------------------ | ------------------- | ---------------------------------------------------- |
| `search`           | string              | Optional; trimmed, max 120 characters; empty ignored |
| `branch_id`        | UUID                | Optional                                             |
| `course_id`        | UUID                | Optional                                             |
| `session_id`       | UUID                | Optional                                             |
| `status`           | AcademicBatchStatus | Optional                                             |
| `include_archived` | boolean             | false; serialize as `true` or `false`                |
| `limit`            | integer             | 50; 1–100                                            |
| `offset`           | integer             | 0; nonnegative                                       |

Example: `GET /institutes/:instituteId/batches?status=active&limit=20&offset=0`

Search matches code, name or description case-insensitively. Filters combine. Explicit status takes precedence over `include_archived`; without explicit status, archived rows are excluded by default. Results are ordered by `created_at` descending, then `code` ascending and `id` ascending. Pagination total is the matching count, not page size. Empty result: `{ "data": { "batches": [] }, "pagination": { "total": 0, "limit": 20, "offset": 0 } }` (example limit).

With a branch filter, a branch not visible/found returns 404 `BRANCH_NOT_FOUND` for owner/all-branch actors or 403 `BRANCH_ACCESS_DENIED` for restricted actors. The service does not explicitly exclude inactive branches from reads. No special `session_id=null` filter exists. Do not submit empty strings as UUIDs.

## 2. Get batch

`GET /institutes/:instituteId/batches/:batchId`

Returns 200 `BatchResponse`. A batch not found or not visible to the caller returns 404 `BATCH_NOT_FOUND`. Archived records may be read when authorized.

## 3. Create batch

`POST /institutes/:instituteId/batches`

```ts
export interface CreateBatchInput {
  branch_id: string
  course_id: string
  name: string
  session_id?: string | null
  description?: string | null
  capacity?: number | null
  start_date?: string | null
  end_date?: string | null
  status?: "upcoming" | "active"
}
```

Example (illustrative IDs):

```json
{
  "branch_id": "11111111-1111-4111-8111-111111111111",
  "course_id": "22222222-2222-4222-8222-222222222222",
  "name": "Morning Batch A",
  "session_id": null,
  "description": "Weekday morning group",
  "capacity": 40,
  "start_date": "2027-01-10",
  "end_date": "2027-04-30",
  "status": "upcoming"
}
```

Minimal payload: `branch_id`, `course_id`, `name`. Status defaults to `active` when omitted. Use a real accessible active branch and active course available at that branch. Optional session must be assignable (not completed or archived). Do not require a session or dates. No classroom, professor, schedule, fee or student association is accepted in this request. Code and IDs are server-generated. Returns 201 `BatchResponse`.

## 4. Update batch

`PATCH /institutes/:instituteId/batches/:batchId`

```ts
export interface UpdateBatchInput {
  name?: string
  session_id?: string | null
  description?: string | null
  capacity?: number | null
  start_date?: string | null
  end_date?: string | null
}
```

Example:

```json
{
  "name": "Morning Batch B",
  "capacity": 50,
  "description": null,
  "session_id": null
}
```

At least one field must be provided. Omitted fields remain unchanged. Explicit null clears the nullable field (including the academic session); name cannot be null. The request is strict: `branch_id`, `course_id`, `status`, `code`, `id` and unknown keys are rejected. Branch and course are not editable through this API. Validate dates against the current record when only one date is edited; server validation remains authoritative. Capacity reductions below effective occupancy can be rejected. Returns 200 `BatchResponse`.

## Field validation (create and update)

| Field                    | Validation                                                                 |
| ------------------------ | -------------------------------------------------------------------------- |
| `name`                   | Trimmed string, 1–160 characters; required on create                       |
| `branch_id`, `course_id` | Required UUIDs on create only                                              |
| `session_id`             | UUID or null; optional                                                     |
| `description`            | Trimmed string, 1–4000 characters, or null; optional                       |
| `capacity`               | JSON number, integer 1–100000, or null; optional; 0 is invalid             |
| `start_date`, `end_date` | Valid calendar dates in YYYY-MM-DD format, or null; optional independently |
| Date ordering            | If both dates exist, end must be on or after start; equality allowed       |
| `status`                 | Create only: upcoming or active; default active                            |

Empty optional text/date inputs should become null when intentionally cleared; omit fields that are not being changed. Do not send numeric strings for capacity. Both create and update reject unknown keys.

## 5–8. Lifecycle actions

Each action is a POST with no required request body (omit body or send `{}`). Returns 200 `BatchResponse`, not 204. Never send a new status in PATCH.

| Action   | Path                 | Expected resulting status |
| -------- | -------------------- | ------------------------- |
| Activate | `/:batchId/activate` | active                    |
| Complete | `/:batchId/complete` | completed                 |
| Cancel   | `/:batchId/cancel`   | cancelled                 |
| Archive  | `/:batchId/archive`  | archived                  |

Lifecycle rules supported by the backend error mappings:

- Upcoming batches can be activated; active batches can be completed. Completion requires active status.
- Use cancel for upcoming/active batches, and archive for historical retention. Exact SQL preconditions for cancellation and archiving have not been independently inspected; handle conflicts from the server.
- Completed and cancelled batches cannot be modified and can only be archived.
- Archived batches cannot be modified; no restore endpoint is exposed.
- Repeated lifecycle actions may return 409 rather than succeeding idempotently.
- Completed, cancelled or archived batches are not assignable for new academic assignments.
- Do not compute status automatically from the date range. Display the returned status.

## Related API references

- `branches.md`: accessible branch information; use the authorization branch list if the caller cannot list branches directly.
- `courses.md`: `GET /institutes/:instituteId/courses?branch_id=<uuid>&status=active` for eligible courses. Paginate/search as needed. Reset course selection if the creation branch changes. Course fee data is not a batch fee contract.
- `academic-sessions.md`: list upcoming and active academic sessions using the documented filters; selection is optional. Preserve the displayed historical session of existing batches even when no longer assignable.
- `permissions.md`: centralized permissions and all/selected branch authorization.

## Error contract

Errors use the common `{ "error": { "code": "...", "message": "..." } }` envelope. Display backend messages where useful; do not depend on field-level errors. The following relevant codes are defined in the API/service/shared academic error mapping; some are shared with later assignment operations and are not guaranteed to be emitted by every batch route.

| HTTP | Code                             | Meaning                                                                                 |
| ---- | -------------------------------- | --------------------------------------------------------------------------------------- |
| 400  | `VALIDATION_ERROR`               | Invalid UUID, payload, date, capacity, status or lifecycle constraint                   |
| 400  | `INSTITUTE_CONTEXT_REQUIRED`     | Institute context missing                                                               |
| 400  | `CONFLICTING_INSTITUTE_CONTEXT`  | Path/header institute mismatch                                                          |
| 400  | `CONFLICTING_BRANCH_CONTEXT`     | Conflicting supplied branch identifiers                                                 |
| 400  | `BRANCH_CONTEXT_REQUIRED`        | Branch context missing when required by guard (create schema always requires branch_id) |
| 401  | `UNAUTHENTICATED`                | Authentication required                                                                 |
| 403  | `CROSS_TENANT_ACCESS_DENIED`     | Token scoped to another institute                                                       |
| 403  | `INSTITUTE_ACCESS_DENIED`        | Invalid institute membership/access                                                     |
| 403  | `PERMISSION_DENIED`              | Operation not permitted                                                                 |
| 403  | `BRANCH_ACCESS_DENIED`           | Branch outside authorized scope                                                         |
| 403  | `BRANCH_INACTIVE`                | Active branch required by middleware                                                    |
| 403  | `SUBSCRIPTION_REQUIRED`          | Active subscription required                                                            |
| 403  | `ENTITLEMENT_DISABLED`           | `academic.enabled` not included                                                         |
| 403  | `ENTITLEMENT_LIMIT_EXCEEDED`     | Counted upcoming/active batch quota is reached                                         |
| 404  | `BATCH_NOT_FOUND`                | Batch not found in institute                                                            |
| 404  | `BRANCH_NOT_FOUND`               | Branch not found in institute                                                           |
| 404  | `COURSE_NOT_FOUND`               | Course not found in institute                                                           |
| 404  | `SESSION_NOT_FOUND`              | Academic session not found in institute                                                 |
| 409  | `INSTITUTE_NOT_ACTIVE`           | Institute must be active for mutation                                                   |
| 409  | `BRANCH_ARCHIVED`                | Archived branch resources cannot be modified                                            |
| 409  | `BRANCH_NOT_ACTIVE`              | Active branch required by database operation                                            |
| 409  | `COURSE_NOT_ACTIVE`              | Batch creation requires active course                                                   |
| 409  | `COURSE_NOT_AVAILABLE_AT_BRANCH` | Course unavailable at selected branch                                                   |
| 409  | `SESSION_NOT_ASSIGNABLE`         | Session completed or archived                                                           |
| 409  | `BATCH_CONFLICT`                 | Generated batch code conflict                                                           |
| 409  | `BATCH_ARCHIVED`                 | Archived batch cannot be modified                                                       |
| 409  | `BATCH_ALREADY_ARCHIVED`         | Already archived                                                                        |
| 409  | `BATCH_COMPLETED`                | Completed batch can only be archived                                                    |
| 409  | `BATCH_ALREADY_COMPLETED`        | Already completed                                                                       |
| 409  | `BATCH_CANCELLED`                | Cancelled batch can only be archived                                                    |
| 409  | `BATCH_ALREADY_CANCELLED`        | Already cancelled                                                                       |
| 409  | `BATCH_ALREADY_ACTIVE`           | Already active                                                                          |
| 409  | `BATCH_NOT_ACTIVE`               | Only active batches can be completed                                                    |
| 409  | `BATCH_CAPACITY_BELOW_OCCUPANCY` | Capacity below effective occupancy                                                      |
| 409  | `BATCH_NOT_ASSIGNABLE`           | Batch not eligible for new assignments (related operations)                             |
| 409  | `BATCH_CAPACITY_EXCEEDED`        | Capacity exceeded (related operations)                                                  |
| 409  | `CONFLICT`                       | Other academic resource conflict                                                        |

## Contract verification

Verified against the backend route, schema, controller, service, repository, types, institute router mount and shared academic error mapping as of 2026-12-10. Live requests and SQL function bodies were not independently tested/inspected for this reference. Exact database-only transition restrictions, date/session cross-constraints and downstream cascade effects must not be assumed. This document covers batch configuration only; professor assignments, lecture scheduling, admissions and student enrollment are separate contracts.
