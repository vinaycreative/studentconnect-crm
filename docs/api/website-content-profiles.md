# WEB-BE-03 — Public Content Profiles API

## Scope and access

Website profile APIs manage public-facing marketing data attached to existing operational courses, professors and branches. They do not create or update those operational records. Routes are relative to `/v1/institutes/:instituteId/website` and require institute authentication and context. IDs are UUIDs.

| Operation | Permission | Subscription / entitlement |
| --- | --- | --- |
| List or get course, faculty or branch profiles | `website.content.read` | No active subscription or website entitlement required for reads |
| Upsert course, faculty or branch profile | `website.content.manage` | Active subscription and `website.enabled` |
| Confirm faculty consent through faculty PUT | Above plus `website.consent.manage` | Active subscription and `website.enabled` |
| Withdraw faculty consent | `website.consent.manage` | No subscription or website entitlement required |
| Remove a course, faculty or branch website profile | `website.content.manage` | Active subscription and `website.enabled` |

Owners pass permission checks through the backend authorization rules. Permissions do not replace subscription, entitlement, institute-status, record-eligibility, asset-ownership or consent checks. Public visibility still requires the operational record to be active; faculty also requires current consent.

## Endpoint index

| Method | Path | Success | Result |
| --- | --- | --- | --- |
| GET | `/courses?search=&limit=&offset=` | 200 | Course list with profile/configuration/eligibility |
| GET | `/courses/:courseId` | 200 | Course and optional website profile |
| PUT | `/courses/:courseId` | 200 | Upserted course marketing profile |
| DELETE | `/courses/:courseId?expected_revision=N` | 200 | Removed website profile |
| GET | `/faculty?search=&limit=&offset=` | 200 | Faculty list with profile/configuration/eligibility |
| GET | `/faculty/:professorId` | 200 | Professor and optional website profile |
| PUT | `/faculty/:professorId` | 200 | Upserted faculty profile |
| DELETE | `/faculty/:professorId/consent` | 200 | Consent withdrawal result |
| DELETE | `/faculty/:professorId?expected_revision=N` | 200 | Removed website profile |
| GET | `/branches?search=&limit=&offset=` | 200 | Branch list with profile/configuration/eligibility |
| GET | `/branches/:branchId` | 200 | Branch and optional website profile |
| PUT | `/branches/:branchId` | 200 | Upserted branch profile |
| DELETE | `/branches/:branchId?expected_revision=N` | 200 | Removed website profile |

All list routes accept optional trimmed `search` (maximum 120 characters), `limit` (coerced integer 1–100, default 50), and `offset` (coerced nonnegative integer, default 0). Results include `{ pagination: { limit, offset, total } }`; `total` is the operational record count matching the list query. Course search matches course name, faculty search matches professor code, and branch search matches branch name. Rows are ordered newest first. List responses include inactive operational records with `eligible: false`; they cannot be made visible.

## Response shapes

A course list item has `{ course, available_branch_ids, configured, profile, eligible }`. The operational `course` allowlist contains `id`, `name`, `description`, `duration_value`, `duration_unit`, `status`, and `branch_availability_type`. Detail has the same fields inside `{ data: { course, available_branch_ids, configured, profile, eligible } }`.

A faculty list item has `{ professor, configured, profile, eligible }`. The operational `professor` allowlist contains `id`, `professor_code`, `status`, `qualifications`, and `teaching_experience_months`. A branch list item has `{ branch, configured, profile, eligible }`; branch identity/address fields are `id`, `code`, `name`, `address`, `city`, `state`, `postal_code`, and `status`. Detail responses use the same wrapper for one record. Lists wrap items in `{ data: { courses|faculty|branches: [...] }, pagination }`.

Website profile rows include their own `id`, `institute_id`, `website_id`, operational foreign key, profile fields, `created_at`, and `updated_at`. Faculty rows also contain server-managed consent timestamps/actor. Never write consent metadata directly or treat it as a frontend-settable field. Course responses never expose operational `base_fee`; use the marketing `display_price` only.

## Course profile

`PUT /courses/:courseId` is a strict full-profile upsert; all fields below are required except `slug` and `seo.social_image_asset_id`.

```json
{
  "slug": "algebra-foundations",
  "short_description": "Build strong algebra skills.",
  "description": "A structured algebra course.",
  "eligibility": "Open to enrolled learners.",
  "highlights": [{ "title": "Small groups", "description": "Guided instruction." }],
  "cover_asset_id": null,
  "price_display_mode": "hidden",
  "display_price": null,
  "seo": { "title": null, "description": null, "social_image_asset_id": null },
  "is_visible": false,
  "display_order": 0
}
```

| Field | Validation |
| --- | --- |
| `slug` | Optional; lowercase slug, 3–100 characters, alphanumeric segments separated by single hyphens; reserved page/system slugs rejected. If omitted, generated from course name. |
| `short_description` | Required trimmed string, max 280 characters |
| `description` | Required trimmed string, max 5000 characters |
| `eligibility` | Required trimmed string, max 2000 characters |
| `highlights` | Required array, max 20 strict `{ title, description }` objects; title 1–120 chars, description max 500 |
| `cover_asset_id` | Required UUID or null; must be an eligible owned course-cover asset when non-null |
| `price_display_mode` | `hidden`, `starting_from`, or `fixed` |
| `display_price` | Required number, finite, nonnegative, at most 2 decimal places, or null; hidden requires null, other modes require a value |
| `seo` | Required strict object; title optional/null max 180, description optional/null max 320, social image optional UUID/null |
| `is_visible` | Required boolean; inactive/archived course cannot be visible |
| `display_order` | Required nonnegative integer, max 100000 |

A non-null SEO social image must be an eligible same-website asset classified for social sharing/marketing. PUT returns `{ data: WebsiteCourseProfile }`. Duplicate slug or identity returns a conflict. The course profile is upserted against the existing operational course; its operational fee is never changed.

## Faculty profile and consent

`PUT /faculty/:professorId` is a strict full-profile upsert. Required body fields are `display_name`, `designation`, `qualification`, `experience_years`, `specializations`, `biography`, `photo_asset_id`, `is_visible`, and `display_order`. `consent_action` is optional and only accepts `"confirm"`.

- `display_name`: trimmed, 1–180 characters. `designation`: trimmed, max 180. `qualification`: trimmed, max 1000. `biography`: trimmed, max 5000.
- `experience_years`: nonnegative integer up to 80 or null. `specializations`: array of 1–100 character trimmed strings, max 20.
- `photo_asset_id`: UUID or null, and any asset must be eligible for faculty-photo use. `is_visible` is boolean; `display_order` is a nonnegative integer up to 100000.
- Visibility requires an active professor and existing current consent. `consent_action: "confirm"` records actor/time on the server and requires `website.consent.manage`; never send consent actor or timestamp fields.

Consent confirmation applies to the current profile content. Changing profile content invalidates consent and hides the profile until approval is confirmed again. `DELETE /faculty/:professorId/consent` withdraws consent, immediately hides the profile and is allowed without subscription gating. It has no request body. Consent withdrawal is not the same as deleting the website profile.

## Branch profile

`PUT /branches/:branchId` is a strict full-profile upsert. Required fields: `description` (trimmed, max 5000), `public_phone`, `public_email`, `whatsapp_number`, `opening_hours`, `maps_url`, `cover_asset_id`, `is_visible`, and `display_order`.

- Phone fields accept null or a trimmed string matching an optional `+`, a leading digit, then digits/spaces/parentheses/hyphens (6–40 characters excluding the optional `+`). Email accepts a valid email or null.
- `opening_hours` is an object keyed by weekday. Each value is strict `{ closed, open, close }`; times use 24-hour `HH:mm`. Closed days require null times. Open days require both times and `open < close`.
- `maps_url` accepts HTTP(S) URL or null. `cover_asset_id` accepts UUID or null and must reference an eligible owned branch-cover asset when provided.
- `is_visible` is boolean; inactive/archived branches cannot be visible. `display_order` is a nonnegative integer up to 100000.

## Removing a website profile

DELETE on a course, faculty or branch profile requires positive integer `expected_revision`. It removes only the website profile, never the operational record. If website draft sections still reference it, the request returns `409 PROFILE_REFERENCED_BY_DRAFT`; remove the draft reference first. Successful removal increments website draft revision. Faculty profile removal preserves consent history; use the separate consent withdrawal route to withdraw approval.

## Errors and related contracts

Errors use the common `{ "error": { "code": "...", "message": "..." } }` envelope. Relevant responses include `400 VALIDATION_ERROR` / resource profile invalid, `403 PERMISSION_DENIED`, `403 SUBSCRIPTION_REQUIRED`, `403 ENTITLEMENT_DISABLED`, `404 WEBSITE_NOT_CONFIGURED`, resource-specific `*_NOT_FOUND`, `409 WEBSITE_DRAFT_REVISION_CONFLICT`, `409 PROFILE_REFERENCED_BY_DRAFT`, profile/reference conflicts, and `409 *_NOT_ELIGIBLE` / `409 FACULTY_CONSENT_REQUIRED`. UUID, foreign-resource and asset failures are checked by the backend; preserve the returned status/code.

- [`website-media.md`](website-media.md): upload and asset reference rules.
- [`websites.md`](websites.md): configuration, draft revision, publication, preview and revocation behavior.
- [`public-websites.md`](public-websites.md): public projections and current consent/availability checks.
- [`courses.md`](courses.md), [`professors.md`](professors.md), [`branches.md`](branches.md): operational records remain managed through their existing CRM APIs.
