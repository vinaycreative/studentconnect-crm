# Employees API

## Overview

An employee is an employment profile linked to an institute member. Personal details, CRM authentication, roles and branch access belong to the member. A member may also have a professor profile. Employee UUID, member UUID and employee code are distinct; employee codes are allocated by the backend. Employee creation does not itself constitute an invitation or login operation.

Base URL: `http://localhost:4000/v1` (local development). All paths below are relative to this base. All employee endpoints use `/institutes/:instituteId/employees` as their prefix (`E` in the endpoint table). Path IDs are UUIDs.

## Authentication and authorization

Send `Authorization: Bearer <access_token>` for the selected institute. If `X-Institute-Id` is sent, it must equal the route institute ID. Use `Content-Type: application/json` for JSON requests. All operations require institute authentication and context.

- Reads: any of `employees.read` or `employees.manage`; no active subscription requirement at route level. Results are subject to member/branch scope.
- Mutations: `employees.manage`, business operations enabled by the institute owner's subscription/trial, and an active institute. Database checks also enforce branch scope, owner protection, role delegation restrictions and employee entitlements (`employees.limit`).
- Ownership grants permissions independently of role names; it does not bypass subscription restrictions.
- Branch scope is inherited from the linked member, not an independent employee branch field. An explicit unauthorized `branch_id` filter returns 403 `BRANCH_ACCESS_DENIED` for selected-branch non-owners.

## Endpoint index

| Method | Path (relative to /v1)   | Success | Response                              |
| ------ | ------------------------ | ------- | ------------------------------------- |
| GET    | E                        | 200     | `{ data: { employees }, pagination }` |
| GET    | E/:employeeId            | 200     | `{ data: { employee } }`              |
| POST   | E                        | 201     | `{ data: { employee } }`              |
| PATCH  | E/:employeeId            | 200     | `{ data: { employee } }`              |
| POST   | E/:employeeId/deactivate | 200     | `{ data: { employee } }`              |
| POST   | E/:employeeId/reactivate | 200     | `{ data: { employee } }`              |
| POST   | E/:employeeId/terminate  | 200     | `{ data: { employee } }`              |
| POST   | E/:employeeId/archive    | 200     | `{ data: { employee } }`              |

No hard-delete endpoint is exposed.

## Response types

```ts
type UUID = string
type CalendarDate = string // YYYY-MM-DD
type Timestamp = string // ISO timestamp
type EmploymentType = "full_time" | "part_time" | "contract" | "temporary"
type EmployeeStatus = "active" | "inactive" | "terminated" | "archived"
type MemberStatus = "active" | "inactive" | "archived"
type BranchAccessType = "all" | "selected"
type RoleStatus = "active" | "inactive" | "archived"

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
  date_of_birth: CalendarDate | null
  gender: string | null
  address: string | null
  branch_access_type: BranchAccessType
  status: MemberStatus
  is_owner: boolean
  has_crm_access: boolean
  roles: MemberRoleSummary[]
  assigned_branch_ids: UUID[]
}
interface LinkedProfessorSummary {
  id: UUID
  professor_code: string
  qualifications: string | null
  teaching_experience_months: number | null
  status: "active" | "inactive" | "archived"
}
interface InstituteEmployeeDetail {
  id: UUID
  institute_id: UUID
  member_id: UUID
  employee_code: string
  designation: string
  employment_type: EmploymentType
  joining_date: CalendarDate | null
  leaving_date: CalendarDate | null
  status: EmployeeStatus
  created_at: Timestamp
  updated_at: Timestamp
  member: StaffMemberSummary
  professor_profile: LinkedProfessorSummary | null
}
interface Pagination {
  total: number
  limit: number
  offset: number
}
interface EmployeeListResponse {
  data: { employees: InstituteEmployeeDetail[] }
  pagination: Pagination
}
interface EmployeeResponse {
  data: { employee: InstituteEmployeeDetail }
}
```

`member.has_crm_access` is true when the member has a linked auth account and member status is active. It is not computed from employee status. `professor_profile` indicates an existing visible linked professor profile, not necessarily an active one. Member summaries do not include full member notification preferences or invitation history.

## 1. List employees

`GET /institutes/:instituteId/employees`

| Query parameter     | Type / validation                                 | Default |
| ------------------- | ------------------------------------------------- | ------- |
| `search`            | trimmed string, max 120; empty treated as omitted | omitted |
| `status`            | `active`, `inactive`, `terminated`, `archived`    | omitted |
| `include_archived`  | `true` or `false`                                 | false   |
| `employment_type`   | `full_time`, `part_time`, `contract`, `temporary` | omitted |
| `member_id`         | UUID                                              | omitted |
| `branch_id`         | UUID                                              | omitted |
| `is_professor`      | `true` or `false`                                 | omitted |
| `joining_date_from` | valid YYYY-MM-DD                                  | omitted |
| `joining_date_to`   | valid YYYY-MM-DD; not earlier than from           | omitted |
| `limit`             | integer 1–100                                     | 50      |
| `offset`            | integer >= 0                                      | 0       |

Example: `GET /institutes/:instituteId/employees?status=active&employment_type=full_time&limit=20&offset=0`

For a specific selected branch, supply its UUID as `branch_id`. For an all-branches query omit the filter; backend scope still applies. Do not send `all` as a branch ID. `is_professor` omitted means no professor filter; false is distinct from omission. Filtering and pagination are server-side; `pagination.total` is the matching count, not the page length. An empty result is 200 with an empty `employees` array. Results are ordered by creation timestamp descending, employee code ascending, then ID ascending.

Response: 200 `EmployeeListResponse`.

## 2. Get employee

`GET /institutes/:instituteId/employees/:employeeId`

No body or additional query parameters. Response: 200 `EmployeeResponse`. A missing or invisible employee returns 404 `EMPLOYEE_NOT_FOUND`.

## 3. Create employee

`POST /institutes/:instituteId/employees`

```ts
interface MemberNotificationPreferencesInput {
  email_enabled?: boolean
  sms_enabled?: boolean
  whatsapp_enabled?: boolean
  in_app_enabled?: boolean
  marketing_enabled?: boolean
  quiet_hours_start?: string | null // HH:MM
  quiet_hours_end?: string | null // HH:MM
}
interface CreateMemberInput {
  first_name: string
  last_name?: string | null
  email?: string | null
  phone?: string | null
  avatar_url?: string | null
  date_of_birth?: CalendarDate | null
  gender?: string | null
  address?: string | null
  notification_preferences?: MemberNotificationPreferencesInput
  branch_access_type?: BranchAccessType
  branch_ids?: UUID[]
  role_ids?: UUID[]
}
interface EmployeeFields {
  designation: string
  employment_type: EmploymentType
  joining_date?: CalendarDate | null
  leaving_date?: CalendarDate | null
}
type CreateEmployeeInput = EmployeeFields &
  ({ member_id: UUID; member?: never } | { member: CreateMemberInput; member_id?: never })
```

Exactly one of `member_id` and `member` is required. Either link an existing institute member or create a new member together with the employee profile. Do not send both. The same institute member cannot have two employee profiles. A linked professor profile is permitted. No input `employee_code`, `status`, `auth_id`, salary or employee-specific branch is accepted.

Example A — existing member (illustrative UUID):

```json
{
  "member_id": "11111111-1111-4111-8111-111111111111",
  "designation": "Office Administrator",
  "employment_type": "full_time",
  "joining_date": "2026-12-01"
}
```

Example B — new member:

```json
{
  "member": {
    "first_name": "Anaya",
    "last_name": "Patil",
    "branch_access_type": "selected",
    "branch_ids": ["22222222-2222-4222-8222-222222222222"],
    "role_ids": []
  },
  "designation": "Receptionist",
  "employment_type": "part_time",
  "joining_date": "2026-12-01"
}
```

Use actual authorized member, branch and role IDs from the selected institute. Example IDs are not seed IDs.

Validation:

| Field                           | Rule                                                                     |
| ------------------------------- | ------------------------------------------------------------------------ |
| designation                     | Required, trimmed, 1–120 characters                                      |
| employment_type                 | Required enum above                                                      |
| joining_date, leaving_date      | Optional nullable valid calendar dates; leaving cannot precede joining   |
| member.first_name               | Required, trimmed, 1–100                                                 |
| member.last_name                | Optional nullable trimmed text, 1–100                                    |
| member.email                    | Optional nullable valid email; normalized by shared email validator      |
| member.phone                    | Optional nullable valid phone; shared phone validator                    |
| member.avatar_url               | Optional nullable HTTP/HTTPS URL, 1–500 characters                       |
| member.date_of_birth            | Optional nullable YYYY-MM-DD, not future                                 |
| member.gender                   | Optional nullable trimmed text, 1–40; not an enum                        |
| member.address                  | Optional nullable trimmed text, 1–500                                    |
| member.branch_access_type       | Optional `all` or `selected`                                             |
| member.branch_ids               | Optional UUID array, max 200; empty for `all`                            |
| member.role_ids                 | Optional UUID array, max 50                                              |
| member.notification_preferences | Optional strict object as above; quiet hours use HH:MM (24-hour) or null |

Request objects are strict. Do not send extra fields or empty strings for nullable optional text. Branches must belong to the institute and not be archived; roles must belong to the institute and be active. Branch/role delegation is subject to actor authority. Use the member API reference for shared validation and invitation operations. Do not assume optional assignment defaults: specify the intended authorized scope explicitly.

Response: 201 `EmployeeResponse`.

## 4. Update employee

`PATCH /institutes/:instituteId/employees/:employeeId`

```ts
type UpdateEmployeeInput = Partial<EmployeeFields>
```

At least one field is required. Only `designation`, `employment_type`, `joining_date`, `leaving_date` are accepted. The create validation rules apply. Nullable dates can be cleared with explicit null; omitted dates are unchanged. Validate dates against the existing values as well as fields in the current patch; the backend enforces the final date relationship.

```json
{
  "designation": "Senior Office Administrator",
  "employment_type": "full_time",
  "leaving_date": null
}
```

Personal details, roles, branch access and authentication are not editable through this endpoint. Use `members.md` and `permissions.md` for those operations. `member_id` is not editable here. Response: 200 `EmployeeResponse`.

## 5–8. Employee lifecycle

All lifecycle endpoints return 200 `EmployeeResponse` and require employee management authorization and subscription eligibility. Use `employee.status` from the returned record.

| Action     | Endpoint                      | Request body                               | Contract                                                                    |
| ---------- | ----------------------------- | ------------------------------------------ | --------------------------------------------------------------------------- |
| Deactivate | POST E/:employeeId/deactivate | none                                       | Active to inactive; already inactive is conflict                            |
| Reactivate | POST E/:employeeId/reactivate | none                                       | Inactive to active, subject to member eligibility and backend checks        |
| Terminate  | POST E/:employeeId/terminate  | `{ "leaving_date": "2026-12-31" }` or `{}` | Optional valid calendar date; not nullable; backend determines omitted date |
| Archive    | POST E/:employeeId/archive    | none                                       | Archive profile; already archived is conflict                               |

Terminated employees cannot be modified, deactivated or reactivated. Archived employees cannot be modified or transitioned. An archived member cannot receive or reactivate profiles; a member must be active when required by the operation. Owner protection applies to management of the primary owner's profile. Treat employee, member and professor statuses independently; do not assume an employee lifecycle operation automatically revokes CRM access or changes the professor profile. Check the returned data and use explicit member lifecycle APIs when appropriate.

## Errors

Common envelope: `{ "error": { "code": "...", "message": "..." } }`. Use the returned code to distinguish validation, access, entitlement and lifecycle failures. The backend may return other common authentication or server errors.

| HTTP | Code                            | Meaning                                                                    |
| ---- | ------------------------------- | -------------------------------------------------------------------------- |
| 400  | `VALIDATION_ERROR`              | Invalid IDs, request fields, dates, assignment payload or state transition |
| 400  | `INSTITUTE_CONTEXT_REQUIRED`    | Missing institute context                                                  |
| 400  | `CONFLICTING_INSTITUTE_CONTEXT` | Header and route institute mismatch                                        |
| 400  | `INVALID_BRANCH`                | Invalid/archived/out-of-institute branch                                   |
| 400  | `INVALID_ROLE`                  | Invalid/inactive/out-of-institute role                                     |
| 401  | `UNAUTHENTICATED`               | Authentication required                                                    |
| 403  | `INSTITUTE_ACCESS_DENIED`       | Institute access cannot be established                                     |
| 403  | `CROSS_TENANT_ACCESS_DENIED`    | Token belongs to a different institute                                     |
| 403  | `PERMISSION_DENIED`             | Required permission missing                                                |
| 403  | `BRANCH_ACCESS_DENIED`          | Unauthorized branch or profile/delegation scope                            |
| 403  | `OWNER_PROTECTED`               | Only primary owner can manage owner profile                                |
| 403  | `PRIVILEGE_ESCALATION`          | Cannot assign/manage roles beyond actor authority                          |
| 403  | `SUBSCRIPTION_REQUIRED`         | Business operations not enabled                                            |
| 403  | `ENTITLEMENT_DISABLED`          | Subscription does not include employees.limit                              |
| 403  | `ENTITLEMENT_LIMIT_EXCEEDED`    | Employee limit reached                                                     |
| 404  | `EMPLOYEE_NOT_FOUND`            | Employee missing or not visible                                            |
| 404  | `MEMBER_NOT_FOUND`              | Linked member not found                                                    |
| 404  | `INSTITUTE_NOT_FOUND`           | Institute not found                                                        |
| 409  | `INSTITUTE_NOT_ACTIVE`          | Institute must be active                                                   |
| 409  | `EMPLOYEE_PROFILE_EXISTS`       | Member already has employee profile                                        |
| 409  | `EMPLOYEE_CONFLICT`             | Employee code allocation conflict                                          |
| 409  | `CONFLICT`                      | Other resource conflict                                                    |
| 409  | `EMPLOYEE_ARCHIVED`             | Archived profile cannot change                                             |
| 409  | `EMPLOYEE_ALREADY_ARCHIVED`     | Already archived                                                           |
| 409  | `EMPLOYEE_ALREADY_INACTIVE`     | Already inactive                                                           |
| 409  | `EMPLOYEE_ALREADY_ACTIVE`       | Already active                                                             |
| 409  | `EMPLOYEE_ALREADY_TERMINATED`   | Already terminated                                                         |
| 409  | `EMPLOYEE_TERMINATED`           | Terminated profile cannot perform this operation                           |
| 409  | `MEMBER_ARCHIVED`               | Archived member ineligible                                                 |
| 409  | `MEMBER_NOT_ACTIVE`             | Active member required                                                     |

## Related API contracts

- `authentication.md`: authentication, token refresh and institute switching.
- `members.md`: member details, member creation/update and CRM invitations.
- `permissions.md`: effective permissions, roles and branch access assignment.
- `branches.md`: branch management and authorized branch context.

Employee records include member summaries so separate per-row member requests are not required. Use the member ID for member operations and the employee ID for employee operations. Permission and branch checks for related member endpoints are distinct from employee permissions. After mutations, related employee/member/professor and entitlement responses may need refreshing. No employee-specific token or branch-switch API exists.
