# Feature: FE-13 — Academic Sessions Management

Status: Implemented & Verified (Unit-, Static-, Build-, & Live-Seeded-Owner-Browser-Verified; Restricted-Member Live Fixture Pending)

Branch: `feature/academic-sessions`

## 1. Goal

### User problem

Authorized institute owners and academic session managers need an institute-wide workspace to search, filter, paginate, inspect, create, edit, and transition lifecycle states (`upcoming`, `active`, `completed`, `archived`) for academic sessions—without global branch filtering, without rejecting overlapping date ranges, and while strictly enforcing backend status authority, all-branch authorization, `academic.sessions.*` permissions, and the `academic.enabled` subscription entitlement.

### Outcome

- `/sessions` renders `AcademicSessionManagementView`, backed by all seven endpoints in `docs/api/academic-sessions.md` (`GET /academic-sessions`, `GET /academic-sessions/:sessionId`, `POST /academic-sessions`, `PATCH /academic-sessions/:sessionId`, `POST /academic-sessions/:sessionId/activate|complete|archive`).
- Academic sessions remain strictly institute-wide (no `selectedBranchId` or `branch_id` filters), allow overlapping date ranges and multiple concurrent active sessions, and display server-returned statuses (`upcoming`, `active`, `completed`, `archived`) without client-side date derivation.
- Mutations require `academic.sessions.manage`, all-branch authorization (`is_owner` or `branch_access_type: "all"`), active institute status, eligible subscription, and `academic.enabled` entitlement; `409 SESSION_NAME_CONFLICT` renders as a field-level error on the session name input.

## 2. User Flow

```text
Sidebar (Academics → Sessions) (/sessions)
  ↓
RouteAuthorizationGuard checks academic.sessions.read | academic.sessions.manage
  ├─ Lacks both → Access restricted
  └─ Authorized
       ├─ Server-side search, status/include_archived, start/end date bounds, limit/offset pagination (no branch_id)
       ├─ AcademicSessionDetailsSheet: backend status, dates, timestamps, UUID, lifecycle actions
       ├─ AcademicSessionFormSheet (Create / Edit): name, start_date, end_date; SESSION_NAME_CONFLICT mapped to name field error
       └─ AcademicSessionLifecycleDialog: activate, complete, archive (no delete/restore/deactivate)
```

## 3. Acceptance Criteria

- [x] AC-01: All seven academic session endpoints (`GET`, `GET/:id`, `POST`, `PATCH`, `activate`, `complete`, `archive`) integrated via `lib/http.ts` with `X-Institute-Id` scoping and strict Zod validation.
- [x] AC-02: Server-side `search`, `status`/`include_archived`, `start_date_from`/`start_date_to`/`end_date_from`/`end_date_to`, and `limit`/`offset` pagination work without mock data or global branch filters.
- [x] AC-03: Create and edit forms manage `name`, `start_date`, and `end_date` (allowing overlapping date ranges and equal dates), display server-returned statuses, and surface `SESSION_NAME_CONFLICT` as a field-level form error.
- [x] AC-04: Activate, complete, and archive lifecycle actions update backend status and invalidate institute-scoped session queries cleanly.
- [x] AC-05: Authorization enforces `academic.sessions.read` / `academic.sessions.manage`, all-branch mutation authority, `academic.enabled` entitlement, active institute, and subscription eligibility.
- [ ] AC-06: Restricted-member live E2E verification (blocked: no authenticated restricted-member login fixture exists locally; verified via unit tests in `features/sessions/sessions.test.ts`).

## 4. Known Gaps

- **Restricted-member live fixture:** Live browser verification ran with the seeded owner account (`herossix@gmail.com`) across both local institutes (`Herossix Demo Institute` and `Herossix Demo Institute 2`). No authenticated restricted-member (read-only or selected-branch) login fixture exists locally; restricted-member and `BRANCH_ACCESS_DENIED` / `ENTITLEMENT_DISABLED` behaviors are verified via unit tests in `features/sessions/sessions.test.ts`.

## 5. Verification Evidence

| Check | Scope | Result |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/v1 npx tsx --test features/sessions/sessions.test.ts ...` | 53 unit tests across 8 suites (5 new FE-13 tests) | PASS |
| `npx tsc --noEmit` | Full TypeScript typecheck | PASS |
| `npm run lint` | ESLint & React Compiler rules | PASS |
| `npm run build` | Next.js production build (incl. `/sessions`) | PASS |
| `agent-browser` live E2E (`http://localhost:3000/sessions` -> `http://localhost:4000/v1`) | Sign-in (`herossix@gmail.com`), `Herossix Demo Institute` (`QA-I1 Session 2026-2027`, overlapping `FE-13 Overlap Term A 2026` & `FE-13 Overlap Term B (Edited)`), `409 SESSION_NAME_CONFLICT` field error, `GET/:id`, `PATCH`, concurrent `activate`, `complete`, `archive` + `Archived only` filter, `search` & `start_date_from` filters, and institute switch to `Herossix Demo Institute 2` (`FE-13 I2 Spring Cohort 2027`) with 0 page/console errors | PASS (Owner) / BLOCKED (Restricted-Member Fixture) |
