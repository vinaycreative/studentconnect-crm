# Feature: FE-11 — Employees Management

Status: Implemented (Unit-, Static-, Build-, & Proxy-Redirect-Verified; Authenticated Seeded-Account E2E Blocked Pending Local Credentials)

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
- [ ] AC-06: Live E2E verification with seeded local accounts against `http://localhost:4000/v1` (blocked — no local seeded account credentials in the workspace).

## 4. Known Blockers

- **Seeded local credentials:** No seeded owner/admin/restricted account credentials exist in this workspace, blocking live authenticated verification against `http://localhost:4000/v1` (including live `ENTITLEMENT_LIMIT_EXCEEDED` and both creation workflows).

## 5. Verification Evidence

| Check | Scope | Result |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/v1 npx tsx --test features/employees/employees.test.ts ...` | 43 unit tests across 6 suites (5 new FE-11 tests) | PASS |
| `npx tsc --noEmit` | Full TypeScript typecheck | PASS |
| `npm run lint` | ESLint & React Compiler rules | PASS |
| `npm run build` | Next.js production build (incl. `/staff`) | PASS |
| `curl -s -I http://localhost:3000/staff` | Unauthenticated proxy guard redirect (`307 -> /?next=%2Fstaff`) | PASS |
