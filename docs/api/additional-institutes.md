# Additional Institute Creation API

## Overview

Authenticated accounts can create another institute when initial onboarding is complete and their own active subscription permits additional institutes (`institutes.limit`). This is not public registration, a branch creation operation, or an invitation. The backend provisions the institute, owner membership, default branch and roles. Creation does not return new authentication tokens; use the existing institute switching flow to enter the new institute.

Base URL: use the configured API client with `/v1` already included. Paths below are relative to that base. Send `Authorization: Bearer <access_token>` and JSON content type for POST. These are account-level routes, not scoped to the currently selected institute or branch. Do not require an institute/branch ID for these requests.

| Method | Path                            | Success | Purpose                                          |
| ------ | ------------------------------- | ------- | ------------------------------------------------ |
| GET    | `/institutes/onboarding/status` | 200     | Current account eligibility and onboarding state |
| POST   | `/institutes`                   | 201     | Create additional institute                      |
| GET    | `/institutes`                   | 200     | Refresh accessible institutes                    |

For switching and scoped requests, see `authentication.md`, `institutes.md` and `permissions.md`.

## 1. GET /institutes/onboarding/status

Authentication required; no query parameters or body. No current-institute permission requirement.

```ts
interface OnboardingStatusResult {
  account: AuthAccount // same account contract as authentication.md
  setup_required: boolean
  onboarding_completed: boolean
  pending_institute: InstituteWithMembership | null
  can_create_additional_institute: boolean
  workspace_count: number
  workspaces: InstituteWithMembership[]
}
type OnboardingResponse = { data: OnboardingStatusResult }
```

- `onboarding_completed` is true when at least one active institute exists in the account's onboarding counts.
- `setup_required` indicates a pending institute in the returned institute list.
- `can_create_additional_institute` is the backend eligibility decision; false when onboarding is incomplete or the caller's owner-level subscription check fails.
- `workspace_count` counts accessible institutes, not necessarily owned institutes. Do not use it as the purchased institute quota consumption.
- `workspaces` is the first page of up to 100 accessible institutes, not a guaranteed complete list. Use the paginated list endpoint for discovery.
- Eligibility is a snapshot. Creation rechecks it, so a true value does not guarantee a subsequent POST succeeds.

## 2. POST /institutes

Authentication required. Account-level endpoint; no `institute.update` requirement on the currently selected institute. Service checks initial onboarding, active institute existence and owner-level subscription entitlement. The database RPC also enforces entitlement during creation. Rate limited by the public-write limiter (30 requests per 15 minutes, shared limiter; when enabled).

### Request

```ts
interface CreateAdditionalInstituteInput {
  name: string
  slug?: string
  legal_name?: string
  description?: string
  email?: string
  phone?: string
  gstin?: string
  address?: string
  city?: string
  state?: string
  postal_code?: string
  country_code?: string
  timezone?: string
  currency?: string
  owner?: { first_name?: string; last_name?: string }
  default_branch?: { name?: string; code?: string }
}
```

Only `name` is required. Optional text fields are non-nullable; omit unused/blank fields instead of sending empty strings or null. Do not send password, auth ID, institute code, owner member ID, roles, status, branding, or settings; these are not supported creation inputs. The creation schema uses ordinary Zod objects (unknown keys are not part of the contract).

| Field                             | Validation / default                                                                                                                               |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| name                              | Trimmed, 1–160 characters                                                                                                                          |
| slug                              | Trimmed, lowercased, 2–80; lowercase letters/digits separated by single hyphens (`^[a-z0-9]+(?:-[a-z0-9]+)*$`). Optional; backend handles omission |
| legal_name                        | Trimmed, 1–200                                                                                                                                     |
| description                       | Trimmed, 1–1000                                                                                                                                    |
| email                             | Trimmed, lowercased, valid email, max 320                                                                                                          |
| phone                             | Trimmed; spaces, parentheses and hyphens removed; E.164 `^\+[1-9]\d{6,14}$`                                                                        |
| gstin                             | Trimmed, uppercased, 1–20; creation validator does not enforce a full GSTIN pattern                                                                |
| address                           | Trimmed, 1–500                                                                                                                                     |
| city, state                       | Trimmed, 1–120 each                                                                                                                                |
| postal_code                       | Trimmed, 1–20                                                                                                                                      |
| country_code                      | Trimmed, uppercased, exactly two letters; default IN                                                                                               |
| timezone                          | Trimmed, valid IANA timezone, 1–80; default Asia/Kolkata                                                                                           |
| currency                          | Trimmed, uppercased, three letters, accepted by Intl.NumberFormat; default INR                                                                     |
| owner.first_name, owner.last_name | Trimmed, 1–100 each; optional owner display details for existing account                                                                           |
| default_branch.name               | Trimmed, 1–160; default Main Branch                                                                                                                |
| default_branch.code               | Trimmed, uppercased, 1–32; A–Z, digits, underscore, hyphen; default MAIN                                                                           |

Minimal request:

```json
{ "name": "North Campus Academy" }
```

Expanded request:

```json
{
  "name": "North Campus Academy",
  "slug": "north-campus-academy",
  "city": "Pune",
  "state": "Maharashtra",
  "country_code": "IN",
  "timezone": "Asia/Kolkata",
  "currency": "INR",
  "default_branch": { "name": "Main Branch", "code": "MAIN" }
}
```

### Response — 201 Created

```ts
interface AdditionalInstituteResult {
  institute: Institute
  owner_membership: InstituteMember
  default_branch: InstituteBranch
  roles: InstituteRole[]
  workspace_state: WorkspaceState
}
type CreateAdditionalInstituteResponse = { data: AdditionalInstituteResult }
```

`institute` is the base Institute object, not `InstituteWithMembership`. The owner membership and workspace state are separate fields in `data`. Do not expect `access_token`, `refresh_token`, a new account, `setup_required`, or `trial` in this response. Use returned IDs/statuses and refresh account-level discovery. No second public signup or trial claim is part of this API.

## 3. GET /institutes

Authentication required. No institute context or branch filter. Returns accessible institutes, not just owned institutes.

| Query  | Validation                                |
| ------ | ----------------------------------------- |
| status | optional `pending`, `active`, `suspended` |
| limit  | integer 1–100, default 50                 |
| offset | integer >= 0, default 0                   |

```ts
type ListInstitutesResponse = {
  data: { institutes: InstituteWithMembership[] }
  pagination: { total: number; limit: number; offset: number }
}
```

Sorted by `created_at` descending. `membership` may be null per response type; do not assume all returned institutes are owned by the current account. Use the existing authenticated switch flow to obtain the new institute-scoped session before accessing the newly created institute's scoped APIs. Refresh authorization, branch context and entitlements for the new scope. No direct token switch is performed by POST /institutes.

## Shared response types

```ts
type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]
type InstituteStatus = "pending" | "active" | "suspended" | "deactivated"
type MemberStatus = "active" | "inactive" | "archived"
type BranchAccessType = "all" | "selected"
type BranchStatus = "active" | "inactive" | "archived"
type RoleStatus = "active" | "inactive" | "archived"
interface WorkspaceState {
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
  branding: Json
  settings: Json
  status: InstituteStatus
  created_at: string
  updated_at: string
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
  notification_preferences: Json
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
  status: BranchStatus
  created_at: string
  updated_at: string
}
interface InstituteRole {
  id: string
  institute_id: string
  name: string
  description: string | null
  system_key: string | null
  status: RoleStatus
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
  workspace_state: WorkspaceState
}
```

## Errors and entitlement behavior

Standard error envelope: `{ "error": { "code": "...", "message": "..." } }`. Use code, not message text, for logic.

| HTTP | Code                              | Meaning                                                                                      |
| ---- | --------------------------------- | -------------------------------------------------------------------------------------------- |
| 400  | VALIDATION_ERROR                  | Invalid payload or database validation failure                                               |
| 401  | authentication error              | Missing, invalid, expired or revoked credentials; existing auth flow applies                 |
| 403  | ONBOARDING_REQUIRED               | No initial institute / onboarding incomplete                                                 |
| 403  | SETUP_REQUIRED                    | No active institute in onboarding counts                                                     |
| 403  | SUBSCRIPTION_ENTITLEMENT_REQUIRED | No eligible active owner subscription, feature disabled, or service-level quota check failed |
| 403  | ENTITLEMENT_LIMIT_EXCEEDED        | Database creation check rejects exhausted institute quota                                    |
| 403  | ACCOUNT_NOT_ACTIVE                | Account not eligible / active for RPC operation                                              |
| 409  | INSTITUTE_SLUG_TAKEN              | Slug already exists                                                                          |
| 409  | INSTITUTE_CONFLICT                | Institute code or identifier conflict                                                        |
| 429  | rate limit error                  | Existing shared rate-limit handling applies                                                  |
| 500  | INTERNAL_ERROR                    | Unexpected failure                                                                           |

The service can return `SUBSCRIPTION_ENTITLEMENT_REQUIRED` for quota exhaustion before the database returns `ENTITLEMENT_LIMIT_EXCEEDED`; handle both. The selected institute's subscription or administrative role is not sufficient to establish personal owner eligibility. Use `can_create_additional_institute`, not a guessed plan name, a hardcoded trial limit, or count of all accessible institutes. Creation has no documented idempotency key; avoid duplicate submission and refresh the institute list after ambiguous network failures before retrying.

## Verification boundary

HTTP schemas, controllers, service eligibility, repository response types and mapped errors are source-verified. Exact SQL-only provisioning defaults and atomic quota behavior have not been independently rerun against a live database. Use returned data rather than assuming generated code/slug, owner field fallback, or status values. See existing authentication documentation for the AuthAccount DTO and institute-switch request/response contract.
