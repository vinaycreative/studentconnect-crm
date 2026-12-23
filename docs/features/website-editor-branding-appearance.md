# WEB-CRM-02 — Website Editor, Branding & Appearance

Status: Implemented and merged into `features/website`; automated verification passed; authenticated save E2E pending

Branch: `feature/web-crm-02-website-editor`

## 1. Goal

Provide an API-backed editor for the initialized institute website's registered template, display name, colors, and supported font combination. Save these edits as draft configuration without changing the published snapshot.

## 2. User flow

```text
Website overview
  → Customize website
  → /website/editor loads overview, template registry, and draft configuration
  → edit display name and appearance, inspect lightweight desktop/mobile preview
  → Save draft with expected revision
```

## 3. Scope

- `/website/editor`, gated by `website.read`; saving requires `website.manage`, active institute, eligible subscription, and `website.enabled` as enforced by the API.
- Template panel displays the actual registry selection. The current registry returns one template, `modern`.
- Branding panel edits `branding.display_name`, displays existing logo/favicon references or fallback states, and preserves asset references. No picker/upload exists until WEB-CRM-06.
- Appearance panel edits six-digit hex primary/secondary colors and fonts returned by the template registry.
- Desktop/mobile lightweight appearance preview reflects local edits but does not render the public site or claim responsive verification.
- Save sends the complete normalized config, preserving every unedited API field and including the current expected revision.
- Dirty state is protected on in-app links, the editor back action, and browser unload. Revision conflicts preserve local edits and offer an explicit reload after confirmation.

Out of scope: page/section/navigation/header/footer editing, media upload, custom domains, SEO, public rendering, authenticated preview, publish/unpublish, autosave, history, custom CSS/JS, and backend changes.

## 4. API contracts

Source: [`docs/api/websites.md`](../api/websites.md), WEB-BE-02.

- `GET /v1/institutes/:instituteId/website` provides configured state, status, permitted actions, and entitlement state.
- `GET /v1/institutes/:instituteId/website/templates` provides the `modern` template, its description, registered font/appearance values, and template metadata.
- `GET /v1/institutes/:instituteId/website/configuration` provides full schema v2 draft configuration and revision. Backend normalization does not write or increment revision.
- `PUT /v1/institutes/:instituteId/website/configuration` requires `expected_revision` and the full configuration. It writes draft configuration only; stale revisions return `409 WEBSITE_DRAFT_REVISION_CONFLICT`.

All requests reuse the WEB-CRM-01 API module and `lib/http.ts`, pass explicit institute context, and use institute-scoped query keys.

## 5. Architecture

Reuse `features/websites/api.ts`, website query keys, TanStack Query hooks, centralized authorization, `useInstitute`, React Hook Form/Zod, shadcn primitives, and Sonner. The editor keeps its form local to the institute-keyed route and never puts configuration in a global store.

## 6. Files

- `app/(crm)/website/editor/page.tsx`
- `config/navigation.ts`
- `features/websites/api.ts`, `editor-schema.ts`, `types.ts`, `keys.ts`
- `features/websites/hooks/use-website-queries.ts`, `use-website-mutations.ts`
- `features/websites/components/website-editor-view.tsx`
- `features/websites/websites.test.ts`

## 7. Verification

- Contract tests: exact template/configuration/save API paths and institute header; template/schema constraints; expected revision; preservation of pages, navigation, header, testimonials, footer, contact, lead generation, privacy, SEO, logo and favicon references; revision conflict guidance.
- `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/v1 npx tsx --test features/websites/websites.test.ts` — 10/10 tests passed.
- Full CRM regression command (`NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/v1 npx tsx --test $(find features -name '*.test.ts' -print | sort) proxy.test.ts`) — 159/159 tests passed.
- Focused ESLint for the website routes, navigation, and `features/websites` — passed.
- `npx tsc --noEmit` — passed.
- `npm run build` — passed; `/website/editor` is included in the route output.
- `git diff --check` — passed.
- Browser route check reached the CRM login redirect for `/website/editor`, confirming route registration and the unauthenticated gate. It did not exercise the authenticated editor or save flow.
- No authenticated save E2E was run because the available browser session has no CRM login. No website data was changed, no publication was attempted, and local Supabase was not reset.

## 8. Known limitations

- The registry currently contains one production template (`modern`), so there is no alternative template to select.
- WEB-CRM-06 does not yet provide an asset picker or authenticated logo/favicon preview URLs. Existing IDs are preserved and displayed as references; no fake upload action is shown.
- The preview is a local appearance sketch using available system fonts and illustrative placeholders. It is not the public renderer and does not validate live responsive output.
- An agent-controlled authenticated local browser session is not available; any E2E claim must be based on an actual authenticated run.
