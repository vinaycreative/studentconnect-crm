# StudentConnect CRM — Subscription and Entitlements API

This document describes the subscription APIs consumed by the CRM frontend. These endpoints are read-only for institute users. Subscription activation, renewal, cancellation, overrides and payment confirmation are platform-admin or trusted backend operations and must never be performed by the browser client.

Subscriptions belong to the primary owner's authentication account, not to an individual institute member. All institutes owned by the same owner account share the applicable owner-level subscription. Institute-level quotas are evaluated separately for each institute.

Read [README.md](README.md) for common API conventions and [authentication.md](authentication.md) for session and bearer-token behavior. All paths below are relative to the API base URL (`/v1`).

## 1. Endpoint summary

| Method | Endpoint | Authentication | Purpose |
|---|---|---|---|
| GET | `/subscriptions/current` | Institute bearer token; primary owner | Current subscription overview, entitlements and usage |
| GET | `/subscriptions/history` | Institute bearer token; primary owner | Historical subscription periods |
| GET | `/subscriptions/entitlements` | Institute bearer token; primary owner | Effective feature entitlements |
| GET | `/subscriptions/usage` | Institute bearer token; primary owner | Current owner and institute usage |

The frontend must use the shared HTTP client and credentials configuration. Do not access Supabase or subscription tables directly.

## 2. Subscription states

```typescript
type SubscriptionStatus =
  | "scheduled" | "trial" | "active" | "past_due"
  | "expired" | "cancelled" | "superseded"
```

`current_subscription` is the authoritative current period for the owner account. A trial is a real subscription record with `status: "trial"`, an `ends_at` value and a `trial_ends_at` value.

The trial is claimed once during successful account activation. It is not selected or activated by a client-controlled registration request. Expired trials remain in history and cannot be claimed again by the same owner account.

Use subscription status and timestamps for display only. The backend remains authoritative for every restricted operation and may return `403` even when the frontend has stale cached data.

## 3. Shared data types

```typescript
interface PlanSummary {
  id: string
  code: string
  name: string
  version_number: number
}

interface Subscription {
  id: string
  owner_auth_id: string
  plan_version_id: string
  previous_subscription_id: string | null
  subscription_code: string
  agreed_price: string
  currency: string
  billing_interval: "monthly" | "annual"
  starts_at: string
  ends_at: string
  trial_ends_at: string | null
  grace_ends_at: string | null
  cancelled_at: string | null
  auto_renew: boolean
  status: SubscriptionStatus
  effective_status: SubscriptionStatus
  cancellation_reason: string | null
  created_by: string | null
  created_at: string
  updated_at: string
  plan?: PlanSummary
}

type EntitlementScope = "owner" | "institute"
type EntitlementSource = "plan" | "override" | "default_disabled"

interface EffectiveEntitlement {
  feature_id: string
  feature_key: string
  feature_name: string
  feature_type: string
  entitlement_scope: EntitlementScope
  unit: string | null
  is_enabled: boolean
  limit_value: number | null
  unlimited: boolean
  source: EntitlementSource
}

interface ResourceUsageMetric {
  feature_key: string
  feature_name: string
  entitlement_scope: EntitlementScope
  unit: string | null
  is_enabled: boolean
  used: number | null
  limit_value: number | null
  remaining: number | null
  unlimited: boolean
  exceeded: boolean
  tracked: boolean
  source: EntitlementSource
}
```

`limit_value: null` together with `unlimited: true` means the entitlement is enabled without a numeric limit. Missing or disabled entitlements must not be interpreted as unlimited.

## 4. Get current subscription overview

**GET `/subscriptions/current`**

Returns the current owner-level subscription together with upcoming and latest records, overrides, effective entitlements and usage. This is the preferred endpoint for the CRM subscription context and trial banner.

**Response: 200**

```typescript
interface OwnerSubscriptionOverview {
  owner_auth_id: string
  subscription_status: "unsubscribed" | "active" | "expired" | "cancelled"
  current_subscription: Subscription | null
  upcoming_subscriptions: Subscription[]
  latest_subscription: Subscription | null
  overrides: unknown[]
  entitlements: EffectiveEntitlement[]
  usage: OwnerUsageReport
}

interface OwnerUsageReport {
  owner_auth_id: string
  subscription_status: "unsubscribed" | "active" | "expired" | "cancelled"
  owner_limits: ResourceUsageMetric[]
  institutes: InstituteUsageBreakdown[]
}

interface InstituteUsageBreakdown {
  institute_id: string
  code: string
  name: string
  status: string
  limits: ResourceUsageMetric[]
}
```

HTTP body:

```json
{ "data": { "owner_auth_id": "uuid", "subscription_status": "active", "current_subscription": null, "upcoming_subscriptions": [], "latest_subscription": null, "overrides": [], "entitlements": [], "usage": { "owner_auth_id": "uuid", "subscription_status": "active", "owner_limits": [], "institutes": [] } } }
```

The example is abbreviated; production responses include the complete fields defined above.

## 5. Get subscription history

**GET `/subscriptions/history`**

Returns historical subscription periods for the authenticated owner account.

| Query parameter | Default | Rules |
|---|---:|---|
| `status` | — | Any `SubscriptionStatus` value |
| `limit` | `25` | Integer from 1 to 100 |
| `offset` | `0` | Integer greater than or equal to 0 |

**Response: 200**

```typescript
{
  data: { subscriptions: Subscription[] },
  pagination: { total: number, limit: number, offset: number }
}
```

Use `pagination.total` for pagination controls. Do not calculate the total from the current array length.

## 6. Get effective entitlements

**GET `/subscriptions/entitlements`**

Returns the effective entitlements after applying the current plan and authorized overrides.

```typescript
{
  data: {
    owner_auth_id: string
    subscription_status: "unsubscribed" | "active" | "expired" | "cancelled"
    subscription_id: string | null
    entitlements: EffectiveEntitlement[]
  }
}
```

Members can use this endpoint for feature visibility when authorized by the backend. Detailed usage may be redacted for members without the required permissions; missing usage must not be treated as zero.

## 7. Get usage

**GET `/subscriptions/usage`**

Returns the owner-level and institute-level usage report used to explain limits and remaining capacity.

```typescript
{ "data": OwnerUsageReport }
```

This endpoint can return `403` when the authenticated member is not eligible to view detailed usage. The frontend should fail gracefully and continue rendering the CRM shell.

## 8. Frontend integration rules

```text
Component / page
  ↓
Subscription hook
  ↓
TanStack Query
  ↓
features/subscriptions/api.ts
  ↓
lib/http.ts
  ↓
GET /subscriptions/*
```

Recommended query keys:

```typescript
["subscriptions", "current", ownerAuthId]
["subscriptions", "history", ownerAuthId, filters]
["subscriptions", "entitlements", ownerAuthId]
["subscriptions", "usage", ownerAuthId]
```

The sidebar trial banner and trial welcome modal should share the current-subscription query. The modal may persist its one-time dismissal in account-scoped local storage, but subscription data must remain server state in TanStack Query.

## 9. Error handling

Use the common error envelope from [README.md](README.md):

```json
{ "error": { "code": "SUBSCRIPTION_REQUIRED", "message": "An active subscription is required to perform this business operation" } }
```

| HTTP status | Meaning |
|---:|---|
| 401 | Missing, invalid or expired institute authentication |
| 403 | Not the primary owner, insufficient permission, or usage visibility restriction |
| 404 | Resource not found, when applicable |
| 429 | Rate limit |
| 500 | Backend failure |

Use `error.code` for programmatic handling. Do not rely on message text. A subscription read failure must not block the sidebar or dashboard.

## 10. Security and lifecycle rules

- Never accept a plan, subscription status, entitlement or limit from the browser as authoritative.
- Never expose payment references, service-role credentials or database credentials in frontend code.
- Never activate or renew a subscription from CRM client code.
- Treat `expired`, `cancelled` and `superseded` subscriptions as historical records.
- Do not delete subscription history when a trial or paid period ends.
- Backend authorization and entitlement middleware controls all actual business-operation access.
- Frontend subscription data is for navigation, messaging, and early user feedback; it is not a security boundary.
