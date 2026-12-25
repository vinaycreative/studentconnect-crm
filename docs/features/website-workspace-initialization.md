# WEB-CRM-01 — Website Workspace, Initialization & Overview

## Scope

This CRM feature adds `/website`, a permission-gated overview and explicit website initialization/slug management. It uses the shared CRM HTTP client, institute-scoped React Query cache, authorization hooks and existing CRM UI primitives. It does not render or edit the website, configure domains, or publish content.

## Backend contracts

Website API contracts are in the WEB-CRM-00 documentation included by the `features/website` branch:

- `GET /institutes/:instituteId/website` — overview, lifecycle status, effective availability, entitlement state and permitted actions.
- `POST /institutes/:instituteId/website/initialize` — explicit initialization with optional slug; this UI supplies the chosen slug.
- `GET /institutes/:instituteId/website/slug-availability?slug=...` — server validation and availability; reserved platform names are not duplicated in the client.
- `PATCH /institutes/:instituteId/website/slug` — updates the slug before first publication.
- `GET /institutes/:instituteId/website/domains` — read-only effective hostname and custom-domain summary for overview/link display.

The website API client validates envelopes and response fields with Zod. All requests use `lib/http.ts` and pass expected institute context. `website.read` protects the overview route; initialization and slug updates also require `website.manage`, active subscription eligibility and `website.enabled`. The backend `permitted_actions` response and API errors remain authoritative.

## Behavior

- `/website` is shown in the sidebar only for members with `website.read`; the shared route guard applies the same permission on direct navigation.
- A successful `configured: false` overview response renders the empty state. Authorization, network, parsing and server errors remain error states and never become the empty state.
- Initialization occurs only after an authorized user opens the form and submits a slug.
- The not-configured state uses an illustrated welcome panel and explains that the default website needs no separate hosting setup. The initialization dialog identifies the current institute, shows the default `studentconnect.com` suffix, availability feedback and the first-publication address lock.
- The configured overview presents website status, last publication, custom-domain connection state and a four-step setup checklist. Later-task actions remain unavailable until their owning flows are implemented.
- Slug availability is debounced; malformed values do not trigger requests. Query keys include institute and slug, and a result is shown only for the currently debounced slug. Reserved-name checks stay on the backend.
- Initialization and slug mutation invalidate institute-scoped website queries. Requests carry the initiating institute ID; a context switch rejects stale mutations and isolates cached data.
- Website lifecycle (`draft`, `published`, `unpublished`) is shown separately from effective public availability and the backend-provided reason.
- The default and effective hostnames come from backend responses. A public-address link appears only when both website and domain responses report availability. No claim is made that the public Next.js application is deployed.
- The default address is editable only before `first_published_at`; the backend still enforces the lock.
- Entitlement loss keeps existing website information visible when `website.read` remains available. No separate paid/trial model is introduced.

## Verification

Focused tests cover slug normalization and server-owned reserved names, stale slug feedback, institute-scoped query keys, route permission metadata, unconfigured response parsing, exact API routes/context/payloads, API error separation, availability reason copy and slug-conflict mapping.

- `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/v1 npx tsx --test features/websites/websites.test.ts`: 7/7 pass.
- Full feature and proxy suite: 156/156 pass.
- `npx tsc --noEmit`: pass; `npm run build`: pass and includes `/website`.
- Focused ESLint on changed TypeScript/TSX files: pass. Full `npm run lint` still reports the existing unrelated `features/fees/components/collect-payment-dialog.tsx:40` `react-hooks/set-state-in-effect` error.
- Local app/backend health endpoints return HTTP 200. The user confirmed the authenticated local page loads its API-backed website data and supplied the three-state UI reference used for the final layout refinement. An agent-controlled authenticated browser session was unavailable, so no independent authenticated E2E was run.
- No database changes or reset.

## Limitations

- The overview API does not return website template or display name; the CRM shows the active institute name and omits unsupported template data.
- Public availability is backend eligibility, not proof of hosting deployment. Public website implementation is a later phase.
- Page editing, content, media, custom-domain operations, SEO, preview and publication are later WEB-CRM tasks.
