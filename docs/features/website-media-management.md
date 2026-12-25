# WEB-CRM-06 — Website Media Management

Status: Implemented on `feature/web-crm-06-website-media-management`, based on `features/website` at `1a5bd1c`. Changes remain uncommitted and unpushed pending user review.

## Goal and scope

Add one reusable website media picker and image field to the existing Website Editor and public content forms. The picker will discover eligible website-owned images, upload new supported image bytes through the CRM API, request short-lived authenticated previews, edit asset metadata, and expose remove/revoke actions according to actual backend contracts.

Consumer fields are logo, favicon, hero and About section images, course covers, faculty photos and branch covers. Asset IDs stay in the existing draft configuration/profile save flow. A picker selection does not save or publish the consumer form. Student achievement and testimonial photo delivery remains restricted because the public API does not return those photos.

## Backend contracts

Source: [`docs/api/website-media.md`](../api/website-media.md).

- GET `/v1/institutes/:instituteId/website/assets?asset_type=&status=&limit=&offset=` returns the active website's asset metadata and reference flags. No filename search endpoint exists, and existing asset dimensions are not in the list projection.
- POST `/v1/institutes/:instituteId/website/assets` accepts raw image bytes (`application/octet-stream`) and `x-file-name`, `x-file-mime-type`, `x-website-asset-type`, and `x-website-alt-text` headers. Supported types are JPEG, PNG and WebP; max input is 10 MiB, maximum axis 8192 pixels, and maximum decoded pixels 40 megapixels. Favicon files must be square and 16–512 pixels. The server re-encodes images within 4096 pixels and 10 MiB output limits.
- GET `/assets/:assetId/preview` returns an authenticated signed URL valid for 60 seconds. Preview data becomes stale after 25 seconds; a failed/expired image offers a fresh authorized preview request. Draft UI does not use public delivery.
- PATCH `/assets/:assetId` edits asset-level `alt_text` (max 300 characters) and/or classification. Metadata updates serialize with configuration saves and increment draft revision when changed. Classification changes are rejected while referenced; published alt text is locked.
- DELETE `/assets/:assetId?mode=remove` removes an unreferenced asset from use by marking it revoked; backend rejects referenced assets. `mode=revoke` is the immediate safety operation, allowed while referenced and without an active subscription; a short-lived preview URL may remain usable until it expires. Neither mode deletes underlying file/storage objects.

## Architecture and behavior

- Reuse `lib/http.ts`, institute-scoped TanStack Query keys, website hooks, existing dialogs, toasts, and the full configuration/profile save flows.
- Asset type compatibility follows backend reference use: logo accepts `logo|marketing`; favicon `favicon`; hero `hero|marketing`; section image `section_image|marketing`; course cover `course_cover|marketing`; faculty photo `faculty_photo|marketing`; branch cover `branch_cover|marketing`; social share `social_share|marketing`. The picker lists only assets accepted by its consumer and filters to available status.
- The common picker has Existing images and Upload new views, pagination, compatible type filters, selected state, upload validation and retry, upload progress, and explicit confirm/cancel. Upload creates a reusable asset but does not modify the consumer field until selection is confirmed.
- The image field owns only a nullable asset ID. Alt text belongs to the reusable asset, not the individual reference, so picker metadata edits are labeled as affecting every usage and refresh revision-aware state.
- Remove reference only changes the current editor/form value. Asset remove and immediate revocation are separate confirmed actions. Revocation warns that all current uses may be affected and invalidates lists, preview caches, configuration, profile data and overview. Shared metadata changes refresh a clean editor or mark a dirty editor as revision-conflicted until the user reloads.
- Faculty photo selection does not grant consent. The existing faculty consent action remains separate. No student achievement/testimonial photo workaround is added.
- Institute changes unmount picker state and isolate all list/preview/mutation keys. Local object URLs are revoked on replace, close, and unmount.

## Acceptance and verification

- [x] API schemas and tests cover listing, metadata, upload headers/raw bytes, preview, remove, and revoke paths.
- [x] Shared picker supports compatible existing assets and valid upload, with client validation matching backend limits and backend errors remaining authoritative.
- [x] Shared field supports preview, replace, remove-reference, alt-text presentation, and read-only state.
- [x] Branding, hero/About, course, faculty, and branch consumers use the shared field without changing unrelated fields.
- [x] Preview uses authenticated draft asset URLs and accurate placeholders; photo restrictions remain enforced.
- [x] Asset removal/revocation refreshes affected data and cannot select revoked assets.
- [x] Focused tests, changed-file lint, typecheck, production build, route check, and diff review pass.
- [ ] Authenticated local upload/preview/edit/remove/revoke flows are recorded only if actually run with safe local test data.

## Known backend limits

No list search or existing-asset dimensions are returned, so the UI uses type filters and pagination and omits those unavailable metadata values. Public testimonial and student achievement photos remain unavailable. Asset-level alt text is shared across references. Asset removal does not delete stored bytes.

## Verification record

- Website and achievement contract suites: 30/30 passed, including WEB-CRM-06 media API/schema tests.
- Changed-file ESLint and `npx tsc --noEmit` passed. `npm run build -- --webpack` passed and generated `/website`, `/website/content`, and `/website/editor`.
- The local `/website/editor` route followed its auth redirect and returned HTTP 200. No authenticated upload, metadata mutation, removal, revocation, or publication was performed.
- No backend or dependency changes were needed. UI behavior involving authenticated media still needs a signed-in browser check.
