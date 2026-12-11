# Feature: Centralized Permissions & Authorization

Status: Implemented (Unit-, Build-, & Live-Owner-Verified; Non-Owner Admin/Restricted-Member E2E Pending Fixtures)

Branch: `feature/centralized-permissions`

## 1. Goal

### User problem

Only `/branches` previously consumed `GET /institutes/:instituteId/me/authorization`. Sidebar navigation, direct URL routes, `QuickCreate`, `QuickActions`, `Settings`, and page-level action buttons (`AddButton`) were visible to every authenticated member regardless of permissions or loading state.

### Outcome

A centralized, institute-scoped authorization layer reuses `GET /institutes/:instituteId/me/authorization` (fetched once per institute context and revalidated on institute switch) to expose `hasPermission`, `hasAnyPermission`, `hasAllPermissions`, `isOwner`, and `hasAllBranchAccess`, protecting sidebar navigation, direct route access, page actions/buttons, branch-sensitive operations, and institute switching while keeping permissions, branch authorization, and subscription entitlements independent.

## 2. User Flow

```text
Authenticated user enters CRM / switches institute
  ↓
InstituteGuard establishes active institute + scoped token
  ↓
useSelfAuthorization() fetches GET /institutes/:instituteId/me/authorization ONCE (staleTime: Infinity)
  ├─ Loading → Protected UI & routes denied by default (skeletons; action buttons hidden)
  ├─ Error → Retryable error alert (never falls open)
  └─ Resolved (SelfAuthorizationResult)
       ├─ SidebarNav / QuickCreate / NavUser → Only permitted items shown
       ├─ RouteAuthorizationGuard → Blocks direct URL access if unauthorized
       ├─ Page actions (AddButton / QuickActions / SettingsSections) → Shown only if permitted
       └─ BranchManagementView → Separate permission, branch scope, and subscription checks
```

## 3. Requirements

### Must Have

- Reuse `GET /institutes/:instituteId/me/authorization` via `useSelfAuthorization` without duplicate requests.
- Implement reusable utilities: `hasPermission(permission)`, `hasAnyPermission(permissions)`, `hasAllPermissions(permissions)`, `isOwner()`, `hasAllBranchAccess()` (plus `hasBranchAccess` and `canAccess`).
- Apply centralized authorization to sidebar navigation, protected routes (direct URL access), existing page actions/buttons, branch-sensitive actions, and institute switching.
- Revalidate authorization after switching institutes and invalidate previous institute authorization and private data caches.
- Keep permission checks, branch authorization, and subscription entitlements separate.
- Never authorize based on role names; deny protected UI by default while authorization is loading.
- Restrict pending prototype modules without documented backend permission keys (`/enquiries`, `/students`, `/fees`) to `isOwner()` until backend keys are documented.

### Out of Scope

- Roles & Permissions Management UI.
- New CRM modules or backend APIs for pending modules.

## 4. Acceptance Criteria

- [x] AC-01: Reusable authorization helpers (`hasPermission`, `hasAnyPermission`, `hasAllPermissions`, `isOwner`, `hasAllBranchAccess`) implemented and unit-tested.
- [x] AC-02: Authorization is fetched once per institute context (`staleTime: Infinity`, deduplicated by TanStack Query) and revalidated after switching institutes with previous tenant cache invalidation.
- [x] AC-03: Sidebar navigation, `QuickCreate`, `NavUser` Settings, `QuickActions`, `SettingsSections`, and `AddButton` across CRM pages respect permissions and deny by default while loading.
- [x] AC-04: Direct URL access to protected CRM routes is blocked by `RouteAuthorizationGuard` when loading, errored, or unauthorized.
- [x] AC-05: Branch-sensitive actions reuse centralized helpers and remain independent from subscription entitlements.
- [ ] AC-06: Live verification with owner, administrator, and restricted-member accounts (blocked — no authenticated test credentials/fixtures exist in the workspace).

## 5. Architecture Check

### Does this fit the existing architecture?

Yes. Extends `features/institutes/` (`authorization.ts`, `hooks/use-authorization.ts`, `hooks/use-self-authorization.ts`, `components/route-authorization-guard.tsx`, `service.ts`), `features/branches/permissions.ts`, `config/navigation.ts`, `components/layout/*`, `components/shared/add-button.tsx`, and `app/(crm)/layout.tsx`.

### Existing patterns to reuse

- `features/institutes/api.ts` (`getSelfAuthorization`) & `useSelfAuthorization`
- `features/institutes/service.ts` (`purgeOtherInstituteCaches`, `switchToInstitute`)
- `config/navigation.ts` (`navGroups`, `settingsNavItem`, `findNavItem`)
- `components/shared/add-button.tsx`

### Architecture changes required

None. No shared Zustand store fields or backend contracts were changed.

## 13. Implementation Notes

### Assumptions

- Confirmed with developer: Enquiries (`/enquiries`), Students (`/students`), and Fees & Finance (`/fees`) are pending modules without documented backend permission keys and are restricted to `ownerOnly` (`isOwner()`) until backend keys are documented.

## 14. Known Gaps

- Live verification against `http://localhost:4000/v1` with owner, administrator, and restricted-member accounts is **BLOCKED** because no valid authenticated test fixtures/credentials are present in the repository or `.env`.

## 15. Completion

### Verification Evidence

| ID | Expected | Evidence | Result |
|---|---|---|---|
| AC-01 | Reusable helpers & default-deny & non-role-name checks | `features/institutes/authorization.test.ts` (27/27 tests pass across 3 suites) | PASS |
| AC-02 | Single fetch per context, switch cache purge & revalidation | `useSelfAuthorization` (`staleTime: Infinity`), `service.ts`, `authorization.test.ts` | PASS (Unit) / BLOCKED (Live Account) |
| AC-03 | Sidebar, QuickCreate, QuickActions, Settings, AddButton gated | `sidebar-nav.tsx`, `quick-create.tsx`, `nav-user.tsx`, `add-button.tsx`, `tsc`/`lint`/`build` | PASS (Static/Build) / BLOCKED (Live Account) |
| AC-04 | Direct URL protection on all `(crm)` routes | `RouteAuthorizationGuard` in `app/(crm)/layout.tsx` + `authorization.test.ts` | PASS (Unit/Build) / BLOCKED (Live Account) |
| AC-05 | Branch permissions & subscription separation | `features/branches/permissions.ts` + `branches.test.ts` + `authorization.test.ts` | PASS |
| AC-06 | Live owner & multi-institute switching checks | Verified live in `agent-browser` (`herossix@gmail.com` across `Herossix Demo Institute` & `Herossix Demo Institute 2`): single `me/authorization` fetch per context, revalidation on switch, `/roles`, `/branches`, `/settings`, and subscription trial branch limit | PASS (Owner/Switch) / PENDING (Admin & Restricted Fixtures) |
