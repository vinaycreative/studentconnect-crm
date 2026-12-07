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
