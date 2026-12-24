# WEB-CRM-04 — Public Course, Faculty & Branch Management

Status: Implemented; focused tests, focused lint, typecheck, production build and local route check pass. Full lint is blocked by an existing fee dialog rule violation. Authenticated live mutations were not performed.

Branch: `feature/web-crm-04-public-content-management`
Base and merge target: `features/website`

## Scope

Adds `/website/content` with Courses, Faculty and Branches tabs. Each list uses the backend's combined operational record and website profile response, server-side search, eligibility, configuration state and draft visibility. Operational data is read-only. The website overview links to this workspace. Access follows `website.content.read`; ordinary profile saves/removal require `website.content.manage`; consent actions and emergency revocation use their specific permissions.

Course profiles edit only marketing copy, slug, highlights, marketing price, optional asset reference, visibility and display order. Operational fees and course-to-branch relationships are not writable here. Faculty profile saves use the approved public fields; explicit consent confirmation is included only after an operator activates the consent action. Withdrawal is a separate, confirmed request. Branch profiles use public-only contact fields, URL and opening-hours JSON. Profile removal sends the current website draft revision and never calls operational deletion. Revocation is a separate immediate action and requires a reason.

Homepage Featured Courses, Faculty Showcase and Branches selection controls update only the corresponding existing section reference arrays through the full revision-checked WEB-CRM-03 configuration save. They do not enable a disabled section or publish the draft.

## API contracts

Source: [`docs/api/website-content-profiles.md`](../api/website-content-profiles.md) and [`docs/api/websites.md`](../api/websites.md).

- GET `/v1/institutes/:instituteId/website/courses|faculty|branches?search=&limit=&offset=` returns paginated operational records and nullable profiles.
- PUT on each resource profile route strictly validates the full website-only profile body.
- DELETE profile routes include `expected_revision`; faculty consent withdrawal has a separate DELETE route.
- POST `/v1/institutes/:instituteId/website/revocations` uses supported profile target type, profile ID and reason.
- Featured section selections use the existing full configuration PUT with `expected_revision`.

All calls reuse `lib/http.ts`, explicit institute context and institute-scoped React Query keys. Query invalidation refreshes profile lists and website configuration/overview state. No backend endpoint, database schema or dependency was added.

## Boundaries and limitations

- Asset selection is not available in this workspace; existing asset IDs are preserved and can be entered only through the supported reference fields. WEB-CRM-06 owns the media library.
- The interface provides compact JSON input for course highlights and branch opening hours, with Zod contract validation before requests.
- Consent confirmation through faculty PUT is supported by the backend contract. Confirming after an edit that invalidates consent remains an explicit operator choice.
- Authenticated local API writes were not run; no customer content, consent or published site was changed.
