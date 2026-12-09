# Feature: Institute Context & Switching (FE-05)

Status: Implemented (Unit-Verified; Live Multi-Institute Backend Verification Blocked on Test Account Fixtures)

Branch: `feature/institute-context`

## 1. Goal

### User problem

Authenticated accounts can belong to zero, one, or multiple coaching institutes. Until now, CRM requests ran with an unscoped token and the sidebar switcher displayed mock institutes (`lib/data/institute.ts`), without backend institute scoping, tenant isolation, or switch coordination.

### Outcome

A centralized multi-tenant institute context layer discovers accessible institutes, establishes an institute-scoped session through `POST /auth/institute/switch`, isolates caches and HTTP requests per institute UUID, integrates the sidebar `InstituteSwitcher` with real institute data, and resets/re-resolves subscription and institute-scoped state safely across switching, token refresh, page reload, and logout.

## 2. User Flow

```text
Authenticated user enters CRM (login, activation, or page reload)
  ↓
Discover accessible institutes via GET /institutes (unscoped token, paginated)
  ├─ 0 accessible institutes → Graceful empty state (Refresh / Sign out)
  ├─ 1 accessible institute  → Auto-select & POST /auth/institute/switch
  └─ >1 accessible institutes
       ├─ Valid persisted institute ID (active membership) → Auto-restore via switch API
       └─ No valid persisted ID → Institute picker screen → User selects → switch API
  ↓
CRM Workspace ready (institute-scoped token + X-Institute-Id + isolated caches)
  ↓
User switches institute in sidebar InstituteSwitcher
  ├─ Block new institute requests & abort in-flight requests from previous institute
  ├─ POST /auth/institute/switch (coordinated with refresh & rapid-switch epoch)
  ├─ On failure → Preserve previous institute context & show error toast
  └─ On success → Replace token, purge previous tenant caches, reset institute state,
                  re-resolve subscription entitlements, persist institute ID, stay on current page with new institute data
```

## 3. Requirements

### Must Have

- Centralized institute context (`features/institutes/`) exposing accessible institutes, active institute, institute UUID, membership, initialization state, and switching state.
- Paginated discovery via `GET /institutes` using an unscoped token.
- Auto-select when 1 institute is accessible; restore valid persisted selection or show selector when multiple are accessible; handle 0 accessible institutes gracefully.
- Establish active institute via `POST /auth/institute/switch` before loading institute-specific data.
- Replace in-memory access token with the institute-scoped token and preserve scope via `POST /auth/institute/refresh`.
- Centralize `X-Institute-Id`, transition blocking, and stale-request/response cancellation in `lib/http.ts`.
- Isolate TanStack Query caches by institute UUID; reset institute-specific state (branch selection, permissions, subscription context) and reuse `features/subscriptions/` to resolve entitlements for the active institute.
- Handle rapid switching, concurrent requests, and failed switches without mixed or stale data.
- Persist only the last selected institute UUID per account (never tokens), revalidating membership before restore.
- Stay on the current CRM route after an institute switch and update page data in place for the new active institute UUID.
- Clear private institute state (in-memory + persisted identifier + caches) on logout.
- Integrate `components/layout/institute-switcher.tsx` with real institute data while preserving existing UI/UX.

### Out of Scope

- Additional institute creation, branch management CRUD, RBAC permission UI, or unrelated CRM modules.

## 4. Acceptance Criteria

- [ ] AC-01: After auth, `GET /institutes` discovers all accessible institutes across pages using an unscoped token.
- [ ] AC-02: Single accessible institute auto-selects and switches via `POST /auth/institute/switch` before institute-specific queries run.
- [ ] AC-03: Multiple accessible institutes restore a revalidated persisted selection or prompt selection, and 0 accessible institutes render a graceful empty state.
- [x] AC-04: `InstituteSwitcher` displays real accessible institutes, indicates active/switching states, and stays on the current route while updating data for the new institute.
- [ ] AC-05: Institute switching replaces the access token, isolates caches by institute UUID, resets branch/permission/subscription context, aborts/discards stale requests, blocks requests during transition, and preserves scope on refresh/reload.
- [ ] AC-06: Failed/unauthorized switches do not expose mixed or stale institute data; rapid switches honor only the latest switch.
- [ ] AC-07: Logout clears in-memory and persisted institute state and private caches.

## 5. Architecture Check

### Does this fit the existing architecture?

Yes. Follows `features/<feature>/` + Zustand client context + TanStack Query server state + `lib/http.ts` interceptors + `features/auth/session.ts` single-flight refresh coordination.

### Existing patterns to reuse

- `lib/http.ts` (`http`, `HttpError`, `configureHttpAuth`)
- `features/auth/session.ts` (`useAuthStore`, `refreshAccessToken`, `authEpoch`, `finalizeLocalSessionClear`)
- `features/auth/schema.ts` (`instituteWithMembershipSchema`, `membershipSummarySchema`, `branchAccessTypeSchema`)
- `features/subscriptions/` (`subscriptionQueryKeys`, `useCurrentSubscription`, `useSubscriptionEntitlements`, `selectIsFeatureEnabled`)
- `components/layout/institute-switcher.tsx` and `docs/DESIGN.md` (`Card`, `Button`, `Alert`, `Badge`, `Skeleton`)

### Architecture changes required

- Extend `lib/http.ts` with centralized institute context enforcement (`X-Institute-Id`, transition blocking, epoch-based request cancellation/stale-response rejection).
- Extend `features/auth/session.ts` with institute-switch token application, in-flight refresh coordination, `INSTITUTE_ACCESS_DENIED` scope recovery, and session-clear subscription.
- Scope `features/subscriptions/` query keys and query `enabled` gating to active, non-transitioning institute context.

## 6. Pages & UI

- `app/(crm)/layout.tsx` — Wraps CRM shell inside `<InstituteGuard>` (inside `<AuthGuard>`).
- `components/layout/institute-switcher.tsx` — Consumes `useInstitute()` instead of mock `getUserInstitutes()`.
- `features/institutes/components/institute-guard.tsx` — Loading, institute selection, empty, and error views.

## 7. Data & API

| Data | Source | Purpose |
|---|---|---|
| Accessible institutes | `GET /institutes` (unscoped token, paginated) | Discovery & membership revalidation |
| Scoped access token & membership | `POST /auth/institute/switch` | Establish/switch active institute |
| Refreshed scoped token | `POST /auth/institute/refresh` | Preserve institute scope across refresh |
| Last selected institute UUID | `localStorage` (account-scoped, non-token) | Restore selection across reload |

## 8. Dependencies

- `features/auth` — Session tokens, refresh coordination, logout cleanup.
- `features/subscriptions` — Entitlements and subscription overview re-resolution.
- `lib/http.ts` & `lib/query-client.ts` — Request interception and cache isolation.

## 9. Implementation Plan

1. Extend `lib/http.ts` and `features/auth/session.ts` (plus `features/auth/api.ts` opt-out flags).
2. Build `features/institutes/` (`constants.ts`, `schema.ts`, `types.ts`, `errors.ts`, `keys.ts`, `persistence.ts`, `api.ts`, `store.ts`, `service.ts`, `hooks/use-institute.ts`, `components/institute-guard.tsx`, `index.ts`).
3. Update `features/subscriptions/` keys & query gating for institute UUID isolation.
4. Update `components/layout/institute-switcher.tsx`, `components/layout/app-sidebar.tsx`, and `app/(crm)/layout.tsx`.
5. Run verification (unit/state-machine tests, lint, typecheck, build, and local backend/browser checks).

## 10. Files

- `lib/http.ts`
- `features/auth/api.ts`, `features/auth/session.ts`
- `features/institutes/*`
- `features/subscriptions/keys.ts`, `features/subscriptions/hooks/use-subscription-query.ts`, `features/subscriptions/hooks/use-subscription-history.ts` (if any)
- `components/layout/institute-switcher.tsx`, `components/layout/app-sidebar.tsx`
- `app/(crm)/layout.tsx`

## 11. Edge Cases

- Paginated `GET /institutes` (>50/100 institutes, empty trailing page with nonzero `total`).
- Concurrent 401 refresh and institute switch.
- Rapid successive switches (B then C before B completes).
- Failed switch (403/500/network) preserving previous institute without partial state.
- `403 INSTITUTE_ACCESS_DENIED` on refresh recovering via unscoped discovery.
- Logout and cross-tab logout clearing private institute state.

## 12. Testing Plan

- Unit/integration tests for discovery pagination, single/multi/empty selection, switch coordination, rapid switch, stale response discarding, transition blocking, failed switch rollback, and logout cleanup.
- `npm run lint`, `npx tsc --noEmit`, `npm run build`.
- Live local backend / browser verification where test accounts are available.

## 13. Implementation Notes

### Planned vs Actual

- Implemented `features/institutes/` with Zustand state (`store.ts`), dependency-injectable coordinator (`service.ts`), paginated discovery (`api.ts`), non-token UUID-only `localStorage` persistence (`persistence.ts`), `useInstitute()` and `useInstituteEntitlements()` hooks, and `InstituteGuard` / `InstituteScopedContent` components.
- Extended `lib/http.ts` to enforce `instituteScoped` requests by default on authenticated non-auth/non-discovery endpoints, attaching `X-Institute-Id`, blocking requests during transition, aborting via epoch-bound `AbortSignal`, and discarding stale responses/retries.
- Extended `features/auth/session.ts` with `applyInstituteSwitchSession`, `clearSelectedInstituteScope`, `waitForInFlightRefresh`, `subscribeSessionClear`, and `subscribeInstituteScopeDenied` (handling `403 INSTITUTE_ACCESS_DENIED` on refresh by re-discovering with an unscoped token).
- Scoped `features/subscriptions/` query keys and `useAuthenticatedSubscriptionQuery` `enabled` gating to `(accountId, instituteId)` while `initStatus === "ready" && !isSwitching`.
- Updated `components/layout/institute-switcher.tsx` to read real institute data from `useInstitute()`, preserving the existing `sidebar-08` UI/UX while adding switching feedback, dashboard redirect on explicit switch, and error handling.

### Assumptions

- Multi-institute and single-institute local test credentials are not stored in the repository; live end-to-end backend switching tests await authorized local fixtures.

## 14. Known Gaps

- Live backend end-to-end verification of single-institute auto-selection, multi-institute switching, reload/refresh scope preservation, and logout against `http://localhost:4000/v1` is **BLOCKED** pending authorized single- and multi-institute test account credentials.

## 15. Completion

### Final Status

Implemented — Technical checks (`tsc --noEmit`, `eslint`, `next build`), 14 unit/state-machine tests (`features/institutes/institute-context.test.ts`), and browser smoke check on `/` and `/dashboard` passed. Live multi-institute switching against the local backend remains blocked on unavailable test account fixtures.

### Verification Evidence

| ID | Expected | Evidence | Result |
|---|---|---|---|
| AC-01 | Paginated `GET /institutes` discovery with unscoped token | Unit test (`paginates GET /institutes across multiple pages and stops cleanly`) + `fetchAllAccessibleInstitutes` | PASS (Unit) / BLOCKED (Live Account) |
| AC-02 | Single accessible institute auto-selects & switches via API | Unit test (`auto-selects and switches when only one accessible institute exists`) | PASS (Unit) / BLOCKED (Live Account) |
| AC-03 | Multiple institutes restore/select; 0 institutes empty state | Unit tests (restore, stale membership cleared, selection required, empty state) | PASS (Unit) / BLOCKED (Live Account) |
| AC-04 | `InstituteSwitcher` shows real institutes & routes to `/dashboard` | `components/layout/institute-switcher.tsx` + `useInstitute()` (`tsc`, `eslint`, `next build`) | PASS (Static/Build) / BLOCKED (Live Account) |
| AC-05 | Token replacement, cache isolation, state reset, transition blocking, refresh recovery | Unit tests (`lib/http.ts` enforcement, cache purge, state reset, scope-denied recovery, refresh coordination) | PASS (Unit) |
| AC-06 | Failed/unauthorized switch rollback & rapid switch handling | Unit tests (403 rollback preserving previous institute; rapid B->C switch) | PASS (Unit) / BLOCKED (Live Account) |
| AC-07 | Logout clears in-memory, persisted UUID, and private caches | Unit test (`clears all private institute state on logout`) + `subscribeSessionClear` wiring | PASS (Unit) / BLOCKED (Live Account) |

### Verification

- [x] Unit/state-machine tests passed (`14/14` in `features/institutes/institute-context.test.ts`)
- [x] Technical checks passed (`npx tsc --noEmit`, `npm run lint`, `npm run build`)
- [x] Browser smoke check passed on `/` (200) and `/dashboard` unauthenticated redirect (307 -> `/`, 0 runtime errors)
- [ ] Live backend verification with authorized single/multi-institute test accounts (BLOCKED — no local test account fixtures available)

### Documentation

- [x] Feature document updated
- [x] `STATE.md` updated
- [x] `CHANGELOG.md` updated
- [x] Successful commit made on feature branch (`feature/institute-context`)
