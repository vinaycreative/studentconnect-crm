# Academic Holidays API

Source: StudentConnect backend `dev` commit `ab6f7e788b653085e52d66d07ce704f837c302d9`; `src/modules/academic/holidays/`, `docs/features/academic-holidays.md` and `docs/features/timetable-lecture-management.md` (BE-02 with BE-01 interaction).

## Authorization and scope

All paths include `/v1`; IDs are UUIDs. Institute Bearer authentication and institute context are required. Reads require either `academic.timetables.read` or `academic.timetables.manage`. Mutations require `academic.timetables.manage`, active subscription, `academic.enabled`, and an active institute.

A holiday with `branch_id: null` applies institute-wide. Institute-wide holiday mutations require owner/all-branch authorization. Reads follow row-level visibility and the caller's accessible branch scope. Creating a branch holiday or reassigning one requires an active branch. An existing holiday can still be edited without branch reassignment after its branch becomes inactive.

## Endpoint index

| Method | Path | Purpose | Success |
|---|---|---|---:|
| GET | `/v1/institutes/:instituteId/holidays` | Filter/list holidays | 200 |
| GET | `/v1/institutes/:instituteId/holidays/:holidayId` | Retrieve a holiday | 200 |
| POST | `/v1/institutes/:instituteId/holidays` | Create holiday | 201 |
| PATCH | `/v1/institutes/:instituteId/holidays/:holidayId` | Update holiday | 200 |
| DELETE | `/v1/institutes/:instituteId/holidays/:holidayId` | Delete holiday configuration | 204 |

## Response types

```ts
interface AcademicHoliday {
  id: string
  institute_id: string
  branch_id: string | null
  name: string
  description: string | null
  start_date: string // YYYY-MM-DD
  end_date: string // YYYY-MM-DD, inclusive
  created_at: string
  updated_at: string
}
interface HolidayListResponse {
  data: { holidays: AcademicHoliday[] }
  pagination: { total: number; limit: number; offset: number }
}
```

Detail/create/update return `{ "data": { "holiday": AcademicHoliday } }`. A successful delete returns HTTP 204 with no body; do not parse JSON for that response.

## List holidays

`GET /v1/institutes/:instituteId/holidays`

Optional query fields:

| Field | Validation | Default |
|---|---|---|
| `branch_id` | UUID; includes institute-wide holidays applicable to this branch | — |
| `from_date` | Real calendar date `YYYY-MM-DD` | — |
| `to_date` | Real calendar date `YYYY-MM-DD`, >= `from_date` | — |
| `limit` | Integer 1–100 | 50 |
| `offset` | Integer >=0 | 0 |

Date filters are inclusive overlap filters against the holiday interval, not filters on only one endpoint date. When `branch_id` is omitted, results follow the caller's authorized branch scope. Example:

```http
GET /v1/institutes/<institute UUID>/holidays?branch_id=<branch UUID>&from_date=2026-12-01&to_date=2027-01-31&limit=25&offset=0
Authorization: Bearer <institute access token>
```

An empty page returns the same response envelope with `holidays: []`; `total` counts the filtered matches before pagination.

## Retrieve holiday

`GET /v1/institutes/:instituteId/holidays/:holidayId`

No query or body. Returns `{ "data": { "holiday": ... } }`. A holiday outside the institute or missing holiday ID returns `404 HOLIDAY_NOT_FOUND`.

## Create holiday

`POST /v1/institutes/:instituteId/holidays`

Required fields:

| Field | Rules |
|---|---|
| `name` | String, trimmed, 1–160 characters |
| `start_date` | Real calendar date, `YYYY-MM-DD` |
| `end_date` | Real calendar date, >= `start_date`; inclusive |

Optional fields:

| Field | Rules |
|---|---|
| `branch_id` | UUID or null; omitted/null means institute-wide |
| `description` | String trimmed, max 4000, or null |

Request example:

```json
{
  "name":"Winter break",
  "description":"Institute closed",
  "branch_id":null,
  "start_date":"2026-12-24",
  "end_date":"2026-12-31"
}
```

Unknown fields are rejected. Equal start/end date is allowed. Holiday ranges may overlap other holidays; overlapping rows are not combined automatically. A branch-targeted holiday must reference a branch in this institute that is currently active.

Success example:

```json
{
  "data": {
    "holiday": {
      "id":"<holiday UUID>", "institute_id":"<institute UUID>",
      "branch_id":null, "name":"Winter break", "description":"Institute closed",
      "start_date":"2026-12-24", "end_date":"2026-12-31",
      "created_at":"<timestamp>", "updated_at":"<timestamp>"
    }
  }
}
```

## Update holiday

`PATCH /v1/institutes/:instituteId/holidays/:holidayId`

At least one allowed property is required. Accepted fields are `branch_id`, `name`, `description`, `start_date`, and `end_date`; validation matches create for supplied values. Unknown fields are rejected. Omitted values stay unchanged; nullable `branch_id` or `description` can be explicitly set to null.

The API and authenticated transaction both verify tenant ownership and branch access. Reassignment to an inactive branch is rejected with `409 BRANCH_NOT_ACTIVE`. Editing a holiday currently attached to an inactive branch without changing `branch_id` remains allowed. Returns `{ data: { holiday } }`.

## Delete holiday

`DELETE /v1/institutes/:instituteId/holidays/:holidayId`

Deletes only the holiday configuration and returns 204. It does not delete or rewrite generated lectures, attendance sessions, or attendance records.

## Business rules and timetable behavior

- `branch_id = null` means institute-wide; otherwise it applies only to that branch and the branch's batches.
- Date ranges are inclusive and overlapping holiday rows are permitted.
- Holiday create/update/delete is transaction-backed. The API does not expose a soft-delete, cancellation state, holiday history endpoint, notification, or separate calendar resource.
- Timetable lecture generation consults the current holidays. Institute-wide holidays and matching branch holidays suppress generated occurrences.
- Changing or deleting a holiday never reconciles lectures already generated. Removing a holiday may allow a later generation request to create a skipped occurrence if the date remains inside the rolling generation window.
- Holidays do not create attendance records or mark students absent. Reception check-ins remain independent.

## Errors and frontend integration

Error shape is `{ "error": { "code": "...", "message": "..." } }`. Relevant errors: `400 VALIDATION_ERROR`, `401 UNAUTHENTICATED`, `403 PERMISSION_DENIED`/`BRANCH_ACCESS_DENIED`/subscription or entitlement errors, `404 HOLIDAY_NOT_FOUND`, `409 BRANCH_NOT_ACTIVE` or `INSTITUTE_NOT_ACTIVE`. Common HTTP statuses and envelope are described in [README.md](README.md). Use error codes rather than message matching.

Use date-only values without timezone conversion. Invalidate holiday list/detail after mutations; when generation occurs afterward, refresh lecture queries separately. Do not optimistically remove existing lecture occurrences when a holiday changes.

Sources: `holidays.routes.ts`, `holidays.schema.ts`, `holidays.controller.ts`, `holidays.service.ts`, `holidays.repository.ts`, and BE-02 tests. Source review only; no API behavior was changed by this documentation task.
