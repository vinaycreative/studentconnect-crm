# WEB-CRM-03 — Pages, Sections, Navigation, Header & Footer

Status: Implemented and merged into `features/website`; automated checks pass; authenticated UI/save verification pending

Branch: `feature/web-crm-03-pages-sections-navigation`

Base and merge target: `features/website`

## Goal

Extend the existing `/website/editor` with the backend-supported page, section, navigation, header, and footer controls. Preserve the current WEB-CRM-02 template, branding, appearance, preview sizing, permission gates, revision handling, and Save Draft behavior.

## Contract findings

Source of truth: CRM [`docs/api/websites.md`](../api/websites.md), backend `src/modules/websites/website-configuration.schema.ts`, and `src/modules/websites/website-configuration.routes.ts`.

- Keep using `GET /v1/institutes/:instituteId/website/templates`, `GET /v1/institutes/:instituteId/website/configuration`, and `PUT /v1/institutes/:instituteId/website/configuration`.
- The `modern` registry has seven fixed page types: `home`, `about`, `courses`, `course_details`, `faculty`, `achievements`, and `contact`.
- Per-page section allowlists are defined by the registry. Home supports the ten types currently documented in the backend schema; optional pages have smaller lists.
- Each section has `enabled`, `layout` (`standard`, `split`, `centered`, `cards`, `minimal`), optional `heading` and `description`, and type-specific fields. A type may appear at most once on a page; each page permits up to ten sections.
- Home must remain enabled. The seven page records must be retained and unique.
- Navigation supports at most six unique destinations: `home`, `about`, `courses`, `faculty`, `achievements`, and `contact`. Each item stores a bounded label and `visible`; the backend rejects visible links to disabled pages. `course_details` is not a navigation destination.
- Header layouts are `standard`, `centered`, and `compact`. Supported fields are `show_branding`, `show_enquiry_cta`, `enquiry_cta_label`, `show_public_contact`, and `show_student_portal_link`.
- Footer layouts are `standard`, `columns`, and `minimal`. Supported fields are `institute_description`, `show_quick_links`, `show_contact`, `show_social_links`, `copyright_text`, and `privacy_link_enabled`. There is no footer Student Portal field in the contract; portal visibility is a header setting.
- Public course-detail requests require both Courses and Course Details pages enabled. The CRM will explain this relationship based on the published API behavior without inventing an extra backend validation rule.
- Configuration updates use the existing full-config PUT and `expected_revision`. The backend writes draft configuration only and rejects stale revisions.

## Implementation

1. Extended the template schema and types for the fixed registry page IDs, per-page section allowlists, section layouts, and header/footer layout choices.
2. Added strict schema-v2 validation for pages, discriminated section content, navigation, header, footer, and deferred configuration fields.
3. Extended the editor's single institute-keyed React Hook Form with the complete draft configuration. Every panel writes into that same form and uses the existing expected-revision Save Draft mutation.
4. Added Pages & Sections, Navigation, Header, and Footer tabs while preserving Template, Branding, and Appearance.
5. Pages & Sections supports all fixed pages, Home protection, optional page visibility, retained page configuration, section creation for registry-supported types, section visibility, accessible ordering, supported layouts, and contract-backed section text/CTA/list fields. Existing asset and cross-module references remain intact without upload or profile pickers.
6. Navigation supports fixed page destinations, editable labels/visibility, add/remove within the six-item limit, accessible ordering, and automatic hiding when a page is disabled.
7. Header and Footer expose only backend-supported layouts and settings. The Student Portal toggle is under Header because the backend has no Footer field for it.
8. Extended the local preview with selected page, enabled section order/headings/layouts, current navigation, header and footer settings. It uses placeholders and remains clearly marked as illustrative.
9. Added configuration schema and transform tests. Existing synchronized [`docs/api/websites.md`](../api/websites.md) already describes these exact API contracts, so no duplicate endpoint documentation was added.

## Verification plan

- Test exact supported page/section/layout registry parsing and reject unsupported or duplicate identifiers.
- Test required Home, page/section visibility preservation, section order, and section-specific validation.
- Test navigation caps, destinations, label limits, ordering, and enabled-page consistency.
- Test header/footer fields and layout enums against backend schemas.
- Test a change in each panel preserves WEB-CRM-02 branding/appearance and unrelated config fields, and Save Draft sends the complete config and expected revision.
- Test revision conflict preservation, permission/entitlement gates, and institute-scoped queries.
- Run targeted website tests, the CRM regression suite, focused/full lint where practical, typecheck, production build, and diff check.
- Attempt authenticated local UI/save verification only if a usable CRM login is available; do not publish, alter production data, or reset Supabase.

## Verification status

- Focused website tests: 11/11 passed.
- Full CRM regression: 160/160 passed.
- Focused ESLint for website code and the editor route: passed.
- `npx tsc --noEmit`: passed.
- `npm run build`: passed and includes `/website/editor`.
- `git diff --check`: passed.
- `npm run lint`: reports one existing unrelated error and one warning in `features/fees/components/collect-payment-dialog.tsx:40-41`; the changed website files pass focused lint.
- Local route HTTP check returned 200. No authenticated CRM browser session was available, so page/section editing and saving were not exercised against a live institute, and no backend mutation was performed.

## Explicit exclusions and limitations

- No backend changes, public renderer, publication controls, public profile management, arbitrary page URLs, arbitrary navigation URLs, upload/media picker, new drag-and-drop dependency, contact/SEO editor, or separate panel save flow.
- Existing profile selections and asset IDs remain preserved and are not made editable through unsupported APIs.
- The preview remains illustrative and cannot prove public responsive rendering.
- The backend config API is implemented and covered by contract tests; live save persistence, conflict behavior, and published-snapshot isolation were not exercised in an authenticated browser session.
