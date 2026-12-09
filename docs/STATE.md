# Project State

**This is a snapshot of NOW, not project history. Keep it short.**

> `STATE.md` is a navigation snapshot. Validate it against the actual repository before consequential work. It does not override code, approved decisions, or architecture documentation.

## Workflow Status

- **Foundation:** READY (Standard Foundation libraries installed; `lib/env.ts`, `lib/http.ts`, `lib/query-client.ts`, `QueryProvider`, and Sonner `Toaster` configured; existing UI shell preserved)
- **Architecture:** PARTIAL (Frontend foundation ready; centralized backend API/auth/tenancy contracts `[PENDING CLARIFICATION]` before API-backed features)
- **Design System:** READY (`docs/DESIGN.md` updated to `sidebar-08` + `base-nova` + `Geist` + OKLCH tokens; `/` root preview and `/design-system` showcase built; interactive Chrome browser check blocked by missing Chrome remote debugging)
- **Current Task:** FE-10 Members & Invitations Management (`feature/roles-permissions`) — implemented and verified with unit tests (`38/38`), TypeScript, ESLint, production build, and live unauthenticated browser checks (`/activate`, `/`); authenticated & invitation-token E2E pending local credentials and email/token delivery
- **Current Phase:** Feature development — FE-10 Members & Invitations Management implemented (live seeded-account & invitation acceptance E2E blocked on missing credentials / local SMTP token delivery)
- **Human Approval Required:** NO
- **Blocked:** PARTIAL (Unauthenticated `/institutes/invitations/inspect` and `/` login banner verified live against `http://localhost:4000/v1`; authenticated member/invitation mutations, owner/unauthorized checks, and both invitation acceptance flows remain blocked until local credentials and invitation tokens/SMTP are supplied)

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
| Institute Context & Switching (FE-05) | Implemented (Live Multi-Institute E2E Blocked) | `feature/institute-context` | `features/institute-context.md` | Centralized `features/institutes/`, `lib/http.ts` tenant enforcement, subscription cache isolation, real `InstituteSwitcher`; 14 unit tests + build pass |
| Branch Management & API Integration (FE-06) | Implemented (Live Seeded E2E Blocked) | `feature/branch-management` | `features/branch-management.md` | All 8 branch APIs + `me/authorization`, `/branches` route & sidebar nav, pagination/filtering, details/form/lifecycle dialogs; 5 branch + 14 institute unit tests + build pass |
| Centralized Permissions & Authorization | Implemented (Live Fixture E2E Blocked) | `feature/centralized-permissions` | `features/centralized-permissions.md` | Reusable helpers + `useAuthorization`, `RouteAuthorizationGuard`, gated sidebar/QuickCreate/QuickActions/Settings/AddButton, switch cache purge & revalidation, centralized branch perms; 27 unit tests + build pass |
| Roles & Permissions Management (FE-09) | Implemented (Live Seeded E2E Blocked) | `feature/roles-permissions` | `features/roles-permissions.md` | All 7 permissions/roles APIs, `/roles` route & sidebar/Settings nav, grouped catalog & module/individual selection, system & Admin role protection, authorization refetch after mutations; 32 unit tests + build pass |
| Members & Invitations Management (FE-10) | Implemented (Auth & Email E2E Blocked) | `feature/roles-permissions` | `features/members-invitations.md` | All member & invitation APIs + `permissions.md` member role/branch endpoints, `/members` route & sidebar/Settings nav, `/activate` `sc_inv_` inspect/accept (`create_account` & `link_existing_account`) + login token preservation; 38 unit tests + build pass |
| CRM UI Shell & Mock Pages | Preliminary Prototype | `feature/crm-dashboard-ui` | None (`features/*`) | Outside setup stages; worked on individually during feature development |

## Current Focus

FE-10 Members & Invitations Management (`features/members/`, `/members`, `config/navigation.ts`, `features/settings/settings-sections.tsx`, and `sc_inv_` invitation inspection/acceptance + login token preservation in `features/auth/`) is implemented and verified via unit tests, typecheck, lint, production build, and unauthenticated live browser checks. Live authenticated CRM and invitation acceptance verification await local credentials and invitation token/SMTP access.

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
