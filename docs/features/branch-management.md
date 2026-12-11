# Feature: Branch Management & API Integration (FE-06)

Status: Implemented (Unit- & Build-Verified; Live Seeded-Account E2E Verification Blocked on Missing Test Credentials / Chrome Remote Debugging)

Branch: `feature/branch-management`

## 1. Goal

### User problem

Institutes operate across one or more physical or operational branches. Currently the Settings → Branches section is a static card with no branch listing, details, creation, editing, or lifecycle management.

### Outcome

Authorized CRM members can view paginated branches filtered by status, inspect full branch details, create and edit branches with strict contract validation, activate/deactivate/archive branches with default-branch replacement selection when required, and promote an active branch to institute default—while respecting institute isolation, RBAC permissions, branch scope, subscription eligibility, and usage limits.

## 2. User Flow

```text
CRM Sidebar / Settings → Branches (/branches)
  ↓
Resolve active institute + GET /institutes/:instituteId/me/authorization + subscription/usage
  ├─ Lacks branches.read & branches.manage → Permission denied state (no branch data exposed)
  └─ Has branches.read or branches.manage
       ↓
     GET /institutes/:instituteId/branches (status / include_archived / limit / offset)
       ├─ Loading / Empty / Error / Populated Table
       ├─ Click row / View details → BranchDetailsSheet (GET .../branches/:branchId)
       ├─ Add branch → BranchFormSheet (POST .../branches)
       ├─ Edit branch (non-archived) → BranchFormSheet (PATCH .../branches/:branchId)
       └─ Lifecycle actions (Activate / Deactivate / Archive / Set Default)
            → Confirmation Dialog (with eligible replacement selector if default)
            → POST .../activate | deactivate | archive | set-default
            → Refresh branch queries, authorization, and usage
```

## 3. Requirements

### Must Have

- Integrate all eight documented branch APIs (`GET` list, `GET` detail, `POST` create, `PATCH` update, `POST` deactivate, `POST` activate, `POST` archive, `POST` set-default).
- Integrate `GET /institutes/:instituteId/me/authorization` to resolve `is_owner`, `effective_permissions`, and `branch_access` (`is_all_branches`, `branch_ids`, `branches`) per active institute.
- Server-side limit/offset pagination and status filtering (`active`, `inactive`, `archived`, `include_archived`).
- Branch details view (`GET /institutes/:instituteId/branches/:branchId`).
- Create & edit branch forms with exact field validation, normalization, nullable field clearing (`null`), and strict payload schemas (no unknown fields, no empty-string substitutes).
- Lifecycle confirmations for activate, deactivate, archive, and set-default, including eligible active replacement selection when deactivating/archiving the default branch or when backend returns `409 DEFAULT_BRANCH_REPLACEMENT_REQUIRED`.
- Isolate TanStack Query caches by active institute UUID and refresh affected branch, authorization, and usage data after mutations.
- Respect `branches.read` / `branches.manage`, `is_all_branches` / `is_owner`, `business_operations_enabled`, institute active status, and `branches.limit`.
- Loading, empty, error, and success states following `docs/DESIGN.md`.

### Out of Scope

- Global operational branch switcher in the CRM header/sidebar.
- Role management, member branch-access assignment UI, or unrelated CRM modules.

## 4. Acceptance Criteria

- [x] AC-01: Branch list renders server-paginated results from `GET /institutes/:instituteId/branches` with status/include_archived filtering and never sends undocumented query params.
- [x] AC-02: Branch details view loads via `GET /institutes/:instituteId/branches/:branchId` and handles `404 BRANCH_NOT_FOUND` / `403 BRANCH_ACCESS_DENIED`.
- [x] AC-03: Create and edit forms validate all documented fields, send strict payloads (nullable clearing via `null` on `PATCH`), and refresh queries on success.
- [x] AC-04: Activate, deactivate, archive, and set-default confirm actions via dialog, support replacement selection for default branches, and handle all lifecycle error codes.
- [x] AC-05: Institute switching isolates and resets branch caches/UI state cleanly; restricted members without `branches.read`/`branches.manage`, selected-branch members, unsubscribed institutes, and limit-exceeded states are handled accurately.
- [ ] AC-06: Technical checks (`tsc --noEmit`, `eslint`, `next build`), unit tests, and live local verification pass. (Unit tests + static/build + HTTP route checks pass; live seeded-account UI verification blocked.)

## 5. Architecture Check

### Does this fit the existing architecture?

Yes. Uses `features/branches/` (schemas, types, keys, errors, api, permissions, hooks, components), `features/institutes/` (active institute context, `useSelfAuthorization`, `useInstituteEntitlements`), `features/subscriptions/`, and `lib/http.ts`.

### Existing patterns to reuse

- `lib/http.ts` (`http`, `HttpError`)
- `features/institutes/` (`useInstitute`, `useInstituteEntitlements`, `useSelfAuthorization`, `instituteQueryKeys`)
- `features/subscriptions/` (`useCurrentSubscription`, `useSubscriptionUsage`, `selectInstituteUsageMetric`)
- `features/auth/schema.ts` (`instituteBranchSchema`, `apiDataEnvelopeSchema`)
- `components/shared/` (`PageHeader`, `StatGrid`, `SectionCard`, `StatusBadge`)
- `components/ui/` (`Dialog`, `Sheet`, `Select`, `DropdownMenu`, `Button`, `Badge`, `Alert`, `Input`, `Textarea`, `Field`, `Skeleton`, `Table`)

### Architecture changes required

None. Adds `components/ui/dialog.tsx` (`@base-ui/react/dialog` primitive matching `components/ui/sheet.tsx`) and `GET /institutes/:instituteId/me/authorization` helper in `features/institutes/`.

## 6. Pages & UI

### Pages / Routes

- `app/(crm)/branches/page.tsx` — Dedicated Branch Management workspace (`/branches`).
- `config/navigation.ts` — Adds `Branches` navigation item to sidebar Main menu.
- `features/settings/settings-sections.tsx` — Links the Branches settings card to `/branches`.

### Components

- `BranchManagementView` — Quota/status stats, eligibility/permission banners, status filter, server pagination, branch table/actions.
- `BranchDetailsSheet` — Live branch details drawer (`GET .../branches/:branchId`).
- `BranchFormSheet` — Create & edit branch form drawer (`POST` / `PATCH`).
- `BranchLifecycleDialog` — Confirmation dialog for activate, deactivate, archive, and set-default with replacement selector.

### Relevant States

- Loading, Empty, Error (403 permission denied, 404, network/server), Success (Sonner toasts), Validation, Disabled (subscription/institute status/quota/permissions/archived).

## 7. Data & API

### Data

| Data | Source | Purpose |
|---|---|---|
| Self authorization | `GET /institutes/:instituteId/me/authorization` | Effective permissions & branch scope |
| Branch list | `GET /institutes/:instituteId/branches` | Paginated, status-filtered list |
| Branch detail | `GET /institutes/:instituteId/branches/:branchId` | Fresh detail view |
| Create / Update / Lifecycle | `POST`/`PATCH` `/institutes/:instituteId/branches*` | Mutations |
| Usage limits | `GET /subscriptions/usage` / `current` | `branches.limit` quota display |

### API Flow

```text
Page / Component → Branch / Auth Hook → TanStack Query → features/branches/api.ts → lib/http.ts → Backend REST API
```

### Local State

- Active filter (`statusFilter`), pagination (`limit`, `offset`), open dialog/sheet targets (`detailsBranchId`, `formState`, `lifecycleState`).

## 8. Dependencies

### Existing Features

- `features/institutes` — Active institute UUID, switching, entitlements, self-authorization.
- `features/subscriptions` — Usage metric selectors for `branches.limit`.
- `features/auth` — `instituteBranchSchema` & session.

### Infrastructure

- `lib/http.ts`, `lib/query-client.ts`, `components/ui/dialog.tsx`, `components/ui/sheet.tsx`.

## 9. Implementation Plan

1. Added `selfAuthorization` schema, API, and `useSelfAuthorization` hook in `features/institutes/`.
2. Implemented `features/branches/` (`schema.ts`, `types.ts`, `keys.ts`, `errors.ts`, `permissions.ts`, `api.ts`, hooks, `index.ts`).
3. Added `components/ui/dialog.tsx`, updated `StatusBadge` for `Archived`, built branch UI components, wired `/branches`, `config/navigation.ts`, and `SettingsSections`.
4. Added unit tests (`features/branches/branches.test.ts`), ran typecheck/lint/build, and checked HTTP routes against local server.

## 10. Files

- `features/institutes/schema.ts`, `features/institutes/types.ts`, `features/institutes/api.ts`, `features/institutes/hooks/use-self-authorization.ts`, `features/institutes/index.ts`
- `features/branches/*`
- `components/ui/dialog.tsx`, `components/shared/status-badge.tsx`
- `features/settings/settings-sections.tsx`
- `app/(crm)/branches/page.tsx`, `config/navigation.ts`, `features/auth/constants.ts`

## 11. Edge Cases

- Editing nullable fields back to `null` vs leaving unchanged vs rejecting empty string payloads.
- Deactivating or archiving the default branch (with or without another active branch available).
- Backend returning `409 DEFAULT_BRANCH_REPLACEMENT_REQUIRED` dynamically.
- Selected-branch member with `branches.read`/`branches.manage` (cannot create or set-default; sees `403 BRANCH_ACCESS_DENIED` on unauthorized branch).
- Member without `branches.read`/`branches.manage` (cannot list branches; graceful permission view via `me/authorization`).
- Unsubscribed (`business_operations_enabled: false`), non-active institute, or `branches.limit` exceeded.
- Institute switching while sheet/dialog or paginated query is open.
- Trailing page becoming empty after archive/filter change.

## 12. Testing Plan

- Unit tests for Zod validation, patch diffing, error mapping, permission/scope/lifecycle helpers, API calls, and query key isolation.
- `npx tsc --noEmit`, `npm run lint`, `npm run build`.
- Live verification against `http://localhost:4000/v1` and `http://localhost:3000` with seeded accounts (including institute switching and restricted member access).

## 13. Implementation Notes

### Planned vs Actual

- Added `components/ui/dialog.tsx` (`@base-ui/react/dialog`) for accessible confirmation dialogs instead of custom modal markup.
- Keyed `BranchFormContent` and `BranchLifecycleDialogBody` by open target so form/dialog state resets cleanly without `useEffect` `setState` calls (complying with React Compiler ESLint rules).

### Assumptions

- Local seeded account credentials are not stored in the repository; live authenticated browser E2E flows remain pending user-supplied credentials and Chrome DevTools remote debugging.

## 14. Known Gaps

- Live authenticated E2E verification against `http://localhost:4000/v1` with seeded owner, multi-institute, and restricted member accounts is **BLOCKED** pending local account credentials and Chrome remote debugging (`DevToolsActivePort` missing).

## 15. Completion

### Final Status

Implemented — Unit tests (`5/5` in `features/branches/branches.test.ts`, `14/14` in `features/institutes/institute-context.test.ts`), `npx tsc --noEmit`, `npm run lint`, `npm run build`, and local HTTP route checks (`/`, `/branches`, `/settings`) passed. Live authenticated verification with seeded local accounts is blocked on missing local credentials and Chrome remote debugging.

### Verification Evidence

| ID | Expected | Evidence | Result |
|---|---|---|---|
| AC-01 | Server-paginated `GET /branches` with status/include_archived filtering | Unit test (`calls all eight branch endpoints...`) + `BranchManagementView` | PASS (Unit/Build) / BLOCKED (Live Account) |
| AC-02 | `GET /branches/:branchId` detail view & 403/404 handling | Unit test + `BranchDetailsSheet` + `getBranchErrorMessage` | PASS (Unit/Build) / BLOCKED (Live Account) |
| AC-03 | Strict create/patch validation, null clearing, query refresh | Unit tests (`validates branch form inputs...`, `isolates branch query caches...`) | PASS (Unit/Build) / BLOCKED (Live Account) |
| AC-04 | Lifecycle confirmations, replacement selection, error mapping | Unit tests + `BranchLifecycleDialog` | PASS (Unit/Build) / BLOCKED (Live Account) |
| AC-05 | Institute isolation, permission/scope/subscription/limit enforcement | Unit tests (`enforces permissions...`, `isolates branch query caches...`) | PASS (Unit/Build) / BLOCKED (Live Account) |
| AC-06 | Technical checks + live verification | `tsx --test` (`19/19`), `tsc --noEmit`, `npm run lint`, `npm run build`, HTTP 200/307 checks | PASS (Static/Unit/Build) / BLOCKED (Live Chrome & Seeded Login) |
