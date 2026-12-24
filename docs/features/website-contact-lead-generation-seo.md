# WEB-CRM-07 — Contact, Lead Generation & SEO Settings

Status: Implemented on `feature/web-crm-07-contact-lead-generation-seo`, based on `features/website` at `f27dce7`. Changes remain uncommitted and unpushed pending user review.

## Source contracts

- Website contact, lead generation, privacy, global SEO and fixed-page SEO are properties of the complete schema-v2 `institute_websites.draft_config`, saved through the existing expected-revision configuration API. There are no dedicated contact, lead-generation or SEO management endpoints.
- Course SEO (`title`, `description`, `social_image_asset_id`) is part of the existing full course profile upsert and increments the same website draft revision.
- The public enquiry route accepts a required student name and affirmative contact/privacy consent. Phone and email are optional in the actual request schema. Course slug and branch reference are optional public identifiers; CRM settings do not define another enquiry form builder.
- CRM enquiry list/detail responses expose nullable allowlisted website attribution: hostname, landing path, referrer and UTM fields. They do not expose consent timestamps or the privacy-policy reference.
- Website metadata and sitemap data are public API contracts for a future public website. This CRM task does not render public metadata, XML sitemap or robots.txt.

## Scope and behavior

- Add `/website/settings` with Contact, Lead Generation and SEO tabs backed by the same full draft configuration and revision-aware Save Draft behavior as Website Editor. Save conflicts preserve local values and require an explicit reload; saved changes do not publish.
- Contact includes public contact values, safe HTTP(S) social links, supported WhatsApp values, header enquiry CTA visibility/label, and existing mobile-call/email/floating-WhatsApp toggles.
- Lead Generation includes form enablement, the supported success message, actual required consent and privacy behavior, and plain-text privacy policy sections. Required consent controls are informational and cannot be disabled.
- SEO includes global title/description, social image through WEB-CRM-06, indexing preference, Google verification token, fixed page overrides and illustrative metadata/canonical preview using the effective hostname.
- Existing course profile editing gains a compact course SEO editor using the existing full profile payload and shared media picker.
- Existing CRM enquiry filtering and lifecycle remain unchanged. Website enquiry detail shows only non-empty persisted attribution fields and notes that consent timestamps and policy reference are unavailable in the response.
- Website settings use existing `website.read`/`website.manage` and entitlement checks. Social image selection remains gated by `website.content.read` and the WEB-CRM-06 asset mutation permissions; enquiry attribution stays inside the existing enquiry permission boundary.
- Saving changes draft configuration only. It does not publish, submit a test enquiry, send messages, or alter operational institute/course data.

## Acceptance and verification

- [x] Website Settings route/navigation and initialization, loading, errors, read-only and entitlement states work.
- [x] Contact, WhatsApp, social, lead form, success message, CTA and privacy settings validate against actual configuration schema.
- [x] Required visitor name and affirmative consent/privacy acknowledgement are accurately described; mandatory consent cannot be disabled.
- [x] Global/page SEO, social image, indexing, verification token, preview and canonical hostname use supported schema and existing effective-domain data.
- [x] Course SEO uses the current course profile API and preserves all other fields.
- [x] Website enquiry attribution is typed and safely displayed in existing enquiry details; unavailable consent metadata is not fabricated.
- [x] Complete draft configuration is preserved and saved with the current expected revision; conflicts preserve local edits.
- [x] Focused tests, relevant regression tests, changed-file lint, typecheck, production build, route check and diff review pass.
- [ ] Authenticated CRM/backend workflows are recorded only if actually run against safe local data.

## Known contract boundaries

Phone and email are optional in the public enquiry request schema despite appearing as logical form fields in the task prompt. Contact consent and privacy acknowledgement must each be explicitly true. CRM enquiry responses omit consent timestamps and privacy-policy reference. Canonical URLs, resolved public metadata, sitemap inventory and robots rendering belong to the future public website frontend; the CRM shows only an illustrative preview and guidance.

## Verification record

- Website and enquiry regression contracts: 35/35 passed, including navigation, contact/SEO schema, canonical/WhatsApp preview helpers and website attribution.
- Changed-file ESLint, `npx tsc --noEmit`, `npm run build -- --webpack`, and `git diff --check` passed. `/website/settings` returned HTTP 200.
- Full `npm run lint` reports the known unrelated `react-hooks/set-state-in-effect` error and dependency warning in `features/fees/components/collect-payment-dialog.tsx:40–41`.
- No authenticated website configuration/course profile mutation or public enquiry submission was performed. No website was published and no operational institute/course data was changed.
- No backend or dependency changes were made. CRM route verification did not exercise a signed-in settings workflow.
