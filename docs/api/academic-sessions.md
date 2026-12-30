# Academic Sessions API

## Overview

Academic sessions are institute-wide academic periods. They are not authentication sessions or branch-specific records. Each has its own UUID, name, dates and lifecycle status. Multiple sessions may coexist; do not enforce a single active session or reject overlapping dates on the client.

API base: `/v1`. If the configured API client already includes `/v1`, use the relative paths below without repeating it.

Resource path: `/institutes/:instituteId/academic-sessions` (abbreviated as `S` in the endpoint table).

## Authentication and authorization

All endpoints require an institute bearer access token and valid institute context. All path IDs must be UUIDs. An optional `X-Institute-Id` must match the route institute ID. Use the current institute's scoped token. JSON requests use `Content-Type: application/json`.

- Reads: either `academic.sessions.read` or `academic.sessions.manage`; no active subscription or academic feature gate at the route level.
- Mutations: `academic.sessions.manage`, active institute, subscription eligibility for business operations, `academic.enabled` entitlement, and all-branch authorization (owner or member with `branch_access_type: all`).
- All-branch authorization is not the same as the current All Branches UI selection. An all-branch member can manage sessions even when viewing a specific branch. A selected-branch member cannot manage sessions merely by selecting every assigned branch.
- No `branch_id` query or body field is supported. Sessions are institute-wide, including for permitted readers with selected branch access.
- Ownership, effective permissions, subscription eligibility and branch authorization are separate checks. See the authorization response in `permissions.md` for the current member's scope.

## Endpoints

| Method | Path                    | Success | Response              |
| ------ | ----------------------- | ------- | --------------------- |
| GET    | `S`                     | 200     | `SessionListResponse` |
| GET    | `S/:sessionId`          | 200     | `SessionResponse`     |
| POST   | `S`                     | 201     | `SessionResponse`     |
| PATCH  | `S/:sessionId`          | 200     | `SessionResponse`     |
| POST   | `S/:sessionId/activate` | 200     | `SessionResponse`     |
| POST   | `S/:sessionId/complete` | 200     | `SessionResponse`     |
| POST   | `S/:sessionId/archive`  | 200     | `SessionResponse`     |

No DELETE, deactivate, set-default or reactivate endpoint is exposed.

## Response types

```ts
export type AcademicSessionStatus = "upcoming" | "active" | "completed" | "archived"

export interface AcademicSession {
  id: string // UUID
  institute_id: string // UUID
  name: string
  start_date: string // YYYY-MM-DD
  end_date: string // YYYY-MM-DD
  status: AcademicSessionStatus
  created_at: string // timestamp
  updated_at: string // timestamp
}

export interface Pagination {
  total: number
  limit: number
  offset: number
}

export interface SessionListResponse {
  data: { sessions: AcademicSession[] }
  pagination: Pagination
}

export interface SessionResponse {
  data: { session: AcademicSession }
}

export interface ApiErrorResponse {
  error: { code: string; message: string }
}
```

All successful mutations return the resulting session object, not an empty response. IDs and timestamps are server-managed. There is no session code, branch assignment, description or default flag in this contract.

## 1. List sessions

`GET /institutes/:instituteId/academic-sessions`

All query parameters are optional:

| Parameter          | Type                  | Rules / default                                                                        |
| ------------------ | --------------------- | -------------------------------------------------------------------------------------- |
| `search`           | string                | Trimmed, max 120 characters; empty treated as omitted; case-insensitive name substring |
| `status`           | AcademicSessionStatus | `upcoming`, `active`, `completed`, `archived`                                          |
| `include_archived` | boolean               | `true` or `false` in URL; default `false`                                              |
| `start_date_from`  | date                  | Inclusive lower bound on start date                                                    |
| `start_date_to`    | date                  | Inclusive upper bound on start date                                                    |
| `end_date_from`    | date                  | Inclusive lower bound on end date                                                      |
| `end_date_to`      | date                  | Inclusive upper bound on end date                                                      |
| `limit`            | integer               | 1–100, default 50                                                                      |
| `offset`           | integer               | At least 0, default 0                                                                  |

Dates must be valid calendar dates in `YYYY-MM-DD`. Each upper bound must be on or after its corresponding lower bound. Explicit `status` takes precedence over `include_archived`; without a status, archived records are excluded unless `include_archived=true`. Date ranges filter individual date columns, not general interval overlap. Ordering is start date descending, creation timestamp descending, then ID ascending. `total` counts matching records before pagination.

Example:

```http
GET /v1/institutes/11111111-1111-4111-8111-111111111111/academic-sessions?status=active&limit=20&offset=0
Authorization: Bearer <access_token>
```

Example response (illustrative values):

```json
{
  "data": {
    "sessions": [
      {
        "id": "22222222-2222-4222-8222-222222222222",
        "institute_id": "11111111-1111-4111-8111-111111111111",
        "name": "Academic Year 2026–27",
        "start_date": "2026-06-01",
        "end_date": "2027-03-31",
        "status": "active",
        "created_at": "2026-05-20T09:00:00Z",
        "updated_at": "2026-06-01T09:00:00Z"
      }
    ]
  },
  "pagination": { "total": 1, "limit": 20, "offset": 0 }
}
```

No matches: `{"data":{"sessions":[]},"pagination":{"total":0,"limit":20,"offset":0}}`. An offset beyond the last page can also produce an empty array with a nonzero total.

## 2. Get session details

`GET /institutes/:instituteId/academic-sessions/:sessionId`

No body. Returns HTTP 200 with `{ "data": { "session": AcademicSession } }`. Returns 404 `SESSION_NOT_FOUND` if not visible/found in the current institute.

## 3. Create session

`POST /institutes/:instituteId/academic-sessions`

```ts
export interface CreateSessionInput {
  name: string
  start_date: string
  end_date: string
}
```

```json
{
  "name": "Academic Year 2027–28",
  "start_date": "2027-06-01",
  "end_date": "2028-03-31"
}
```

All three fields are required. Name is trimmed, 1–160 characters. Dates must be valid calendar dates in `YYYY-MM-DD`; end date must be on or after start date (equal dates are allowed by validation). Names must be unique within the institute. Unknown fields are rejected. Do not send `status`, `id`, `institute_id`, `branch_id` or timestamps. The backend determines initial status; use the returned value rather than deriving it from dates. Returns 201 `SessionResponse`.

## 4. Update session

`PATCH /institutes/:instituteId/academic-sessions/:sessionId`

```ts
export type UpdateSessionInput = Partial<CreateSessionInput>
```

```json
{ "name": "Foundation Program 2027", "end_date": "2028-04-30" }
```

At least one field is required; unknown fields and null values are rejected. Omitted fields remain unchanged. Same name/date validation as create. If both dates are supplied, the schema validates their order; the database also validates the resulting dates when only one changes. Archived sessions cannot be modified. Status changes use lifecycle endpoints, not PATCH. Returns 200 `SessionResponse`.

## 5. Activate session

`POST /institutes/:instituteId/academic-sessions/:sessionId/activate`

No request body is needed (`{}` is sufficient if the client requires a JSON body). Requests activation and returns 200 `SessionResponse`. Already active, completed or archived sessions can be rejected with the lifecycle errors below. Do not automatically complete other sessions when activating one.

## 6. Complete session

`POST /institutes/:instituteId/academic-sessions/:sessionId/complete`

No request body. Requests completion and returns 200 `SessionResponse`. Already completed and archived states are rejected by the corresponding lifecycle guards. Completion is not deletion; completed sessions cannot transition back to active or upcoming.

## 7. Archive session

`POST /institutes/:instituteId/academic-sessions/:sessionId/archive`

No request body. Returns 200 `SessionResponse`. Archived sessions are retained and excluded from the default listing. Archived sessions cannot be modified; repeated archive requests can return `SESSION_ALREADY_ARCHIVED`. No restore endpoint is available.

## Lifecycle and batch relationship

The wire statuses are `upcoming`, `active`, `completed`, `archived`. Display the status returned by the server; dates alone do not establish status. Lifecycle endpoints are explicit actions. Completed or archived academic sessions are not assignable to new batches (`SESSION_NOT_ASSIGNABLE` is mapped by the academic error handler). Keep historical session references available for display. An academic session is an optional relationship for a batch, not a branch or a course. This document covers only session endpoints.

The API-layer contract does not enumerate every database-side transition precondition or the exact initial-status algorithm. Treat the server response and lifecycle errors as authoritative; do not invent date-based activation restrictions or unsupported transitions.

## Errors

Errors use `{ "error": { "code": "...", "message": "..." } }`. Example:

```json
{
  "error": {
    "code": "BRANCH_ACCESS_DENIED",
    "message": "All-branch access is required to manage institute-wide academic sessions"
  }
}
```

| HTTP | Code                            | Meaning                                                          |
| ---- | ------------------------------- | ---------------------------------------------------------------- |
| 400  | `VALIDATION_ERROR`              | Invalid UUID, date, range, name, payload or lifecycle constraint |
| 400  | `INSTITUTE_CONTEXT_REQUIRED`    | Missing institute context                                        |
| 400  | `CONFLICTING_INSTITUTE_CONTEXT` | Route and header institute differ                                |
| 401  | `UNAUTHENTICATED`               | Authentication required                                          |
| 403  | `INSTITUTE_ACCESS_DENIED`       | Institute membership/context not authorized                      |
| 403  | `CROSS_TENANT_ACCESS_DENIED`    | Token scoped to another institute                                |
| 403  | `PERMISSION_DENIED`             | Missing required permission                                      |
| 403  | `BRANCH_ACCESS_DENIED`          | Missing all-branch authorization for mutation                    |
| 403  | `SUBSCRIPTION_REQUIRED`         | Business operations not enabled by subscription                  |
| 403  | `ENTITLEMENT_DISABLED`          | `academic.enabled` not included                                  |
| 403  | `ENTITLEMENT_LIMIT_EXCEEDED`    | Institute's `academic_sessions.limit` is reached                 |
| 404  | `SESSION_NOT_FOUND`             | Academic session not found in institute                          |
| 409  | `INSTITUTE_NOT_ACTIVE`          | Institute must be active for mutations                           |
| 409  | `SESSION_NAME_CONFLICT`         | Duplicate academic session name in institute                     |
| 409  | `SESSION_ARCHIVED`              | Archived sessions cannot be modified                             |
| 409  | `SESSION_ALREADY_ARCHIVED`      | Already archived                                                 |
| 409  | `SESSION_COMPLETED`             | Completed sessions cannot transition to active/upcoming          |
| 409  | `SESSION_ALREADY_COMPLETED`     | Already completed                                                |
| 409  | `SESSION_ALREADY_ACTIVE`        | Already active                                                   |
| 409  | `SESSION_NOT_ASSIGNABLE`        | Related batch operation targets a completed or archived session  |

Use the error code for state-specific handling and the message for feedback. Do not refresh tokens solely because a request returned 403. Validation errors do not guarantee per-field details. Other common authentication or server errors may also occur.
