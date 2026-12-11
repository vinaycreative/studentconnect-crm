# Institute Profile, Branding & Settings API

## Overview

Institute-wide profile, branding and operational settings. Both endpoints return the complete institute with membership and subscription-derived workspace state.

Base URL for local CRM: `http://localhost:4000/v1` (use the configured API base URL; do not append `/v1` twice).

| Method | Path relative to API base  | Success |
| ------ | -------------------------- | ------- |
| GET    | `/institutes/:instituteId` | 200     |
| PATCH  | `/institutes/:instituteId` | 200     |

## Authentication and authorization

- `Authorization: Bearer <institute_access_token>`; use the existing institute-scoped session.
- `instituteId` must be a UUID. Optional `X-Institute-Id` must match the route ID. No branch context is required.
- GET: active membership and owner status or either `institute.read` or `institute.update`. No active-subscription middleware on GET.
- PATCH: `institute.update` (owner authorization handled by existing RBAC), active subscription/business operations and an active institute. No explicit all-branch requirement in this route or service.
- `Content-Type: application/json` for PATCH.

## Response types

The GET and PATCH response envelope is identical: `{ data: { institute: InstituteWithMembership } }`.

```ts
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json | undefined }
export type InstituteStatus = "pending" | "active" | "suspended" | "deactivated"
export type MemberStatus = "active" | "inactive" | "archived"
export type BranchAccessType = "all" | "selected"

export interface MembershipSummary {
  id: string
  first_name: string
  last_name: string | null
  branch_access_type: BranchAccessType
  status: MemberStatus
  is_owner: boolean
}

export interface WorkspaceState {
  subscription_status: "unsubscribed" | "active" | "expired" | "cancelled"
  crm_dashboard_access: boolean
  business_operations_enabled: boolean
}

export interface InstituteWithMembership {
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
  membership: MembershipSummary | null
  workspace_state: WorkspaceState
}

export interface InstituteResponse {
  data: { institute: InstituteWithMembership }
}
```

`branding` and `settings` are JSON values on the wire, not guaranteed to contain every supported key. Safely narrow to objects and tolerate missing keys and system-managed metadata. IDs are UUIDs; timestamps are strings. `workspace_state` is computed by the server; it is not writable.

## GET /institutes/:instituteId

Fetch the current institute profile, configuration, membership and workspace state. No request body or documented query filters.

Response: `200 InstituteResponse`.

## PATCH /institutes/:instituteId

Partial update. All fields are optional but at least one top-level field must be supplied. The body and all nested objects are strict: unknown keys are rejected. No separate branding/settings endpoints.

### Request types

```ts
export interface InstituteBrandingInput {
  logo_url?: string | null
  favicon_url?: string | null
  banner_url?: string | null
  primary_color?: string | null
  secondary_color?: string | null
  accent_color?: string | null
  font_family?: string | null
  tagline?: string | null
  theme_mode?: "light" | "dark" | "system"
}

export type WorkingDay = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun"

export interface InstituteSettingsInput {
  academic?: {
    academic_year_start_month?: number
    working_days?: WorkingDay[]
    default_class_duration_minutes?: number
  }
  communication?: {
    email_enabled?: boolean
    sms_enabled?: boolean
    whatsapp_enabled?: boolean
    sender_name?: string | null
    reply_to_email?: string | null
  }
  reminders?: {
    fee_due_reminder_days_before?: number[]
    attendance_absence_alert?: boolean
    exam_schedule_reminder_hours_before?: number
  }
  operations?: {
    date_format?: "DD/MM/YYYY" | "MM/DD/YYYY" | "YYYY-MM-DD"
    time_format?: "12h" | "24h"
    student_code_prefix?: string
    receipt_prefix?: string
  }
}

export interface UpdateInstituteInput {
  name?: string
  legal_name?: string | null
  description?: string | null
  email?: string | null
  phone?: string | null
  gstin?: string | null
  address?: string | null
  city?: string | null
  state?: string | null
  postal_code?: string | null
  country_code?: string
  timezone?: string
  currency?: string
  branding?: InstituteBrandingInput
  settings?: InstituteSettingsInput
}
```

### Profile validation

All text is trimmed; optional non-null text must not be empty.

| Field        | Validation                                                                                                      | Nullable |
| ------------ | --------------------------------------------------------------------------------------------------------------- | -------- |
| name         | 1–160 characters                                                                                                | No       |
| legal_name   | 1–200 characters                                                                                                | Yes      |
| description  | 1–1000 characters                                                                                               | Yes      |
| email        | Valid email, normalized lowercase, max 320 characters                                                           | Yes      |
| phone        | E.164; normalized by removing spaces, parentheses and hyphens; `+` followed by 7–15 digits, first digit nonzero | Yes      |
| gstin        | 1–20 alphanumeric characters, normalized uppercase                                                              | Yes      |
| address      | 1–500 characters                                                                                                | Yes      |
| city         | 1–120 characters                                                                                                | Yes      |
| state        | 1–120 characters                                                                                                | Yes      |
| postal_code  | 1–20 characters                                                                                                 | Yes      |
| country_code | Exactly two letters, normalized uppercase (format check)                                                        | No       |
| timezone     | Valid IANA timezone accepted by Intl.DateTimeFormat, 1–80 characters                                            | No       |
| currency     | Three uppercase letters after normalization, accepted by Intl.NumberFormat                                      | No       |

GSTIN validation is the backend's alphanumeric format rule, not a full tax registration verification. `id`, `owner_member_id`, `code`, `slug`, `status`, timestamps, `membership`, `workspace_state` are not accepted in PATCH.

### Branding validation

| Field                                        | Validation                                              | Nullable |
| -------------------------------------------- | ------------------------------------------------------- | -------- |
| logo_url, favicon_url, banner_url            | HTTP or HTTPS URL, 1–500 characters                     | Yes      |
| primary_color, secondary_color, accent_color | Six-digit hex color including `#`, normalized uppercase | Yes      |
| font_family                                  | Trimmed 1–80 characters                                 | Yes      |
| tagline                                      | Trimmed 1–200 characters                                | Yes      |
| theme_mode                                   | `light`, `dark`, `system`                               | No       |

This endpoint accepts URL strings only, not file uploads, multipart requests, or base64 images. No upload endpoint is established by this contract.

### Settings validation

| Section       | Field                                        | Validation                                                                             |
| ------------- | -------------------------------------------- | -------------------------------------------------------------------------------------- |
| academic      | academic_year_start_month                    | Integer 1–12                                                                           |
| academic      | working_days                                 | 1–7 unique values from `mon`, `tue`, `wed`, `thu`, `fri`, `sat`, `sun`                 |
| academic      | default_class_duration_minutes               | Integer 15–480                                                                         |
| communication | email_enabled, sms_enabled, whatsapp_enabled | Boolean                                                                                |
| communication | sender_name                                  | Trimmed 1–100 characters or null                                                       |
| communication | reply_to_email                               | Valid normalized email (max 320) or null                                               |
| reminders     | fee_due_reminder_days_before                 | Array of up to 10 unique integers 0–90; empty array allowed                            |
| reminders     | attendance_absence_alert                     | Boolean                                                                                |
| reminders     | exam_schedule_reminder_hours_before          | Integer 1–168                                                                          |
| operations    | date_format                                  | `DD/MM/YYYY`, `MM/DD/YYYY`, `YYYY-MM-DD`                                               |
| operations    | time_format                                  | `12h`, `24h`                                                                           |
| operations    | student_code_prefix, receipt_prefix          | 1–12 characters, uppercase letters, digits, underscore or hyphen; normalized uppercase |

All sections and keys are optional. Only explicitly nullable fields accept null. Do not submit `settings.onboarding` or unsupported metadata; strict validation rejects it. These settings store preferences; they do not themselves send messages, schedule reminders, or implement future student/finance features.

### Partial update and clearing semantics

- Omitted top-level fields stay unchanged.
- Explicit null on a nullable scalar profile field stores SQL null.
- `branding` merges by key. Null on a nullable branding field deletes the key from stored JSON (it is not necessarily returned as null).
- `settings` merges independently within each of `academic`, `communication`, `reminders`, `operations`. Null on nullable nested fields deletes that key. Other settings sections and unknown existing keys are retained.
- Arrays replace the supplied array, not append or merge elements. Booleans set to false and numbers set to zero (where valid) must not be dropped.
- System-managed `settings.onboarding` is preserved. Empty nested objects are accepted by schema but do not reset existing keys. An entirely empty top-level request is rejected.
- Use minimal changed-field payloads. Separate concurrent updates to the same JSON section may race because the server reads existing JSON and merges before writing; serialize related saves and refetch the returned canonical state.

### Example: update profile

```json
{
  "name": "Example Learning Institute",
  "email": "office@example.com",
  "phone": "+919876543210",
  "city": "Pune",
  "state": "Maharashtra",
  "country_code": "IN",
  "timezone": "Asia/Kolkata",
  "currency": "INR"
}
```

### Example: update branding

```json
{
  "branding": {
    "logo_url": "https://example.com/logo.png",
    "primary_color": "#1A73E8",
    "tagline": "Learn with confidence",
    "theme_mode": "system"
  }
}
```

Clear a logo without changing other branding fields:

```json
{ "branding": { "logo_url": null } }
```

### Example: update settings

```json
{
  "settings": {
    "academic": {
      "academic_year_start_month": 6,
      "working_days": ["mon", "tue", "wed", "thu", "fri", "sat"],
      "default_class_duration_minutes": 60
    },
    "communication": {
      "email_enabled": true,
      "sms_enabled": false,
      "whatsapp_enabled": false,
      "sender_name": "Example Institute",
      "reply_to_email": "office@example.com"
    },
    "reminders": {
      "fee_due_reminder_days_before": [7, 3, 0],
      "attendance_absence_alert": true,
      "exam_schedule_reminder_hours_before": 24
    },
    "operations": {
      "date_format": "DD/MM/YYYY",
      "time_format": "12h",
      "student_code_prefix": "STU",
      "receipt_prefix": "REC"
    }
  }
}
```

Response: `200 InstituteResponse` with merged configuration, membership and refreshed workspace state. Examples are illustrative request values, not seeded records or required defaults.

## Errors

Envelope: `{ "error": { "code": "VALIDATION_ERROR", "message": "..." } }`. No guaranteed field-level error map. Handle codes rather than matching message text.

| HTTP | Code                          | Meaning                                                                 |
| ---- | ----------------------------- | ----------------------------------------------------------------------- |
| 400  | VALIDATION_ERROR              | Invalid UUID/body/field, empty patch or database validation failure     |
| 400  | CONFLICTING_INSTITUTE_CONTEXT | Institute header and route disagree                                     |
| 400  | INSTITUTE_CONTEXT_REQUIRED    | Institute context absent                                                |
| 401  | UNAUTHENTICATED               | Authentication required; other token errors follow shared auth contract |
| 403  | CROSS_TENANT_ACCESS_DENIED    | Token scoped to a different institute                                   |
| 403  | INSTITUTE_ACCESS_DENIED       | No active institute membership                                          |
| 403  | PERMISSION_DENIED             | Missing read/update authorization or RLS denial                         |
| 403  | SUBSCRIPTION_REQUIRED         | Subscription/business operation gate denies mutation                    |
| 403  | INSTITUTE_SUSPENDED           | Institute status prevents profile update                                |
| 404  | INSTITUTE_NOT_FOUND           | Missing/inaccessible institute or update returned no row                |
| 409  | SETUP_REQUIRED                | Pending institute must finish initial setup before profile update       |
| 500  | INTERNAL_ERROR                | Unexpected server failure                                               |

Middleware may reject a request before service-level status checks. Use the existing authentication refresh behavior only for applicable 401 errors, not for 403/409.

## Contract notes

- Profile read and update are institute-wide, not scoped to the selected branch.
- Read-only users can view profile data with the documented permission; backend remains the authority for mutations.
- Use the returned full institute to keep cached institute details, switcher metadata and any existing branding context consistent. Do not infer branding defaults from missing JSON fields.
- These APIs do not create another institute, update user account preferences, change subscription plans, manage custom domains, upload images or implement external delivery. Those capabilities are outside this contract.
