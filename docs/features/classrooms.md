# Feature: FE-16 — Classrooms Management

Status: Implemented & Verified (Unit-, Static-, Build-, & Live-Seeded-Owner-Browser-Verified; Restricted-Member Live Fixture Pending)

Branch: `feature/classrooms-management`

## 1. Goal

### User problem

Authorized institute staff need a branch-scoped workspace to list, filter, inspect, create, edit, and manage the lifecycle (`active`, `inactive`, `archived`) of physical classrooms—with automatically generated classroom codes, structured amenities (`seating_type`, boolean facilities, unique equipment up to 30 items, amenity notes), optional positive-integer capacity, and immutable branch ownership.

### Outcome

- `/classrooms` renders `ClassroomManagementView`, backed by all seven endpoints in `docs/api/classrooms.md` (`GET /classrooms`, `GET /classrooms/:classroomId`, `POST /classrooms`, `PATCH /classrooms/:classroomId`, `POST /classrooms/:classroomId/deactivate|reactivate|archive`).
- Classroom listings apply the selected branch filter (`selectedBranchId`) alongside server-side `search`, `status`/`include_archived`, and `limit`/`offset` pagination without mock data.
- Classroom creation requires an accessible active branch (`branch_id`); classroom updates omit `branch_id` because branch ownership is immutable.
- Amenities strictly enforce the 11 documented fields (`has_projector`, `has_smart_board`, `has_whiteboard`, `has_ac`, `has_audio_system`, `has_wifi`, `has_recording_setup`, `is_wheelchair_accessible`, `seating_type`, `equipment`, `notes`) with case-insensitive unique equipment up to 30 items.
- Authorization respects `academic.classrooms.read`, `academic.classrooms.manage`, branch scope (without requiring all-branch access), `academic.enabled`, active institute status, and subscription business operations.

## 2. User Flow

```text
Sidebar (Academics → Classrooms) (/classrooms)
  ↓
RouteAuthorizationGuard checks academic.classrooms.read | academic.classrooms.manage
  ├─ Lacks both → Access restricted
  └─ Authorized
       ├─ Server-side search, branch_id (synced with selectedBranchId), status/include_archived, limit/offset pagination
       ├─ ClassroomDetailsSheet: generated code, branch ownership, capacity, description, seating type, 8 facility flags, equipment, notes, lifecycle actions
       ├─ ClassroomFormSheet (Create / Edit): accessible active branch selector on create (immutable branch display on edit), name, optional capacity (positive integer or null), description, structured amenities
       └─ ClassroomLifecycleDialog: deactivate, reactivate, archive (no hard-delete or restore from archive)
```

## 3. Acceptance Criteria

- [x] AC-01: All seven classroom endpoints (`GET`, `GET/:id`, `POST`, `PATCH`, `deactivate`, `reactivate`, `archive`) integrated via `lib/http.ts` with `X-Institute-Id` scoping and strict Zod validation.
- [x] AC-02: Server-side `search`, `branch_id` (selected branch filter), `status`/`include_archived`, and `limit`/`offset` pagination work without mock data.
- [x] AC-03: Create and edit forms display generated codes, enforce positive-integer-or-null `capacity`, enforce strict `amenities` (`{}` default, 6 `seating_type` values, max 30 case-insensitive unique equipment items), and never send `branch_id` on `PATCH`.
- [x] AC-04: Deactivate, reactivate, and archive lifecycle actions update backend status and invalidate institute-scoped classroom queries.
- [x] AC-05: Authorization enforces `academic.classrooms.read`, `academic.classrooms.manage`, branch-scoped access, active branch creation, and `academic.enabled`.
- [x] AC-06: Live local verification across all 7 classroom APIs, amenities validation, branch filtering, lifecycle transitions, and multi-institute switching (`Herossix Demo Institute` & `Herossix Demo Institute 2`) via `agent-browser`; restricted-member/inactive-branch live fixture unavailable locally and covered by unit tests in `features/classrooms/classrooms.test.ts`.

## 4. Known Gaps

- **Restricted-member live fixture:** Live browser verification ran with the seeded owner account (`herossix@gmail.com`) across both local institutes (`Herossix Demo Institute` and `Herossix Demo Institute 2`). No authenticated restricted-member (read-only or selected-branch) login fixture exists locally; branch-scope restrictions (`BRANCH_ACCESS_DENIED`, `BRANCH_NOT_ACTIVE`, `ENTITLEMENT_DISABLED`) and read-only gating are verified via unit tests in `features/classrooms/classrooms.test.ts`.

## 5. Verification Evidence

| Check | Scope | Result |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/v1 npx tsx --test $(find features -name "*.test.ts*" \| sort)` | 68 unit tests across 11 suites (5 new FE-16 tests) | PASS |
| `npx tsc --noEmit` | Full TypeScript typecheck | PASS |
| `npm run lint` | ESLint & React Compiler rules | PASS |
| `npm run build` | Next.js production build (incl. `/classrooms`) | PASS |
| `agent-browser` live E2E (`http://localhost:3000/classrooms` -> `http://localhost:4000/v1`) | Sign-in (`herossix@gmail.com`), `Herossix Demo Institute` (`CLS-6E23F223`, `CLS-2F15ACF6`), branch filter (`QA-I1 Branch North`), client validation (case-insensitive duplicate `"microscope"` & capacity `0`), `POST` (`Newton Physics Laboratory` → `CLS-AC8C1923` with `lab_stations`, `has_projector: true`, `has_ac: false`, `has_wifi: true`, equipment, notes), `GET/:id` inspection, immutable-branch `PATCH` (`Newton Optics Laboratory`, capacity `42`, `description: null`, added `Spectrometer`), `deactivate` → `reactivate` → `archive` + `Archived only` filter, `search` (`CLS-2F15ACF6`), theme toggle, and institute switch to `Herossix Demo Institute 2` (`CLS-FF7B8AD0`, `CLS-4F5DD578`) with 0 page/console errors | PASS (Owner) / BLOCKED (Restricted-Member Fixture) |
