# FE-15 — Examination Results & Grading

## Scope

Adds official result management inside the FE-12 examination detail workspace and links published history into the existing student profile. Uses only the synchronized BE-12 result APIs and permissions.

## Implemented

- Added offline Results tab with backend summary, subject paper selection, batch filtering, student search on the loaded page, and server pagination.
- Added spreadsheet-style marks editing for completed offline examinations. Marks are staged until save; blank, zero, absent, pending, and excused remain distinct. The UI validates against paper maximums, supports bulk save, marks unsaved rows, warns on browser exit, and retains drafts on failed requests.
- Added result details by subject paper, authoritative totals/percentages/pass-fail status, result-event history, review action, publication readiness and confirmation, and permission-gated correction with required reason and prior/current values.
- Added a Results tab for offline drafts so teachers see the roster-not-created explanation before scheduling.
- Added published official result history to student profiles, respecting exam read permissions and keeping enrollment/batch/course identity from each historical result.
- Kept practice results out of official grading and online competitive result scores unavailable/read-only until supported by the backend.

## API boundaries

- `GET /academic-exams/:examId/results`, `/results/summary`, and `/results/events` support the CRM results workspace.
- Marks entry is available through `PUT /results/marks`; review, publish, and correction use their documented routes and permission gates.
- Student profile reads use `GET /students/:studentId/exam-results` (published, completed official results only).
- The API does not reconcile online attempt evaluations into official results. No attempt score, grade, correction, or publication is inferred in this UI.
- No average-score metric or letter-grade rules are returned by the summary contract; neither is synthesized.
- The results list contract has no search parameter, so student search applies to the current loaded page. Batch filtering and paging remain server-side.

## Verification

- 15 examination contract tests pass, including three new results-contract tests. TypeScript, changed-file ESLint, `git diff --check`, and `next build --webpack` pass.
- Authenticated local CRM verified the offline Results tab, actual roster-not-created state, and online competitive results boundary at the examination detail URLs. Screenshots were captured in the browser session.
- Local CRM has offline drafts but no completed offline roster. Marks entry, review, publication, correction, and non-empty student history were not exercised; no exam records or result data were changed.
- Full-project lint remains blocked by the existing `react-hooks/set-state-in-effect` error at `features/fees/components/collect-payment-dialog.tsx:40`.
