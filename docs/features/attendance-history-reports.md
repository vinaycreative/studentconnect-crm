# Feature: Attendance History, Corrections & Reports (FE-04)

Status: Implemented and verified in the authenticated local CRM against current local API data

## Pages

- `/attendance/daily` — daily overview across accessible batches with institute-local date, branch, and batch filters; eligible, present, absent, late, and unrecorded counts; per-batch rosters; and controls to start, mark, finalize, and correct a batch/date session.
- `/attendance/lectures` — lecture session history, batch/subject/date/state filters, roster, authorized corrections, batch or subject report.
- `/attendance/lectures/[sessionId]` — standalone lecture details, professor/date/time, attendance counts, student roster, and authorized corrections.
- `/attendance/history` — reception visits by local date and optional branch, paginated, with visit events and timestamp correction.
- `/attendance` — existing FE-03 reception scanner, preserved as a separate page.
- Student profiles include an Attendance tab with separate finalized daily and lecture history.

The sidebar places these four destinations in a dedicated Attendance group. Daily and lecture records remain separate; missing roster marks display as Unrecorded. Report calculations and branch/resource access remain backend-authoritative. Correcting a finalized mark requires the documented correction permission and reason. Adding a missing mark requires both correction and manage permissions: reopen with a reason, then mark through the documented endpoint. Reception timestamp changes use the visit correction endpoint and append audit events.

The daily overview loads the date-effective participants for every accessible batch, then overlays any daily session roster for that date. Batches without a session remain visible with all eligible students counted as unrecorded; they are never implicitly marked absent. Branch and batch filters scope the overview. The “Start attendance” action creates or reopens a batch/date session through the documented endpoint. Staff can mark the draft roster and finalize only after every eligible student has a mark. A successful reception attendance flow can also create the matching daily mark; successful scan/manual/fee-decision mutations invalidate both reception and academic attendance caches.

## API coverage and limits

Uses academic session create/list/detail, roster, event, mark, finalize, student history, batch/subject summary and correction endpoints, plus reception visit list, visit events and correction endpoints. No backend code is changed.

The documented attendance roster response omits student gender. The lecture detail page keeps Male and Female columns and places unclassified students in a separate group until the API returns gender; the backend field request is pending user approval.

The current API does not expose an aggregate institute/branch daily report; the overview composes the documented paginated batch, date-effective participant, session, and roster reads. It does not mutate data to create sessions for the dashboard. The API does not support course, teacher or student filters on academic session lists; the reception visit list supports date and branch only; source filtering is not exposed. Student history returns paginated records but no student-level percentage summary or enrollment filter. Fee approval responses are returned during the attendance transaction, but there is no documented searchable historical fee-decision endpoint; only supported session and visit audit events are displayed. No historical approval is presented as a fee waiver.

Reception list filtering/pagination and academic report scopes follow actual endpoint capabilities. CSV export is limited to the fully loaded selected roster. Institute-local date defaults use the active institute timezone.

## Verification

- `npx tsc --noEmit` — pass.
- Changed-file ESLint — pass.
- `bun test features/attendance/schema.test.ts` — 4 pass.
- `npx next build --webpack` — pass. Default Turbopack build failed because the sandbox denied a subprocess port bind.
- Full lint reports the pre-existing `react-hooks/set-state-in-effect` error in `features/fees/components/collect-payment-dialog.tsx:40`.
- Authenticated local CRM browser verification confirmed the daily list returns zero sessions for 2026-12-18, the live lecture detail route shows real lecture/professor/roster data, and reception visit history works. No correction mutation was submitted during verification.
