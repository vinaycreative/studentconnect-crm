# Changelog

Newest entry at the top.

This records meaningful completed work, not every code change.

Never edit old entries.

## Entry Format

- Use feature slug or area as heading.
- Include enough detail to understand scope.
- Link/reference the feature document.
- Reference decisions.
- Note known bugs or gaps explicitly.

## sidebar-trial-banner — 2026-12-09

**Feature**

- `docs/features/sidebar-trial-banner.md`

**Built**

- Refactored `features/subscriptions/` into a full feature layer aligned with `docs/api/subscriptions.md`: `schema.ts`, `types.ts`, `keys.ts`, `api.ts` (`/subscriptions/current`, `/subscriptions/history`, `/subscriptions/entitlements`, `/subscriptions/usage`), account-scoped TanStack Query hooks (`useCurrentSubscription`, `useSubscriptionEntitlements`, `useSubscriptionUsage`), and pure selectors/view models (`selectors.ts`).
- Built `SidebarTrialBanner` (`features/subscriptions/components/subscription-status/sidebar-trial-banner.tsx`) and rendered it inside `AppSidebar`'s `SidebarFooter` above `NavUser`, supporting expanded, collapsed desktop icon-rail tooltip, mobile `Sheet`, light/dark mode, loading skeleton, and silent error/non-trial handling.
- Refactored `TrialWelcomeModal` (`features/dashboard/trial-welcome-modal.tsx`) to consume the shared `useCurrentSubscription` hook and selectors while preserving account-scoped one-time dismissal in `localStorage`.

**Decisions**

- None (followed existing `features/*` architecture and `docs/api/subscriptions.md`).

**Known bugs**

- None. Checkout/billing flows remain intentionally out of scope.

## auth-login-activation — 2026-12-07

**Feature**

- `docs/features/auth-login-activation.md`

**Built**

- Login page at `/` (email or mobile + password with show/hide, Forgot password, Register your institute), replacing the Stage 3 root preview.
- Single-page Account Activation & Set Password at `/activate-account` with valid / expired (resend) / invalid / already-activated / success states.
- `features/auth/` (schemas, types, API service, TanStack Query hooks, components) and `app/(auth)/` layout; added shadcn `label`, `field`, `input-group`, `alert` (+ `textarea` dependency).
- Temporary in-memory mock API until the backend contract is available.
- Register institute page at `/register` with a smooth form/panel side swap between Sign in and Register; logo and theme toggle pinned to the top corners.

**Decisions**

- None (backend auth/session decisions pending).

**Known bugs**

- None. Known gaps: backend integration, session/route protection, and 404 targets for forgot-password, register and institute-setup.

## Design System — 2026-12-07

**Feature**

- `N/A` (Stage 3 — Design System)

**Built**

- Updated `docs/DESIGN.md` to match the existing `shadcn/ui` (`base-nova`), `Geist`/`Geist_Mono`, OKLCH semantic tokens (`app/globals.css`), and `sidebar-08` inset application shell (`<Sidebar variant="inset" collapsible="icon">` + `<SidebarInset>`).
- Added `components/common/theme-mode-switcher.tsx` for explicit Light / Dark / System switching via `next-themes`.
- Updated `app/page.tsx` into a minimal root preview showing the StudentConnect CRM brand mark, `ThemeModeSwitcher`, and navigation to `/design-system` and `/dashboard`.
- Created `/design-system` showcase (`app/design-system/page.tsx`, `app/design-system/design-system-showcase.tsx`) covering the `sidebar-08` shell preview, OKLCH colors, status badges, typography, spacing/radius, buttons/menus/tooltips, inputs/select/validation, cards/data table, and Loading/Empty/Error/Sonner toast states.
- Preserved all existing preliminary `(crm)` product pages untouched.

**Decisions**

- None.

**Known bugs**

- None. Note: Automated Chrome DevTools browser verification could not connect (`DevToolsActivePort` not present); TypeScript, ESLint, production build, and HTTP 200 SSR checks passed.

## Foundation — 2026-12-07

**Feature**

- `N/A` (Stage 2 — Project / Code Setup)

**Built**

- Preserved existing Next.js 16.5 / React 19.3 / Tailwind CSS v4 / shadcn (`base-nova`) / `next-themes` / `lucide-react` setup and preliminary CRM UI shell.
- Installed missing Standard Foundation dependencies: `axios`, `@tanstack/react-query`, `zustand`, `zod`, `react-hook-form`, `@hookform/resolvers`, `sonner`, `date-fns`.
- Added `lib/env.ts` (Zod env validation), `lib/http.ts` (shared Axios instance + `HttpError` normalization), `lib/query-client.ts` (TanStack Query v5 client factory), `components/providers/query-provider.tsx`, and `components/ui/sonner.tsx`, and wired `QueryProvider` and `Toaster` in `app/layout.tsx`.

**Decisions**

- None yet (`ARCHITECTURE.md` backend/auth/tenancy contracts pending clarification before recording `DECISIONS.md` `[001]`).

**Known bugs**

- None. Note: Centralized backend URL, auth headers/cookies, and tenant headers are intentionally unconfigured in `lib/http.ts` until backend contracts are specified.

## [feature-slug] — [YYYY-MM-DD]

**Feature**

- `docs/features/[feature-slug].md`

**Built**

- [What was implemented.]

**Decisions**

- [None / → DECISIONS.md [NNN]]

**Known bugs**

- [None / known issues.]
