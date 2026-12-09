# Members & Invitations API

**Status:** Available. Covers institute member profiles, role and branch assignments, member lifecycle, email invitations and invitation acceptance.

Base URL: `http://localhost:3001/v1`. All paths below are relative to this base URL. See [README.md](README.md) for shared API conventions, [authentication.md](authentication.md) for account/session contracts, [institutes.md](institutes.md) for institute types, [branches.md](branches.md) for branch contracts and [permissions.md](permissions.md) for role and branch authorization contracts.

A member is a person's membership in an institute, not their global authentication account. Members can exist without CRM login access. Employee and professor profiles are separate entities associated with members. Creating a member does not create an authentication account or send an invitation automatically.

## 1. Authentication and context

All institute-scoped endpoints require an institute bearer access token and valid institute context. All path identifiers are UUIDs. If provided, `X-Institute-Id` must agree with the path and token scope. Use `Content-Type: application/json` for JSON bodies. The public invitation inspection and acceptance endpoints do not require an institute context header. Existing-account acceptance requires authentication; new-account acceptance is unauthenticated.

Read operations do not require an active subscription. Member and invitation management mutations require effective subscription eligibility (`business_operations_enabled`) and an active institute. Ownership grants permissions but does not bypass subscription, institute lifecycle or scope constraints. Backend authorization is authoritative.

## 2. Response types

```ts
type MemberStatus = "active" | "inactive" | "archived"
type BranchAccessType = "all" | "selected"
type RoleStatus = "active" | "inactive" | "archived"
type InvitationStatus = "pending" | "accepted" | "revoked" | "expired"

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
  notification_preferences: unknown // JSON; accepted write fields below
  status: MemberStatus
  created_at: string
  updated_at: string
}

interface InstituteMemberRoleSummary {
  id: string
  name: string
  system_key: string | null
  status: RoleStatus
}

interface InstituteMemberInvitation {
  id: string
  institute_id: string
  member_id: string
  email: string
  status: InvitationStatus
  invited_by_member_id: string
  sent_at: string
  expires_at: string
  accepted_at: string | null
  accepted_auth_id: string | null
  revoked_at: string | null
  revoked_by_member_id: string | null
  created_at: string
  updated_at: string
}

interface InstituteMemberDetail extends InstituteMember {
  is_owner: boolean
  has_crm_access: boolean
  roles: InstituteMemberRoleSummary[]
  assigned_branch_ids: string[]
  latest_invitation: InstituteMemberInvitation | null
}

interface Pagination {
  total: number
  limit: number
  offset: number
}

type MemberResponse = { data: { member: InstituteMemberDetail } }
type InvitationResponse = { data: { invitation: InstituteMemberInvitation } }
type MembersResponse = { data: { members: InstituteMemberDetail[] }; pagination: Pagination }
type InvitationsResponse = {
  data: { invitations: InstituteMemberInvitation[] }
  pagination: Pagination
}
```

`has_crm_access` reflects a linked authentication account and active member status; it is not a guarantee that the global account or subscription is currently eligible. `auth_id` can be null. `assigned_branch_ids` contains explicit assignments, not all effective branches for an all-branch member. Roles are summaries, not complete permission objects. `latest_invitation` is the most recent invitation or null, not necessarily a pending invitation. A pending invitation past its expiration is returned as `expired`. Tokens and token hashes are not returned in invitation DTOs.

## 3. Endpoint index

Let `I = /institutes/:instituteId`. Substitute the actual institute UUID and resource UUIDs.

| Method | Path                               | Success | Authorization                                                                |
| ------ | ---------------------------------- | ------- | ---------------------------------------------------------------------------- |
| GET    | I/members                          | 200     | `members.read` OR `members.manage` OR `members.invite`                       |
| GET    | I/members/:memberId                | 200     | Same read permissions                                                        |
| POST   | I/members                          | 201     | `members.manage`                                                             |
| PATCH  | I/members/:memberId                | 200     | `members.manage`                                                             |
| POST   | I/members/:memberId/deactivate     | 200     | `members.manage`                                                             |
| POST   | I/members/:memberId/reactivate     | 200     | `members.manage`                                                             |
| POST   | I/members/:memberId/archive        | 200     | `members.manage`                                                             |
| GET    | I/invitations                      | 200     | Same read permissions                                                        |
| POST   | I/members/:memberId/invite         | 201     | `members.invite`                                                             |
| POST   | I/invitations/:invitationId/resend | 200     | `members.invite`                                                             |
| POST   | I/invitations/:invitationId/revoke | 200     | `members.invite`                                                             |
| POST   | /institutes/invitations/inspect    | 200     | Public, rate limited                                                         |
| POST   | /institutes/invitations/accept     | 200     | Public new-account flow or authenticated existing-account flow; rate limited |

All institute-scoped permissions are subject to membership and branch authorization. Role and branch assignment changes also have backend delegation checks. Separate RBAC endpoints are documented in `permissions.md`; they are not additional member endpoints in this index.

## 4. List members

`GET /institutes/:instituteId/members`

| Query parameter    | Type / validation                                                        | Default |
| ------------------ | ------------------------------------------------------------------------ | ------- |
| search             | Optional trimmed string, maximum 120 characters; blank treated as absent | Omitted |
| status             | `active`, `inactive`, `archived`                                         | Omitted |
| include_archived   | `true` or `false`                                                        | false   |
| branch_access_type | `all` or `selected`                                                      | Omitted |
| branch_id          | UUID                                                                     | Omitted |
| role_id            | UUID                                                                     | Omitted |
| has_auth           | `true` or `false` (query strings)                                        | Omitted |
| invitation_status  | `pending`, `accepted`, `revoked`, `expired`, `none`                      | Omitted |
| limit              | Integer 1–100                                                            | 50      |
| offset             | Integer >= 0                                                             | 0       |

Example: `GET /institutes/INSTITUTE_UUID/members?status=active&branch_id=BRANCH_UUID&limit=20&offset=0`

Response: **200**, `MembersResponse`.

```json
{
  "data": { "members": [] },
  "pagination": { "total": 0, "limit": 20, "offset": 0 }
}
```

Pagination and filters are server-side. The total is the filtered count, including when the requested page is empty. Results are ordered by creation time descending, then first name and ID ascending. An explicitly requested branch outside a selected-branch actor's visible scope is rejected with `403 BRANCH_ACCESS_DENIED`. Omit `branch_id` to request the authorized institute-wide view; this never expands the caller's authorization.

## 5. Member details

`GET /institutes/:instituteId/members/:memberId`

No query parameters or body required. Response: **200**, `MemberResponse`.

Illustrative complete response (IDs are example UUIDs):

```json
{
  "data": {
    "member": {
      "id": "550e8400-e29b-41d4-a716-446655440001",
      "institute_id": "550e8400-e29b-41d4-a716-446655440002",
      "auth_id": null,
      "first_name": "Anita",
      "last_name": "Patil",
      "email": "anita@example.com",
      "phone": "+919876543210",
      "avatar_url": null,
      "date_of_birth": null,
      "gender": null,
      "address": null,
      "branch_access_type": "selected",
      "notification_preferences": {},
      "status": "active",
      "created_at": "2026-12-09T10:00:00Z",
      "updated_at": "2026-12-09T10:00:00Z",
      "is_owner": false,
      "has_crm_access": false,
      "roles": [],
      "assigned_branch_ids": ["550e8400-e29b-41d4-a716-446655440003"],
      "latest_invitation": null
    }
  }
}
```

A missing or inaccessible member can return `404 MEMBER_NOT_FOUND`.

## 6. Create and update member

### Request types

```ts
interface MemberNotificationPreferencesInput {
  email_enabled?: boolean
  sms_enabled?: boolean
  whatsapp_enabled?: boolean
  in_app_enabled?: boolean
  marketing_enabled?: boolean
  quiet_hours_start?: string | null
  quiet_hours_end?: string | null
}

interface CreateMemberInput {
  first_name: string
  last_name?: string | null
  email?: string | null
  phone?: string | null
  avatar_url?: string | null
  date_of_birth?: string | null
  gender?: string | null
  address?: string | null
  notification_preferences?: MemberNotificationPreferencesInput
  branch_access_type?: BranchAccessType
  branch_ids?: string[]
  role_ids?: string[]
}

type UpdateMemberInput = Partial<CreateMemberInput>
```

### Field validation

| Field                    | Create requirement | Rules                                                                         |
| ------------------------ | ------------------ | ----------------------------------------------------------------------------- |
| first_name               | Required           | Trimmed, 1–100 characters                                                     |
| last_name                | Optional, nullable | Trimmed, 1–100 characters                                                     |
| email                    | Optional, nullable | Valid email, normalized lowercase, maximum 320 characters                     |
| phone                    | Optional, nullable | E.164 international format; spaces, parentheses and hyphens normalized        |
| avatar_url               | Optional, nullable | HTTP(S) URL, 1–500 characters                                                 |
| date_of_birth            | Optional, nullable | Valid calendar date `YYYY-MM-DD`, not future (UTC date)                       |
| gender                   | Optional, nullable | Trimmed, 1–40 characters; no fixed enum in the request schema                 |
| address                  | Optional, nullable | Trimmed, 1–500 characters                                                     |
| notification_preferences | Optional           | Strict object; boolean fields as above; quiet hours `HH:MM` (24-hour) or null |
| branch_access_type       | Optional           | `all` or `selected`                                                           |
| branch_ids               | Optional           | Array of UUIDs, maximum 200                                                   |
| role_ids                 | Optional           | Array of UUIDs, maximum 50                                                    |

Unknown body fields are rejected. All update fields are optional, but an update must contain at least one field. `first_name` cannot be null or empty. Optional nullable text fields must not be empty strings. `auth_id`, `status`, `is_owner` and `has_crm_access` are response-only here. Do not send a password or professional profile details. No avatar upload endpoint is defined by these contracts; `avatar_url` is a URL field.

### Create

`POST /institutes/:instituteId/members`

```json
{
  "first_name": "Anita",
  "last_name": "Patil",
  "email": "anita@example.com",
  "phone": "+919876543210",
  "branch_access_type": "selected",
  "branch_ids": ["550e8400-e29b-41d4-a716-446655440003"],
  "role_ids": ["550e8400-e29b-41d4-a716-446655440004"]
}
```

Response: **201**, `MemberResponse`. Supply actual authorized branch IDs and eligible role IDs. Explicitly send the intended branch access type and assignments rather than relying on backend defaults. Creating a profile does not send an email invitation.

### Update

`PATCH /institutes/:instituteId/members/:memberId`

```json
{
  "phone": "+919876543211",
  "address": null
}
```

Response: **200**, `MemberResponse`.

Omit unchanged fields; explicit null clears nullable profile fields. Including `role_ids` replaces the role assignment set, so `[]` requests removal of all assigned roles, subject to backend protections. Including either `branch_access_type` or `branch_ids` triggers branch assignment updates. Send both together with the complete intended branch selection. For `all`, send `branch_ids: []`; for `selected`, send the selected branch UUIDs (possibly empty). Do not infer that an empty selected set means all branches. Omit both fields to preserve branch assignments. Supply the intended notification preferences object when editing that field; do not assume partial object merging.

### Related authorization APIs

Use `GET /institutes/:instituteId/roles` and `GET /institutes/:instituteId/branches` for eligible options if the actor has the required read permissions. Use the member-role and branch-access endpoints in `permissions.md` when managing those assignments separately. Those endpoints have their own permission requirements; do not assume `members.manage` grants every role-management operation. Archived branches and invalid/inactive roles cannot be newly assigned. Delegation must stay within the actor's authority. The primary owner must retain all-branch access and is protected against non-owner modification.

## 7. Member lifecycle

All three endpoints require `members.manage`, effective subscription access and an active institute. No request body is required. Each returns **200**, `MemberResponse`.

| Method / path                       | Operation                        |
| ----------------------------------- | -------------------------------- |
| POST I/members/:memberId/deactivate | Change active member to inactive |
| POST I/members/:memberId/reactivate | Reactivate an inactive member    |
| POST I/members/:memberId/archive    | Archive eligible member          |

Archived members cannot be edited or reactivated. The primary owner cannot be deactivated or archived. Member lifecycle is institute-specific, not global account deletion. No hard-delete member endpoint is provided. Use the returned status and revalidate affected member/authorization data after a successful mutation.

## 8. List invitations

`GET /institutes/:instituteId/invitations`

| Query parameter | Type / validation                                                            | Default |
| --------------- | ---------------------------------------------------------------------------- | ------- |
| member_id       | UUID                                                                         | Omitted |
| status          | `pending`, `accepted`, `revoked`, `expired`                                  | Omitted |
| search          | Trimmed email search string, maximum 120 characters; blank treated as absent | Omitted |
| limit           | Integer 1–100                                                                | 50      |
| offset          | Integer >= 0                                                                 | 0       |

Example: `GET /institutes/INSTITUTE_UUID/invitations?status=pending&limit=20&offset=0`

Response: **200**, `InvitationsResponse`. Results are ordered by creation time descending. The pending filter excludes naturally expired invitations. The expired filter includes stored expired invitations and pending invitations whose expiry has passed.

## 9. Invite a member to the CRM

`POST /institutes/:instituteId/members/:memberId/invite`

Permission: `members.invite` plus effective subscription access and active institute.

Request: optional email override, validated as a normalized email address. If omitted, backend resolves the member's email; an email is required to send the invitation. The body is strict.

```json
{ "email": "anita@example.com" }
```

Alternatively send `{}` to use the member's email.

Response: **201**, `InvitationResponse`.

```json
{
  "data": {
    "invitation": {
      "id": "550e8400-e29b-41d4-a716-446655440005",
      "institute_id": "550e8400-e29b-41d4-a716-446655440002",
      "member_id": "550e8400-e29b-41d4-a716-446655440001",
      "email": "anita@example.com",
      "status": "pending",
      "invited_by_member_id": "550e8400-e29b-41d4-a716-446655440006",
      "sent_at": "2026-12-09T10:05:00Z",
      "expires_at": "2026-12-10T10:05:00Z",
      "accepted_at": null,
      "accepted_auth_id": null,
      "revoked_at": null,
      "revoked_by_member_id": null,
      "created_at": "2026-12-09T10:05:00Z",
      "updated_at": "2026-12-09T10:05:00Z"
    }
  }
}
```

Only eligible active, unlinked members can receive invitations. The backend generates the token and sends the invitation by SMTP. The response contains invitation metadata, not the token or URL. An already pending invitation can produce `409 INVITATION_ALREADY_PENDING`; use the existing invitation's resend endpoint instead of creating duplicates.

Email sending occurs after the invitation record is written. If a network or delivery error occurs, refresh the invitation list before retrying so an existing pending invitation is not mistaken for a failed creation. A successful response does not guarantee inbox delivery.

## 10. Resend or revoke an invitation

| Method / path                           | Success                   | Body |
| --------------------------------------- | ------------------------- | ---- |
| POST I/invitations/:invitationId/resend | 200, `InvitationResponse` | None |
| POST I/invitations/:invitationId/revoke | 200, `InvitationResponse` | None |

Both require `members.invite`, effective subscription access and active institute. Resending generates a new token and expiry and sends a new email; do not reuse the prior link. Cooldown violations return `429 INVITATION_RESEND_COOLDOWN`. Accepted or revoked invitations are subject to lifecycle restrictions. Revocation invalidates invitation acceptance, not the global authentication account. Use the returned `expires_at` and status rather than hardcoding a timer. Invitation TTL is configurable and defaults to 24 hours; resend cooldown uses the activation configuration.

## 11. Inspect invitation (public)

`POST /institutes/invitations/inspect`

No bearer token or institute context required. Request:

```json
{ "token": "INVITATION_TOKEN_FROM_EMAIL" }
```

Token must be a nonempty trimmed string. Strict object. Response: **200** with the following type:

```ts
interface InvitationInspectionResult {
  invitation: {
    id: string
    institute_id: string
    institute_name: string
    member_id: string
    member_first_name: string
    member_last_name: string | null
    email: string
    status: "pending"
    expires_at: string
  }
  account_exists: boolean
  flow: "create_account" | "link_existing_account"
}
type InspectInvitationResponse = { data: InvitationInspectionResult }
```

Inspection does not consume the invitation. A valid response describes a pending invitation and the required acceptance flow. Invalid, expired, accepted, revoked or otherwise ineligible links can return the errors in section 14. Use `flow` to distinguish new-account and existing-account acceptance. Do not infer this from whether the browser currently has a session.

## 12. Accept invitation

`POST /institutes/invitations/accept`

Both flows return **200**. The schema accepts a nonempty `token` and optional `password`; controller rules make password conditional on authentication. Extra fields are rejected.

### A. New account (`flow: create_account`)

Unauthenticated request. Do not attach a bearer header, including a stale token from another account.

```json
{
  "token": "INVITATION_TOKEN_FROM_EMAIL",
  "password": "ExamplePassword123"
}
```

Password: 8–128 characters, at least one letter and one digit, no null characters. Confirm password is a UI-only field. The invitation associates the account with the existing member and institute, rather than creating another institute or registering a separate owner. On success the backend returns a new authenticated session and sets the institute HttpOnly refresh cookie. Use credential-enabled requests.

```ts
// AuthAccount, TokenBundle: authentication.md; Institute: institutes.md
interface AcceptInvitationNewAccountResult extends TokenBundle {
  flow: "create_account"
  account: AuthAccount
  institute: Institute
  member: InstituteMemberDetail
  invitation: InstituteMemberInvitation
}
type AcceptNewResponse = { data: AcceptInvitationNewAccountResult }
```

If the email already belongs to an account, the backend can return `409 ACCOUNT_EXISTS_LOGIN_REQUIRED`; the user must sign in and use the existing-account flow.

### B. Existing account (`flow: link_existing_account`)

Authenticate using the invited email account first. The account must have the matching verified email. Send its bearer access token. Do not send a password in the acceptance request.

```json
{ "token": "INVITATION_TOKEN_FROM_EMAIL" }
```

```ts
interface AcceptInvitationExistingAccountResult {
  flow: "link_existing_account"
  account: AuthAccount
  institute: Institute
  member: InstituteMemberDetail
  invitation: InstituteMemberInvitation
}
type AcceptExistingResponse = { data: AcceptInvitationExistingAccountResult }
```

This flow links the existing account to the member. It does not return a new access token, refresh token or session. Retain the existing session and rediscover accessible institutes using an unscoped token before selecting the newly joined institute through the existing switching API. A scoped token can limit discovery. A mismatched or unverified account is rejected. Do not link an invitation by creating a second account with the same email.

## 13. Invitation email and activation-page compatibility

Invitation emails use the same configured base URL as owner account activation (default `http://localhost:3000/activate`), with a `token` query parameter. Member invitation tokens have the prefix `sc_inv_`. They are not the same as ordinary owner activation tokens.

For an invitation link, the inspection and acceptance endpoints above are the explicit contracts for distinguishing the two account flows. Do not send existing-account invitations through the ordinary set-password activation submission. Preserve the invitation token through the required sign-in flow without logging it or putting it in persistent browser storage, and remove it from the URL when acceptance is complete. Do not treat token inspection as acceptance.

Compatibility: the existing `POST /institutes/activate` endpoint also recognizes `sc_inv_` tokens for new-account acceptance and returns the normal activation envelope (with `trial: null`, `setup_required: false` and the accessible `institutes` list). This is not an alternative existing-account linking endpoint. The general activation status endpoint also recognizes invitation tokens, but the dedicated inspection endpoint supplies the account-flow and invitee information needed for invitation UX. Invited users do not receive a new owner trial solely by accepting an invitation.

The public inspection and acceptance routes share a configured rate limiter (30 requests per 15-minute window in the router). Handle rate-limit failures and do not poll invitation tokens continuously.

## 14. Error contracts

All errors use `{ "error": { "code": "...", "message": "..." } }`. Programmatic handling uses status/code, not message text.

| HTTP | Code                                    | Meaning                                                                                                              |
| ---- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| 400  | VALIDATION_ERROR                        | Invalid field, malformed UUID, invalid assignment, missing/forbidden acceptance password or invalid transition input |
| 400  | INVALID_ROLE                            | One or more role IDs are invalid for this institute or not active                                                    |
| 400  | INVALID_BRANCH                          | Branch IDs do not belong to the institute or are archived                                                            |
| 400  | INVALID_INVITATION_TOKEN                | Invalid or already used invitation link                                                                              |
| 400  | INVITATION_EXPIRED                      | Invitation link has expired                                                                                          |
| 400  | INVITATION_EMAIL_REQUIRED               | Email needed for invitation                                                                                          |
| 401  | UNAUTHENTICATED / authentication errors | Missing or invalid session; see authentication API                                                                   |
| 400  | INSTITUTE_CONTEXT_REQUIRED              | Missing institute context                                                                                            |
| 400  | CONFLICTING_INSTITUTE_CONTEXT           | Route and context header disagree                                                                                    |
| 403  | CROSS_TENANT_ACCESS_DENIED              | Scoped token belongs to another institute                                                                            |
| 403  | INSTITUTE_ACCESS_DENIED                 | No eligible institute membership                                                                                     |
| 403  | PERMISSION_DENIED                       | Insufficient authorization                                                                                           |
| 403  | BRANCH_ACCESS_DENIED                    | Outside branch scope or attempted delegation beyond scope                                                            |
| 403  | PRIVILEGE_ESCALATION                    | Role or permission assignment exceeds actor authority                                                                |
| 403  | OWNER_PROTECTED                         | Protected primary owner membership                                                                                   |
| 403  | OWNER_BRANCH_ACCESS_PROTECTED           | Owner must retain all-branch access                                                                                  |
| 403  | SUBSCRIPTION_REQUIRED                   | Business operations are not enabled for effective subscription                                                       |
| 403  | ACCOUNT_DISABLED                        | Authentication account disabled                                                                                      |
| 403  | INVITATION_EMAIL_MISMATCH               | Authenticated email does not match invited email                                                                     |
| 403  | IDENTIFIER_NOT_VERIFIED                 | Verified account email required                                                                                      |
| 404  | MEMBER_NOT_FOUND                        | Member missing or not visible                                                                                        |
| 404  | INVITATION_NOT_FOUND                    | Invitation missing or not visible                                                                                    |
| 404  | INSTITUTE_NOT_FOUND                     | Institute missing                                                                                                    |
| 409  | INSTITUTE_NOT_ACTIVE                    | Institute must be active for management operations                                                                   |
| 409  | MEMBER_ALREADY_LINKED                   | Member already has an authentication account                                                                         |
| 409  | AUTH_ALREADY_MEMBER                     | Authentication account is already a member of this institute                                                         |
| 409  | ACCOUNT_EXISTS_LOGIN_REQUIRED           | Existing account must sign in to accept                                                                              |
| 409  | INVITATION_ALREADY_PENDING              | Pending invitation already exists for the member or email                                                            |
| 409  | INVITATION_NO_LONGER_ELIGIBLE           | Member can no longer accept the invitation                                                                           |
| 409  | INVITATION_ALREADY_ACCEPTED             | Invitation was accepted                                                                                              |
| 409  | INVITATION_REVOKED                      | Invitation was revoked                                                                                               |
| 409  | MEMBER_ARCHIVED                         | Archived member cannot be modified or reactivated                                                                    |
| 409  | MEMBER_ALREADY_ARCHIVED                 | Member already archived                                                                                              |
| 409  | MEMBER_ALREADY_INACTIVE                 | Member already inactive                                                                                              |
| 409  | MEMBER_ALREADY_ACTIVE                   | Member already active                                                                                                |
| 409  | MEMBER_NOT_ACTIVE                       | Operation requires an active member                                                                                  |
| 409  | CONFLICT                                | Other resource conflict                                                                                              |
| 429  | INVITATION_RESEND_COOLDOWN              | Wait before resending                                                                                                |
| 429  | Rate-limit error                        | Too many requests                                                                                                    |
| 500  | INTERNAL_ERROR                          | Unexpected failure                                                                                                   |

The table includes explicit member/invitation error mappings and shared context errors. The first failing backend guard determines the actual error; do not depend on guard ordering. For invalid or expired invite links, request a fresh invitation from the institute's authorized administrator. Owner registration resend is not a member invitation resend endpoint.

## 15. Related API availability and limits

- Role catalog, role assignments, effective permissions and branch assignment operations: `permissions.md`.
- Branch list and branch lifecycle operations: `branches.md`.
- Global account login, refresh and logout: `authentication.md`.
- Institute discovery and switching: `institutes.md`.
- Employee and professor profile management: separate module contracts.
- No member hard-delete endpoint, frontend SMTP integration or direct token retrieval endpoint is defined here.

Example values are synthetic. The contracts describe available HTTP routes and backend response types; actual local SMTP delivery, seed data and current subscription eligibility depend on the running environment.
