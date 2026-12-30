# Subscriptions, Plans & Entitlements API

## Scope and common contract

All paths below include `/v1`; when the configured API base already ends in `/v1`, do not add it again. The six authenticated endpoints require an institute-account Bearer access token. Public plan endpoints do not require authentication. All eight endpoints are GET and return HTTP 200 on success. No request body is required. Platform-admin subscription and plan mutations are outside this contract; customers cannot activate, renew, cancel or change subscription entitlements through these endpoints.

| Method | Path                                       | Response                                                                      |
| ------ | ------------------------------------------ | ----------------------------------------------------------------------------- |
| GET    | `/v1/subscriptions/current`                | `{ data: OwnerSubscriptionOverview }`                                         |
| GET    | `/v1/subscriptions/history`                | `{ data: { subscriptions: PlatformSubscription[] }, pagination: Pagination }` |
| GET    | `/v1/subscriptions/entitlements`           | `{ data: OwnerEntitlements }`                                                 |
| GET    | `/v1/subscriptions/usage`                  | `{ data: OwnerUsageReport }`                                                  |
| GET    | `/v1/institutes/:instituteId/entitlements` | `{ data: InstituteEntitlementSnapshot }`                                      |
| GET    | `/v1/institutes/:instituteId/usage`        | `{ data: InstituteUsageReport }`                                              |
| GET    | `/v1/plans`                                | `{ data: { plans: PublicPlan[] } }`                                           |
| GET    | `/v1/plans/:planCode`                      | `{ data: { plan: PublicPlan } }`                                              |

## Authentication, scope and permissions

- `/subscriptions/*` resolves records by the authenticated account's own auth ID, not by the selected institute's owner ID. If the access token is institute-scoped, the service verifies that the account is the primary owner of that institute; otherwise it returns `403 OWNER_REQUIRED`. An unscoped authenticated token resolves the caller's own account records, never another owner's records.
- Institute-scoped endpoints resolve the subscription of the institute's primary owner. They use authenticated institute context and active membership checks; a matching `X-Institute-Id` may be supplied. A different scoped institute token cannot access the requested institute.
- Institute entitlements are available to members for feature visibility. Institute usage requires any of `institute.read`, `institute.update`, `branches.manage`, `members.manage`, `employees.manage`, `roles.manage`; owners qualify. A member without these permissions receives an empty `usage` array in the entitlement snapshot. An empty array is not zero usage.
- None of these read endpoints requires an active subscription. Paid operations remain gated by their own permissions, institute status and subscription/feature checks.
- Institute IDs are UUIDs. No branch filter is supported on these eight endpoints. Institute usage is institute-scoped, not branch-scoped.

## Shared response types

```ts
type BillingInterval = "monthly" | "annual"
type FeatureType = "boolean" | "limit"
type EntitlementScope = "owner" | "institute"
type EntitlementSource = "plan" | "override" | "default_disabled"
type SubscriptionStatus =
  | "scheduled"
  | "trial"
  | "active"
  | "past_due"
  | "expired"
  | "cancelled"
  | "superseded"
type OwnerSubscriptionStatus = "unsubscribed" | "active" | "expired" | "cancelled"
interface Pagination {
  total: number
  limit: number
  offset: number
}
interface PlatformSubscription {
  id: string
  owner_auth_id: string
  plan_version_id: string
  previous_subscription_id: string | null
  subscription_code: string
  subscription_type: "trial" | "paid"
  is_trial: boolean
  agreed_price: string
  currency: string
  billing_interval: BillingInterval
  starts_at: string
  ends_at: string
  remaining_days: number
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
  plan?: { id: string; code: string; name: string; version_number: number }
}
interface PlatformSubscriptionOverride {
  subscription_id: string
  owner_auth_id: string
  feature_id: string
  feature_key?: string
  feature_name?: string
  feature_type?: FeatureType
  entitlement_scope?: EntitlementScope
  unit?: string | null
  is_enabled: boolean
  limit_value: number | null
  reason: string
  created_by: string
  created_at: string
  updated_at: string
}
interface EffectiveEntitlement {
  feature_id: string
  feature_key: string
  feature_name: string
  feature_type: FeatureType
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
interface InstituteUsageBreakdown {
  institute_id: string
  code: string
  name: string
  status: string
  limits: ResourceUsageMetric[]
}
interface OwnerUsageReport {
  owner_auth_id: string
  subscription_status: OwnerSubscriptionStatus
  access_mode: "full" | "read_only" | "denied"
  owner_limits: ResourceUsageMetric[]
  institutes: InstituteUsageBreakdown[]
}
interface OwnerSubscriptionOverview {
  owner_auth_id: string
  subscription_status: OwnerSubscriptionStatus
  access_mode: "full" | "read_only" | "denied"
  current_subscription: PlatformSubscription | null
  upcoming_subscriptions: PlatformSubscription[]
  latest_subscription: PlatformSubscription | null
  overrides: PlatformSubscriptionOverride[]
  entitlements: EffectiveEntitlement[]
  usage: OwnerUsageReport
}
interface OwnerEntitlements {
  owner_auth_id: string
  subscription_status: OwnerSubscriptionStatus
  access_mode: "full" | "read_only" | "denied"
  subscription_id: string | null
  entitlements: EffectiveEntitlement[]
}
interface InstituteEntitlementSnapshot {
  institute_id: string
  institute_status: string
  subscription_status: OwnerSubscriptionStatus
  access_mode: "full" | "read_only" | "denied"
  is_effective: boolean
  business_operations_enabled: boolean
  subscription: {
    id: string
    billing_interval: BillingInterval
    starts_at: string
    ends_at: string
    status: string
    plan: { code: string; name: string }
  } | null
  entitlements: EffectiveEntitlement[]
  usage: ResourceUsageMetric[]
}
interface InstituteUsageReport {
  institute_id: string
  subscription_status: OwnerSubscriptionStatus
  access_mode: "full" | "read_only" | "denied"
  business_operations_enabled: boolean
  limits: ResourceUsageMetric[]
}
interface PublicPlanEntitlement {
  feature_key: string
  feature_name: string
  feature_type: FeatureType
  entitlement_scope: EntitlementScope
  unit: string | null
  is_enabled: boolean
  limit_value: number | null
}
interface PublicPlanVersion {
  id: string
  version_number: number
  plan_type: "trial" | "paid"
  billing_interval: BillingInterval | "trial"
  price: string
  currency: string
  price_includes_gst: boolean
  trial_days: number
  effective_from: string
  entitlements: PublicPlanEntitlement[]
}
interface PublicPlan {
  id: string
  code: string
  name: string
  description: string | null
  sort_order: number
  versions: PublicPlanVersion[]
}
```

Money fields `price` and `agreed_price` are decimal strings. Date/time fields are strings, with nullable dates as shown. Plan metadata on a subscription is optional. `subscription_status` is a simplified account/institute access state and is not the same enum as the subscription record's `status` or `effective_status`. `subscription_type`/`is_trial` identify the commercial class; `remaining_days` is a server-returned integer. `access_mode` is derived access state, not a stored subscription status.

## Published commercial catalog and entitlement projection

SUB-BE-16 verified the published catalog as Trial v8, Starter v6, Growth v6 and Professional v6. The public API returns the latest effective published version, not historical versions. Each currently has 37 entitlements. Verified prices are INR 0.00, 14999.00, 29999.00 and 59999.00 respectively; paid offers are annual and `price_includes_gst: false`. Trial uses `plan_type: "trial"`, `billing_interval: "trial"`, `trial_days: 30`; its database interval remains annual for subscription compatibility. Paid plans have `plan_type: "paid"`, annual interval and zero `trial_days`.

Published numeric resource terms are:

| Resource / key | Scope | Trial | Starter | Growth | Professional | Contract notes |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| `institutes.limit` | owner | 1 | 1 | 1 | 1 | Owned institutes not deactivated |
| `branches.limit` | institute | 1 | 1 | 2 | 3 | Active branches |
| `students.limit` | institute | 100 | 200 | 400 | 500 | Active student profiles |
| `employees.limit` | institute | 3 | 5 | 10 | 20 | Active employee profiles |
| `staff_accounts.limit` | institute | 3 | 10 | 20 | 20 | Configured; usage untracked pending approved counting policy |
| `professors.limit` | institute | 3 | 10 | 20 | 30 | Active professor profiles |
| `custom_roles.limit` | institute | 3 | 20 | 30 | 40 | Active custom roles |
| `academic_sessions.limit` | institute | 10 | 20 | 30 | 40 | Counted session statuses per backend policy |
| `courses.limit` | institute | 3 | Unlimited | Unlimited | Unlimited | Enabled null limit means unlimited |
| `subjects.limit` | institute | 3 | Unlimited | Unlimited | Unlimited | Same representation |
| `batches.limit` | institute | 1 | 10 | Unlimited | Unlimited | Same representation |
| `classrooms.limit` | institute | 1 | 10 | Unlimited | Unlimited | Same representation |
| `enquiries.limit` | institute | 100 | Unlimited | Unlimited | Unlimited | Open pipeline enquiries |
| `enrollments.limit` | institute | 100 | Unlimited | Unlimited | Unlimited | Active/on-hold enrollments |
| `assignments.limit` | institute | 5 | Unlimited | Unlimited | Unlimited | Draft/published assignments |
| `examinations.limit` | institute | 1 | Unlimited | Unlimited | Unlimited | Draft/scheduled/in-progress examinations |
| `communication.templates.limit` | institute | 5 | Unlimited | Unlimited | Unlimited | Logical institute templates |
| `communication.senders.limit` | institute | 5 | Unlimited | Unlimited | Unlimited | Institute-owned sender identities |
| `storage.bytes.limit` | institute | 5000000000 | 50000000000 | 100000000000 | 200000000000 | Integer bytes; decimal GB (1 GB = 1,000,000,000 bytes) |
| `communication.email.trial_allowance` | institute | 100 | — | — | — | Whole trial, unit `email_recipients`; no monthly reset |
| `communication.email.monthly_allowance` | institute | — | 500 | 1000 | 2000 | Institute-local calendar-month allowance, email recipients |
| `communication.sms.monthly_allowance` | institute | 0 | 0 | 0 | 0 | Zero included segments; channel Boolean remains enabled |
| `communication.whatsapp.monthly_allowance` | institute | 0 | 0 | 0 | 0 | Zero included messages; channel Boolean remains enabled |

The public projection also returns these 15 enabled Boolean feature keys in all four offers: `academic.enabled`, `fees.enabled`, `student_portal.enabled`, `website.enabled`, `website.custom_domain`; `communication.email.enabled`, `communication.email.institute_provider`, `communication.email.managed_provider`; `communication.sms.enabled`, `communication.sms.institute_provider`, `communication.sms.managed_provider`; `communication.whatsapp.enabled`, `communication.whatsapp.institute_provider`, `communication.whatsapp.managed_provider`; and `communication.prepaid_credits.enabled`. In-app notifications have no separate subscription allowance and consume no external allowance. A configured entitlement does not prove role permission, provider readiness, consent, funded credit balance or live delivery capability. Managed-provider sends consume the applicable included allowance first, then eligible prepaid credits. Institute-owned provider sends consume neither managed allowance nor credits. SMS and WhatsApp have zero included units in all tiers; this does not disable the channels. Communication usage/accounting endpoints expose allowance limit, reserved units and consumed units; cost estimates are read-only and create no reservation.

The usage DTOs report `used`, `limit_value`, `remaining`, `unlimited`, `exceeded`, and `tracked`. Finite limits have numeric usage and remaining values. Enabled null-limit entitlements are unlimited. Zero is an enabled zero capacity. Disabled/missing entitlements are not unlimited. `exceeded` means usage is above the limit, so remaining can be zero while `exceeded` is false. `tracked: false` and null `used`/`remaining` mean unknown/untracked, not zero; `staff_accounts.limit` is the known untracked case (omitted in institute usage, returned untracked in owner usage).

## Related CRM module contracts

The subscription APIs expose the effective limits and usage. Resource-specific request validation, authorization, counted statuses and mutation errors remain with the related module contracts: [additional institutes](additional-institutes.md), [branches](branches.md), [students and admissions](students.md) / [admissions](admissions.md), [employees](employees.md), [professors](professors.md), [permissions and custom roles](permissions.md), [academic sessions](academic-sessions.md), [courses](courses.md), [subjects](subjects.md), [batches](batches.md), [classrooms](classrooms.md), [enquiries](enquiries.md), [assignments](academic-assignments.md), [examinations](examinations.md), [communication templates](communication-templates.md), [communication senders](communication-senders.md), [communication accounting](communication-accounting.md), and [website management](websites.md) / [website media](website-media.md).

Resource quotas generally reject capacity-increasing create/activation operations while preserving status-neutral edits and existing records. Actual counting rules are resource-specific. Staff-account counting is not implemented. Storage uses the institute's committed bytes across shared files; CRM uploads are server-mediated, enforce separate per-file size/MIME checks, and reserve quota through the storage metadata workflow. The storage allowance does not change signed URL lifetime or make public website files accessible after website suspension.

## Owner endpoints

### GET /v1/subscriptions/current

No query parameters. Returns the complete `OwnerSubscriptionOverview` directly inside `data`, not `data.subscription`. Current and latest subscriptions can be null; upcoming subscriptions, overrides, entitlements and usage are separate fields. Use the returned effective state and dates rather than assuming the newest history item is the effective subscription.

### GET /v1/subscriptions/history

| Query  | Validation                        | Default |
| ------ | --------------------------------- | ------- |
| status | optional `SubscriptionStatus`     | omitted |
| limit  | integer 1–100, coerced from query | 25      |
| offset | integer >= 0, coerced from query  | 0       |

Example: `GET /v1/subscriptions/history?status=expired&limit=25&offset=0`.

Returns `{ data: { subscriptions: [...] }, pagination: { total, limit, offset } }`. Status filter uses stored `status`, not computed `effective_status`. Sorted by `starts_at` descending, then `created_at` descending. Total is the filtered count, including when the requested page is empty.

### GET /v1/subscriptions/entitlements

No query parameters. Returns `OwnerEntitlements` directly inside `data`; `subscription_id` is null without a current subscription.

### GET /v1/subscriptions/usage

No query parameters. Returns `OwnerUsageReport` directly inside `data`. Owner limits and institute-specific limits are separate. `institutes.limit` is owner-level; its usage must not be inferred from the number of accessible institutes or current branch. Additional institute eligibility is exposed by `GET /v1/institutes/onboarding/status` (`can_create_additional_institute`; see additional-institutes.md).

## Institute endpoints

### GET /v1/institutes/:instituteId/entitlements

No query parameters. Returns `InstituteEntitlementSnapshot` directly inside `data`. This is the member-safe source for institute feature visibility and operational access. `usage` contains only institute-scoped limit entitlements for which the snapshot exposes usage. Missing usage data must not be assumed to mean unlimited or zero. No owner billing history or private override reasons are exposed by this DTO.

### GET /v1/institutes/:instituteId/usage

No query parameters. Returns `InstituteUsageReport` directly inside `data`. Note the property `limits`, not `usage`. Subject to usage permission checks. The metrics are derived from the same institute snapshot.

## Public plan endpoints

### GET /v1/plans and GET /v1/plans/:planCode

| Query            | Validation                                                           |
| ---------------- | -------------------------------------------------------------------- |
| billing_interval | optional `monthly` or `annual`                                       |
| currency         | optional currency code (three uppercase letters after normalization) |

`planCode` is a trimmed string of 1–64 characters, not a UUID. Example: `GET /v1/plans?billing_interval=annual&currency=INR`. The list response is unpaginated. The detail endpoint returns one `PublicPlan` or `404 PLAN_NOT_FOUND` when no published plan matches. Public plan catalog is rate-limited (120 requests per 15 minutes under default enabled limiter). Public plan entitlements describe an offered version, not the effective entitlements of an existing subscription.

BE-07 stabilization uses a nested plan/version/entitlement query for the public catalog instead of expanding IDs into a PostgREST `.in()` URL filter. This preserves the public visibility rules above while avoiding oversized database request URLs. There is no cursor or limit/offset pagination on the public catalog.

Platform administration is a separate API surface: `/v1/platform/plans` and `/v1/platform/features` require a platform-admin bearer token and `plans.manage`. Those plan/feature create, update, version and publish routes are not institute CRM endpoints and are not part of the CRM contract.

## Entitlement and lifecycle semantics

- Access is derived from the owner's effective subscription and institute state. `full` means business operations are enabled (active trial, active paid period, or cancelled renewal before `ends_at`); `read_only` means the institute is active but the subscription period ended; `denied` means the owner is unsubscribed or the institute is deactivated. Scheduled subscriptions are upcoming and do not become effective early. Use returned `access_mode` and `business_operations_enabled`, then apply the action-specific permission, tenant/branch scope and relevant feature entitlement.
- An expired CRM subscription preserves authorized reads and rejects ordinary mutations with `403 SUBSCRIPTION_READ_ONLY`; a never-subscribed/deactivated context rejects gated mutations with `403 SUBSCRIPTION_REQUIRED`. Subscription expiry does not delete customer records, financial history, communication history or stored files. Approved route exceptions and module-specific policies remain in their API references.
- The related Student Portal policy is read-only after an eligible institute subscription expires: authorized student reads continue, while assignment, exam and practice-attempt mutations return `403 SUBSCRIPTION_READ_ONLY`. The institute's public website is suspended after subscription expiry: public website routes return neutral `503 WEBSITE_TEMPORARILY_UNAVAILABLE` with `no-store`; customer content and domain configuration remain preserved. These are owner-subscription policies, not separate student or website subscriptions.
- Active trial and active paid subscriptions can both have an effective record status of `active`; use `subscription_type`/`is_trial` to distinguish them. A cancelled subscription can retain `full` access until its effective end. `remaining_days` and lifecycle/access fields are server-derived; do not calculate access using the client clock.
- `academic.enabled` gates academic mutations in the existing academic modules. Resource-specific limit enforcement applies where supported (for example, `institutes.limit` and `employees.limit`). Do not impose a blanket prohibition on all reads or actions just because a quota is reached. A quota may restrict new resource creation, not editing existing records.
- Use `is_enabled`, `unlimited`, `tracked`, `used`, `remaining` and `exceeded` as returned. A null limit is not zero; disabled features are not unlimited simply because the limit is null. Missing entitlements must not be treated as enabled. A null usage value is unknown/untracked, not zero. A finite remaining value of zero can block new creation even if `exceeded` is false.
- Effective access and stored record status can differ. Do not use only `status === 'active'` on individual subscription records to infer operational availability. Use the institute snapshot and returned workspace state for access decisions.
- Initial successful email activation claims the owner-level one-time 14-day trial in the existing authentication/onboarding flow. Do not start a trial from the subscription screen. Do not grant another trial for an additional institute. Display actual returned dates/status and use public plan `trial_days` as catalog information, not as evidence of a new trial grant. Trial eligibility and activation are server decisions; see authentication.md.
- Client plan selection does not confirm payment, purchase or renewal. There are no CRM subscription write endpoints in this contract. Payment ledger and provider integration are outside this scope.
- Institute switch requires the correct scoped token and fresh institute-level entitlement/usage data. Owner-level billing queries must respect owner access and must not leak data between accounts or display the current member's personal subscription as the institute owner's subscription.

## Error contract

`{ "error": { "code": "...", "message": "..." } }`

| HTTP | Code                          | Meaning                                                                      |
| ---- | ----------------------------- | ---------------------------------------------------------------------------- |
| 400  | VALIDATION_ERROR              | Invalid query or identifier                                                  |
| 400  | CONFLICTING_INSTITUTE_CONTEXT | Route and header institute IDs conflict                                      |
| 400  | INSTITUTE_CONTEXT_REQUIRED    | Required institute context missing                                           |
| 401  | UNAUTHENTICATED               | Authentication required (other auth failures follow authentication contract) |
| 403  | OWNER_REQUIRED                | Scoped caller is not the primary owner                                       |
| 403  | INSTITUTE_ACCESS_DENIED       | Active membership required                                                   |
| 403  | CROSS_TENANT_ACCESS_DENIED    | Token scoped to another institute                                            |
| 403  | PERMISSION_DENIED             | Required permission missing                                                  |
| 404  | PLAN_NOT_FOUND                | Published plan not found for request                                         |
| 429  | Rate limit error              | Public catalog request limit reached                                         |
| 500  | INTERNAL_ERROR                | Unexpected server failure                                                    |

Related operation errors (returned by gated write endpoints, not necessarily by the read endpoints above):

- `403 SUBSCRIPTION_REQUIRED`: effective subscription/business operations unavailable.
- `403 SUBSCRIPTION_READ_ONLY`: expired/ended subscription blocks a mutation while preserving CRM reads.
- `403 ENTITLEMENT_DISABLED`: required feature missing or disabled.
- `403 ENTITLEMENT_LIMIT_EXCEEDED`: backend resource quota reached where this code is supported (for example branch, workforce, enquiry, academic and communication-template/sender guards).
- `409 ENTITLEMENT_LIMIT_EXCEEDED`: enrollment/admission quota reached; admission mapping preserves subscription/disabled-entitlement errors as 403 and maps the quota conflict to 409. Student/admission quota mappings are endpoint-specific; see the relevant module docs.
- Storage enforcement reuses `403 ENTITLEMENT_LIMIT_EXCEEDED` in academic and website upload mappings; file-size errors remain `413 FILE_SIZE_INVALID`, and unsupported media type remains `415 FILE_TYPE_NOT_ALLOWED`. Upload authorization and finalization behavior is documented with the respective file APIs.
- `409 COMMUNICATION_CREDITS_INSUFFICIENT`: the full communication request is not covered by included allowance plus available prepaid credits; no delivery reservation is created.
- `409 COMMUNICATION_ALLOWANCE_POLICY_CHANGE_UNRESOLVED`: a trial allowance, subscription or timezone policy changed during an accounting period; no reservation is created.
- `403 SUBSCRIPTION_ENTITLEMENT_REQUIRED`: additional institute creation eligibility failed.

Use error codes, not message string matching; do not refresh access tokens merely because a request returns 403.

## Verification boundary

HTTP paths, DTO fields, envelopes, query validation, owner-scoped service checks, institute snapshot formatting and subscription middleware behavior are derived from backend application source. The commercial catalog figures and published version numbers are from SUB-BE-16 local live verification. This CRM documentation task did not rerun backend live endpoint tests. Exact SQL-only entitlement resolution, lifecycle transitions and quota counting internals are governed by backend feature records; server-returned values and domain errors remain authoritative.

## Website feature entitlements

The platform feature catalog defines two institute-scoped website capabilities: `website.enabled` controls website availability and ordinary website management/publication eligibility, and `website.custom_domain` gates custom-domain operations. Website entitlement loss preserves website configuration; public availability and hostname fallback behavior are described in [websites.md](websites.md). These keys are returned through the existing entitlement APIs when effective for the institute; this task adds no subscription endpoint.
