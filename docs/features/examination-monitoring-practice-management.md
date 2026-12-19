# FE-14 Online Examination Monitoring & Practice Management

## Scope implemented

Added a Question Analytics view to published online competitive exams and practice tests in the existing examination detail workspace, following the supplied reference and CRM design system. The rest of FE-14 remains blocked by missing CRM-facing backend contracts.

## Built

- Added a question analytics API contract and institute-scoped React Query key for all/first/latest completed-attempt bases.
- Added visible choice cards for attempt basis, compact unique-student/attempt summaries, question text previews, response counts and correct/incorrect/unanswered rates. Rates are calculated from the API's aggregate counts and selected-attempt denominator, never from paginated records.
- Added loading, empty, error, retry and manual refresh states. The view refreshes every 30 seconds only while an exam is in progress and the browser tab is visible.
- Added online detail navigation to Question Analytics; practice exams label this view Performance & Question Analytics. Existing overview and lifecycle actions remain intact.

## API-backed scope and constraints

The synchronized backend currently provides aggregate question analytics over immutable published snapshots. It does not provide CRM-facing attempt rows/details, individual attempt history, attempt status/start/submit timestamps, answered counts, expiry/invalidation state, reattempt approval, practice participant/history/score summaries, or administrative notification controls. The eligibility endpoint returns scheduled-roster identities and attendance, not attempt participation; it cannot support the reference's monitoring metrics. Those screens and actions will not be represented with fabricated or inferred values.

The student practice-history and notification endpoints are student-scoped and are not used as teacher/admin APIs. No backend changes are in scope. If local data has no completed attempts, analytics should show the real empty state; attempts must not be fabricated for verification.

## Acceptance checks

- A supported analytics view uses backend values and offers all/first/latest attempt basis.
- Counts label unique participating students separately from completed attempts.
- Per-question preview, response count, correct/incorrect/unanswered rates are shown only when supported by the API payload.
- Loading, empty, error, retry, responsive, institute-isolation and permission-error states are handled.
- Existing FE-12 examination lifecycle and FE-13 question management remain unchanged.
- Unsupported monitoring, practice history and administrative actions are explicitly reported as API gaps rather than shown as placeholder tabs.

## Verification

- Local authenticated CRM created, published, and started `FE-14 Analytics Live Test - 2026-12-19` with two existing Mathematics bank questions. The Question Analytics navigation, latest-attempt filter, real zero-attempt state, manual refresh, and 30-second active-exam polling were verified in the browser.
- Contract tests: `node --experimental-strip-types --test features/examinations/analytics.test.ts features/examinations/schema.test.ts features/examinations/questions.test.ts` (12 passing).
- Feature-scoped ESLint and `npx tsc --noEmit` pass. `npx next build --webpack` passes. Default `npm run build` hit a Turbopack sandbox process/port permission error.

## Remaining API gaps

The synchronized backend still has no CRM-facing attempt rows/details, individual attempt history, attempt status/start/submit timestamps, answered counts, expiry/invalidation state, reattempt approval, practice participant/history/score summaries, or administrative notification controls. The eligibility endpoint returns scheduled-roster identities and attendance, not attempt participation. No completed attempts were available in local data, so non-empty question rates and student submission could not be verified. Student practice-history and notification endpoints are student-scoped and were not used as teacher/admin APIs. No backend changes are in scope.
