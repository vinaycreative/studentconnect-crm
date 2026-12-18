# FE-10 — Assignment Evaluation & Feedback

Status: Implemented; live evaluation verification blocked by missing records

Branch: `feature/assignment-evaluation`

## Goal

Extend `/assignments` with a compact teacher workflow for reviewing and evaluating real submissions, and show the documented student assignment list in existing student profiles.

## Scope

- Add the BE-10 evaluation API client, strict schema, mutation hook, institute-scoped invalidation, and actionable error mapping.
- Add an evaluation queue inside assignment details with batch, student, submission status, evaluation status, and on-time/late filters; retain previous/next navigation.
- Evaluate and correct marks/feedback through the documented endpoint. Support zero marks, nullable marks/feedback, and the backend's `return_to_student` operation. Confirm unsaved edits before closing or moving to another submission.
- Display identity, course/batch, assignment instructions/maximum marks, submission content, backend late state, and current evaluation fields.
- Calculate average/highest/lowest/percentage only from all successfully fetched submission pages and only from evaluated records with non-null marks. Label the denominator used.
- Add an Assignments tab to the existing student profile using the staff-only student assignment lookup. Do not infer a student's submission state or marks from assignment targets.
- Keep permission and scope decisions on the backend; retain CRM permission/entitlement gates for whether controls are offered.

## Verified API boundaries

- Evaluation accepts optional `marks_obtained` in `0..999999.99` or null, optional feedback of 1–4000 trimmed characters or null, and `return_to_student` (default false). Marks cannot exceed assignment `max_marks`; null marks are allowed for ungraded work. A successful response overwrites the current evaluation and returns status, marks, feedback, evaluator, evaluation timestamp, and late flag. There is no evaluation history or separate publication operation.
- Summary provides `total_submitted`, `submitted`, `evaluated`, `returned`, and `late`. Eligible students and pending work counts are not exposed.
- Student profile lookup returns eligible assignments and configured targets, not that student's submission row, status, marks, or feedback.
- Assignment/submission attachments are private `{file_id,name}` references. Backend docs and source expose no upload, resolution, preview, download, or signed-URL operation. No existing frontend private-file preview/download implementation was found. Do not fabricate one.
- Student Portal authentication/results visibility are not implemented. This CRM task does not modify the Student Portal.

## Acceptance criteria

- [ ] Evaluation is available only to staff with existing assignment manage access and follows backend authorization.
- [ ] Marks/feedback form validates marks against `max_marks`, preserves valid zero marks, and submits only through BE-10.
- [ ] Returned/evaluated/submitted states are distinct; a returned item remains a current evaluation, not an untouched submission.
- [ ] Queue filters and previous/next operate on loaded actual submissions and clearly indicate evaluated state.
- [ ] Unsaved evaluation edits are not silently discarded; successful saves update detail, list and summary queries without leaving the assignment.
- [ ] Performance statistics use complete submission pages and exclude unevaluated/null-mark submissions; no eligible/pending estimates are shown.
- [ ] Student profile shows only the documented assignment/target list; no unsupported student result is inferred.
- [ ] Private attachments remain references with an explicit preview/download unavailable message.
- [ ] FE-09 assignment functions and FE-08 materials remain intact.
- [ ] Loading, error, empty, validation, save, theme, responsive and keyboard states follow existing design patterns.

## Verification plan

- Contract tests for evaluation validation, zero/null marks, bounds, feedback, and return status semantics.
- TypeScript, targeted/full lint, and production build.
- Authenticated CRM checks for assignment detail, evaluation controls, filters, navigation, unsaved protection, and profile assignment tab.
- Exercise a real evaluation and file access only if authorized existing submission/file fixtures are available. Do not create fake records or submit fake work; record absent fixtures as blocked.

## Completion record

- Added evaluation request/response validation, mutation/query invalidation, review filters, previous/next navigation, unsaved-change protection, evaluation form, and current-evaluation details to `/assignments`.
- Added a permission-gated Assignments tab to student profiles using the documented student lookup, with filters and an explicit explanation that BE-10 does not return student submissions or marks.
- Local CRM verification: the authenticated assignment page loaded with zero assignments, and the create form loaded actual batch/enrollment options. Required title validation worked. The student directory loaded 14 real students; the profile assignment tab made a successful `GET /students/{studentId}/academic-assignments` request and displayed the documented empty state.
- Evaluation mutation, submission navigation, and file access could not be exercised because the institute has no assignment/submission records and BE-10 has no file transfer APIs. No test records were created.
- Validation: TypeScript, feature-scoped ESLint, contract tests (5/5), FE-08 regression tests (5/5), `git diff --check`, and production build pass. Full-project ESLint remains blocked by the existing `react-hooks/set-state-in-effect` error in `features/fees/components/collect-payment-dialog.tsx:40`.

Known backend gaps remain visible in the interface and are not represented as completed capabilities.
