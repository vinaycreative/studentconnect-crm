# Institute Permissions & Authorization API

**Status:** Available. Covers current-member authorization, permission catalog, roles, role assignments and branch access assignments. Institute CRM permissions are separate from platform administration permissions.

Base URL: `http://localhost:4000/v1`. All paths are relative to this base URL. All endpoints require an institute bearer access token and valid institute context. All path IDs and request ID fields are UUIDs. If supplied, `X-Institute-Id` must match route and token scope. JSON requests use `Content-Type: application/json`.

## 1. Types

```ts
type BranchAccessType = "all" | "selected"
type RoleStatus = "active" | "inactive" | "archived"
type MemberStatus = "active" | "inactive" | "archived"
interface InstitutePermission {
  id: string
  key: string
  module: string
  description: string | null
}
interface InstituteRoleWithPermissions {
  id: string
  institute_id: string
  name: string
  description: string | null
  system_key: string | null
  status: RoleStatus
  created_at: string
  updated_at: string
  permissions: InstitutePermission[]
}
interface BranchSummary {
  id: string
  code: string
  name: string
  is_default: boolean
  status: "active" | "inactive" | "archived"
}
interface SelfAuthorizationResult {
  institute_id: string
  member_id: string
  is_owner: boolean
  roles: InstituteRoleWithPermissions[]
  effective_permissions: string[]
  permissions: InstitutePermission[]
  branch_access: {
    branch_access_type: BranchAccessType
    is_all_branches: boolean
    branch_ids: string[]
    branches: BranchSummary[]
  }
}
interface MemberAuthorizationResult {
  institute_id: string
  member_id: string
  member_status: MemberStatus
  is_owner: boolean
  branch_access_type: BranchAccessType
  roles: InstituteRoleWithPermissions[]
  effective_permissions: string[]
  permissions: InstitutePermission[]
}
interface MemberBranchAccessResult {
  institute_id: string
  member_id: string
  is_owner: boolean
  branch_access_type: BranchAccessType
  effective_branch_access_type: BranchAccessType
  assigned_branch_ids: string[]
  authorized_branches: BranchSummary[]
}
interface PermissionsCatalogResult {
  modules: { module: string; permissions: InstitutePermission[] }[]
  permissions: InstitutePermission[]
}
```

## 2. Endpoint index

Prefix: `/institutes/:instituteId` (I below).

| Method | Path                              | Success | Access requirement                                                              |
| ------ | --------------------------------- | ------- | ------------------------------------------------------------------------------- |
| GET    | I/me/authorization                | 200     | Active membership                                                               |
| GET    | I/permissions                     | 200     | roles.manage OR members.manage                                                  |
| GET    | I/roles                           | 200     | roles.manage OR members.manage                                                  |
| GET    | I/roles/:roleId                   | 200     | roles.manage OR members.manage                                                  |
| POST   | I/roles                           | 201     | roles.manage                                                                    |
| PATCH  | I/roles/:roleId                   | 200     | roles.manage                                                                    |
| PUT    | I/roles/:roleId/permissions       | 200     | roles.manage                                                                    |
| POST   | I/roles/:roleId/archive           | 200     | roles.manage                                                                    |
| GET    | I/members/:memberId/roles         | 200     | Self/owner or roles.manage, members.manage, members.read (any)                  |
| GET    | I/members/:memberId/permissions   | 200     | Self/owner or roles.manage, members.manage, members.read (any)                  |
| PUT    | I/members/:memberId/roles         | 200     | roles.manage                                                                    |
| POST   | I/members/:memberId/roles         | 200     | roles.manage                                                                    |
| DELETE | I/members/:memberId/roles/:roleId | 200     | roles.manage                                                                    |
| GET    | I/members/:memberId/branches      | 200     | Self/owner or members.read, members.manage, branches.manage, roles.manage (any) |
| PUT    | I/members/:memberId/branches      | 200     | members.manage OR branches.manage                                               |

All mutations additionally require effective subscription eligibility. Database checks enforce institute lifecycle, branch scope, privilege delegation and protected owner/system roles. Owner permissions do not override subscription restrictions.

## 3. Current member authorization

`GET /institutes/:instituteId/me/authorization`

No body/query parameters. Available to any authenticated active member in the institute, including members with no assigned roles or effective permissions. No roles.manage, branches.read or subscription requirement at this endpoint.

Response 200: `{ data: SelfAuthorizationResult }`.

Example (illustrative IDs and subset of catalog):

```json
{
  "data": {
    "institute_id": "550e8400-e29b-41d4-a716-446655440000",
    "member_id": "550e8400-e29b-41d4-a716-446655440003",
    "is_owner": false,
    "roles": [
      {
        "id": "550e8400-e29b-41d4-a716-446655440004",
        "institute_id": "550e8400-e29b-41d4-a716-446655440000",
        "name": "Branch Viewer",
        "description": null,
        "system_key": null,
        "status": "active",
        "created_at": "2026-12-04T09:00:00Z",
        "updated_at": "2026-12-04T09:00:00Z",
        "permissions": [
          {
            "id": "550e8400-e29b-41d4-a716-446655440005",
            "key": "branches.read",
            "module": "branches",
            "description": null
          }
        ]
      }
    ],
    "effective_permissions": ["branches.read"],
    "permissions": [
      {
        "id": "550e8400-e29b-41d4-a716-446655440005",
        "key": "branches.read",
        "module": "branches",
        "description": null
      }
    ],
    "branch_access": {
      "branch_access_type": "selected",
      "is_all_branches": false,
      "branch_ids": ["550e8400-e29b-41d4-a716-446655440001"],
      "branches": [
        {
          "id": "550e8400-e29b-41d4-a716-446655440001",
          "code": "MAIN",
          "name": "Main Branch",
          "is_default": true,
          "status": "active"
        }
      ]
    }
  }
}
```

### Authorization semantics

- Ownership is independent of role assignments; active primary owner receives all catalog permissions and effective all-branch access.
- Non-owner effective permissions are the deduplicated union of permissions from active assigned roles. Assigned role objects can include non-active roles; do not infer permissions from role names or raw role arrays.
- `effective_permissions` contains string keys for checking access; `permissions` contains full permission objects. Permission IDs are used in role mutation bodies, not keys.
- `branch_access.branch_ids` is derived from authorized branch summaries, not simply stored assignments. For all-branch access, it contains the visible nonarchived branches; for selected access, it contains visible nonarchived assigned branches.
- Inactive branch summaries can appear; operational branch selection must use only active branches. Empty branch arrays are valid. `is_all_branches` describes scope, not whether at least one branch exists.
- Professor teaching assignments do not grant administrative branch access.
- Permissions, branch scope and subscription entitlements are separate checks. An allowed permission alone does not authorize a paid operation.
- Authorization is institute/member-specific and can change. The backend remains authoritative even when frontend visibility checks pass.

## 4. Permission catalog

`GET /institutes/:instituteId/permissions`

No body/query parameters. Response 200: `{ data: PermissionsCatalogResult }`. Unpaginated. `modules` groups permission objects by module; `permissions` is the flat catalog. Use returned keys and IDs rather than a hardcoded exhaustive catalog.

## Website management permissions

The backend permission catalog includes these website keys; the catalog endpoint above remains authoritative for returned permission IDs and descriptions. Website management routes also require institute authentication, institute context and the applicable website lifecycle/entitlement checks documented in [websites.md](websites.md) and related website contracts. Permissions do not grant subscription entitlements.

| Permission | Website API use | Important gate behavior |
| --- | --- | --- |
| `website.read` | Identity, configuration/template, domain reads; combined with preview/publish lifecycle permissions | Read access can remain available when website subscription eligibility has ended. |
| `website.manage` | Website initialization/slug, configuration and domain management | Ordinary writes require active subscription and `website.enabled`; domain operations also apply `website.custom_domain` where specified. |
| `website.content.read` | Profile, achievement/testimonial reads and preview/publication composition | Preview/publish additionally require their own lifecycle permission and applicable entitlement gates. |
| `website.content.manage` | Course/faculty/branch profiles, testimonials and media management | Ordinary mutations require active subscription and `website.enabled`; safety withdrawal/revoke paths have documented exceptions. |
| `website.consent.manage` | Confirm or withdraw faculty/testimonial consent | Consent withdrawal requires a reason and remains available without active subscription; confirmation follows the endpoint-specific gates. |
| `website.preview` | Draft preview | Also requires `website.read`, `website.content.read`, active subscription and `website.enabled`. |
| `website.publish` | Publish or republish | Also requires `website.read`, `website.content.read`, active subscription, `website.enabled` and active institute. |
| `website.unpublish` | Unpublish | Also requires `website.read`; deliberately not gated by active subscription or `website.enabled`. |
| `website.content.revoke` | Emergency publication suppression | Also requires `website.read`; deliberately not gated by active subscription or `website.enabled`. |

## 5. Roles

### List roles

`GET /institutes/:instituteId/roles`

Optional query `status=active|inactive|archived`. No pagination parameters. Response 200: `{ data: { roles: InstituteRoleWithPermissions[] } }`.

### Role details

`GET /institutes/:instituteId/roles/:roleId`

No body/query. Response 200: `{ data: { role: InstituteRoleWithPermissions } }`.

### Create custom role

`POST /institutes/:instituteId/roles`

```json
{
  "name": "Branch Viewer",
  "description": "Read branch details",
  "permission_ids": ["550e8400-e29b-41d4-a716-446655440005"]
}
```

| Field          | Validation                              |
| -------------- | --------------------------------------- |
| name           | Required, trimmed, 2–80 characters      |
| description    | Optional, nullable, trimmed, max 500    |
| permission_ids | Optional array of UUIDs, defaults to [] |

Strict body; no unknown fields. Response 201: `{ data: { role: InstituteRoleWithPermissions } }`.

### Update role

`PATCH /institutes/:instituteId/roles/:roleId`

Accepts optional `name`, `description`, `permission_ids` with same validation as create, plus optional `status: 'active' | 'inactive' | 'archived'`. At least one field required. Unknown fields rejected. Omitted fields unchanged; null description clears it. Permission array replaces the role's permission set when supplied.

Example: `{"name":"Branch Reader","description":null}`.

Response 200: `{ data: { role: InstituteRoleWithPermissions } }`.

### Replace role permissions

`PUT /institutes/:instituteId/roles/:roleId/permissions`

Required `permission_ids: string[]` (UUID array). Unknown fields rejected. Empty array is valid input but protected-role rules apply. Response 200: `{ data: { role: InstituteRoleWithPermissions } }`.

### Archive role

`POST /institutes/:instituteId/roles/:roleId/archive`

No body required. Response 200: `{ data: { role: InstituteRoleWithPermissions } }`. Role in use by active members cannot be archived; archived roles cannot be edited. Predefined roles cannot be deactivated, archived or deleted; Administrator permissions cannot be removed. Other predefined permissions can be customized by authorized actors subject to delegation rules. Predefined system keys: `administrator`, `receptionist`, `accountant`, `counselor`, `professor`; custom roles have null system_key. No role deletion endpoint is defined.

## 6. Member roles and permissions

Here `memberId` is the institute membership UUID, not the global auth account UUID.

### Read member roles

`GET /institutes/:instituteId/members/:memberId/roles`

No body/query. Response 200:

```ts
{ data: {
  institute_id: string;
  member_id: string;
  member_status: MemberStatus;
  is_owner: boolean;
  roles: InstituteRoleWithPermissions[];
} }
```

### Read effective permissions

`GET /institutes/:instituteId/members/:memberId/permissions`

No body/query. Response 200: `{ data: MemberAuthorizationResult }`.

### Replace role assignments

`PUT /institutes/:instituteId/members/:memberId/roles`

Body `{"role_ids":["550e8400-e29b-41d4-a716-446655440004"]}`. Required array of role UUIDs; may be empty subject to protection rules. Replaces role assignments.

### Assign a role

`POST /institutes/:instituteId/members/:memberId/roles`

Body `{"role_id":"550e8400-e29b-41d4-a716-446655440004"}`. Required role UUID.

### Revoke a role

`DELETE /institutes/:instituteId/members/:memberId/roles/:roleId`

No body required. **Returns 200, not 204.**

All three role assignment mutations return `{ data: MemberAuthorizationResult }` with status 200. Unknown body fields rejected. Assignments must refer to active roles in the same institute; only active members can be assigned roles. Delegation and owner protection restrictions apply.

## 7. Member branch access

### Read branch access

`GET /institutes/:instituteId/members/:memberId/branches`

No body/query. Response 200: `{ data: MemberBranchAccessResult }`.

`branch_access_type` is stored access; `effective_branch_access_type` accounts for ownership. `assigned_branch_ids` contains stored assignment IDs; `authorized_branches` contains resolved summaries visible to the caller, excluding archived branches. For inactive target members the authorized array is empty. The current member's own operational context should use section 3.

### Replace branch access

`PUT /institutes/:instituteId/members/:memberId/branches`

All branches:

```json
{ "branch_access_type": "all", "branch_ids": [] }
```

Selected branches:

```json
{ "branch_access_type": "selected", "branch_ids": ["550e8400-e29b-41d4-a716-446655440001"] }
```

`branch_access_type` is required; `branch_ids` is an optional UUID array defaulting to []. It must be empty for `all`; selected with an empty array is accepted by the request schema. Backend assignment checks remain authoritative. Unknown fields rejected.

Response 200: `{ data: MemberBranchAccessResult }`. Owner must retain all-branch access. Actors cannot delegate beyond their authority. Archived or foreign-institute branches cannot be assigned. This changes a member's authorization; it is **not** the operational branch switcher API.

## 8. Error codes

Envelope: `{ "error": { "code": "...", "message": "..." } }`.

| HTTP | Code                          | Meaning                                            |
| ---- | ----------------------------- | -------------------------------------------------- |
| 400  | VALIDATION_ERROR              | Invalid request                                    |
| 400  | INSTITUTE_CONTEXT_REQUIRED    | Missing institute context                          |
| 400  | CONFLICTING_INSTITUTE_CONTEXT | Route/header mismatch                              |
| 400  | INVALID_PERMISSION            | Unknown permission ID                              |
| 400  | INVALID_ROLE                  | Invalid/inactive/foreign role                      |
| 400  | INVALID_BRANCH                | Invalid/foreign/archived branch                    |
| 400  | INACTIVE_ROLE                 | Role is inactive                                   |
| 400  | ARCHIVED_BRANCH               | Archived branch assignment                         |
| 401  | UNAUTHENTICATED               | Authentication required                            |
| 403  | INSTITUTE_ACCESS_DENIED       | Membership denied                                  |
| 403  | CROSS_TENANT_ACCESS_DENIED    | Token scope mismatch                               |
| 403  | PERMISSION_DENIED             | Insufficient permissions                           |
| 403  | SUBSCRIPTION_REQUIRED         | Business operations disabled                       |
| 403  | SYSTEM_ROLE_PROTECTED         | Protected system role or Administrator permissions |
| 403  | OWNER_BRANCH_ACCESS_PROTECTED | Owner must keep all-branch access                  |
| 403  | OWNER_PROTECTED               | Owner assignments protected                        |
| 403  | BRANCH_ACCESS_DENIED          | Branch scope/delegation violation                  |
| 403  | PRIVILEGE_ESCALATION          | Delegation exceeds actor authority                 |
| 404  | MEMBER_NOT_FOUND              | Member not found                                   |
| 404  | ROLE_NOT_FOUND                | Role not found                                     |
| 404  | ROLE_ASSIGNMENT_NOT_FOUND     | Role not assigned                                  |
| 409  | ROLE_ALREADY_EXISTS           | Duplicate role name                                |
| 409  | INSTITUTE_NOT_ACTIVE          | Institute not active for mutation                  |
| 409  | ROLE_IN_USE                   | Role assigned to active members                    |
| 409  | ROLE_ALREADY_ARCHIVED         | Already archived                                   |
| 409  | ROLE_ARCHIVED                 | Archived role cannot be modified                   |
| 409  | INACTIVE_MEMBER               | Target member inactive                             |

Common authentication/session errors and 500 INTERNAL_ERROR also apply. See [authentication.md](authentication.md). Use error codes rather than message text.
