# WEB-CRM-05 — Achievements, Testimonials & Marketing Content

## Delivery

WEB-CRM-05 extends the existing `/website/content` workspace with Achievements and Testimonials tabs on `feature/web-crm-05-achievements-testimonials-marketing`, based on CRM aggregation branch `features/website`.

## Achievements

- Website selections use `GET /v1/institutes/:instituteId/website/achievements/eligible` and the existing revision-checked website configuration save. The endpoint returns only eligible records and does not return student names, identifiers, or photos.
- The workspace shows source, category, verification and approval states and adds/removes eligible IDs from existing achievement sections. It does not edit academic results or approve/publish an achievement by selection.
- The external record form reuses `POST /student-achievements/external`; the verification action reuses `POST /student-achievements/:achievementId/verify`. It creates institute-level records without a student association. Verification is explicitly confirmed and does not imply approval, consent or website eligibility.
- Student-linked consent confirmation, withdrawal and publication approval remain in the existing Academic Achievements workflow. A link opens `/achievements`; the Website workspace does not copy these sensitive controls.
- The Website workspace supports immediate safety revocation with a reason through the existing website revocation endpoint. No student photo upload or display path is offered.

## Testimonials

- List and mutations reuse `GET`, `POST`, `PATCH` and `DELETE /website/testimonials` with the backend draft revision.
- New testimonials start hidden. Consent confirmation is a separate server-recorded action. Editing consented content requires reconfirmation; withdrawal requires a reason and immediately hides the item. Removal and emergency revocation remain distinct actions.
- Visibility and display order are editable. Existing photo asset references are preserved, but no upload control or photo preview is provided because public delivery does not expose testimonial photos.

## Marketing and editor preview

The existing Website Editor already owns supported institute highlights, About/vision/mission/teaching approach/facilities, Why Choose Us and admission section configuration. WEB-CRM-05 reuses these fields without adding parallel panels or storage. The draft preview now renders those configured values and shows only testimonials that are visible and have current consent. Achievement references are counted without presenting sensitive or unavailable details. The preview remains illustrative and does not represent the public renderer.

Configuration changes use the existing full-configuration save with expected revision. Testimonials use the dedicated backend revision-aware resource operations. Published snapshots are not changed by ordinary draft edits.

## Permissions and known limits

- Website content read/manage and academic achievements read/manage permissions and the `academic.enabled` entitlement gate the relevant actions. Consent and emergency revocation controls use their dedicated permissions.
- Achievement consent and publication approval are intentionally linked to the existing Academic Achievements workflow.
- The eligible website endpoint omits student display names. The CRM displays only the fields it returns, rather than joining private identity data.
- Public achievement and testimonial photos are unavailable. Website media management is deferred to WEB-CRM-06, without a student-photo workaround.

## Verification

`features/websites/marketing-api.test.ts` and `marketing-schema.test.ts` cover endpoint paths, expected revisions, the withdrawal request body, eligible achievement response filtering, testimonial payload validation, and server-managed consent response parsing. UI and live mutation workflows still require an authenticated CRM session with safe local test records; no real customer website is published by this task.
