# Feature: FE-09 — Roles & Permissions Management

Status: Implemented (Unit-, Build-, & Live-Owner-Verified; Non-Owner Role/Delegation E2E Pending Fixtures)

Branch: `feature/roles-permissions`

## 1. Goal

### User problem

Authorized institute owners and managers need a workspace to inspect the backend permission catalog by module, list and inspect roles, create custom roles, edit custom role details/permissions, customize non-administrator predefined role permissions, and archive unused custom roles while respecting predefined system role protection, Administrator permission protection, delegation rules, and subscription restrictions.

### Outcome

`/roles` provides a centralized Roles & Permissions workspace backed by `docs/api/permissions.md` endpoints (`GET /permissions`, `GET /roles`, `GET /roles/:roleId`, `POST /roles`, `PATCH /roles/:roleId`, `PUT /roles/:roleId/permissions`, `POST /roles/:roleId/archive`), with grouped-by-module permission selection (individual and per-module toggles), strict payload normalization, error mapping, and automatic invalidation + refetch of `me/authorization` after every role or permission mutation.

## 2. User Flow

```text
Sidebar (People → Roles & Permissions) or Settings → Roles & permissions (/roles)
  ↓
RouteAuthorizationGuard checks roles.manage | members.manage via useAuthorization()
  ├─ Lacks both → Access restricted
  └─ Authorized (read-only if members.manage only; full mutations if roles.manage + active institute + eligible subscription)
       ├─ Roles table (status filter: all/active/inactive/archived + search)
       ├─ Permission catalog grid (grouped by backend module)
       ├─ View role details → RoleDetailsSheet (GET .../roles/:roleId)
       ├─ Create custom role / Edit custom role / Customize predefined role → RoleFormSheet
       └─ Archive custom role → RoleArchiveDialog (POST .../archive)
            → Invalidates role queries + invalidates & refetches me/authorization before closing
```

## 3. Requirements

### Must Have

- List roles with status filtering (`all`, `active`, `inactive`, `archived`) via `GET /institutes/:instituteId/roles`.
- View role details and assigned permissions grouped by module via `GET /institutes/:instituteId/roles/:roleId`.
- Display the dynamic permission catalog grouped by module via `GET /institutes/:instituteId/permissions` (never hardcoded).
- Support selecting and deselecting permissions individually or by module (`Checkbox` with indeterminate module state).
- Create custom roles (`POST /roles`), edit custom role name/description/status/permissions (`PATCH /roles/:roleId`), replace permissions (`PUT /roles/:roleId/permissions`), and archive eligible custom roles (`POST /roles/:roleId/archive`).
- Respect predefined system role protection (no rename, deactivate, or archive), Administrator permission protection (permissions cannot be removed), delegation authority (`PRIVILEGE_ESCALATION`), and subscription/institute-active checks.
- Invalidate and refetch `GET /institutes/:instituteId/me/authorization` after role or permission mutations before rendering updated permission-dependent UI.

### Out of Scope

- Member role assignments (`PUT/POST/DELETE /members/:memberId/roles`) and member branch access assignments.

## 4. Acceptance Criteria

- [x] AC-01: Roles list supports status filtering (`all`, `active`, `inactive`, `archived`) and search without hardcoded roles.
- [x] AC-02: Role details sheet loads fresh `GET /roles/:roleId` and groups assigned permissions by module.
- [x] AC-03: Permission catalog renders dynamically grouped by module and supports individual and module-level selection/deselection.
- [x] AC-04: Create, edit, replace-permissions, and archive flows validate strict payloads, enforce predefined/Administrator/delegation/subscription rules, and map all documented error codes.
- [x] AC-05: Role and permission mutations invalidate role caches and invalidate + refetch `me/authorization` before settling.
- [ ] AC-06: Live seeded-account verification against `http://localhost:4000/v1` (blocked — no seeded credentials present in the workspace).

## 5. Architecture Check

### Does this fit the existing architecture?

Yes. Follows `features/roles/` (`schema.ts`, `types.ts`, `keys.ts`, `errors.ts`, `permissions.ts`, `api.ts`, `hooks/*`, `components/*`, `roles.test.ts`, `index.ts`), reusing `features/institutes/`, `lib/http.ts`, `components/ui/`, and `components/shared/`.

## 14. Known Gaps

- Live verification against `http://localhost:4000/v1` with local seeded accounts is **BLOCKED** because no test credentials/fixtures are stored in the repository or `.env`.

## 15. Completion

### Verification Evidence

| ID | Expected | Evidence | Result |
|---|---|---|---|
| AC-01 | Roles list & status filtering | `features/roles/roles.test.ts` + live browser check (`All statuses`, `Archived only` -> `GET /roles?status=archived` 200) | PASS |
| AC-02 | Role details & grouped permissions | `RoleDetailsSheet` + live `GET /roles/:roleId` 200 on `Administrator` & custom roles | PASS |
| AC-03 | Dynamic grouped catalog + individual/module toggle | Live `GET /permissions` (24 permissions across 7 modules) + module/individual toggles in `RoleFormSheet` | PASS |
| AC-04 | Strict payloads, protections, delegation, error mapping | Live `POST /roles` (201), `PUT /roles/:id/permissions` (200), `PATCH /roles/:id` (200), `POST /roles/:id/archive` (200), protected `Administrator` & predefined `Accountant` checks + `roles.test.ts` | PASS (Owner) / PENDING (Non-Owner Delegation) |
| AC-05 | Invalidate & refetch `me/authorization` after mutations | `refreshRoleRelatedQueries` fixed (`refetchType: "none"` + `refetchQueries`) + live network verified 1 `me/authorization` 200 per mutation | PASS |
| AC-06 | Live seeded-account verification | Live owner verification passed via `agent-browser`; non-owner admin/restricted member credentials not provided | PASS (Owner) / BLOCKED (Non-Owner Fixtures) |
