# Institute Registration, Onboarding and Context API

Read [README.md](README.md) for common API conventions and [authentication.md](authentication.md) for account/session types and token behavior. All paths are relative to the API base (`/v1`). Institute IDs and membership IDs are distinct UUIDs. Institute codes and slugs are not substitutes for UUIDs.

## 1. Data types

```typescript
type InstituteStatus = "pending" | "active" | "suspended" | "deactivated"
type MemberStatus = "active" | "inactive" | "archived"
type BranchAccessType = "all" | "selected"

interface InstituteAccessState {
  subscription_status: "unsubscribed" | "active" | "expired" | "cancelled"
  crm_dashboard_access: boolean
  business_operations_enabled: boolean
}

interface Institute {
  id: string
  owner_member_id: string
  code: string
  slug: string
  name: string
  legal_name: string | null
  description: string | null
  email: string | null
  phone: string | null
  gstin: string | null
  address: string | null
  city: string | null
  state: string | null
  postal_code: string | null
  country_code: string
  timezone: string
  currency: string
  branding: unknown
  settings: unknown
  status: InstituteStatus
  created_at: string
  updated_at: string
}

interface MembershipSummary {
  id: string
  first_name: string
  last_name: string | null
  branch_access_type: BranchAccessType
  status: MemberStatus
  is_owner: boolean
}

interface InstituteWithMembership extends Institute {
  membership: MembershipSummary | null
  workspace_state: InstituteAccessState
}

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

interface InstituteBranch {
  id: string
  institute_id: string
  code: string
  name: string
  email: string | null
  phone: string | null
  address: string | null
  city: string | null
  state: string | null
  postal_code: string | null
  is_default: boolean
  status: "active" | "inactive" | "archived"
  created_at: string
  updated_at: string
}

interface InstituteRole {
  id: string
  institute_id: string
  name: string
  description: string | null
  system_key: string | null
  status: "active" | "inactive" | "archived"
  created_at: string
  updated_at: string
}
```

`workspace_state`, `workspace_count` and `workspaces` are actual API field names. Preserve them when consuming JSON. In the user interface, use the business term **institute**, not workspace. JSON branding/settings/preferences are intentionally typed `unknown` in this initial contract; their detailed shape belongs in later profile/settings contracts.

## 2. Institute registration

**POST `/institutes/register`** — public.

```json
{
  "first_name": "Rahul",
  "last_name": "Sharma",
  "email": "owner@example.com",
  "phone": "+919876543210",
  "institute_name": "Bright Academy",
  "city": "Nashik",
  "state": "Maharashtra"
}
```

All seven fields are required by the current implementation, including `last_name`.

| Field          | Validation                                 |
| -------------- | ------------------------------------------ |
| first_name     | Trimmed, 1–100 characters                  |
| last_name      | Trimmed, 1–100 characters                  |
| email          | Valid normalized email, max 320            |
| phone          | E.164 format (see authentication contract) |
| institute_name | Trimmed, 1–160 characters                  |
| city           | Trimmed, 1–120 characters                  |
| state          | Trimmed, 1–120 characters                  |

Strict schema: do not send password, branch information, academic settings or additional fields.

**Response: 201**

```typescript
interface RegisterInstituteResult {
  account: AuthAccount
  institute: Institute
  owner_membership: InstituteMember
  default_branch: InstituteBranch
  roles: InstituteRole[]
  workspace_state: InstituteAccessState
  activation_required: true
}
// HTTP body: { data: RegisterInstituteResult }
```

`AuthAccount` is defined in [authentication.md](authentication.md). The backend creates a pending account and institute, owner membership, default branch and predefined roles. Registration does not return access or refresh credentials. The owner activates by email and sets a password. Show check-your-email confirmation, with resend option. Do not claim real email delivery in local development.

Handle `400 VALIDATION_ERROR`, conflicts and rate limiting using the common error envelope. Exact registration-specific conflict codes are not certified in this initial handoff; do not invent them.

## 3. Activation

Use `POST /institutes/activate` and `POST /institutes/resend-activation` as described in [authentication.md](authentication.md). Activation returns account, token bundle, `setup_required` and accessible `institutes`. It also sets the refresh cookie. Do not require the owner to log in a second time after successful activation.

## 4. Onboarding status

**GET `/institutes/onboarding/status`** — bearer required, no body.

**Response: 200**

```typescript
interface OnboardingStatusResult {
  account: AuthAccount
  setup_required: boolean
  onboarding_completed: boolean
  pending_institute: InstituteWithMembership | null
  can_create_additional_institute: boolean
  workspace_count: number
  workspaces: InstituteWithMembership[]
}
// HTTP body: { data: OnboardingStatusResult }
```

Use `setup_required` and `pending_institute` to decide whether initial setup is necessary. Do not assume every account owns an institute; employees and other members may also log in. Use actual membership and institute state rather than hardcoded role assumptions. Resolve onboarding and institute discovery with an appropriate token scope.

## 5. Complete initial institute setup

**POST `/institutes/:instituteId/setup`** — bearer and authorized institute context required. Primary owner only.

```json
{
  "name": "Bright Academy",
  "address": "College Road",
  "city": "Nashik",
  "state": "Maharashtra",
  "postal_code": "422005"
}
```

All fields are optional: registration already supplied essential details. Prefill known fields, and omit empty optional inputs instead of sending empty strings or null. The schema rejects unknown fields.

| Field        | Validation                                                                                   |
| ------------ | -------------------------------------------------------------------------------------------- |
| name         | Trimmed, 1–160 characters                                                                    |
| slug         | 2–80 characters; lowercase letters/numbers separated by single hyphens; normalized lowercase |
| legal_name   | 1–200 characters                                                                             |
| description  | 1–1000 characters                                                                            |
| email        | Valid normalized email, max 320                                                              |
| phone        | E.164 format                                                                                 |
| gstin        | Trimmed, uppercase, 1–20 characters                                                          |
| address      | 1–500 characters                                                                             |
| city         | 1–120 characters                                                                             |
| state        | 1–120 characters                                                                             |
| postal_code  | 1–20 characters                                                                              |
| country_code | Two uppercase letters                                                                        |
| timezone     | Valid IANA timezone, max 80 characters                                                       |
| currency     | Three uppercase letters accepted by the backend currency validator                           |

**Response: 200**

```typescript
interface SetupInstituteResult {
  institute: InstituteWithMembership
  workspace_state: InstituteAccessState
}
// HTTP body: { data: SetupInstituteResult }
```

| Error code              | HTTP |
| ----------------------- | ---- |
| OWNER_REQUIRED          | 403  |
| INSTITUTE_NOT_FOUND     | 404  |
| SETUP_ALREADY_COMPLETED | 409  |
| VALIDATION_ERROR        | 400  |

Successful setup activates the institute. It does not activate a paid subscription. Update frontend institute state using the returned data; do not mark paid operations enabled unless the backend permits them.

## 6. Institute discovery

**GET `/institutes`** — bearer required.

| Query parameter | Validation/default                         |
| --------------- | ------------------------------------------ |
| status          | Optional: `pending`, `active`, `suspended` |
| limit           | Integer 1–100; default 50                  |
| offset          | Integer >= 0; default 0                    |

Example: `GET /institutes?limit=50&offset=0`.

**Response: 200**

```typescript
{
  data: { institutes: InstituteWithMembership[] };
  pagination: { total: number; limit: number; offset: number };
}
```

An institute-scoped JWT may restrict discovery results to that institute. Use an unscoped access token for complete discovery; refresh without `institute_id` issues an unscoped token. Coordinate this with the shared refresh/session mechanism. Use server pagination if there are more results than one page.

## 7. Institute switching

**POST `/auth/institute/switch`** — bearer required.

```json
{ "institute_id": "550e8400-e29b-41d4-a716-446655440002" }
```

`institute_id` is a required UUID.

**Response: 200**

```typescript
interface SwitchInstituteResult {
  access_token: string
  token_type: "Bearer"
  expires_in: number
  institute_id: string
  membership: {
    id: string
    branch_access_type: BranchAccessType
    is_owner: boolean
  }
}
// HTTP body: { data: SwitchInstituteResult }
```

No new refresh token is returned. The frontend replaces its access token with the institute-scoped token, updates selected institute, clears or partitions previous tenant data, and retrieves authorization and entitlements for the new context. Future refresh requests should include the selected institute ID where that scope is required.

Relevant error: `403 INSTITUTE_ACCESS_DENIED` (active membership required). If switching fails, do not silently enter the requested institute or display data cached for a different institute.

## 8. Institute context rules

Institute-specific API routes generally use `/institutes/:instituteId/RESOURCE`.

Optional header:

```http
X-Institute-Id: INSTITUTE_UUID
```

Route ID, header and JWT scope must be consistent. Use actual institute UUID, not institute code, slug, membership ID or account ID. Discovery and switching are auth-only flows with their own context rules.

| Error code                    | HTTP |
| ----------------------------- | ---- |
| CONFLICTING_INSTITUTE_CONTEXT | 400  |
| CROSS_TENANT_ACCESS_DENIED    | 403  |
| INSTITUTE_ACCESS_DENIED       | 403  |

Branch selection is separate from institute selection. `branch_access_type: "all"` or `"selected"` describes administrative branch scope, not teaching assignments. Do not invent a universal branch header or assume all endpoints accept a branch filter. Use the detailed branch/module contracts when supplied.

## 9. Authorization, entitlements and branch overview

These implemented endpoints are listed to explain application dependencies. Their complete request/response DTOs are not provided here; obtain detailed contracts before integration.

| Endpoint                                        | Purpose                                                                      |
| ----------------------------------------------- | ---------------------------------------------------------------------------- |
| GET `/institutes/:instituteId/me/authorization` | Current member authorization                                                 |
| GET `/institutes/:instituteId/entitlements`     | Effective subscription and feature availability                              |
| GET `/institutes/:instituteId/usage`            | Authorized resource usage                                                    |
| GET `/institutes/:instituteId/branches`         | Branch management/list access, subject to authorization                      |
| GET `/institutes/:instituteId`                  | Institute profile, subject to authorization                                  |
| PATCH `/institutes/:instituteId`                | Institute profile update, active subscription and permission required        |
| POST `/institutes`                              | Additional institute creation, subject to setup and subscription entitlement |

Subscription belongs to the primary owner's account, not the current logged-in employee. Institute-count limit applies across institutes owned by that account; operational quotas apply per institute. Unsubscribed institutes may complete onboarding and access allowed dashboard functionality, but cannot perform restricted business operations.

Entitlements are available to active members for feature visibility. Detailed usage is restricted to eligible permission holders (owners qualify); members without these permissions receive redacted usage in the entitlement response. Explicit usage API can return 403. Do not treat missing/redacted usage as zero consumption. The backend controls all actual authorization and entitlement decisions.

## 10. Recommended frontend customer journey

1. Register institute; show activation email confirmation.
2. Open activation link; set password; receive authenticated session.
3. Retrieve onboarding state; if setup is required, show prefilled institute setup.
4. Complete setup as primary owner.
5. Resolve accessible institute and switch to its scoped access token.
6. Load authorization, entitlements and branch data using separately supplied module contracts.
7. Display permitted CRM modules and appropriate subscription restrictions.

Existing users begin with login and follow onboarding/discovery as needed. Additional institute creation, institute profile settings, branch CRUD, detailed authorization, invitations and subscription operations are outside the detailed scope of this initial handoff.
