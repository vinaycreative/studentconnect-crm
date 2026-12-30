# Subjects API

## Overview

Subjects form an institute-wide reusable academic catalog. A subject can be associated with multiple courses; the course-subject association is separate from subject creation. Subject codes are allocated by the server. Use UUIDs, not display codes, for requests and associations.

Base path: `/v1/institutes/:instituteId/subjects`. If the configured API base already ends in `/v1`, append `/institutes/:instituteId/subjects` only.

## Authentication and authorization

All endpoints require an institute bearer access token and valid institute membership/context. Use `Authorization: Bearer <access_token>`. If `X-Institute-Id` is supplied, it must match the route UUID. JSON requests use `Content-Type: application/json`.

- Reads require either `academic.subjects.read` or `academic.subjects.manage`. They do not require an active subscription.
- All mutations require `academic.subjects.manage`, an active institute, subscription eligibility for business operations, the `academic.enabled` entitlement and all-branch access (or institute ownership).
- Institute ownership grants permissions independently of assigned roles; subscription and entitlement checks still apply.
- Subjects are institute-wide. There is no `branch_id` filter. Selecting an individual branch in the CRM does not change the catalog or the member's underlying all-branch authorization.

## Endpoint index

| Method | Path relative to subject base | Success | Body               |
| ------ | ----------------------------- | ------- | ------------------ |
| GET    | `/`                           | 200     | None               |
| GET    | `/:subjectId`                 | 200     | None               |
| POST   | `/`                           | 201     | CreateSubjectInput |
| PATCH  | `/:subjectId`                 | 200     | UpdateSubjectInput |
| POST   | `/:subjectId/deactivate`      | 200     | None               |
| POST   | `/:subjectId/reactivate`      | 200     | None               |
| POST   | `/:subjectId/archive`         | 200     | None               |

Both `instituteId` and `subjectId` must be valid UUIDs.

## Response types

```ts
export type AcademicSubjectStatus = "active" | "inactive" | "archived"

export interface AcademicSubject {
  id: string // UUID
  institute_id: string // UUID
  code: string // server-generated display code
  name: string
  description: string | null
  status: AcademicSubjectStatus
  created_at: string
  updated_at: string
}

export interface Pagination {
  total: number
  limit: number
  offset: number
}

export interface ListSubjectsResponse {
  data: { subjects: AcademicSubject[] }
  pagination: Pagination
}

export interface SubjectResponse {
  data: { subject: AcademicSubject }
}

export interface ApiErrorResponse {
  error: { code: string; message: string }
}
```

Timestamps are strings; dates in examples are illustrative. The API returns the subject directly inside `data.subject` for details and all successful mutations. Pagination is at the response root, not inside `data`.

## 1. List subjects

`GET /v1/institutes/:instituteId/subjects`

### Query parameters

All parameters are optional.

| Parameter          | Type    | Default | Validation / behavior                                                                                                           |
| ------------------ | ------- | ------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `search`           | string  | omitted | Trimmed; maximum 120 characters; blank treated as omitted. Case-insensitive substring search across code, name and description. |
| `status`           | enum    | omitted | `active`, `inactive`, `archived`                                                                                                |
| `include_archived` | boolean | false   | URL values `true` or `false`; ignored when explicit status is provided.                                                         |
| `course_id`        | UUID    | omitted | Restricts results to subjects associated with the specified course in this institute.                                           |
| `limit`            | integer | 50      | 1–100                                                                                                                           |
| `offset`           | integer | 0       | Nonnegative                                                                                                                     |

When `status` is absent and `include_archived` is false, archived subjects are excluded; active and inactive are included. An explicit `status=archived` returns archived subjects even if `include_archived=false`. Course filtering with no matching association returns an empty page with total 0; this filter does not itself guarantee course existence validation.

Results are ordered by `name` ascending, then `code` ascending, then `id` ascending. `total` counts matching visible records before pagination. There are no custom sorting parameters.

Example:

```http
GET /v1/institutes/11111111-1111-4111-8111-111111111111/subjects?status=active&search=math&limit=20&offset=0
```

200 OK (illustrative response):

```json
{
  "data": {
    "subjects": [
      {
        "id": "22222222-2222-4222-8222-222222222222",
        "institute_id": "11111111-1111-4111-8111-111111111111",
        "code": "SUB001",
        "name": "Mathematics",
        "description": "Algebra and geometry",
        "status": "active",
        "created_at": "2026-12-10T03:00:00Z",
        "updated_at": "2026-12-10T03:00:00Z"
      }
    ]
  },
  "pagination": { "total": 1, "limit": 20, "offset": 0 }
}
```

The sample code format is illustrative, not a guaranteed generation pattern. An empty result uses `subjects: []` and pagination; it is not a 404.

## 2. Get subject details

`GET /v1/institutes/:instituteId/subjects/:subjectId`

No request body or required query parameters. Returns `200` with `SubjectResponse`. If no visible subject with that UUID exists in the institute, returns `404 SUBJECT_NOT_FOUND`. The detail query does not exclude archived subjects by status.

## 3. Create subject

`POST /v1/institutes/:instituteId/subjects`

```ts
export interface CreateSubjectInput {
  name: string
  description?: string | null
}
```

| Field         | Required | Validation                                |
| ------------- | -------- | ----------------------------------------- |
| `name`        | Yes      | String, trimmed, 1–160 characters         |
| `description` | No       | Null or trimmed string, 1–2000 characters |

Unknown body fields are rejected. Do not submit `code`, `status`, `institute_id`, IDs, timestamps, course IDs, or branch IDs. Blank descriptions should be omitted or sent as `null`, not an empty string.

```json
{
  "name": "Mathematics",
  "description": "Algebra and geometry"
}
```

Returns `201 Created` with `SubjectResponse`. Use the returned code and status; the API does not accept either as creation input. No course or professor association is created by this request.

## 4. Update subject

`PATCH /v1/institutes/:instituteId/subjects/:subjectId`

```ts
export interface UpdateSubjectInput {
  name?: string
  description?: string | null
}
```

Same field constraints as creation. At least one field is required. Unknown fields are rejected. Omitted fields remain unchanged; explicit `description: null` clears the description. `name` cannot be null or blank. Code and status cannot be patched.

```json
{
  "name": "Applied Mathematics",
  "description": null
}
```

Returns `200` with `SubjectResponse`. Archived subjects cannot be modified.

## 5. Deactivate subject

`POST /v1/institutes/:instituteId/subjects/:subjectId/deactivate`

No request body required. Returns `200` with `SubjectResponse`. The intended transition is active to inactive. Already inactive returns a lifecycle conflict. Archived records are not editable lifecycle targets.

## 6. Reactivate subject

`POST /v1/institutes/:instituteId/subjects/:subjectId/reactivate`

No request body required. Returns `200` with `SubjectResponse`. The intended transition is inactive to active. Already active returns a lifecycle conflict. There is no separate restore endpoint for archived subjects.

## 7. Archive subject

`POST /v1/institutes/:instituteId/subjects/:subjectId/archive`

No request body required. Returns `200` with `SubjectResponse`. Archiving is a lifecycle action, not a hard-delete API. Already archived returns a conflict. Archived subjects are omitted from default listings. Treat archived subjects as read-only.

## Lifecycle and associations

- Status values: `active`, `inactive`, `archived`.
- Use the dedicated lifecycle endpoints instead of updating `status` in PATCH.
- Only active subjects can be assigned to academic associations (`SUBJECT_NOT_ACTIVE` is mapped by the academic API).
- Course-subject mappings and professor subject expertise are separate API resources; they are not part of the subject create/update payload or response.
- Do not assume deactivation or archiving deletes existing mappings or cascades changes to batches or professors. Exact database-side dependency behavior is not established by the reviewed API layer.
- Treat the response status and backend errors as authoritative; no client-side status calculation is necessary.

## Error responses

Common shape:

```json
{
  "error": {
    "code": "SUBJECT_NOT_FOUND",
    "message": "Subject not found in this institute"
  }
}
```

| HTTP | Code                            | Meaning                                                 |
| ---- | ------------------------------- | ------------------------------------------------------- |
| 400  | `VALIDATION_ERROR`              | Invalid UUID, query, body or subject constraint/state   |
| 400  | `INSTITUTE_CONTEXT_REQUIRED`    | Institute context is missing                            |
| 400  | `CONFLICTING_INSTITUTE_CONTEXT` | Route and institute header disagree                     |
| 401  | `UNAUTHENTICATED`               | Authentication required                                 |
| 403  | `CROSS_TENANT_ACCESS_DENIED`    | Token scoped to a different institute                   |
| 403  | `INSTITUTE_ACCESS_DENIED`       | Institute membership/access is not valid                |
| 403  | `PERMISSION_DENIED`             | Missing required permission                             |
| 403  | `BRANCH_ACCESS_DENIED`          | All-branch authorization required for catalog mutations |
| 403  | `SUBSCRIPTION_REQUIRED`         | Business operations not enabled by subscription         |
| 403  | `ENTITLEMENT_DISABLED`          | Subscription does not include `academic.enabled`        |
| 403  | `ENTITLEMENT_LIMIT_EXCEEDED`    | Active subject quota is reached                        |
| 404  | `SUBJECT_NOT_FOUND`             | Subject not found in the institute or not visible       |
| 409  | `INSTITUTE_NOT_ACTIVE`          | Institute must be active for mutations                  |
| 409  | `SUBJECT_CONFLICT`              | Subject code conflict or code allocation failure        |
| 409  | `SUBJECT_ARCHIVED`              | Archived subjects cannot be modified                    |
| 409  | `SUBJECT_ALREADY_ARCHIVED`      | Subject already archived                                |
| 409  | `SUBJECT_ALREADY_INACTIVE`      | Subject already inactive                                |
| 409  | `SUBJECT_ALREADY_ACTIVE`        | Subject already active                                  |
| 409  | `CONFLICT`                      | Other academic resource conflict                        |

`SUBJECT_NOT_ACTIVE` (409) is relevant to assignment APIs rather than catalog creation. The shared error mapper may also emit other errors for academic resources outside this document. There is no verified subject-name-specific uniqueness error; do not assume name uniqueness or invent an error code. Display the returned error message when available. Authentication/session errors are also covered by the authentication API reference.

## Related API contracts

- `permissions.md`: effective permissions and all-branch authorization.
- `authentication.md`: bearer tokens and refresh/session handling.
- `institutes.md`: institute context and subscription entitlements.
- Course mappings and professor subject expertise are documented separately.

## Contract verification scope

The seven routes, request validators, response types, controller envelopes, service guards, repository filtering and shared academic error mappings were checked against backend source. Live API tests and the underlying SQL lifecycle functions were not rerun or independently inspected for this reference. The initial status algorithm, generated code format, and detailed dependency/cascade behavior should not be inferred from the examples.
