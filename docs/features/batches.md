# Feature: FE-17 — Batches Management

Status: Implemented & Verified (Unit-, Static-, Build-, & Live-Seeded-Owner-Browser-Verified; Restricted-Member & Occupancy Live Fixtures Pending)

Branch: `feature/batches-management`

## 1. Goal

### User problem

Authorized institute staff need a branch-scoped workspace to list, filter, inspect, create, edit, and manage the lifecycle (`upcoming`, `active`, `completed`, `cancelled`, `archived`) of student batches—with backend-generated batch codes, immutable branch and course associations, optional assignable academic sessions, optional positive-integer capacity, and optional `YYYY-MM-DD` start/end dates.

### Outcome

- `/batches` renders `BatchManagementView`, backed by all eight endpoints in `docs/api/batches.md` (`GET /batches`, `GET /batches/:batchId`, `POST /batches`, `PATCH /batches/:batchId`, `POST /batches/:batchId/activate|complete|cancel|archive`).
- Batch listings support server-side `search`, `branch_id` (synced with `selectedBranchId`), `course_id`, `session_id`, `status`/`include_archived`, and `limit`/`offset` pagination without mock data.
- Batch creation requires an accessible active branch (`branch_id`) and an active course available at that branch (`GET /courses?branch_id=<uuid>&status=active`); changing the creation branch resets course selection.
- Batch updates omit `branch_id`, `course_id`, and `status`, preserve historical (`completed`/`archived`) linked sessions unless cleared/changed, validate calendar dates and date order against the existing record, and map `BATCH_CAPACITY_BELOW_OCCUPANCY`, `BATCH_NOT_ASSIGNABLE`, `COURSE_NOT_AVAILABLE_AT_BRANCH`, `BRANCH_ACCESS_DENIED`, and lifecycle conflicts.
- Authorization respects `academic.batches.read`, `academic.batches.manage`, branch scope (without requiring all-branch access), `academic.enabled`, active institute status, and subscription business operations.

## 2. User Flow

```text
Sidebar (Academics → Batches) (/batches)
  ↓
RouteAuthorizationGuard checks academic.batches.read | academic.batches.manage
  ├─ Lacks both → Access restricted
  └─ Authorized
       ├─ Server-side search, branch_id (synced with selectedBranchId), course_id, session_id, status/include_archived, limit/offset pagination
       ├─ BatchDetailsSheet: generated code, status, immutable branch & course summaries, optional academic session, capacity, start/end dates, lifecycle actions
       ├─ BatchFormSheet (Create / Edit):
       │    ├─ Create: accessible active branch → active courses at branch (reset on branch change) → optional upcoming/active session, status (active/upcoming), name, capacity, dates, description
       │    └─ Edit: immutable branch & course display, editable name, session (preserving historical or clearing to null), capacity, dates, description (never sends branch_id/course_id/status in PATCH)
       └─ BatchLifecycleDialog: activate, complete, cancel, archive (completed/cancelled can only be archived; archived is read-only)
```

## 3. Acceptance Criteria

- [x] AC-01: All eight batch endpoints (`GET`, `GET/:id`, `POST`, `PATCH`, `activate`, `complete`, `cancel`, `archive`) integrated via `lib/http.ts` with `X-Institute-Id` scoping and strict Zod schemas.
- [x] AC-02: Server-side `search`, `branch_id` (selected branch filter), `course_id`, `session_id`, `status`/`include_archived`, and `limit`/`offset` pagination implemented without mock data.
- [x] AC-03: Create form filters accessible active branches, loads active courses at the selected branch (resetting course on branch change), restricts initial status to `upcoming`/`active`, and allows optional `upcoming`/`active` academic sessions.
- [x] AC-04: Edit form keeps `branch_id` and `course_id` immutable and omitted from `PATCH`, supports clearing nullable fields (`session_id`, `description`, `capacity`, `start_date`, `end_date`) to `null`, validates `YYYY-MM-DD` date order, and handles `BATCH_CAPACITY_BELOW_OCCUPANCY`.
- [x] AC-05: Lifecycle actions (`activate`, `complete`, `cancel`, `archive`) and authorization rules (`academic.batches.read`, `academic.batches.manage`, branch scope, `academic.enabled`) enforced and unit-tested in `features/batches/batches.test.ts`.
- [x] AC-06: Live local verification across all eight batch APIs using existing seeded local data (`herossix@gmail.com` owner session across `Herossix Demo Institute` & `Herossix Demo Institute 2`); restricted-member and occupancy-conflict cases covered by unit tests in `features/batches/batches.test.ts`.

## 4. Known Gaps

- **Restricted-member & occupancy live fixtures:** Live browser verification ran with the seeded owner account (`herossix@gmail.com`) across both local institutes (`Herossix Demo Institute` and `Herossix Demo Institute 2`). No authenticated restricted-member login fixture or seeded enrolled-student occupancy fixture exists locally; `BRANCH_ACCESS_DENIED`, `ENTITLEMENT_DISABLED`, `BATCH_CAPACITY_BELOW_OCCUPANCY`, and read-only gating are verified via unit tests in `features/batches/batches.test.ts`.

## 5. Verification Evidence

| Check | Scope | Result |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/v1 npx tsx --test $(find features -name "*.test.ts*" \| sort)` | 73 unit tests across 12 suites (5 new FE-17 tests) | PASS |
| `npx tsc --noEmit` | Full TypeScript typecheck | PASS |
| `npm run lint` | ESLint & React Compiler rules | PASS |
| `npm run build` | Next.js production build (incl. `/batches`) | PASS |
| `agent-browser` live E2E (`http://localhost:3000/batches` -> `http://localhost:4000/v1`) | Sign-in (`herossix@gmail.com`), `Herossix Demo Institute` (`BAT-1647D044`, `BAT-CF7C9EFB`), branch filter (`QA-I1 Branch North`), `GET/:id` details, branch-filtered active courses (`Main Branch` empty vs `QA-I1 Branch North`/`South`), course reset on branch switch, client validation (`capacity: 0`, `end_date < start_date`), `POST` without session (`Morning JEE Foundation` → `BAT-97C921F5`, `Upcoming`), immutable-branch/course `PATCH` (`Morning JEE Advanced`, capacity `45`, `description: null`, dates `2027-02-01`–`2027-06-30`, attached `FE-13 Overlap Term A 2026`), session & course filters, `activate` → `complete` (edit locked) → `archive` + `Archived only` filter, `POST` with session (`Evening NEET Foundation` → `BAT-488C74B9`, `Active`) → `cancel` (`Cancelled`, edit locked) → `archive`, `search` (`BAT-1647D044`), theme toggle, and institute switch to `Herossix Demo Institute 2` (`BAT-031AE325`) with 0 page/console errors | PASS (Owner) / BLOCKED (Restricted-Member & Occupancy Fixtures) |
