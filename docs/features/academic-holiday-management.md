# FE-07 — Academic Holiday Management

Status: Implemented; local verification complete with test-fixture cleanup pending confirmation

Branch: `feature/academic-holiday-management`

## 1. Goal

### User problem

Staff can see holidays in the timetable and lecture calendars, but cannot manage the holiday records that control future timetable generation.

### Outcome

Authorized staff can list, filter, create, edit, and permanently delete institute-wide or branch-specific holidays. Holidays remain visible and inspectable from the existing academic calendar.

## 2. User Flow

```text
Academics → Holidays
    ↓
Filter holidays by scope, branch, and date range
    ↓
Create, edit, inspect, or permanently delete a holiday
    ↓
Existing timetable/lecture calendars refresh holiday data
```

## 3. Requirements

### Must Have

- Use only documented holiday list/detail/create/update/delete APIs.
- Support institute-wide (`branch_id: null`) and active-branch holidays, inclusive single- and multi-day ranges, descriptions, and overlapping ranges.
- Filter by branch, scope, and inclusive date overlap; display duration, scope, lifecycle indication, and description.
- Confirm permanent deletion and explain its effect on future generation and existing records.
- Invalidate holiday queries after mutations and refresh holiday displays in `/timetables` and `/lectures` without changing existing lectures or attendance.
- Make each applicable holiday individually inspectable in day, week, and month calendar views, including overlapping holidays.

### Out of Scope

- Backend changes, soft deletion, archival, restore, holiday history, or automatic lecture regeneration.
- Frontend holiday suppression or changes to existing lecture/attendance state.
- A second academic calendar.

## 4. Acceptance Criteria

- [ ] `/holidays` lists accessible holiday records and supports branch, scope, and date-range filters with pagination and clear loading, empty, and error states.
- [ ] Create and edit validate date order, allow overlaps, use active backend branches, and show backend validation errors.
- [ ] Permanent deletion requires explicit in-product confirmation and refreshes holiday lists without removing existing lectures or attendance.
- [ ] Institute-wide holidays appear for all accessible branches; branch holidays appear only when applicable to the selected branch; multi-day and overlapping holidays remain individually accessible in calendar views.
- [ ] Timetable generation remains backend-authoritative and communicates holiday skips from the generation response.
- [ ] Institute isolation, branch authorization, permission, subscription, and entitlement behavior remain backend-authoritative.

## 5. Architecture Check

### Does this fit the existing architecture?

Yes. Holiday reads already use `features/timetables/api.ts`, `timetableQueryKeys`, and `useTimetableHolidays`; the existing timetable and lecture calendars already render holidays. FE-07 adds holiday mutations and a management route while reusing those contracts and views.

### Existing patterns to reuse

- `lib/http.ts`, institute-scoped API services, TanStack Query keys/hooks, Zod validation, shared tables/filters/sheets/dialogs, `PageHeader`, design tokens, and existing `AcademicHoliday` schema.
- Existing `/timetables` and `/lectures` holiday display and backend generation flow.

### Architecture changes required

None. Keep the shared API/data contract unchanged.

## 6. Pages & UI

### Pages / Routes

- `/holidays` — compact holiday management workspace under Academics.
- `/timetables`, `/lectures` — existing calendars gain navigable holiday details and retain current lecture/timetable interactions.

### Components

- Holiday list and filter controls, create/edit sheet, permanent-delete confirmation, holiday detail sheet, and shared calendar holiday indicator/details.

### Relevant States

- Loading, empty, error/retry, field validation, saving, deletion confirmation, success, and permission denial.

## 7. Data & API

| Data | Source | Purpose |
|---|---|---|
| Holiday records | `GET /institutes/:id/holidays` | Paginated workspace and calendar data |
| Holiday detail | `GET /institutes/:id/holidays/:holidayId` | Inspect a selected record |
| Holiday input | `POST` / `PATCH /institutes/:id/holidays` | Create and edit |
| Holiday removal | `DELETE /institutes/:id/holidays/:holidayId` | Permanent deletion (204, no JSON body) |
| Branches | Existing branch API | Active branch choices and labels |

API source contract: backend `dev` commit `ab6f7e788b653085e52d66d07ce704f837c302d9`; frontend `docs/api/holidays.md` already identifies this commit.

## 8. Dependencies

### Existing Features

- Timetables: generation and existing holiday display.
- Lectures: shared academic calendar, holiday rendering, and preservation of lecture/attendance state.
- Branches, institute authorization, and subscription entitlements.

### Infrastructure

- Existing CRM HTTP client, query provider, UI primitives, navigation, and date-only handling.

### External Services

- Local StudentConnect backend only.

## 9. Implementation Plan

### Step 1 — Holiday data mutations

Add documented schemas, API functions, query keys, list/detail/mutation hooks, error mapping, and cache invalidation. Preserve date-only semantics and parse 204 deletes without a response body.

### Step 2 — Management workspace

Add `/holidays` with compact filters, pagination, scope-aware create/edit form, detail view, and confirmed permanent delete. Use active branch options and API error codes.

### Step 3 — Calendar and generation integration

Make holidays individually openable from existing day/week/month calendar rendering; preserve overlapping holidays and existing lectures. Show backend-reported holiday generation skips without implementing client-side suppression.

### Step 4 — Verification and project memory

Run applicable tests, lint, typecheck, build, local API/UI checks, and FE-05/FE-06 regression review. Record verifiable results and API/data blockers.

## 10. Files

```text
features/holidays/
├── api.ts
├── errors.ts
├── hooks/
├── components/
├── keys.ts
└── schema.ts
app/(crm)/holidays/page.tsx
config/navigation.ts
features/timetables/hooks/use-timetable-mutations.ts
features/timetables/components/...
features/lectures/components/...
docs/api/holidays.md                 # only if comparison shows a source mismatch/gap
docs/features/academic-holiday-management.md
docs/STATE.md
```

## 11. Edge Cases

- Inclusive dates, same-day holiday, end date before start date, open-ended date filters, institute-wide plus branch holidays, and overlapping ranges.
- Inactive branch choice is excluded; backend remains authoritative for branch status and access.
- Permanent DELETE returns 204 and must not be parsed as JSON.
- Holiday mutations do not remove or rewrite generated lectures/attendance. Deleting a holiday does not auto-run generation.
- Calendar must not collapse overlapping holidays or hide lectures that fall on a holiday.
- Query cache must remain scoped to the active institute and respect branch visibility.

## 12. Testing Plan

### Functional

- [x] List/filter and detail against actual local backend data; pagination is available in the workspace.
- [x] Multi-day institute-wide create and edit; active branch reassignment verified against the local backend.
- [x] Overlapping ranges accepted by the local backend; date overlap filtering verified.
- [x] Edit name, dates, description, and scope.
- [ ] Permanent delete and 204 handling (awaiting action-time confirmation to remove the temporary local verification records).
- [ ] Inactive-branch assignment and unauthorized/institute-scope rejection.
- [x] Week calendar visibility and individual holiday detail retrieval verified; overlapping holiday records remain separate in the workspace.
- [ ] Generation skip reasons, post-delete generation request behavior, and preservation of existing lecture/attendance records where local fixtures permit.

### UI

- [x] Loading, empty, and pending states observed; validation and API error states are implemented.
- [ ] Light/dark theme, keyboard access, and responsive layout.

### Technical

- [x] TypeScript, targeted lint, and holiday/timetable schema tests pass.
- [ ] Full lint (currently blocked by an unrelated existing React hook lint error in `features/fees/components/collect-payment-dialog.tsx`); production build passes with `next build --webpack` after schema correction. The default Turbopack build is blocked by its process/port permission error in this environment.
- [x] FE-05/FE-06 page integration reviewed; existing lecture and attendance records were not modified by holiday CRUD.

## 13. Implementation Notes

### Planned vs Actual

Added holiday API functions and schemas, institute-scoped query/mutation hooks, `/holidays` workspace and Academics navigation, and clickable holiday details in existing timetable and lecture calendars. Mutations invalidate the shared holiday query prefix. Timetable generation remains backend-authoritative and its existing response UI lists generated and skipped occurrences.

### Assumptions

- Dates are date-only, inclusive, and must not be converted through timezone timestamps.
- A calendar holiday can be opened in a compact detail sheet; management actions are available there only when authorized.
- Use supported backend generation result reasons as returned; do not infer or synthesize a skipped status client-side.

## 14. Known Gaps

The local CRM session is authenticated and verified institute-wide holiday creation, edit, active branch reassignment, inclusive date filtering, overlap acceptance, and calendar detail retrieval. Two clearly named local test holidays remain in the database pending explicit action-time confirmation before permanent removal. Timetable generation writes were not run because they would create lecture records; inactive-branch/unauthorized mutation cases and theme/responsive checks remain unverified in this pass.

## 15. Approval

- Plan review: Approved before implementation.
- Architectural approval: Not required; no shared contract or architecture changes are planned.
