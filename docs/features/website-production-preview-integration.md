# WEB-CRM-11 — Production Website Preview Integration

Status: CRM integration implemented; authenticated iframe verification blocked by stale local backend and website frame policy.

Branch: `feature/web-crm-11-production-preview` (based on `features/website`)

## Contract

- CRM requests `POST /v1/institutes/:instituteId/website/preview-sessions` through the shared institute-aware HTTP client with `{ expected_revision }`.
- Backend returns the authenticated CRM member's `session_id`, a single-use ticket, 120-second ticket lifetime, and `preview_origin`. CRM accepts the origin only if it exactly matches `NEXT_PUBLIC_WEBSITE_PREVIEW_ORIGIN` for the running environment. The session ID is a locator, not a credential.
- CRM creates the short-lived launch URL at `/preview/launch?ticket=...` and assigns it to the existing editor preview iframe. The website server exchanges the ticket, owns the HttpOnly preview cookie, and redirects to a clean `/preview` URL. CRM never receives the restricted preview credential or sends CRM tokens to the website.
- The old `GET /v1/institutes/:instituteId/website/preview` remains the publication preflight source. It is no longer used to paint the saved preview.

## Editor behavior

- Existing editor panels, local unsaved configuration sketch, save-before-preview workflow, draft revision checks, publication preflight, publish/unpublish operations and permissions remain in place.
- Preview launch is single-flight, reports ticket/origin/backend errors, and uses the backend-confirmed saved revision. A stale revision remains a conflict and leaves editor values intact.
- The production renderer stays mounted while switching desktop/mobile viewport sizes, preserving in-frame navigation and the active session. Re-launch requests a new ticket for the current saved revision. An institute switch unmounts the keyed editor and removes the old iframe.
- Ticket URL exists only in transient iframe state for the website's immediate single-use exchange. It is not written to persistent storage or application logs. CRM does not implement cross-frame messaging.
- Preview authorization lasts up to 10 minutes. Website handles session expiry/revocation in-frame; CRM offers relaunch. CRM keeps `session_id` only in transient component memory and calls the existing authenticated revoke route on close, relaunch and institute-editor unmount. Backend continues to enforce bearer, institute, member and permission checks; a session ID alone cannot revoke a session.

## Configuration and browser boundary

Set `NEXT_PUBLIC_WEBSITE_PREVIEW_ORIGIN` to the exact origin returned by the backend. Local example: `http://localhost:3002`; deployed origins must be HTTPS. The website deployment separately builds with the exact CRM origin in `CRM_PREVIEW_ALLOWED_ORIGINS`. CRM does not weaken CSP or CORS and uses `referrerPolicy="no-referrer"` on the iframe.

Modern cross-site iframe support depends on the website's `SameSite=None; Partitioned; Secure` cookie and browser policy. Browser third-party-cookie restrictions may still block embedded sessions. Website provides a top-level launch fallback; CRM does not pass CRM credentials as a fallback.

## Verification

- Ticket API contract test confirms POST path, expected revision, institute scope and exact configured origin; a mismatched backend origin is rejected.
- `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/v1 NEXT_PUBLIC_WEBSITE_PREVIEW_ORIGIN=http://localhost:3002 npx tsx --test features/websites/*.test.ts`: 38/38 passed.
- Changed-file ESLint and `npx tsc --noEmit`: passed.
- `NEXT_PUBLIC_WEBSITE_PREVIEW_ORIGIN=http://localhost:3002 npm run build -- --webpack`: passed.
- `npm run lint`: blocked by the existing unrelated `features/fees/components/collect-payment-dialog.tsx` `react-hooks/set-state-in-effect` error and a missing dependency warning. No fees files were changed.
- Isolated local browser session opened `http://localhost:3001/website/editor` and reached the sign-in screen; no authorized user/institute session was available, so no ticket was issued or authenticated UI result claimed.
- Authenticated ticket issuance and browser rendering are not verified: local backend `http://localhost:4000` currently returns generic `NOT_FOUND` for the WEB-BE-13 issuance route, while the backend source/docs contain WEB-BE-13. Local website `http://localhost:3002/preview` returns `Content-Security-Policy: frame-ancestors 'none'`, so it rejects the CRM at `http://localhost:3001` until rebuilt with `CRM_PREVIEW_ALLOWED_ORIGINS=http://localhost:3001`.
- Two-institute isolation, asset revocation, preview expiry/revocation, visual parity and publication regression in an authenticated browser remain unverified. No mock or contract test is claimed as authenticated E2E.

No backend or website repository files were changed. No production data, DNS, database, or publication mutations were used.
