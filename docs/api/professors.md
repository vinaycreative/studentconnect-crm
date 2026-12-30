# Professors API

## Overview

A professor is a professional profile linked to an institute member. A member can have both an employee profile and a professor profile, or a professor profile without an employee profile. Professor creation does not itself create CRM login credentials; member invitations and authorization are separate concerns. Professor status is distinct from member and employee status. Academic subject and batch assignments are separate API resources and are outside this reference.

## Base URL and authorization

Base path: `/v1/institutes/:instituteId/professors`. All IDs are UUIDs unless identified as display codes. Send the current institute's scoped bearer access token in `Authorization: Bearer <access_token>`. If sending `X-Institute-Id`, it must match the route institute ID. JSON requests use `Content-Type: application/json`. Reuse the authentication/session conventions in `authentication.md`.

| Method | Relative path              | Success | Permission                               |
| ------ | -------------------------- | ------- | ---------------------------------------- |
| GET    | `/`                        | 200     | `professors.read` OR `professors.manage` |
| GET    | `/:professorId`            | 200     | `professors.read` OR `professors.manage` |
| POST   | `/`                        | 201     | `professors.manage`                      |
| PATCH  | `/:professorId`            | 200     | `professors.manage`                      |
| POST   | `/:professorId/deactivate` | 200     | `professors.manage`                      |
| POST   | `/:professorId/reactivate` | 200     | `professors.manage`                      |
| POST   | `/:professorId/archive`    | 200     | `professors.manage`                      |

All endpoints require institute authentication and context. Reads do not require an active subscription. Mutations require business operations to be enabled by the institute owner's subscription (including an eligible trial), and the institute must be active. Ownership grants permissions but does not bypass subscription restrictions. The backend enforces member visibility, branch scope, owner protection and delegation restrictions. See `permissions.md` for authorization resolution.

## Response types

```ts
type UUID = string
type DateOnly = string // YYYY-MM-DD
type Timestamp = string // ISO date-time
type ProfessorStatus = "active" | "inactive" | "archived"
type MemberStatus = "active" | "inactive" | "archived"
type RoleStatus = "active" | "inactive" | "archived"
type BranchAccessType = "all" | "selected"
type EmploymentType = "full_time" | "part_time" | "contract" | "temporary"
type EmployeeStatus = "active" | "inactive" | "terminated" | "archived"

interface MemberRoleSummary {
  id: UUID
  name: string
  system_key: string | null
  status: RoleStatus
}

interface StaffMemberSummary {
  id: UUID
  institute_id: UUID
  auth_id: UUID | null
  first_name: string
  last_name: string | null
  email: string | null
  phone: string | null
  avatar_url: string | null
  date_of_birth: DateOnly | null
  gender: string | null
  address: string | null
  branch_access_type: BranchAccessType
  status: MemberStatus
  is_owner: boolean
  has_crm_access: boolean
  roles: MemberRoleSummary[]
  assigned_branch_ids: UUID[]
}

interface LinkedEmployeeSummary {
  id: UUID
  employee_code: string
  designation: string
  employment_type: EmploymentType
  joining_date: DateOnly | null
  leaving_date: DateOnly | null
  status: EmployeeStatus
}

interface InstituteProfessorDetail {
  id: UUID
  institute_id: UUID
  member_id: UUID
  professor_code: string
  qualifications: string | null
  teaching_experience_months: number | null
  bio: string | null
  status: ProfessorStatus
  created_at: Timestamp
  updated_at: Timestamp
  member: StaffMemberSummary
  employee_profile: LinkedEmployeeSummary | null
}

interface ProfessorResponse {
  data: { professor: InstituteProfessorDetail }
}

interface ProfessorsListResponse {
  data: { professors: InstituteProfessorDetail[] }
  pagination: { total: number; limit: number; offset: number }
}
```

`professor_code` is allocated by the backend; use `id` in professor routes. `member_id` identifies the linked member, not the professor profile. `member.has_crm_access` is derived from a non-null `auth_id` and active member status; it is not a guarantee of access to any particular module. The nested member summary does not include notification preferences or invitation history. `employee_profile` is nullable; do not assume a professor must be an employee. A returned linked employee profile can have any employee status.

## 1. List professors

`GET /v1/institutes/:instituteId/professors`

Query parameters are optional:

| Parameter               | Type / allowed values            | Default / validation                               |
| ----------------------- | -------------------------------- | -------------------------------------------------- |
| `search`                | string                           | Trimmed, max 120 characters; blank omitted         |
| `status`                | `active`, `inactive`, `archived` | Omitted                                            |
| `include_archived`      | `true`, `false`                  | `false`                                            |
| `member_id`             | UUID                             | Omitted                                            |
| `branch_id`             | UUID                             | Omitted; must be authorized for restricted members |
| `is_employee`           | `true`, `false`                  | Omitted                                            |
| `min_experience_months` | integer                          | 0–1200 inclusive                                   |
| `limit`                 | integer                          | 50; range 1–100                                    |
| `offset`                | integer                          | 0; minimum 0                                       |

Example:

```http
GET /v1/institutes/11111111-1111-4111-8111-111111111111/professors?status=active&branch_id=22222222-2222-4222-8222-222222222222&limit=20&offset=0
```

200: `ProfessorsListResponse`. The list is ordered by creation time descending, then professor code ascending, then ID ascending. Empty results return an empty array with pagination. `total` is the server-side filtered count. The backend resolves list visibility and employee linkage; use the server filters rather than assuming filtering semantics from the currently loaded page. Omit `branch_id` for an unfiltered authorized institute view; do not send a literal `all`. A selected-scope non-owner requesting an unauthorized branch receives `403 BRANCH_ACCESS_DENIED`. Omitting a filter does not grant wider authorization.

## 2. Get professor details

`GET /v1/institutes/:instituteId/professors/:professorId`

200: `ProfessorResponse`. No request body. If the professor cannot be found within the visible institute scope, the service returns `404 PROFESSOR_NOT_FOUND`.

## 3. Create professor

`POST /v1/institutes/:instituteId/professors`

Exactly one of `member_id` or `member` is required. Both together, or neither, fails validation. The professional fields are all optional and nullable.

```ts
interface ProfessorFields {
  qualifications?: string | null
  teaching_experience_months?: number | null
  bio?: string | null
}

interface MemberNotificationPreferences {
  email_enabled?: boolean
  sms_enabled?: boolean
  whatsapp_enabled?: boolean
  in_app_enabled?: boolean
  marketing_enabled?: boolean
  quiet_hours_start?: string | null // HH:MM, 24-hour
  quiet_hours_end?: string | null
}

interface CreateMemberInput {
  first_name: string
  last_name?: string | null
  email?: string | null
  phone?: string | null
  avatar_url?: string | null
  date_of_birth?: DateOnly | null
  gender?: string | null
  address?: string | null
  notification_preferences?: MemberNotificationPreferences
  branch_access_type?: BranchAccessType
  branch_ids?: UUID[]
  role_ids?: UUID[]
}

type CreateProfessorInput = ProfessorFields &
  ({ member_id: UUID; member?: never } | { member: CreateMemberInput; member_id?: never })
```

### Existing member

```json
{
  "member_id": "33333333-3333-4333-8333-333333333333",
  "qualifications": "M.Sc. Mathematics",
  "teaching_experience_months": 60,
  "bio": "Mathematics educator"
}
```

The selected member must belong to the institute and be eligible for the profile. A second professor profile for the same member is rejected, including when a profile already exists in another lifecycle state. An existing employee can also receive a professor profile.

### New member

```json
{
  "member": {
    "first_name": "Asha",
    "last_name": "Patil",
    "email": "asha@example.com",
    "branch_access_type": "selected",
    "branch_ids": ["22222222-2222-4222-8222-222222222222"],
    "role_ids": []
  },
  "qualifications": "M.Sc. Physics",
  "teaching_experience_months": 36
}
```

Creates the member and professor profile via a single endpoint. Branch access and roles remain subject to backend delegation rules. For `all` branch access, send an empty `branch_ids` array. Selected branch IDs and role IDs must be valid and belong to the institute; archived branches and inactive roles are not eligible. Do not infer roles from professional qualifications or profile type. Invitation sending is a separate operation described in `members.md`.

### Validation

| Field                             | Rules                                                                                      |
| --------------------------------- | ------------------------------------------------------------------------------------------ |
| `qualifications`                  | Trimmed nonempty string, max 500, or null                                                  |
| `teaching_experience_months`      | JSON number, integer 0–1200 inclusive, or null; zero is valid                              |
| `bio`                             | Trimmed nonempty string, max 2000, or null                                                 |
| `member.first_name`               | Required, trimmed, 1–100 characters                                                        |
| `member.last_name`                | Optional nullable, trimmed, 1–100 characters                                               |
| `member.email`                    | Optional nullable, valid email, max 320; trimmed and lowercased                            |
| `member.phone`                    | Optional nullable, E.164 (`+919876543210`); whitespace, parentheses and hyphens normalized |
| `member.avatar_url`               | Optional nullable, valid HTTP/HTTPS URL, 1–500 characters                                  |
| `member.date_of_birth`            | Optional nullable, real YYYY-MM-DD date, no later than current UTC date                    |
| `member.gender`                   | Optional nullable, trimmed, 1–40 characters                                                |
| `member.address`                  | Optional nullable, trimmed, 1–500 characters                                               |
| `member.branch_ids`               | Optional array of UUIDs, max 200                                                           |
| `member.role_ids`                 | Optional array of UUIDs, max 50                                                            |
| `member.notification_preferences` | Optional strict object; only documented boolean and nullable time fields                   |

Request objects are strict: unknown keys are rejected. Do not send `id`, `professor_code`, `status`, `institute_id`, `employee_profile`, subject IDs or batch IDs. Example UUIDs above are illustrative only.

201: `ProfessorResponse`.

## 4. Update professor

`PATCH /v1/institutes/:instituteId/professors/:professorId`

Body: `ProfessorFields` (at least one field required). Same validation as creation. Omitted fields are unchanged; explicit `null` clears the corresponding nullable field. Empty strings are invalid for text fields. `teaching_experience_months` is a JSON integer, not a numeric string.

```json
{
  "qualifications": "Ph.D. Physics",
  "teaching_experience_months": 84,
  "bio": null
}
```

200: `ProfessorResponse`. The linked member cannot be changed through this endpoint. Personal details, roles and branch access are managed through the member/RBAC APIs, not the professor PATCH body. Employee-specific fields use the employee APIs.

## 5. Deactivate professor

`POST /v1/institutes/:instituteId/professors/:professorId/deactivate`

No body required. 200: `ProfessorResponse` with professor status `inactive`. Already inactive or archived profiles are rejected.

## 6. Reactivate professor

`POST /v1/institutes/:instituteId/professors/:professorId/reactivate`

No body required. 200: `ProfessorResponse` with professor status `active`. Already active or archived profiles are rejected. Member eligibility applies; inactive or archived linked members can cause rejection.

## 7. Archive professor

`POST /v1/institutes/:instituteId/professors/:professorId/archive`

No body required. 200: `ProfessorResponse` with professor status `archived`. Archived profiles cannot be edited or reactivated. Repeated archive requests are rejected. There is no hard-delete or professor termination endpoint in this module.

Professional lifecycle actions operate on the professor profile; do not infer a member login status change or an employee status change from the professor status. Use the returned nested state and the member/employee endpoints as appropriate.

## Errors

Standard response: `{ "error": { "code": "ERROR_CODE", "message": "Human-readable message" } }`.

| HTTP | Code                            | Meaning                                                                                   |
| ---- | ------------------------------- | ----------------------------------------------------------------------------------------- |
| 400  | `VALIDATION_ERROR`              | Invalid UUID, query/body fields, dates, experience, branch assignment or state transition |
| 400  | `INVALID_BRANCH`                | Branch IDs invalid for institute or archived                                              |
| 400  | `INVALID_ROLE`                  | Role IDs invalid for institute or not active                                              |
| 400  | `INSTITUTE_CONTEXT_REQUIRED`    | Institute context missing                                                                 |
| 400  | `CONFLICTING_INSTITUTE_CONTEXT` | Route and institute header disagree                                                       |
| 401  | `UNAUTHENTICATED`               | Authentication required                                                                   |
| 403  | `CROSS_TENANT_ACCESS_DENIED`    | Scoped token belongs to another institute                                                 |
| 403  | `INSTITUTE_ACCESS_DENIED`       | Membership/context access denied                                                          |
| 403  | `PERMISSION_DENIED`             | Required permission absent                                                                |
| 403  | `BRANCH_ACCESS_DENIED`          | Branch visibility or delegation restriction                                               |
| 403  | `OWNER_PROTECTED`               | Only primary owner can manage owner profile                                               |
| 403  | `PRIVILEGE_ESCALATION`          | Role delegation exceeds authority                                                         |
| 403  | `SUBSCRIPTION_REQUIRED`         | Business operations disabled by subscription                                              |
| 403  | `ENTITLEMENT_DISABLED`          | Required employee or professor limit entitlement is disabled/unavailable                 |
| 403  | `ENTITLEMENT_LIMIT_EXCEEDED`    | Active professor quota (or shared employee quota for a related employee operation) reached |
| 404  | `PROFESSOR_NOT_FOUND`           | Professor not found in accessible institute scope                                         |
| 404  | `MEMBER_NOT_FOUND`              | Linked member not found                                                                   |
| 404  | `INSTITUTE_NOT_FOUND`           | Institute not found                                                                       |
| 409  | `INSTITUTE_NOT_ACTIVE`          | Institute must be active for mutations                                                    |
| 409  | `PROFESSOR_PROFILE_EXISTS`      | Member already has professor profile                                                      |
| 409  | `PROFESSOR_CONFLICT`            | Professor code allocation conflict                                                        |
| 409  | `CONFLICT`                      | Other resource conflict                                                                   |
| 409  | `PROFESSOR_ARCHIVED`            | Archived professor cannot be modified/reactivated                                         |
| 409  | `PROFESSOR_ALREADY_ARCHIVED`    | Already archived                                                                          |
| 409  | `PROFESSOR_ALREADY_INACTIVE`    | Already inactive                                                                          |
| 409  | `PROFESSOR_ALREADY_ACTIVE`      | Already active                                                                            |
| 409  | `MEMBER_ARCHIVED`               | Archived member cannot receive/reactivate profiles                                        |
| 409  | `MEMBER_NOT_ACTIVE`             | Operation requires active member                                                          |

Professors have an independent `professors.limit` quota and do not require an employee profile. External professors count against the professor quota but not `employees.limit`; a member with both profiles consumes one unit in each quota. Staff-account counting is not inferred from either profile count. See [subscriptions.md](subscriptions.md) for current tier limits. Other authentication, middleware or server errors may occur; see `authentication.md` for session handling.

## Related contracts

- `members.md`: personal details, invitations and member lifecycle.
- `permissions.md`: role and branch authorization.
- `branches.md`: branch list and management.
- `employees.md`: employee profiles and employment lifecycle.

The professor profile APIs do not assign academic subjects, batches or teaching schedules. Those are separate contracts.
