# Feature: FE-11 — Employees Management

Status: Implemented & Verified (Unit-, Static-, Build-, & Live-Seeded-Owner-Browser-Verified; Non-Owner Restricted-Scope Fixtures Pending)

Branch: `feature/roles-permissions`

## 1. Goal

### User problem

Authorized institute owners and employee managers need a workspace to search, filter, paginate, inspect, create (from either an existing member or a new member), update employment terms, and manage lifecycle states for employees while keeping employment profiles cleanly separated from member personal information, CRM login access, and optional professor profiles.

### Outcome

- `/staff` provides the Employees Management workspace backed by all eight endpoints in `docs/api/employees.md` (`GET /employees`, `GET /employees/:employeeId`, `POST /employees`, `PATCH /employees/:employeeId`, `POST /employees/:employeeId/deactivate|reactivate|terminate|archive`).
- Employee creation supports both linking an existing member via reusable `MemberSelector` and creating a new member atomically via reusable member form fields (`MemberPersonalFields`, `MemberBranchAccessFields`, `MemberInitialRolesFields`, `MemberNotificationPreferencesFields`).
- Personal info edits delegate to the existing `MemberFormSheet` and `PATCH /members/:memberId` (never sending personal fields to `PATCH /employees/:employeeId`), and mutations invalidate affected employee, member, and subscription quota (`employees.limit`) queries.

## 2. User Flow

```text
Sidebar (People → Staff Management) or Settings → Staff management (/staff)
  ↓
RouteAuthorizationGuard checks employees.read | employees.manage
  ├─ Lacks both → Access restricted
  └─ Authorized
       ├─ Server-side search, status/employment_type/branch (selectedBranchId)/is_professor/joining_date filters, limit/offset pagination
       ├─ EmployeeDetailsSheet: auto-generated employee_code, employment terms, linked member summary & CRM access, nullable professor_profile
       ├─ EmployeeFormSheet (Create): Existing member (MemberSelector) OR New member (reused MemberFormFields)
       ├─ EmployeeFormSheet (Edit): designation, employment_type, joining_date, leaving_date ONLY (+ link to Edit personal info via MemberFormSheet)
       └─ EmployeeLifecycleDialog: deactivate, reactivate, terminate (optional leaving_date), archive
```

## 3. Acceptance Criteria

- [x] AC-01: All eight employee endpoints (`GET`, `GET/:id`, `POST`, `PATCH`, `deactivate`, `reactivate`, `terminate`, `archive`) integrated via `lib/http.ts` with `X-Institute-Id` context and Zod validation.
- [x] AC-02: Server-side search, `status`/`include_archived`, `employment_type`, `branch_id` (integrated with `selectedBranchId`), `is_professor`, `joining_date_from`/`joining_date_to`, and `limit`/`offset` pagination work without mock data.
- [x] AC-03: Both employee creation workflows (`member_id` via `MemberSelector` and inline `member` via reused member form sections) enforce strict payloads and display auto-generated `employee_code`.
- [x] AC-04: Employment edits only send `designation`, `employment_type`, `joining_date`, `leaving_date` to `PATCH /employees/:employeeId`; personal fields edit via existing `MemberFormSheet` (`PATCH /members/:memberId`) with bidirectional query invalidation.
- [x] AC-05: Per-institute `employees.limit` quota and `ENTITLEMENT_LIMIT_EXCEEDED`, owner protection, member status / `has_crm_access` separation, and nullable `professor_profile` handling are enforced.
- [x] AC-06: Live E2E verification with seeded local accounts against `http://localhost:4000/v1` (verified across `Herossix Demo Institute` and `Herossix Demo Institute 2` in `agent-browser`; non-owner/selected-branch restricted fixtures pending).

## 4. Known Gaps

- **Non-owner / selected-branch restricted live fixtures:** Live browser verification was executed using the seeded owner account across both institutes; non-owner `employees.read`-only, selected-branch `BRANCH_ACCESS_DENIED`, and `OWNER_PROTECTED` checks are verified by unit tests in `features/employees/employees.test.ts` and remain pending non-owner seeded credentials.

## 5. Verification Evidence

| Check | Scope | Result |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/v1 npx tsx --test features/employees/employees.test.ts ...` | 43 unit tests across 6 suites (5 new FE-11 tests) | PASS |
| `npx tsc --noEmit` | Full TypeScript typecheck | PASS |
| `npm run lint` | ESLint & React Compiler rules | PASS |
| `npm run build` | Next.js production build (incl. `/staff`) | PASS |
| `agent-browser` live E2E (`http://localhost:3000/staff` -> `http://localhost:4000/v1`) | Sign-in & institute switching (`Herossix Demo Institute` & `Herossix Demo Institute 2`), listing/search/status/branch/`is_professor` filters, existing-member creation (`EMP-C103BFA0` with `PROF-2B9FD64D`), new-member creation (`EMP-BAFEE333` with `Receptionist` role synced to `/members`), employment-only `PATCH`, personal info `PATCH` via `MemberFormSheet`, `deactivate` -> `reactivate` -> `terminate` (`2026-12-31`) -> `archive`, `2/2` `employees.limit` quota enforcement, and Settings navigation | PASS (Owner) |
