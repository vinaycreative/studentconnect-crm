# Feature: Sidebar Trial Status Banner

Status: Implemented (Verified)

Branch: `feature/auth-login-activation`

Classification: Small UI Feature (`Small Change` per `docs/WORKFLOW.md`)

> Scope note: Sections 1–5 are included per `docs/features/_TEMPLATE.md` for a Small Change, along with concise UI/implementation notes.

## 1. Goal

### User problem

After dismissing the one-time trial welcome modal (`TrialWelcomeModal`), an institute owner has no persistent reminder in the CRM workspace of their active 14-day trial status, remaining days, expiry date, or upgrade path across sessions.

### Outcome

An authenticated owner on an active trial sees a compact, non-blocking trial status card near the bottom of the CRM sidebar (above user/profile controls) showing `"14-day trial"`, remaining days, trial expiry date, and a compact `"View plan"` / `"Upgrade"` action placeholder. The banner stays visible across logout/login while the trial is active and hides automatically once the trial expires or a paid subscription becomes active.

## 2. User Flow

```text
Authenticated owner opens CRM (/dashboard or any /(crm)/* route)
  ↓
Sidebar mounts & fetches GET /v1/subscriptions/current (via TanStack Query)
  ├─ Loading     → Compact skeleton placeholder (or non-blocking render above NavUser)
  ├─ Error/403   → Fails silently; banner hidden, sidebar remains fully functional
  ├─ Non-trial / expired / paid subscription → Banner hidden
  └─ Active trial (`status === "trial"` and `trial_ends_at` in future)
       ├─ Expanded sidebar / Mobile drawer:
       │    Shows card with "14-day trial", remaining days, expiry date, and "View plan" action
       └─ Collapsed desktop icon rail (`collapsible="icon"`):
            Compact icon trigger with tooltip showing trial summary + action target
```

## 3. Requirements

### Must Have

- Render near the bottom of the CRM sidebar, above the `NavUser` profile controls (`SidebarFooter` / bottom of `AppSidebar`).
- Use StudentConnect design system tokens (`docs/DESIGN.md`, semantic OKLCH CSS variables, `base-nova` primitives, `lucide-react` icons).
- Show only when the authenticated owner has an active trial subscription (`status === "trial"` and valid future `trial_ends_at`).
- Read subscription state from the existing `/v1/subscriptions/current` API flow (`features/subscriptions/api.ts`) via a shared TanStack Query hook (reusable by both the sidebar banner and `TrialWelcomeModal` if appropriate without changing `TrialWelcomeModal`'s one-time behavior).
- Display:
  - `"14-day trial"` label/heading
  - Remaining days (e.g. `14 days left` / `1 day left`)
  - Trial expiry date (formatted consistently)
  - Compact `"View plan"` or `"Upgrade"` action placeholder (links to `/settings` or surfaces an informational toast/placeholder since billing management is not yet built)
- Hide the banner when `status !== "trial"`, when `current_subscription` is `null`, or when `trial_ends_at` is in the past (expired).
- Keep `TrialWelcomeModal` one-time dismissal behavior unchanged (`localStorage` key `studentconnect:trial-notice-shown:<accountId>`).
- Banner remains visible across logout and subsequent login while the trial is active (driven by fresh `/v1/subscriptions/current` state; `performLogout()` already clears React Query cache).
- Handle loading and API errors gracefully without blocking the sidebar or CRM routes.
- Support light mode, dark mode, keyboard focus (`focus-visible` rings), mobile drawer, and collapsed desktop sidebar (`collapsed:` / icon rail state).

### Out of Scope

- Plan checkout, billing portal, or payment processing flows.
- Creating a dedicated `/billing` or `/plans` page unless needed later.
- Modifying backend API contracts or `docs/api/` schemas.

## 4. Acceptance Criteria

- [x] **AC-01:** Expanded CRM sidebar renders the trial-status banner near the bottom, directly above `NavUser`, only when `GET /v1/subscriptions/current` returns an active trial (`status === "trial"` with future `trial_ends_at`).
- [x] **AC-02:** Banner displays `"14-day trial"`, remaining days count, formatted expiry date, and a compact `"View plan"` / `"Upgrade"` action placeholder.
- [x] **AC-03:** Banner is hidden when subscription is `null`, expired (`trial_ends_at <= now`), or active on a paid plan (`status !== "trial"`).
- [x] **AC-04:** API loading and error states do not block sidebar navigation, `NavUser`, or page rendering.
- [x] **AC-05:** `TrialWelcomeModal` continues to appear once per owner account and stays dismissed after closing, while the sidebar banner remains visible across logout/login while the trial is active.
- [x] **AC-06:** Banner adapts cleanly to collapsed sidebar (`icon` mode with tooltip), mobile `Sheet` sidebar, light mode, dark mode, and keyboard navigation.

## 5. Architecture Check

### Does this fit the existing architecture?

Yes.

### Existing patterns to reuse

- `features/subscriptions/` feature layer (`schema.ts`, `types.ts`, `keys.ts`, `api.ts`, `selectors.ts`, `hooks/`, `components/subscription-status/`, `index.ts`) using `lib/http.ts` and `docs/api/subscriptions.md` contracts
- TanStack Query (`@tanstack/react-query`) keyed per authenticated account (`["subscriptions", "current", accountId]`) and gated by `useAuth()` (`isAuthenticated && account?.id`)
- `components/layout/app-sidebar.tsx` and `components/ui/sidebar.tsx` (`SidebarFooter`, `SidebarMenuButton`, `Tooltip`, `collapsed:` variant)
- `components/ui/badge.tsx`, `components/ui/button.tsx`, `components/ui/skeleton.tsx`, `lucide-react` icons

### Architecture changes required

None. No new dependencies, no Zustand server-state duplication, and no protected contract changes.

## 6. Verification Evidence

- **Checks:** `npm run lint`, `npx tsc --noEmit`, and `npm run build` passed with zero errors.
- **Browser verification (`agent-browser` against mock subscription API):**
  - **Active trial:** Single `GET /v1/subscriptions/current` request shared by `TrialWelcomeModal` and `SidebarTrialBanner`; modal showed once and stored `studentconnect:trial-notice-shown:<accountId>`, while banner rendered `"14-day trial"`, `"14 days left"`, expiry date, plan name, and `"View plan"` above `NavUser`.
  - **Themes & responsive:** Verified light mode, dark mode, collapsed desktop icon rail (with right-side tooltip), and mobile `Sheet` drawer.
  - **Logout / login:** After signing out and signing back in as the same account, `TrialWelcomeModal` stayed dismissed while `SidebarTrialBanner` remained visible.
  - **Non-trial / error states:** Verified banner and modal stayed hidden in `expired`, `paid`, and `403` error states without blocking `NavUser` or sidebar navigation.
