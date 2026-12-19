# FE-18 — Academic Performance & Examination Analytics

## Goal

Extend the existing `/performance` workspace and examination detail view to give staff an accurate, compact view of published academic results, attendance, and assignment completion. Keep every metric tied to its backend definition and preserve independent course enrollments in student history.

## Scope

- Refine the existing `/performance` page rather than creating another reporting dashboard.
- Add reference-aligned views: Overview, Examinations, Subject Analysis, Student Analysis, and Reports.
- Use a shared filter row for date range, branch, course, batch, and subject where each endpoint supports that filter.
- Add a consolidated Academic Performance tab to the existing student profile. Keep Results, Attendance, Assignments, and Achievements available as their own detailed views.
- Add an Analytics tab to offline examination details using published BE-12 result records. Reuse the existing FE-14 question analytics view for online exams and extend it to display backend option-selection counts.
- Keep report exports in the existing CSV path. Do not add PDF or spreadsheet infrastructure.

## Reference-led page structure

```text
Academic Performance                 [Date range] [Branch] [Course] [Batch] [Subject]
[Overview] [Examinations] [Subject Analysis] [Student Analysis] [Reports]

Overview: backend-supported summary values + compact outcome/subject comparisons
Examinations: published official results and examination status/summary
Subject Analysis: weighted published marks and finalized lecture attendance
Student Analysis: paginated batch students with published exam, attendance and assignment metrics
Reports: existing summary, batch comparison, subject and per-student reports + CSV

Student profile / Academic Performance:
Per enrollment → exams/history and subjects | daily attendance | lecture attendance |
assignment completion/evaluation | links to detailed profile sections
```

The supplied image guides the hierarchy, density, compact metrics, tabs, filters, and small comparison charts. Its Academic Year and Term selectors are not supported by BE-13; use inclusive date range controls instead. Use the CRM's selectable cards for fewer than six choices. Keep missing values as unavailable, separate daily from lecture attendance, and show no artificial trend or combined score.

## API-backed behavior

- Continue using `features/academic-reporting` BE-13 overview, course, batch, subject, and per-student reports.
- Use BE-11 examination list/detail and BE-12 published result summary/roster APIs for the Examinations view and offline Analytics tab. Preserve BE-12 absent, excused, pending, zero-mark, and negative-score distinctions.
- Reuse the BE-16 question analytics API and FE-14 `QuestionAnalyticsView` for online question accuracy, unanswered rates, and option distributions. Do not duplicate ranking or results administration.
- Use existing student profile APIs and routes for navigation to detailed results, attendance, assignments, and achievements.
- Preserve backend institute/branch/professor scope and existing report permission requirements. Do not add another source of authorization or data aggregation.

## Accuracy and known API boundaries

- BE-13 overview is institute/branch scoped and returns counts, separate daily/lecture attendance aggregates, assignment lifecycle counts, and examination lifecycle counts. It does not return institute-wide examination average/pass rate or assignment completion rate.
- BE-13 batch reports provide authoritative weighted exam percentage, passed/failed/excused counts, daily and lecture attendance percentages, and assignment completion percentage. Course reports omit assignment metrics and pass/fail counts; subject reports omit assignment metrics and pass/fail counts. Show each only at a scope where the endpoint supplies it.
- BE-13 has no term/year filter, score histogram, high/low score metrics, or historical trend series. Do not fabricate these from date snapshots or unrelated summary values. Do not label a weighted aggregate as an unweighted average.
- BE-13 student reports keep each enrollment/course separate and provide official published exam history/by-subject, daily attendance, lecture attendance, and assignment completion/evaluation. Preserve this response shape and do not combine course averages.
- BE-13 batch student rows do not contain photo URLs and have no server-side search or sort parameters. Use existing student identity where available; otherwise use initials. Keep search limited to the loaded server page and label that behavior.
- CRM practice endpoints for attempts/progress are not implemented. The available practice endpoints require a student-authenticated token and return only that student's history, so they cannot support institute staff reporting. Practice performance remains explicitly unavailable here and separate from official results.
- BE-12 summary provides result/status counts and per-paper attendance counts but no official exam score distribution, maximum/minimum student score, or high/low metric. Do not invent those metrics. Existing FE-14 online analytics uses evaluated attempt snapshots and is not an official result.
- The existing CSV exporter is the only supported report export. Export only the complete fetched report payload and current filters; do not export paginated rows as institute-wide totals.
- BE-13 is read-only and its endpoints do not add subscription/academic entitlement middleware; preserve the current API permission and branch-scope behavior. Examination, student, attendance, and assignment links retain their own permission gates.

## Acceptance criteria

- The existing `/performance` route and Academics navigation remain the single academic reporting destination.
- Views follow the supplied reference while exposing only contract-supported metrics and filters.
- Overview and reports use backend aggregates, never the current table page as a denominator.
- Student performance search/pagination state is clear; nulls, zeroes, absent and excused values remain distinct.
- Student profile summary keeps course/enrollment histories separate and links into existing detail views.
- Offline exam analytics match published BE-12 summaries; online question analytics reuse FE-14 snapshots and display option counts.
- Practice data is never mixed into official examination metrics or grades.
- Loading, empty, permission, entitlement, and error states are explicit and responsive.

## Verification plan

- Run contract tests for BE-13 aggregates and BE-12 result summaries, plus existing FE-14 question analytics tests.
- Run TypeScript, changed-file ESLint, repository lint, and production webpack build.
- Verify in the authenticated local CRM: all five page views, every supported filter, paginated student results, a student profile summary, offline published-result analytics, online question analytics, branch/role states, and CSV filter fidelity.
- Use actual local data and approved fixtures only. If a suitable published exam or authorized teacher account is absent, record that as a verification blocker; do not manufacture academic results.

## Implementation and verification

- Implemented on `feature/fe18-academic-performance-examination-analytics`. The existing `/performance` page now has the five reference views, list-backed examination search/status/pagination, course/batch/date filters, and branch selection where the endpoints support it. Student profile summaries preserve per-enrollment exam, attendance, and assignment values. Offline details keep the BE-12 result summary/roster workflow under Analytics & Results; online question analytics displays option-selection counts from its published snapshot.
- Authenticated local CRM verification covered Overview, Examinations, Subject Analysis, Student Analysis with a real batch and student search, an individual generated student report, the student profile academic summary, and online question analytics.
- The local CRM has no published offline result summary and no completed online attempts. Populated BE-12 analytics and option counts could not be exercised; the online view correctly showed its no-completed-attempts state. Role/branch permission denial and CSV download fidelity were not separately tested.
- 6 reporting/result/question-analytics contract tests pass. Changed-file ESLint, `npx tsc --noEmit`, `npx next build --webpack`, and `git diff --check` pass. Full `npm run lint` reports the existing unrelated `react-hooks/set-state-in-effect` error at `features/fees/components/collect-payment-dialog.tsx:40`.
- No local academic records were changed. The implementation is ready for manual UI review before FE-19.
