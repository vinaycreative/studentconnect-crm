# Feature: Reception Attendance & Scanner Terminal

Status: Implemented; local card scan, lecture selection and fee denial verified

Branch: `feature/reception-attendance`

## Goal and workflow

Receptionists use `/attendance` to select an authorized branch, scan each student's backend-issued card identifier, and record the intended lecture attendance. The unified backend operation creates or reuses a reception visit, resolves one eligible lecture/enrollment, checks fees, records that lecture, and attempts the matching daily mark. Receptionists can also find an active student and submit a reasoned manual request through the same validations.

The compact HID terminal accepts barcode or QR scanner keyboard input with an Enter suffix. It clears and refocuses after submission, permits rapid scans while earlier requests are pending, and keeps each scan's branch and result context independent. There is no check-in/check-out mode or occupancy claim. Check-out remains outside this FE-03 workflow.

## API and access

- Unified check-in: `POST /attendance/check-in` with `branch_id`, `card_token`, and optional explicit `lecture_id`/`enrollment_id`.
- Manual: `POST /attendance/manual` with `branch_id`, `student_id`, required reason, and optional selection IDs.
- Fee decision: `POST /attendance/fee-decisions` with the documented visit/lecture/enrollment scope and idempotency key.
- Today's reception history: `GET /attendance/visits`.
- Lecture context: active batches for the selected branch plus date-range `GET /lectures`, filtered to those batches in the CRM.
- Card tokens go directly to the backend resolver. The CRM does not implement eligibility, fee or academic attendance rules.
- Read/manage permissions, authorized branch access and `academic.enabled` entitlement gate the workspace and mutations.

## Result handling

Confirmed lecture attendance displays student identity/photo, course and batch, lecture, timestamp, attendance status and the backend daily outcome. Duplicate marks, selection-required results, no applicable lecture, finalized rosters, fee approval, denial and hard API errors have distinct feedback. Failed scan results can be dismissed and are cleared when a later successful scan retries the same card at the same branch. Lecture/enrollment selection resubmits the original card or manual context with explicit IDs. Fee decisions apply to one lecture and never create academic attendance before the backend confirms approval.

The scanner is the page's primary focus, with branch selection and manual entry close to hand. Recent activity uses compact student rows; lecture and fee choices expand inline only while they need a decision. Today's lecture schedule and reception visit history sit below the scan workflow. The terminal warns before browser navigation while requests or unresolved selection/fee outcomes remain.

## API limitations

- The documented student search supports name, phone, email and student code; no roll-number search filter is documented.
- Lecture responses expose a subject ID, title/topic, course and batch names, but no subject name. The UI uses the lecture title/topic or course name as context.
- The lectures endpoint has no attendance counts or roster summary. The visit list is reception-only and has no lecture fields, so there is no durable recent lecture-attendance feed in the documented APIs. The UI shows the result of the current scan and clearly labels the reception visit history.
- Hard error responses for course/batch/branch/enrollment mismatches do not include a student summary or the student's current enrollment context. The UI can show the attempted student for manual requests, but cannot safely invent those details for card scans.
- The synchronized CRM documentation says unified backend changes exist in the shared backend worktree but are absent from backend `dev` commit `ab6f7e788b653085e52d66d07ce704f837c302d9`. Local integrated backend verification therefore does not establish that the currently published `dev` API has these routes.
- The backend API documentation notes that automatic daily marking currently targets the selected lecture's exact batch assignment; multi-batch daily attendance needs backend reconciliation.

## Verification

The older reception-only live check-in/duplicate/check-out test passed against the local CRM/backend before the unified FE-03 implementation. It did not verify academic marks. For the current code, TypeScript, changed-file ESLint, four unified-contract schema tests, `git diff --check`, and `next build --webpack` pass. Simulated HID keyboard input on the local CRM submitted on Enter, cleared the field, restored focus, and displayed a failure result.

The local CRM was tested with Reception Test Student’s issued card after assigning the student to JEE Morning Scholars and adding two temporary in-progress lectures (`FE03 Local Scan Fixture A/B`). A keyboard-wedge simulation reached the documented lecture selection response, selecting a lecture reached the overdue-fee review with the installment snapshot, and denying the decision confirmed that no lecture or daily attendance was recorded. The temporary batch assignment, lectures, open reception visit and denial audit remain in the local database for retesting; one separate fee-review request for fixture lecture A is still pending and no decision has been submitted for it. No payment or fee balance was changed. The first request hit an older API process and produced a response-shape validation error; restarting the backend from the current source fixed the contract mismatch. The focused backend local integration test passed (1 file). Fee approval, manual attendance, multi-branch authorization, consecutive-lecture behavior, and physical scanner hardware remain unverified. Full `npm run lint` still fails on the pre-existing `react-hooks/set-state-in-effect` issue in `features/fees/components/collect-payment-dialog.tsx:40`.
