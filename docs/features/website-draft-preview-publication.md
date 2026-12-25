# WEB-CRM-09 — Draft Preview & Publication Workflow

## Scope

WEB-CRM-09 connects the existing Website Editor and Website Overview to the WEB-BE-06 authenticated draft preview and publication lifecycle. It does not add a public renderer or change backend contracts. The authoritative routes, permissions, request bodies, response fields and errors remain documented in [`docs/api/websites.md`](../api/websites.md).

## Authenticated draft preview

- The editor explicitly requests `GET /v1/institutes/:instituteId/website/preview` through the shared HTTP client and institute-scoped query key.
- Preview is on-demand, authenticated, institute-scoped and not cached as a public route. The API contract specifies `private, no-store`, noindex headers, and short-lived media preview URLs.
- The WEB-CRM-09 authenticated snapshot endpoint remains the publication preflight source and reports validation, availability, suppression, and the saved revision. WEB-CRM-11 replaces the saved-snapshot illustration with the production website renderer in the existing preview dialog. The lightweight configuration sketch remains available for unsaved editor values and is labeled separately.
- Desktop/mobile viewport controls size the production renderer iframe without recreating its preview session. Website navigation stays inside the frame; protected website asset delivery is handled by the website application.
- Preview is illustrative and does not submit enquiries or trigger contact actions. It is not a pixel-accurate public application renderer.

## Draft and publication workflow

- Local unsaved form values remain distinct from the saved draft. Preview and publish first validate and save dirty values, wait for the save response, and continue with the confirmed revision only.
- First publication, publish changes, and republication use `POST /website/publish` with the exact `expected_revision`. The compact confirmation identifies the website, effective hostname, revision and current status, and explains deployment and availability limits.
- A backend preview preflight displays publication blockers before confirmation. The publication endpoint remains authoritative and is checked again by the backend. Errors and warning details are shown without optimistically changing status.
- Revision conflicts preserve the current published version and offer reload/review. Successful mutations invalidate website and domain queries. Duplicate editor submissions are disabled while the request is pending.
- Website overview/editor status, draft revision, published revision and `has_unpublished_changes` come from the backend. Effective availability is shown independently from publication status.

## Unpublication and safety

- Overview unpublishing is shown only when the backend permits it and the user has `website.unpublish`. It sends the current draft revision, preserves content/configuration/media/domains, and does not require an active website subscription as specified by WEB-BE-06.
- Republish is an explicit editor action. Subscription restoration can restore backend availability for an existing publication but does not publish a changed draft or reverse manual unpublication.
- Existing backend content revocations, consent checks and media lifecycle remain authoritative immediate safety restrictions. Draft publication cannot override backend suppression.

## Permissions and tenant scope

Preview requires backend preview and content-read permissions plus eligible subscription/website entitlement. Publish requires publication and content-read permission and eligible institute/subscription state. Unpublish is separately permission-gated. API calls and query caches include the active institute; in-flight mutation hooks reject a switched institute context.

## Verification and limitations

Automated lifecycle API tests cover preview response parsing, signed media metadata, institute header/path scoping, publish/unpublish expected revision bodies, invalid revision rejection, and the exact-revision publication preflight. The publication confirmation remains unavailable until a successful preview for the current saved revision returns `can_publish: true`; preview errors offer retry and never authorize publication.

Local authenticated backend verification used the seeded `active-academic` institute fixture without resetting Supabase or using the remote API. Initialization, configuration persistence, revision increment, matching preview, first publication, unpublished-change tracking, preservation of the published revision after a later draft save, unpublication, configuration preservation, republication, effective availability after manual unpublication, and stale-publication rejection with the prior published revision preserved all passed. The fixture was left explicitly unpublished. Anonymous preview returned 401 and a request from the fixture's user to a second institute returned 403.

Authenticated local CRM browser verification used a temporary headless Chrome profile. The editor loaded the backend saved snapshot; desktop/mobile viewport and supported page selection worked; the preview contained no enquiry form or active contact link. Blocking the preview request kept publication confirmation disabled, repeated failure stayed blocked, and retrying after restoring the request enabled confirmation for the matching validated revision. The publication confirmation was not submitted in the browser; the actual publish/unpublish/republication requests were verified separately against the local backend.

The local `unsubscribed` fixture has no initialized website, so it returned not-configured for preview; subscription-expiry/restoration, suspended-institute, unauthorized publish/unpublish role, cross-user revision conflict, and revoked-asset/content/consent scenarios remain unverified. Public hostname serving, deployment, DNS, and production rendering remain outside this task. The future public Next.js application still owns production rendering and live hosting behavior.
