# WEB-CRM-08 — Domain Management

Status: Implemented on `feature/web-crm-08-domain-management`, based on synchronized `features/website` at `752ec59`.

## Implementation

- Adds `/website/domains` and a `Domains` navigation item protected by `website.read`.
- Reuses the website overview and its existing slug editor. The default hostname, configured primary hostname, and effective primary hostname are shown separately; effective fallback is never inferred by the CRM.
- Uses the existing institute-scoped website query keys and HTTP client for domain list/detail, connection, verification, primary selection, and disconnection.
- Uses backend domain states (`pending_verification`, `pending_dns`, `provisioning_ssl`, `active`, `error`, `disconnected`) and provider readiness fields for ownership, routing, HTTPS/SSL, last check, error, and cleanup state.
- The connect dialog performs basic hostname-shape validation for immediate feedback. Public suffix, reserved namespace, uniqueness, and one-hostname/root-plus-www limits remain backend authoritative.
- Displays the exact backend-provided DNS instructions, including ownership versus provider verification versus routing, absolute versus zone-relative record names, optional verified flags, and copy actions. It does not fabricate records or hardcode provider targets.
- Pending domain setup remains in the persisted domain list and can be reopened. Check Status calls the authorized backend verify route and refreshes the domain list, detail and overview.
- Only backend-confirmed active domains can be selected as primary. Changes require confirmation and explain canonical/redirect behavior. The default hostname can be selected by sending `domain_id: null`.
- Disconnect requires confirmation and explains public delivery, fallback, preserved content and external DNS. `cleanup_pending` and sanitized provider error codes remain visible; retry uses the same backend-supported DELETE operation.
- Custom-domain controls require `website.manage` and the backend `website.custom_domain` entitlement. Reading uses `website.read`; disconnection is not disabled solely because the entitlement is unavailable. Server authorization remains authoritative.
- Domain operations do not edit website configuration or publish content. SEO canonical hostname presentation links to the existing SEO settings page and uses the current effective hostname returned by the backend.

## Backend contracts

Uses `/institutes/:instituteId/website/domains` and its existing detail, verify, primary, and DELETE routes, with the real CRM `/v1` prefix supplied by the shared HTTP client. The frontend does not call Vercel. The provider integration must be configured server-side for custom-domain operations; the CRM presents the backend's integration-unavailable response as a setup limitation.

The API exposes last-known stored verification state; listing does not reconcile external DNS/provider changes. A hostname being assigned or ownership-verified does not establish routing, SSL, publication, or public website availability. No provider credential or internal project/team identifier is exposed by this UI.

## Verification

- Website tests: `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/v1 npx tsx --test features/websites/*.test.ts` — 34/34 passed.
- Changed-file ESLint, `npx tsc --noEmit`, `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/v1 npm run build -- --webpack`, and `git diff --check` passed. The production route list includes `/website/domains`.
- The local CRM returned HTTP 200 for `http://localhost:3001/website/domains`; no authenticated browser session was available to inspect institute-specific data or exercise controls.
- Full `npm run lint` is blocked by the existing unrelated `react-hooks/set-state-in-effect` error in `features/fees/components/collect-payment-dialog.tsx:40` (plus its line 41 dependency warning). No WEB-CRM-08 file has a lint error or warning.
- No custom domains were registered, disconnected, or verified against live provider credentials. No production DNS or Vercel configuration was touched.
- Live browser, provider, DNS ownership, DNS routing, HTTPS/SSL and public website serving checks remain deployment-dependent and were not claimed as verified.

## Remaining verification

Authenticated route checks and local backend domain mutations require a safe test institute and approved local provider fixtures.
