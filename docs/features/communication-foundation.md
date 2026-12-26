# Communication Architecture & Integration Foundation (COM-FE-02)

Status: **Foundation implemented** (API conventions, navigation, route hierarchy, settings integration, authorization/entitlement separation, and shared component reuse strategy). Feature UIs and API workflows belong to COM-FE-03 and subsequent tasks.

## 1. Feature Structure

Established under `features/communication/` using existing CRM conventions (`kebab-case`, `*.types.ts`, `*.schema.ts`, `*.test.ts`, `api.ts`, `constants.ts`, `errors.ts`, `keys.ts`, `index.ts`):

- `communication.types.ts` — Shared union types for channels, recipient categories, communication categories, announcement/request/delivery/approval statuses, pagination, envelopes, error classifications, and route metadata.
- `communication.schema.ts` — Minimal Zod schemas for UUIDs, enums, pagination params/meta, and `{ data: ... }` envelopes.
- `constants.ts` — Exact documented permission keys (`COMMUNICATION_PERMISSIONS`), route metadata (`COMMUNICATION_ROUTES`, `COMMUNICATION_SETTINGS_ROUTES`, `COMMUNICATION_USAGE_ROUTES`), and approved status/channel constants.
- `keys.ts` — Institute-scoped React Query keys (`communicationQueryKeys`) built on `instituteQueryKeys.scoped(instituteId, "communication", ...)` for automatic isolation and cache purging during institute switches.
- `errors.ts` — Backend error-code classification and user-facing messages separating `permission_denied` from `subscription_required` / `entitlement_disabled`.
- `api.ts` — Shared helper utilities (`assertCommunicationApiConfigured`, `validateCommunicationInstituteId`, `communicationInstitutePath`, `buildCommunicationQueryParams`, `parseCommunicationDataEnvelope`). Feature tasks call `@/lib/http` directly rather than introducing a duplicate HTTP client.
- `hooks/use-communication-access.ts` — Composes `useAuthorization()` and `useInstituteEntitlements()` while keeping permission denials separate from subscription restrictions.
- `components/communication-route-foundation.tsx` — Reusable foundation view for unfinished Communication and Communication Settings pages (page-level permission gate, separate subscription notice, optional permission-filtered hub link cards, zero mock data).
- `communication.test.ts` — Unit tests for query keys, API helpers, schemas, error separation, navigation matching, and permission gating.

## 2. Navigation & Routes

Added a `Communication` group to `config/navigation.ts` following the existing flat `SidebarGroup` pattern (the current sidebar does not implement expandable accordion groups):

- `/communication` — Overview (`exact: true`)
- `/communication/messages` — Messages
- `/communication/announcements` — Announcements
- `/communication/automations` — Automations
- `/communication/templates` — Templates
- `/communication/deliveries` — Delivery History

Added `/communication` to `PROTECTED_CRM_PREFIXES` in `features/auth/constants.ts` so `proxy.ts` redirects unauthenticated requests to login.

Extended `features/settings/settings-sections.tsx` and `app/(crm)/settings/communication/` with two card entries and nested Settings routes:

- **Communication settings** (`/settings/communication`):
  - `/settings/communication/channels`
  - `/settings/communication/providers`
  - `/settings/communication/senders`
  - `/settings/communication/preferences`
- **Communication usage & credits** (`/settings/communication/usage`):
  - `/settings/communication/pricing`
  - `/settings/communication/credits`
  - `/settings/communication/transactions`

## 3. Authorization, Entitlements & Contract Gaps

Only the 15 permission keys explicitly named under `docs/api/` are encoded in `COMMUNICATION_PERMISSIONS`:

- `communication.announcements.{read,manage,publish}`
- `communication.requests.{read,send}`
- `communication.deliveries.{read,manage}`
- `communication.settings.manage`
- `communication.consent.manage`
- `communication.providers.{read,manage}` (reused by sender identities)
- `communication.templates.{read,manage}`
- `communication.accounting.read`
- `communication.credits.read`

Known contract gaps (not invented in frontend code):

- **Credit purchase write permission:** `docs/api/communication-credit-purchases.md` requires "the purchase permission" for `POST /communication/credits/purchases`, `/verify`, and `/reconcile`, without naming the exact key.
- **Permissions catalog doc:** `docs/api/permissions.md` does not yet list the `communication.*` permission keys.
- **Member self-preferences route access:** `GET/PATCH /members/me/communication-preferences` requires only active membership (`requireSubscription: false`, no permission key). Because `RouteAuthorizationGuard` currently matches `/settings/communication/preferences` against `settingsNavItem`, zero-permission members are still blocked at the layout guard until a dedicated profile/self-access navigation decision is made.
- **Incomplete DTO schemas:** As noted in `docs/api/communication-overview.md`, provider/sender/template approval and some purchase/payment response payloads require confirmation against backend validators before building those forms.
- **No existing Razorpay frontend integration:** No Razorpay code, env var, or checkout script exists in the CRM frontend today.

## 4. Shared Communication Component Reuse Strategy

Future tasks should compose existing CRM primitives before adding communication-specific components:

- **Layout & feedback:** `PageHeader`, `SectionCard`, `Card`, `Alert`, `Badge`, `StatusBadge`, `Skeleton`, `Dialog`, `Sheet`, `Select`, `Combobox`, `Checkbox`, `Field`, `sonner` toasts.
- **Lists & tables:** `DataTable` (`components/shared/data-table.tsx`), `Table`, `StatGrid`, `ProgressMeter` (for allowance usage bars).
- **Planned communication-only components (deferred until their feature tasks):**
  - Audience selector (union targets + preview counts) → Messages / Announcements
  - Channel selector & provider readiness badges → Messages / Settings
  - Template selector & safe variable preview → Messages / Templates
  - Message composer & scheduling controls → Messages
  - Delivery status/attempt timeline → Delivery History
  - Cost/usage summary & credit purchase checkout → Messages / Usage & Credits
  - Consent status indicators (HMAC-safe, no raw PII leakage) → Student / Guardian / Member flows

## 5. Global Notification Integration Readiness (COM-FE-03)

Existing header integration points (preserved untouched in COM-FE-02):

- `components/layout/app-header.tsx` — Currently fetches mock `getNotifications()` from `lib/data/notifications.ts` on the server and passes them to `NotificationsMenu`.
- `components/layout/notifications-menu.tsx` — Renders the bell icon trigger, unread dot, and dropdown menu.
- `lib/data/notifications.ts` — Derives prototype enquiry/overdue-fee notifications from mock data.

For COM-FE-03:

- Replace server-fetched mock `getNotifications()` with client React Query hooks using `communicationQueryKeys.notifications(instituteId)` against `GET /v1/institutes/:instituteId/notifications`, `/unread-count`, `PATCH /:id/read`, `POST /read`, and `POST /read-all` (`docs/api/crm-notifications.md`).
- Keep `AppHeader` layout and `ThemeToggle` intact.
- Route notification `action_data` links through existing CRM routes while letting destination routes authorize access independently.
- Link notification preferences to `/settings/communication/preferences` once self-preference UI is built.

## 6. Local Development & Simulation Compatibility

- Uses only existing `NEXT_PUBLIC_API_BASE_URL` via `lib/env.ts` and `lib/http.ts`. No communication-specific environment variables were added.
- Backend runtime flags (`COMMUNICATION_SIMULATED_PROVIDERS_ENABLED`, worker/scheduler flags, credential encryption keys, Razorpay test/live mode) remain strictly backend-owned and must never appear in `NEXT_PUBLIC_*`.
- External dispatch and live payments remain disabled on the backend; no frontend mock delivery data or provider selection overrides were added.
