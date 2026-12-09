# Institute Members and Invitations API

Read [README.md](README.md) for shared headers and envelopes, [institutes.md](institutes.md) for institute context, and [permissions.md](permissions.md) for roles and branch access. All paths are relative to `/v1` and require an institute-scoped bearer token unless marked public.

## 1. Data types

```typescript
type MemberStatus = "active" | "inactive" | "archived"
type BranchAccessType = "all" | "selected"

interface InstituteMember {
  id: string
  institute_id: string
  auth_id: string | null
  first_name: string
  last_name: string | null
  email: string | null
  phone: string | null
  avatar_url: string | null
  date_of_birth: string | null
  gender: string | null
  address: string | null
  branch_access_type: BranchAccessType
  notification_preferences: unknown
  status: MemberStatus
  created_at: string
  updated_at: string
}
```

## 2. Endpoint summary

| Method | Endpoint | Success | Access |
|---|---|---:|---|
| GET | `/institutes/:instituteId/members` | 200 | `members.read` OR `members.manage` OR `members.invite` |
| GET | `/institutes/:instituteId/members/:memberId` | 200 | Same as list |
| POST | `/institutes/:instituteId/members` | 201 | `members.manage` |
| PATCH | `/institutes/:instituteId/members/:memberId` | 200 | `members.manage` |
| POST | `/institutes/:instituteId/members/:memberId/deactivate` | 200 | `members.manage` |
| POST | `/institutes/:instituteId/members/:memberId/reactivate` | 200 | `members.manage` |
| POST | `/institutes/:instituteId/members/:memberId/archive` | 200 | `members.manage` |
| GET | `/institutes/:instituteId/invitations` | 200 | `members.read` OR `members.manage` OR `members.invite` |
| POST | `/institutes/:instituteId/members/:memberId/invite` | 201 | `members.invite` |
| POST | `/institutes/:instituteId/invitations/:invitationId/resend` | 200 | `members.invite` |
| POST | `/institutes/:instituteId/invitations/:invitationId/revoke` | 200 | `members.invite` |
| POST | `/institutes/invitations/inspect` | 200 | Public |
| POST | `/institutes/invitations/accept` | 200 | Public or bearer |

Mutations require an eligible subscription and active institute. Owners bypass permission checks but not subscription, lifecycle or branch rules.

## 3. List and create members

`GET /institutes/:instituteId/members` supports `search`, `status`, `include_archived`, `branch_access_type`, `branch_id`, `role_id`, `has_auth`, `invitation_status`, `limit` (1–100, default 50) and `offset` (default 0).

Response: `{ data: { members: InstituteMember[] }, pagination }`.

`POST /institutes/:instituteId/members`:

```json
{
  "first_name": "Aarav",
  "last_name": "Sharma",
  "email": "aarav@example.com",
  "phone": "+919876543210",
  "branch_access_type": "selected",
  "branch_ids": ["BRANCH_UUID"],
  "role_ids": ["ROLE_UUID"]
}
```

`first_name` is required. Email and phone are optional and normalized. `branch_ids` and `role_ids` are optional UUID arrays. Unknown fields are rejected. Response: `{ data: { member: InstituteMember } }`.

Creating a member creates an institute membership, not an authenticated login. Use the invitation flow to let the member accept access and set a password.

## 4. Invitations

Invite an existing member:

```http
POST /institutes/:instituteId/members/:memberId/invite
```

```json
{ "email": "aarav@example.com" }
```

The email field is optional when the member already has an email. Inspect and accept tokens through the public endpoints:

```json
{ "token": "INVITATION_TOKEN" }
```

Acceptance may include an optional password. Do not store invitation tokens in logs or application state after use.

## 5. Errors

Use the common error envelope and `error.code`. Important codes include `INSTITUTE_CONTEXT_REQUIRED`, `CROSS_TENANT_ACCESS_DENIED`, `PERMISSION_DENIED`, `SUBSCRIPTION_REQUIRED`, `MEMBER_NOT_FOUND`, `INACTIVE_MEMBER`, `INVITATION_NOT_FOUND`, `INVITATION_EXPIRED`, `INVITATION_REVOKED`, and `VALIDATION_ERROR`. Lifecycle conflicts return HTTP 409; rate limits may return 429.
