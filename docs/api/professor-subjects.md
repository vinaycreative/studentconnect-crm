# Professor Subject Expertise API

## Overview

Professor subject expertise links existing professor profiles to existing academic subjects within an institute. A professor can have multiple subjects and a subject can belong to multiple professors. Expertise is informational; it is not a batch teaching assignment and does not grant CRM access or roles. Use professor profile IDs, not member IDs or employee IDs.

Base URL: `http://localhost:4000/v1` (local development). Paths below are relative to this base; do not append `/v1` twice.

## Authentication and authorization

All four endpoints require an authenticated institute access token (`Authorization: Bearer <access_token>`) and matching institute context. The institute ID is taken from the route; if `X-Institute-Id` is supplied it must match. All route IDs and ID filters are UUIDs. Use the existing authentication and institute context contracts.

- Read endpoints accept either `academic.professor_assignments.read` or `academic.professor_assignments.manage`. No active subscription or academic feature gate is required for reads.
- Mutations require `academic.professor_assignments.manage`, an active subscription/business-operation entitlement, `academic.enabled`, and an active institute.
- Professor visibility and mutation scope are enforced by the backend using the caller's token and database policies/RPCs. The HTTP service does not impose an explicit all-branch-access requirement for expertise mutations. Do not assume either unrestricted access or that all-branch access is mandatory. Handle backend denials.
- No expertise endpoint accepts a `branch_id` filter or branch assignment payload. Branch access is authorization, not a field of the expertise mapping.

## Endpoints

| Method | Path                                                                   | Success | Operation                       |
| ------ | ---------------------------------------------------------------------- | ------- | ------------------------------- |
| GET    | `/institutes/:instituteId/professor-subjects`                          | 200     | Paginated expertise mappings    |
| GET    | `/institutes/:instituteId/professors/:professorId/subjects`            | 200     | All expertise for one professor |
| POST   | `/institutes/:instituteId/professors/:professorId/subjects`            | 201     | Assign an existing subject      |
| DELETE | `/institutes/:instituteId/professors/:professorId/subjects/:subjectId` | 200     | Remove an expertise association |

There is no standalone create/delete endpoint under `/professor-subjects`, no update endpoint, no bulk mutation and no mapping lifecycle status field.

## Response types

```ts
export type AcademicSubjectStatus = "active" | "inactive" | "archived"

export interface AcademicProfessorSummary {
  id: string
  professor_code: string
  member_id: string
  first_name: string
  last_name: string | null
  status: "active" | "inactive" | "archived"
}

export interface ProfessorSubjectItem {
  subject_id: string
  code: string
  name: string
  description: string | null
  status: AcademicSubjectStatus
}

export interface ProfessorSubjectMapping {
  institute_id: string
  professor_id: string
  subject_id: string
  professor: AcademicProfessorSummary | null
  subject: {
    id: string
    code: string
    name: string
    description: string | null
    status: AcademicSubjectStatus
  }
}

export interface Pagination {
  total: number
  limit: number
  offset: number
}
```

IDs are UUID strings. A global mapping's `professor` may be null; do not dereference it unconditionally. `subject` is non-null. The scoped expertise item uses `subject_id`, while the global mapping's nested `subject` uses `id`. The status fields describe the professor or subject, not the association. There is no separate association ID, timestamp or sort_order in these responses.

## 1. List professor-subject mappings

`GET /institutes/:instituteId/professor-subjects`

### Query parameters

| Parameter    | Type    | Required | Default / validation           |
| ------------ | ------- | -------- | ------------------------------ |
| professor_id | UUID    | No       | Filter by professor profile ID |
| subject_id   | UUID    | No       | Filter by subject ID           |
| limit        | integer | No       | 50; min 1, max 100             |
| offset       | integer | No       | 0; min 0                       |

Both filters can be used together. Pagination numbers are coerced from query strings. No search, status, include_archived, course_id or branch_id query filter is defined. Results are ordered by professor_id ascending, then subject_id ascending. The repository counts matching visible mapping rows. An empty result is a successful response; this list does not independently validate existence of filtered professor/subject IDs beyond UUID syntax.

Example: `GET /institutes/:instituteId/professor-subjects?subject_id=33333333-3333-4333-8333-333333333333&limit=20&offset=0`

### Response — 200 OK

```ts
type ListProfessorSubjectsResponse = {
  data: { professor_subjects: ProfessorSubjectMapping[] }
  pagination: Pagination
}
```

```json
{
  "data": {
    "professor_subjects": [
      {
        "institute_id": "11111111-1111-4111-8111-111111111111",
        "professor_id": "22222222-2222-4222-8222-222222222222",
        "subject_id": "33333333-3333-4333-8333-333333333333",
        "professor": {
          "id": "22222222-2222-4222-8222-222222222222",
          "professor_code": "PROF-001",
          "member_id": "44444444-4444-4444-8444-444444444444",
          "first_name": "Asha",
          "last_name": "Patil",
          "status": "active"
        },
        "subject": {
          "id": "33333333-3333-4333-8333-333333333333",
          "code": "SUB-001",
          "name": "Mathematics",
          "description": null,
          "status": "active"
        }
      }
    ]
  },
  "pagination": { "total": 1, "limit": 20, "offset": 0 }
}
```

All example IDs and codes are illustrative, not actual seeded data or guarantees of code format.

## 2. Get one professor's expertise

`GET /institutes/:instituteId/professors/:professorId/subjects`

No query parameters or request body are needed. The service checks the professor is visible through the academic professor summary lookup; a missing/invisible professor returns `404 PROFESSOR_NOT_FOUND`. A visible professor without expertise returns an empty `subjects` array. Results are sorted by name, then code. This endpoint is not paginated.

### Response — 200 OK

```ts
type GetProfessorExpertiseResponse = {
  data: {
    professor_id: string
    subjects: ProfessorSubjectItem[]
  }
}
```

```json
{
  "data": {
    "professor_id": "22222222-2222-4222-8222-222222222222",
    "subjects": [
      {
        "subject_id": "33333333-3333-4333-8333-333333333333",
        "code": "SUB-001",
        "name": "Mathematics",
        "description": null,
        "status": "active"
      }
    ]
  }
}
```

## 3. Assign a subject

`POST /institutes/:instituteId/professors/:professorId/subjects`

Content-Type: `application/json`

### Request body

```json
{
  "subject_id": "33333333-3333-4333-8333-333333333333"
}
```

```ts
type AssignProfessorSubjectInput = { subject_id: string }
```

`subject_id` is required and must be a UUID. The schema is strict: additional properties are rejected. Assign one existing subject per request. Use active professors and active subjects for new associations; the academic error mapper exposes inactive/archived resource errors. Duplicate mappings can return `409 PROFESSOR_SUBJECT_ALREADY_ASSIGNED`. Do not create a new subject or professor implicitly. No branch ID, course ID, batch ID, date, role or status is accepted in the body.

### Response — 201 Created

```ts
type AssignProfessorSubjectResponse = {
  data: {
    professor_id: string
    subject: ProfessorSubjectItem
    subjects: ProfessorSubjectItem[]
  }
}
```

`subject` is the newly assigned item. `subjects` is the refreshed complete expertise list for the professor, not just the new item.

## 4. Remove a subject

`DELETE /institutes/:instituteId/professors/:professorId/subjects/:subjectId`

No request body. The subject ID is supplied in the route. This removes the association, not the subject catalog entry or professor profile. A missing association can return `404 PROFESSOR_SUBJECT_NOT_FOUND`.

### Response — 200 OK (not 204)

```ts
type RemoveProfessorSubjectResponse = {
  data: {
    professor_id: string
    removed_subject_id: string
    subjects: ProfessorSubjectItem[]
  }
}
```

```json
{
  "data": {
    "professor_id": "22222222-2222-4222-8222-222222222222",
    "removed_subject_id": "33333333-3333-4333-8333-333333333333",
    "subjects": []
  }
}
```

The list is refreshed after removal. Do not assume removal cascades to teaching assignments; no such behavior is established by these HTTP contracts.

## Error contract

```json
{
  "error": {
    "code": "PROFESSOR_SUBJECT_ALREADY_ASSIGNED",
    "message": "This subject expertise is already assigned to the professor"
  }
}
```

| HTTP | Code                               | Meaning                                                                      |
| ---- | ---------------------------------- | ---------------------------------------------------------------------------- |
| 400  | VALIDATION_ERROR                   | Invalid UUID, pagination or request body; other academic validation failures |
| 400  | INSTITUTE_CONTEXT_REQUIRED         | Missing institute context                                                    |
| 400  | CONFLICTING_INSTITUTE_CONTEXT      | Conflicting institute identifiers                                            |
| 401  | UNAUTHENTICATED                    | Authentication required                                                      |
| 403  | INSTITUTE_ACCESS_DENIED            | Invalid institute membership/access                                          |
| 403  | CROSS_TENANT_ACCESS_DENIED         | Token scoped to another institute                                            |
| 403  | PERMISSION_DENIED                  | Operation not authorized                                                     |
| 403  | BRANCH_ACCESS_DENIED               | Outside authorized branch/scope                                              |
| 403  | SUBSCRIPTION_REQUIRED              | Active subscription required for mutation                                    |
| 403  | ENTITLEMENT_DISABLED               | Academic feature not enabled                                                 |
| 404  | PROFESSOR_NOT_FOUND                | Professor not found or not visible                                           |
| 404  | SUBJECT_NOT_FOUND                  | Subject not found in institute                                               |
| 404  | PROFESSOR_SUBJECT_NOT_FOUND        | Expertise association not found                                              |
| 409  | INSTITUTE_NOT_ACTIVE               | Institute must be active for mutation                                        |
| 409  | PROFESSOR_SUBJECT_ALREADY_ASSIGNED | Duplicate association                                                        |
| 409  | PROFESSOR_NOT_ACTIVE               | Operation requires an active professor                                       |
| 409  | PROFESSOR_ARCHIVED                 | Archived professor cannot be modified                                        |
| 409  | SUBJECT_NOT_ACTIVE                 | Only active subjects can be assigned                                         |
| 409  | SUBJECT_ARCHIVED                   | Archived subject cannot be modified (shared academic mapper)                 |
| 409  | CONFLICT                           | Generic academic resource conflict                                           |

The academic mapper is shared across modules. The resource-specific status errors above are documented mapped errors, not a guarantee that every code is reachable on every expertise operation. Use the returned error code/message; do not infer field-level errors or retry permission failures through token refresh.

## Integration considerations

- Use the scoped GET endpoint for the professor detail's expertise list. Use the global mapping endpoint when a paginated or reverse subject-to-professor lookup is needed; do not fetch the entire global mapping list to render one professor.
- For available subjects use the existing Subjects API (`GET /institutes/:instituteId/subjects?status=active`), with its documented permission requirements and pagination. Expertise permissions do not automatically grant access to the separate subject/professor catalog endpoints.
- Exclude already assigned IDs from new selections. Keep existing returned associations visible even if the associated subject is not active; render its returned status.
- Use mutation response lists to synchronize the current professor's expertise, and invalidate affected global mapping queries. Keep cache keys scoped to institute, authenticated context, professor and filters as appropriate.
- A multi-select interface, if used, must issue individual POST requests and handle partial success explicitly; there is no atomic bulk endpoint.
- Do not treat subject expertise as mandatory for teaching assignments or implement batch assignment changes in this module.

## Verification scope

HTTP routes and mounts, schemas, controller response envelopes, service checks, repository hydration and shared academic error mappings were inspected against backend source. Live endpoint tests and database RPC/policy definitions were not independently executed or inspected for this reference. Exact SQL-only mutation branch-scope rules, inactive-resource removal rules and cascade behavior are not asserted; backend responses remain authoritative. No batch teaching assignment endpoints are included in this document.
