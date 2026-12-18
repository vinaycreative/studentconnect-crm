# FE-06 — Lecture Management & Academic Calendar

## Outcome

Add `/lectures` to the Academics navigation as an operational workspace for actual lecture occurrences. Keep recurring timetable definitions at `/timetables`; this workspace reads generated occurrences and creates individual lectures without creating or changing a recurring timetable.

## Implementation plan

- Add an isolated `features/lectures/` API, schemas, query keys, hooks, date/time helpers, mutations, calendar/list components, form, and detail/actions sheet. Reuse the CRM HTTP, React Query, authorization, institute, branch, course, batch, subject, professor, classroom, attendance, and design-system modules.
- Add Day, Week, Month, and List views using existing dependencies. Calendar entries represent backend lecture records. Use institute-local date boundaries and formatting; show overlapping lectures as separate entries. Render current academic holidays from the existing holiday API without changing lectures.
- Add date/range, branch, course, batch, subject, teacher, and status filters. The lecture API supports time range, batch, teacher, and status. Resolve branch/course/subject labels and apply those filters client-side after fetching all pages for the selected date range.
- Add one-off lecture creation using only documented fields and eligible batch/subject/teacher/classroom selections. Add a weekly recurring mode using documented timetable create and rolling lecture-generation APIs. Allow weekday presets (weekdays, Monday–Saturday, every day) and optional per-day subject/teacher/room/time patterns. Convert one-off local times with the institute timezone and keep server validation authoritative.
- Add lecture detail and authorized actions for reschedule, substitute, cancel, start, and complete. Require backend-required reasons for substitute/cancel. Never edit the source timetable from an individual lecture action.
- Reuse the existing lecture attendance session, roster, attendance events, and scanner. Link to `/attendance/lectures/[sessionId]`; create/open the existing session only when authorized. Add lecture context to the scanner URL only if supported by the existing scan flow, and pass the documented `lecture_id` through the current attendance mutation.
- Add route authorization and an Academics sidebar item. Keep loading, empty, error, mutation-pending, keyboard-focus, responsive, and dark/light states consistent with existing CRM patterns.

## Contract limits to preserve

- Backend `dev` is `ab6f7e788b653085e52d66d07ce704f837c302d9`. The frontend copies of `timetables-lectures.md`, `attendance.md`, and `holidays.md` identify the same source commit; no contract mismatch was found in those committed docs.
- Lecture list supports `batch_id`, `professor_id`, `status`, `starts_after`, and exclusive `starts_before`, with 1–100 row pagination. It has no branch, course, or subject query filters.
- One-off lecture creation supports batch, professor, optional subject/classroom/title/topic/notes, and absolute `starts_at` / `ends_at`. Branch/course are derived from the selected batch. There is no separate description field.
- Lecture DTO does not document actual-start or actual-completion timestamps, a lecture activity/history endpoint, or a lecture-level attendance summary endpoint. Show scheduled timestamps and status; use attendance session/roster data for available counts; do not invent history or metrics.
- Reschedule accepts timestamps plus optional professor/classroom, and is rejected when attendance marks exist. Teacher substitution reason is stored in lecture notes. Cancellation reason is required. Start/complete are status transitions only.
- The local backend worktree has unrelated uncommitted attendance changes. Do not edit or stage backend files.

## Acceptance criteria

1. Calendar day/week/month and list render actual lectures; date navigation, today, date range, institute timezone, overlapping events, branch/batch/teacher filters, and holidays work.
2. Course, subject, status, and teacher filters return correct results while respecting institute and branch authorization.
3. Individual lecture creation sends only the documented payload; invalid time ranges and backend scheduling conflicts receive actionable messages.
4. Detail shows supported lecture, batch, teacher, room, timetable association, and attendance information without fabricating unsupported timestamps or history.
5. Reschedule, teacher substitution, cancellation, start, and completion use the documented routes and reasons; invalid transitions remain backend-rejected and are shown clearly.
6. Existing lecture attendance detail and scanner are reused. Cancelled lectures cannot open attendance workflows; existing attendance remains untouched.
7. Timetable definitions remain unchanged by individual lecture operations; generated lectures appear after FE-05 generation and refresh.
8. Loading, empty, error, and mutation states are accessible and responsive in light/dark themes; FE-03/04/05 flows still work.

## Verification plan

- Add focused schemas/date/query tests for documented payloads, range boundaries, timezone conversion, pagination, and overlapping display.
- Run applicable feature tests, ESLint, TypeScript typecheck, and production build.
- Use the local CRM/backend with existing records to verify view/filter/navigation and lifecycle states. For creation/reschedule/substitution/cancellation, use only a clearly test-scoped eligible batch/assignment and retain a visible verification record; report any scenario blocked by absent local assignments or permission fixtures.
- Recheck the existing FE-03/04/05 pages and both themes.

## Implementation and verification status

- Implemented `/lectures`, API-backed calendar/list filters, one-off creation, detail and lifecycle controls, and links to existing lecture attendance and reception scanner flows. Added the Lectures navigation item and scanner query context.
- Live CRM check on 2026-12-18: calendar loaded two existing lectures; details and roster showed the backend lecture/session data; the scanner opened with the selected lecture and branch context; course, batch, subject, and eligible teacher selections loaded. Created `FE-06 Local Verification – Cancel`, confirmed its details, then cancelled it with a cleanup reason. The cancelled test record remains visible in local CRM history.
- Corrected a selected-branch label issue found during the live form check (the branch name now renders instead of its UUID).
- `npx tsc --noEmit` and feature-scoped ESLint pass. `npx next build --webpack` passes. Default Turbopack build cannot spawn its CSS worker in this environment (`Operation not permitted`). Full repository ESLint remains blocked by the pre-existing `features/fees/components/collect-payment-dialog.tsx` effect lint error.
- No test script is configured in `package.json`; calendar month/day navigation and reschedule/substitute/start/complete mutations were not exercised in this live pass.
- Follow-up recurrence work adds weekly schedule creation from the Lectures form, including weekday presets, optional per-day overrides, effective dates, and immediate idempotent generation of the next 30 days. Recurring writes use the backend's `academic.timetables.manage` authorization and remain subject to professor assignment and branch scope rules.
