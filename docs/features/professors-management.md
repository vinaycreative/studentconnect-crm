# Feature: FE-12 — Professors Management

Status: Implemented & Verified (Unit-, Static-, Build-, & Live-Seeded-Owner-Browser-Verified; Non-Owner Restricted-Scope Fixtures Pending)

Branch: `feature/professors-management`

## 1. Goal

### User problem

Authorized institute owners and professor managers need a centralized workspace to search, filter, paginate, inspect, create (from either an existing member or a new member), update qualifications/teaching experience/biography, and manage lifecycle states for professors—supporting both external professors without employee profiles and professors linked to existing employee profiles—while keeping professor profiles independent of member personal information, employee status, and CRM login access.

### Outcome

- `/professors` provides the Professors Management workspace backed by all seven endpoints in `docs/api/professors.md` (`GET /professors`, `GET /professors/:professorId`, `POST /professors`, `PATCH /professors/:professorId`, `POST /professors/:professorId/deactivate|reactivate|archive`).
- Professor creation supports both linking an existing active member (including existing employees) via reusable `MemberSelector` and creating a new member atomically via reusable member form fields (`MemberPersonalFields`, `MemberBranchAccessFields`, `MemberInitialRolesFields`, `MemberNotificationPreferencesFields`).
- Professional profile edits only send `qualifications`, `teaching_experience_months` (JSON integer `0–1200` or `null`, preserving `0`), and `bio` to `PATCH /professors/:professorId`; personal details delegate to `MemberFormSheet` (`PATCH /members/:memberId`), and mutations invalidate affected professor, employee, member, and subscription queries.

## 2. User Flow

```text
Sidebar (People → Professors) (/professors)
  ↓
RouteAuthorizationGuard checks professors.read | professors.manage
  ├─ Lacks both → Access restricted
  └─ Authorized
       ├─ Server-side search, status/include_archived, is_employee, branch (selectedBranchId), min_experience_months filters, limit/offset pagination
       ├─ ProfessorDetailsSheet: auto-generated professor_code, qualifications/experience/bio, linked member summary & CRM access, nullable employee_profile
       ├─ ProfessorFormSheet (Create): Existing member (MemberSelector) OR New member (reused MemberFormFields)
       ├─ ProfessorFormSheet (Edit): qualifications, teaching_experience_months, bio ONLY (+ link to Edit personal info via MemberFormSheet)
       └─ ProfessorLifecycleDialog: deactivate, reactivate, archive (no terminate/delete)
```

## 3. Acceptance Criteria

- [x] AC-01: All seven professor endpoints (`GET`, `GET/:id`, `POST`, `PATCH`, `deactivate`, `reactivate`, `archive`) integrated via `lib/http.ts` with `X-Institute-Id` context and strict Zod validation.
- [x] AC-02: Server-side search, `status`/`include_archived`, `branch_id` (`selectedBranchId`), `is_employee`, `min_experience_months`, and `limit`/`offset` pagination work without mock data.
- [x] AC-03: Both professor creation workflows (`member_id` via `MemberSelector` and inline `member` via reused member form sections) enforce strict payloads and display auto-generated `professor_code`.
- [x] AC-04: Professor edits only send `qualifications`, `teaching_experience_months` (integer `0–1200` or `null`), and `bio` to `PATCH /professors/:professorId`; personal fields edit via `MemberFormSheet` (`PATCH /members/:memberId`) with bidirectional query invalidation across professors, employees, and members.
- [x] AC-05: Nullable `employee_profile`, external professors without employee profiles, independent professor/employee/member/CRM statuses, owner protection, and `ENTITLEMENT_LIMIT_EXCEEDED` error/quota handling are enforced.
- [x] AC-06: Live E2E verification with seeded local accounts against `http://localhost:4000/v1` (verified across `Herossix Demo Institute` and `Herossix Demo Institute 2` in `agent-browser`; non-owner/selected-branch restricted fixtures pending; `ENTITLEMENT_LIMIT_EXCEEDED` verified by unit test since the active 14-day trial did not cap external professors).

## 4. Known Gaps

- **Non-owner / selected-branch restricted live fixtures:** Live browser verification used the seeded owner account across both institutes; non-owner `professors.read`-only, selected-branch `BRANCH_ACCESS_DENIED`, and `OWNER_PROTECTED` checks are verified by unit tests in `features/professors/professors.test.ts` and remain pending non-owner seeded credentials.
- **Live `ENTITLEMENT_LIMIT_EXCEEDED` trigger:** Unit tests verify `ENTITLEMENT_LIMIT_EXCEEDED` mapping and quota blocking; live professor creation on the 14-day trial (`Herossix Demo Institute`, where `employees.limit` was `1 / 2`) was not capped by a professor quota.

## 5. Verification Evidence

| Check | Scope | Result |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/v1 npx tsx --test features/professors/professors.test.ts ...` | 48 unit tests across 7 suites (5 new FE-12 tests) | PASS |
| `npx tsc --noEmit` | Full TypeScript typecheck | PASS |
| `npm run lint` | ESLint & React Compiler rules | PASS |
| `npm run build` | Next.js production build (incl. `/professors`) | PASS |
| `agent-browser` live E2E (`http://localhost:3000/professors` -> `http://localhost:4000/v1`) | Sign-in (`herossix@gmail.com`), `Herossix Demo Institute` & `Herossix Demo Institute 2` (linked employee `PROF-2B9FD64D` / `EMP-C103BFA0` Archived), filters (`search`, `status`, `is_employee`, `branch_id`, `min_experience_months`), existing-employee creation (`PROF-045C3077` linked to `EMP-F435479C`), new-member external creation (`PROF-5750F6D7`, `0 months`, `Professor` role, synced to `/members` & `/staff`), professor-only `PATCH`, personal info `PATCH` via `MemberFormSheet`, `deactivate` -> `reactivate`, and `archive` (`PROF-EC40968F`) + `Archived only` filter with 0 console/page errors | PASS (Owner) |
