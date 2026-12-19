# FE-19 Final CRM Academic Integration Verification

**Status: PARTIAL — not ready for final integration sign-off**
**Branch:** `feature/fe19-final-academic-integration-verification`
**Environment:** Local CRM at `http://localhost:3000`, local API at `http://localhost:4000`; no remote service was used.

## Defect fixed

The Academic Reports course response parser expected `batches[].id`, but the BE-13 response returns `batches[].batch_id`. Course summary generation failed on valid course responses, and batch-comparison choices could not be rendered. Updated the response schema and selector to use `batch_id`, added an exact response-shape test, and clarified the API reference.

The `/achievements` page also triggered a Next.js DevTools instant-navigation validation warning because it was missing the `instant = false` route setting used by other client-rendered pages behind the authentication and institute guards. Added the route setting and confirmed the page reloads and renders normally; this disables that unsupported validation for the route rather than changing its user-facing behavior.

## Verification matrix

| Area | Status | Evidence / limit |
| --- | --- | --- |
| CRM sign-in and workspace navigation | PASS | Authenticated local CRM. Dashboard and sidebar parent groups rendered. The browser session changed accounts during direct route checks; subsequent authenticated checks used the local `active-academic` fixture. |
| Academic Performance summary | PASS | Course summary generated from existing local Bright Academy records. |
| Academic Performance batch comparison | PASS | Selected two batches and received both rows in the report. |
| Course-report response contract | PASS | API response uses `batch_id`; focused contract test now parses it. |
| Examination list and filters | PARTIAL | Listing, type tabs, search, status, course, batch, and date controls render. A newly saved test draft appears in the list/details; populated search, pagination, and other lifecycle actions were not verified. |
| Question bank and exam creation | PARTIAL | Created and listed one isolated single-correct MCQ after required-field validation. Created an online competitive exam draft with that question and confirmed the saved draft status/details. The backend does not return question links for reopened drafts, and publication/duplicate/edit flows were not exercised. |
| Enquiries and admissions | PARTIAL | Routes and required-field validation rendered. Created a synthetic student through the admission draft flow, saved and resumed the draft, then selected the test branch, course, and batch in step 2. No admission was completed and no enquiry was converted. |
| Student directory and profiles | PARTIAL | Created one synthetic student as part of the admission draft. Profile editing, completed enrollment, batch transfer, and history workflows were not verified. |
| ID cards | PARTIAL | Filters and print-format choices rendered. Issuance and printing were not exercised; no card was issued. |
| Daily, lecture, and reception attendance | PARTIAL | All three routes loaded with date, branch/batch, subject, or state filters. A test batch exists, but there are no sessions or attendance records; scanner, marking, finalizing, and correction flows were not exercised. |
| Courses, subjects, batches, timetable, lectures, assignments, materials, holidays | PARTIAL | Created an isolated test subject, course, and batch. Routes loaded, but timetable, lecture, assignment, material, and holiday mutation flows were not exercised. |
| Results, rankings, rewards, achievements | PARTIAL | Achievements empty state rendered. No finalized exams or results existed to verify result publication, rankings, rewards, or consented achievement flows. |
| Fees and receipts | PARTIAL | Finance read views showed zero payments, agreements, and receipts. No payment or financial mutation was attempted. |
| Branch and role permissions | PARTIAL | Role catalog was visible for the local academic owner. A previously authenticated restricted account received the expected “Access restricted” state on `/roles`; branch-level data isolation and cross-branch actions were not tested. |
| Loading, empty, and error states | PARTIAL | Empty states and initial loading states rendered across routes. Course-report schema error was reproduced and fixed. Error recovery for other API failures was not exercised. |
| FE-11 student lifecycle integration | PARTIAL | Synthetic subject/course/batch/student records and a resumable admission draft were created. No completed admission/enrollment, fee agreement, fee collection, receipt, or full student lifecycle was attempted. |

## Technical checks

- `node --experimental-strip-types --test features/academic-reporting/schema.test.ts` — 2 tests passed.
- `npx eslint features/academic-reporting/schema.ts features/academic-reporting/schema.test.ts features/academic-reporting/components/academic-performance-workspace.tsx` — passed.
- `npx eslint 'app/(crm)/achievements/page.tsx'` — passed after the route diagnostic fix.
- `npx tsc --noEmit` — passed after the production build generated Next.js route types.
- `npm run build -- --webpack` — passed.
- `npm run build` — Turbopack failed because the sandbox denied a process port bind; the Webpack production build passed.
- `npm run lint` — blocked by the existing `react-hooks/set-state-in-effect` error in `features/fees/components/collect-payment-dialog.tsx:40`, outside FE-19 changes.
- `git diff --check` — passed after the final documentation edits.

## Data safety and blockers

No Supabase reset, remote API, payment, result publication, or permanent deletion was performed. The local-only records created through CRM are clearly named `FE19 QA`: one subject, course, batch, student, admission draft, question, and online examination draft. These synthetic records remain in the local fixture for repeatable follow-up; none contains real student contact or financial data. No admission was finalized and the exam was not published. Several high-impact workflows remain unverified, including fee operations, scanner attendance, assignment submissions/evaluation, offline results, attempts, rankings/rewards, achievement consent, branch isolation, and cross-institute authorization. Final readiness remains **NOT READY** until those scenarios can be safely exercised with suitable isolated local fixtures and supported APIs.
