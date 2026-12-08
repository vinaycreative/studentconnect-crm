# Project State

**This is a snapshot of NOW, not project history. Keep it short.**

> `STATE.md` is a navigation snapshot. Validate it against the actual repository before consequential work. It does not override code, approved decisions, or architecture documentation.

## Workflow Status

- **Foundation:** READY (Standard Foundation libraries installed; `lib/env.ts`, `lib/http.ts`, `lib/query-client.ts`, `QueryProvider`, and Sonner `Toaster` configured; existing UI shell preserved)
- **Architecture:** PARTIAL (Frontend foundation ready; centralized backend API/auth/tenancy contracts `[PENDING CLARIFICATION]` before API-backed features)
- **Design System:** READY (`docs/DESIGN.md` updated to `sidebar-08` + `base-nova` + `Geist` + OKLCH tokens; `/` root preview and `/design-system` showcase built; interactive Chrome browser check blocked by missing Chrome remote debugging)
- **Current Task:** Subscription Feature Layer & Sidebar Trial Banner (`feature/auth-login-activation`) — implemented and verified against `docs/api/subscriptions.md`
- **Current Phase:** Feature development — subscription read layer & sidebar trial status complete
- **Human Approval Required:** NO (Backend API/auth/tenancy details still needed before API-backed feature work)
- **Blocked:** NO (for local UI/design verification); YES (for API-backed features until backend contract is specified)

## Foundation

**Status:** Ready

Preserved the existing Next.js 16.5 / React 19.3 / Tailwind CSS v4 / shadcn (`base-nova`) / `next-themes` / `lucide-react` setup and preliminary CRM pages. Added missing Standard Foundation dependencies and plumbing (`lib/env.ts`, `lib/http.ts`, `lib/query-client.ts`, `QueryProvider`, `Toaster`), updated `docs/DESIGN.md`, built `/` root preview with `ThemeModeSwitcher`, and built `/design-system` showcase.

## What's Done / In Progress / Next

| Feature / Stage | Status | Branch | Doc | Note |
| --- | --- | --- | --- | --- |
| Project Understanding (Stage 1) | Completed (Scope) | `feature/crm-dashboard-ui` | `PROJECT.md`, `ARCHITECTURE.md` | `PROJECT.md` populated; backend API/auth specs deferred until feature work |
| Project / Code Setup (Stage 2) | Completed | `feature/crm-dashboard-ui` | `ARCHITECTURE.md`, `CHANGELOG.md` | Missing foundation libs + HTTP/Query/Toast plumbing configured and verified |
| Design System (Stage 3) | Completed (UI/Build Verified) | `feature/crm-dashboard-ui` | `DESIGN.md`, `CHANGELOG.md` | `DESIGN.md` aligned (`sidebar-08`), `/` & `/design-system` built; Chrome DevTools unavailable for live click check |
| Login & Account Activation | In Progress (API-backed auth/password flows) | `feature/auth-login-activation` | `features/auth-login-activation.md` | Auth flows integrated with `docs/api/authentication.md` & `institutes.md` |
| Sidebar Trial Status Banner | Completed (Verified) | `feature/auth-login-activation` | `features/sidebar-trial-banner.md` | `features/subscriptions/` layer + `SidebarTrialBanner` + shared query with `TrialWelcomeModal` |
| CRM UI Shell & Mock Pages | Preliminary Prototype | `feature/crm-dashboard-ui` | None (`features/*`) | Outside setup stages; worked on individually during feature development |

## Current Focus

Subscription data layer (`features/subscriptions/`) and `SidebarTrialBanner` are implemented and verified alongside `TrialWelcomeModal` using a shared account-scoped TanStack Query cache.

## Next

1. Review the Login, Register & Activation UI.
2. Share backend auth contract (endpoints, password rules, session mechanism) → replace placeholders in `features/auth/api.ts` / `schema.ts`, delete `mock-api.ts`.
3. Build Forgot password and Institute setup screens (currently 404 targets).

## Do NOT Touch / Already Locked

- `docs/WORKFLOW.md`, `docs/AI_RULES.md`, `docs/features/_TEMPLATE.md` (protected workflow files)
- Existing preliminary UI shell in `app/(crm)/*`, `components/layout/*`, `components/shared/*`, `features/*`, `lib/data/*` (worked on individually per feature)

## Blockers

- For API-backed features: Centralized backend API base URL/protocol, authentication/RBAC boundary, and multi-tenant request scoping contract remain `[PENDING CLARIFICATION]` in `docs/ARCHITECTURE.md`.
- Note on verification: Automated headless Chrome DevTools check could not connect (`DevToolsActivePort` missing). TypeScript, ESLint, production build, and HTTP 200 responses on `/`, `/design-system`, and `/dashboard` passed.
