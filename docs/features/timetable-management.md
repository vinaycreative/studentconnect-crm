# Feature: FE-05 — Timetable Management

Status: Implemented locally; static verification pending

Branch: `feature/timetable-management`

## 1. Goal

### User problem

Institute staff need to manage recurring academic schedules and generate their individual lecture occurrences without confusing the two records.

### Outcome

Authorized staff can review weekly recurring schedules, filter and inspect timetable records, create and edit schedules, manage their lifecycle, review applicable holidays, and request the backend's idempotent rolling 30-day lecture generation.

## 2. User Flow

```text
Academics → Timetables (/timetables)
  → Select branch, course, batch, teacher, and status filters
  → Review weekly grid or paginated list
  → Inspect details, create/edit a recurring schedule, or manage its lifecycle
  → Confirm on-demand lecture generation and review generated/skipped results
  → Open Lecture Attendance to review occurrences and attendance
```

## 3. Requirements

### Must Have

- Use the documented BE-01 timetable and lecture APIs through `lib/http.ts`.
- Keep recurrence separate from generated lectures; use backend generation, timezone, holiday and conflict rules.
- Support authorized branch/course/batch/teacher filtering, weekly/list views, timetable forms, status lifecycle, detail, and generation feedback.
- Reuse current branch/course/batch/subject/teacher/classroom services, institute context, permissions, subscriptions, UI primitives and query caching.
- Preserve generated lecture and attendance history and describe schedule-edit effects accurately.
- Include loading, empty, error, validation and mutation states; never use mock data.

### Out of Scope

- Individual lecture editing, cancellation, substitution and rescheduling (FE-06).
- Holiday creation or editing (FE-07).
- Frontend recurrence calculation, custom generation ranges, background generation, hard deletion, or unsupported API fields.
- Backend code changes.

## 4. Acceptance Criteria

- [ ] `/timetables` is permission-gated and available from Academics navigation.
- [ ] Weekly and list views use actual API records, branch/course/batch/teacher filters, institute timezone, and show overlaps without hiding entries.
- [ ] Create/edit use eligible backend-backed batch, subject, assigned teacher and classroom options with dependent selection resets and documented validation.
- [ ] Active/inactive/archived schedules can be inspected; activation, deactivation and archival use documented endpoints with confirmation where needed.
- [ ] On-demand generation uses the bodyless backend operation, shows the fixed rolling 30-day scope and reports successful/skipped occurrences.
- [ ] Applicable institute-wide and branch holidays are visible and explained as generation suppression; existing lectures/attendance are not presented as altered by holiday changes.
- [ ] Timetable detail shows schedule, audit data and available upcoming generated occurrences when returned by supported lecture reads.
- [ ] Institute isolation, authorization, branch visibility, entitlement/subscription constraints and query invalidation are preserved.

## 5. Architecture Check

### Does this fit the existing architecture?

Yes. This is a feature module following existing academic feature patterns.

### Existing patterns to reuse

- `lib/http.ts`, TanStack Query, `useInstitute`, `useAuthorization`, institute entitlements, and current academic API modules.
- Existing branch, course, batch, subject, professor-assignment, professor and classroom list hooks.
- Shared `PageHeader`, `SectionCard`, shadcn controls, table, tabs, sheet/dialog, alert, and skeleton primitives.
- Sidebar navigation metadata as the route authorization source.

### Architecture changes required

None. No shared data contract or backend changes are planned. The CRM API docs already reference the current backend `dev` commit `ab6f7e788b653085e52d66d07ce704f837c302d9`.

## 6. Pages & UI

### Pages / Routes

- `/timetables` — weekly/list workspace and timetable detail interaction.

### Components

- `TimetableManagementView` — filters, calendar/list views, loading/error/empty states, create/edit/detail/lifecycle/generation interactions.
- `TimetableFormSheet` — create/edit recurring schedule with dependent academic resource selectors.
- `TimetableDetailsSheet` — recurring schedule, current status, audit data, upcoming generated occurrences and authorized actions.
- `TimetableGenerationDialog` — confirm 30-day backend generation and summarize generated/skipped occurrences.
- `TimetableCalendarView` — theme-aware weekly time grid, mini month, selected-day agenda, holiday markers, and color-coded recurring class blocks.

### Relevant States

- Loading, empty, error, validation, read-only, mutation pending, active/inactive/archived, holiday day, generation result, and schedule conflict.

## 7. Data & API

### Data

| Data | Source | Purpose |
|---|---|---|
| Recurring schedules | `GET/POST/PATCH /timetables`, lifecycle and generate routes | Weekly view, list, detail and mutations |
| Generated lectures | `GET /lectures` filtered by batch/professor/date then locally matched by `timetable_id` | Upcoming occurrences in timetable detail |
| Holidays | `GET /holidays` with branch/date filters | Explain applicable generation suppression |
| Branches, courses, batches, subjects, assignments, classrooms | Existing academic APIs | Filters and eligible form options |
| Institute timezone, branch scope, permissions and entitlements | Existing institute context/auth services | Display, access and mutation gates |

### API Flow

```text
Timetable workspace
  → feature hook / TanStack Query
  → timetable API service
  → lib/http.ts
  → institute-scoped backend API
```

### Local State

View mode, selected week, filters, page, selected timetable, form state, lifecycle confirmation, and generation result are ephemeral UI state only.

## 8. Dependencies

### Existing Features

- Branches, courses, batches, subjects, professor assignments, professors, classrooms, institutes, subscriptions, and lecture attendance.

### Infrastructure

- Existing API client, TanStack Query, authorization, branch context, shared design system.

### External Services

- None beyond the configured backend API.

## 9. Implementation Plan

1. Add strict timetable/holiday/lecture response schemas, API services, query keys/hooks, and conflict/error mappings.
2. Add weekly and list workspace with institute-local week, filters, holiday context and pagination.
3. Add create/edit/detail/lifecycle/generation interactions and query invalidation.
4. Add navigation and route metadata, then verify unit behavior, local backend data, typecheck, lint and production build.

## 10. Files

```text
features/timetables/
  api.ts, errors.ts, keys.ts, schema.ts, types.ts
  hooks/
  components/
app/(crm)/timetables/page.tsx
config/navigation.ts
docs/api/README.md (only if synchronization is needed)
docs/features/timetable-management.md
docs/STATE.md
docs/CHANGELOG.md
```

## 11. Edge Cases

- Overlapping schedules remain visible in a shared day column.
- Backend conflict errors, invalid date/time ranges, inactive/archived relationships and inaccessible branches remain understandable.
- Institute-wide and branch-specific holidays are distinguished; local dates and wall-clock times are not converted through the browser timezone.
- The backend exposes only a rolling 30-day generation operation with no request body; the UI will not add a custom range.
- Holiday edits do not alter generated occurrences; timetable edits may reconcile only eligible untouched future occurrences per backend rules.

## 12. Testing Plan

### Functional

- [ ] API/schema validation, query invalidation and error mapping.
- [ ] Weekly/list filtering, overlapping entries, lifecycle and generation summaries.
- [ ] Create/edit dependent selectors, date/time validation and conflict presentation.
- [ ] Holiday scope and timezone display.

### UI

- [x] Loading, empty, error and permission/entitlement states.
- [x] Keyboard access for calendar dates and class entries, and horizontally scrollable weekly grid on narrow screens.
- [ ] Live schedule card and overlap review pending an active assigned-teacher fixture.

### Integration

- [ ] Local backend data and documented mutation workflows when a suitable authenticated fixture is available.
- [ ] Regression of existing attendance route and records.

## 13. Verification Results

- Focused timetable schema tests: 4 passed with Node's built-in test runner.
- `npx tsc --noEmit`: passed.
- ESLint for `features/timetables/`, the route, and navigation: passed.
- `npx next build --webpack`: passed. The configured Turbopack build cannot start its CSS worker in this environment (`Operation not permitted`).
- Live CRM page check: `/timetables` loaded with the authenticated local CRM session. Weekly/list view, branch/course/batch filters, create form, and readable selected labels were checked; no browser errors were reported.
- Live data limitation: the CRM returned no recurring timetables and no compatible active professor assignment for the checked batches/date. Creation, lifecycle transitions, and lecture generation could not be exercised without an eligible assignment; no records were created or changed.

## 14. Known Gaps / Decisions

- Backend timetable list supports only `batch_id`, `professor_id`, `status`, `effective_on`, `limit`, and `offset`. Branch/course filters therefore join against accessible batch summaries client-side.
- Generation is bodyless and always uses the backend rolling 30-day window; the backend does not accept a user-specified date range.

## 15. Completion Summary

Implemented locally. Live page verification passed, with schedule mutations blocked by the absence of recurring timetable records and compatible active professor assignments in the current local data.
