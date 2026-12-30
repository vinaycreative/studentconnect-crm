# Classrooms API

## Overview

Classrooms represent physical teaching spaces belonging to a single institute branch. Each classroom has a generated code, name, optional capacity and description, structured amenities, and lifecycle status. Classroom IDs are UUIDs; codes are display identifiers, not route identifiers. A classroom cannot be moved to another branch through the update API.

Base API URL: `http://localhost:4000/v1`

Resource path: `/institutes/:instituteId/classrooms`

## Authentication and authorization

All endpoints require an institute-scoped bearer access token and matching institute context. Use `Authorization: Bearer <access_token>` and `Content-Type: application/json` for JSON requests. If supplied, `X-Institute-Id` must match the route institute ID. See `authentication.md` and `permissions.md` for shared session and authorization contracts.

- Reads require either `academic.classrooms.read` or `academic.classrooms.manage`. They do not require an active subscription or `academic.enabled`.
- Writes require `academic.classrooms.manage`, enabled subscription business operations, the `academic.enabled` entitlement and an active institute.
- Classrooms are branch-scoped. All-branch authorization is not required; members can operate within their authorized branch scope. Backend database authorization remains authoritative.
- Creation requires an accessible active branch. Supply `branch_id` in the body even though the branch middleware itself permits missing branch context before body validation. Avoid a conflicting `X-Branch-Id` header or branch query parameter.
- Listing supports `branch_id`; omitting it does not bypass backend branch visibility. A selected branch filter is not an authorization mechanism.

## Endpoints

All paths below are relative to `/institutes/:instituteId/classrooms`.

| Method | Path                       | Success | Permission     |
| ------ | -------------------------- | ------- | -------------- |
| GET    | `/`                        | 200     | read or manage |
| GET    | `/:classroomId`            | 200     | read or manage |
| POST   | `/`                        | 201     | manage         |
| PATCH  | `/:classroomId`            | 200     | manage         |
| POST   | `/:classroomId/deactivate` | 200     | manage         |
| POST   | `/:classroomId/reactivate` | 200     | manage         |
| POST   | `/:classroomId/archive`    | 200     | manage         |

## Response types

```ts
export type ClassroomStatus = "active" | "inactive" | "archived"

export type ClassroomSeatingType =
  | "desks"
  | "chairs"
  | "benches"
  | "lab_stations"
  | "auditorium"
  | "mixed"

export interface ClassroomAmenities {
  has_projector?: boolean
  has_smart_board?: boolean
  has_whiteboard?: boolean
  has_ac?: boolean
  has_audio_system?: boolean
  has_wifi?: boolean
  has_recording_setup?: boolean
  is_wheelchair_accessible?: boolean
  seating_type?: ClassroomSeatingType | null
  equipment?: string[]
  notes?: string | null
}

export interface ClassroomBranchSummary {
  id: string
  code: string
  name: string
  status: "active" | "inactive" | "archived"
}

export interface InstituteClassroom {
  id: string
  institute_id: string
  branch_id: string
  code: string
  name: string
  capacity: number | null
  description: string | null
  amenities: ClassroomAmenities
  status: ClassroomStatus
  created_at: string
  updated_at: string
  branch: ClassroomBranchSummary
}

export interface ClassroomResponse {
  data: { classroom: InstituteClassroom }
}

export interface ClassroomsListResponse {
  data: { classrooms: InstituteClassroom[] }
  pagination: { total: number; limit: number; offset: number }
}
```

`branch` is the hydrated branch summary. Its status is independent of classroom status. Amenities are returned as an object (empty `{}` when no amenities are stored). Individual amenities are optional; an absent boolean is not an explicitly recorded `false`. Timestamps are strings. No fee or batch fields are included.

## 1. List classrooms

`GET /institutes/:instituteId/classrooms`

### Query parameters

All parameters are optional.

| Parameter        | Type            | Rules/default                                       |
| ---------------- | --------------- | --------------------------------------------------- |
| search           | string          | Trimmed, max 120 characters; blank ignored          |
| branch_id        | UUID            | Filter to the specified branch                      |
| status           | ClassroomStatus | Exact status filter                                 |
| include_archived | boolean         | Default false; accepts `true`/`false` query strings |
| limit            | integer         | 1–100; default 50                                   |
| offset           | integer         | Minimum 0; default 0                                |

Search is case-insensitive across code, name and description, with backend sanitization. Results are ordered by name ascending, code ascending, then ID ascending. Pagination total is the count of matching visible rows before pagination. If `status` is provided, it takes precedence over `include_archived`; `status=archived` can explicitly retrieve archived records. Without either option, archived records are excluded.

Example:

```http
GET /v1/institutes/:instituteId/classrooms?branch_id=:branchId&status=active&search=lab&limit=20&offset=0
```

Success: HTTP 200, `ClassroomsListResponse`.

Empty results:

```json
{ "data": { "classrooms": [] }, "pagination": { "total": 0, "limit": 20, "offset": 0 } }
```

When a requested branch cannot be resolved, owners/all-branch members receive `404 BRANCH_NOT_FOUND`; selected-branch members receive `403 BRANCH_ACCESS_DENIED`. The list service does not reject a resolved branch simply because it is inactive. Backend visibility rules still apply.

## 2. Get classroom details

`GET /institutes/:instituteId/classrooms/:classroomId`

No request body. Both route IDs must be UUIDs. Success: HTTP 200, `ClassroomResponse`. Missing or non-visible classroom records can return `404 CLASSROOM_NOT_FOUND`.

## 3. Create classroom

`POST /institutes/:instituteId/classrooms`

```ts
export interface CreateClassroomInput {
  branch_id: string
  name: string
  capacity?: number | null
  description?: string | null
  amenities?: ClassroomAmenities
}
```

| Field       | Required | Validation                          |
| ----------- | -------- | ----------------------------------- |
| branch_id   | Yes      | UUID of an authorized active branch |
| name        | Yes      | Trimmed, 1–160 characters           |
| capacity    | No       | JSON integer 1–100000 or null       |
| description | No       | Trimmed, 1–4000 characters or null  |
| amenities   | No       | Strict object; defaults to `{}`     |

Unknown body fields are rejected. Do not submit `id`, `institute_id`, `code`, `status`, `branch` or timestamps. The backend allocates the code; do not assume its format or generate it client-side. Omitted/null optional capacity and description are passed to the RPC as unspecified values.

Example (illustrative UUID):

```json
{
  "branch_id": "11111111-1111-4111-8111-111111111111",
  "name": "Physics Lab",
  "capacity": 30,
  "description": "Practical teaching room",
  "amenities": {
    "has_projector": true,
    "has_ac": false,
    "seating_type": "lab_stations",
    "equipment": ["Microscope", "Workbenches"],
    "notes": "Equipment must be returned after use."
  }
}
```

Success: HTTP 201, `ClassroomResponse`. Use the returned status, code and branch information.

## 4. Update classroom

`PATCH /institutes/:instituteId/classrooms/:classroomId`

```ts
export interface UpdateClassroomInput {
  name?: string
  capacity?: number | null
  description?: string | null
  amenities?: ClassroomAmenities
}
```

At least one field is required. All field constraints are identical to creation. The object is strict. `branch_id`, `code` and `status` cannot be patched.

- Omitted fields are unchanged.
- `capacity: null` and `description: null` explicitly request clearing the corresponding values.
- The repository passes the supplied amenities object with a `p_set_amenities` flag. Treat it as a complete desired amenities object when editing; preserve other existing amenities to avoid accidental loss. The exact SQL replacement/merge implementation has not been independently inspected. Do not send `amenities: null`.

Example:

```json
{ "name": "Physics Lab A", "capacity": 40, "description": null }
```

Success: HTTP 200, `ClassroomResponse`.

## Amenities validation

The same strict amenities object is accepted on create and update. Every key is optional. Unrecognized keys are rejected.

| Field                    | Accepted values                                                                               |
| ------------------------ | --------------------------------------------------------------------------------------------- |
| has_projector            | boolean                                                                                       |
| has_smart_board          | boolean                                                                                       |
| has_whiteboard           | boolean                                                                                       |
| has_ac                   | boolean                                                                                       |
| has_audio_system         | boolean                                                                                       |
| has_wifi                 | boolean                                                                                       |
| has_recording_setup      | boolean                                                                                       |
| is_wheelchair_accessible | boolean                                                                                       |
| seating_type             | desks, chairs, benches, lab_stations, auditorium, mixed, or null                              |
| equipment                | Array of up to 30 trimmed strings, each 1–60 characters; case-insensitive duplicates rejected |
| notes                    | Trimmed string 1–500 characters, or null                                                      |

An empty equipment array and empty amenities object pass API validation. Empty text strings do not. Numeric strings are not valid for capacity, and string booleans are not valid for amenities. Only the listed seating values are accepted.

## 5–7. Classroom lifecycle

| Method/path                     | Action       | Expected source status for normal UI |
| ------------------------------- | ------------ | ------------------------------------ |
| POST `/:classroomId/deactivate` | Set inactive | active                               |
| POST `/:classroomId/reactivate` | Set active   | inactive                             |
| POST `/:classroomId/archive`    | Archive      | active or inactive                   |

No request payload is required; omit the body or send `{}`. Each action returns HTTP 200 with `ClassroomResponse`. The backend determines whether the requested transition is allowed. Do not change lifecycle status via PATCH. Archived classrooms cannot be edited or restored through this API; there is no hard-delete endpoint. Inactive/archived classrooms are not eligible for lecture scheduling (`CLASSROOM_NOT_ACTIVE` in academic error mapping).

The normal UI transition choices above follow the exposed operations and error mapping. Additional SQL-only guards, dependencies, archive cascades and exact creation default status have not been independently verified. Always use returned status and handle rejected transitions.

## Errors

Shared error envelope:

```json
{ "error": { "code": "CLASSROOM_NOT_FOUND", "message": "Classroom not found in this institute" } }
```

| HTTP | Code                          | Meaning                                                                                    |
| ---- | ----------------------------- | ------------------------------------------------------------------------------------------ |
| 400  | VALIDATION_ERROR              | Invalid UUID, payload, capacity, name, amenities, or database validation constraint        |
| 400  | INSTITUTE_CONTEXT_REQUIRED    | Missing institute context                                                                  |
| 400  | CONFLICTING_INSTITUTE_CONTEXT | Conflicting institute identifiers                                                          |
| 400  | CONFLICTING_BRANCH_CONTEXT    | Conflicting branch identifiers on branch-guarded requests                                  |
| 400  | BRANCH_CONTEXT_REQUIRED       | Missing branch context when required by branch guard (create body also requires branch_id) |
| 401  | UNAUTHENTICATED               | Authentication required                                                                    |
| 403  | CROSS_TENANT_ACCESS_DENIED    | Token and institute context mismatch                                                       |
| 403  | INSTITUTE_ACCESS_DENIED       | Membership access denied                                                                   |
| 403  | PERMISSION_DENIED             | Insufficient authorization                                                                 |
| 403  | BRANCH_ACCESS_DENIED          | Branch outside authorized scope                                                            |
| 403  | BRANCH_INACTIVE               | Branch middleware requires an active branch                                                |
| 403  | SUBSCRIPTION_REQUIRED         | Subscription business operations unavailable                                               |
| 403  | ENTITLEMENT_DISABLED          | academic.enabled unavailable                                                               |
| 403  | ENTITLEMENT_LIMIT_EXCEEDED    | Active classroom quota is reached                                                         |
| 404  | CLASSROOM_NOT_FOUND           | Classroom not found or not visible                                                         |
| 404  | BRANCH_NOT_FOUND              | Branch not found                                                                           |
| 409  | INSTITUTE_NOT_ACTIVE          | Institute must be active for writes                                                        |
| 409  | CLASSROOM_CONFLICT            | Classroom code conflict in the branch                                                      |
| 409  | CLASSROOM_ARCHIVED            | Archived classroom cannot be modified                                                      |
| 409  | CLASSROOM_ALREADY_ARCHIVED    | Already archived                                                                           |
| 409  | CLASSROOM_ALREADY_INACTIVE    | Already inactive                                                                           |
| 409  | CLASSROOM_ALREADY_ACTIVE      | Already active                                                                             |
| 409  | BRANCH_ARCHIVED               | Cannot modify resources belonging to archived branch                                       |
| 409  | BRANCH_NOT_ACTIVE             | Database operation requires active branch                                                  |
| 409  | CONFLICT                      | Other academic resource conflict                                                           |

The shared academic error mapper also defines `409 CLASSROOM_NOT_ACTIVE` for lecture scheduling; scheduling is outside this API's scope. Not every shared error applies to every endpoint. Handle unknown server errors using the common error handler. Validation does not promise field-level errors. Do not automatically refresh authentication on 403.

## Verification scope

Contracts checked against the backend route mounting, classroom routes, schemas, controllers, services, repository, types, shared academic error mapper and branch middleware. Live API calls and SQL-only implementation details have not been independently tested. Timetables, lecture scheduling, batch configuration and classroom assignment are outside this reference.
