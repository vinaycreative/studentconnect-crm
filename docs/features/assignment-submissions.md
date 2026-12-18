# FE-09 — Assignments & Submission Management

Status: Implemented; live data verification partial

Branch: `feature/assignment-submissions`

## 1. Goal

### User problem

Teachers and administrators need an operational workspace to create and manage academic assignments and inspect real student submissions.

### Outcome

Authorized staff can use the BE-10 assignment lifecycle and view backend-recorded submissions without fabricating student work or claiming unsupported roster and file capabilities.

## 2. User Flow

```text
Academics → Assignments
    ↓
Search and filter accessible assignments
    ↓
Create a draft, choose supported batch/enrollment targets, publish
    ↓
Open assignment details and review actual submissions
    ↓
Close, cancel, or archive according to backend lifecycle
```

## 3. Requirements

### Must Have

- Use BE-10 staff endpoints and existing CRM architecture, navigation, forms, query patterns, permissions, entitlement checks, and design system.
- Support draft create/edit, target replacement, publish, close, cancel, archive, assignment detail, paginated submission list/detail, and backend summary counts.
- Support documented search and filters (`status`, `subject_id`, `batch_id`, `enrollment_id`); derive branch, course, teacher/creator, and deadline filters only from records loaded through authorized APIs.
- Support only batch and explicit enrollment audience targets. Show the actual target rows and avoid duplicating assignment records.
- Show real submission identity/context when it can be resolved through authorized enrollment, batch, student, and member APIs. Clearly mark unavailable identity fields rather than infer them.
- Show backend submission status, timestamp, text, late flag, and evaluation state; support status, lateness, and enrollment ID filters; do not add grading/evaluation actions (FE-10) or student-facing behavior (Student Portal task).
- Allow staff to preserve and enter known existing private file IDs and names; do not provide upload or file retrieval.
- Preserve server enforcement for institute, branch, professor scope, permissions, subscription, and academic entitlement.
- Clearly present API capability limits and avoid mock data or client-side eligibility/late-rule reimplementation.

### Out of Scope / Backend Blockers

- Binary upload, drag/drop, upload progress, file listing/selection, download, signed URLs, preview, or private-file resolution. FE-08 and BE-10 accept `{file_id,name}` references but expose no file-transfer or file-resolution APIs. Only known references can be entered.
- Complete eligible-student roster and eligible/pending counts. BE-10 returns target rows and submission counts, but no assignment-to-eligible-enrollments endpoint or eligible count. The batch participant API can show effective batch participation on a date, but cannot establish historical enrollment eligibility for explicit enrollment targets or guarantee parity with BE-10's complete resolver. Do not label a partial roster/count as authoritative.
- Evaluation, marks/feedback actions, assignment grading, Student Portal work, submission creation/resubmission, submission history/versioning, and editing student-submitted content.
- Unsupported targets (branch/course/subject direct targeting), lifecycle transitions (unpublish, reopen, delete), assignment teacher assignment, schedule/publication-date control, or submission settings absent from BE-10.
- Backend changes or new storage infrastructure.

## 4. Acceptance Criteria

- [ ] `/assignments` is discoverable under Academics and lists actual authorized BE-10 assignment data with search, documented filters, pagination, and clear loading/empty/error states.
- [ ] Authorized users can create/edit drafts, set batch/enrollment targets, publish, close, cancel, and archive only through documented routes and allowed transitions.
- [ ] Details show assignment fields, supported target labels, creator where resolvable, published/due dates, status, and backend summary counts.
- [ ] Submission list/detail shows actual records and backend `is_late`; submission identity/photo is hydrated only through authorized CRM endpoints, with status, lateness, and enrollment ID filters.
- [ ] The UI does not show fabricated eligible/pending counts, make unsupported file actions available, expose evaluation controls, or create student submissions.
- [ ] Teacher and administrator access follows existing permissions and backend authorization; institute/branch boundaries remain enforced.
- [ ] Existing FE-08 Materials navigation and behavior remain intact.
- [ ] Light, dark, system, responsive, keyboard, and error/retry states follow `docs/DESIGN.md`.
- [ ] Applicable tests, lint, typecheck, and production build pass; local API scenarios are verified where existing data and permissions allow.

## 5. Architecture Check

### Does this fit the existing architecture?

Yes. No shared architecture, data contract, authentication, or persistence changes are planned.

### Existing patterns to reuse

- `features/materials` for academic workspace composition, target labels, access/entitlement guards, query invalidation, and lifecycle confirmation patterns (not file transfer).
- Existing `features/batches`, `courses`, `subjects`, `students`, `admissions`, and `members` APIs for authorized target and submission identity context.
- `lib/http.ts`, institute-scoped TanStack Query, Zod, and existing UI primitives.

### Architecture changes required

None. New BE-10 roster/file endpoints would be a separate backend task and are not part of this CRM change.

## 6. Pages & UI

### Pages / Routes

- `/assignments` — searchable assignment management workspace and assignment detail/submission view.

### Components

- Assignment list/filter workspace, draft form, batch/enrollment audience picker, assignment detail, submission list/detail, lifecycle confirmation, private-file-reference notice, and honest roster-count capability message.

### Relevant States

- Loading, empty, error/retry, validation, pending mutation, stale/partial identity context, no submissions, unavailable roster totals, private file reference unavailable, and lifecycle-specific disabled actions.

## 7. Data & API

| Data | Source | Purpose |
|---|---|---|
| Assignments/targets | BE-10 list/detail/create/update/targets | Workspace and target context |
| Lifecycle | BE-10 publish/close/cancel/archive | Backend-authoritative status |
| Submission records | BE-10 list/detail | Actual submitted work and status |
| Submission totals | BE-10 summary | Backend-provided submitted/evaluated/returned/late counts only |
| Batch/course/subject/branch/student/member labels | Existing CRM APIs | Resolve displayed context within authorization |
| Eligible roster/pending count | No BE-10 API | Must remain unavailable until backend exposes authoritative eligibility |
| File bytes/URL/metadata resolution | No FE-08 or BE-10 API | Existing `{file_id,name}` references are metadata only |

## 8. Dependencies

### Existing Features

- FE-08 Materials, batches, courses, subjects, branches, admissions/enrollments, students, members, authorization, and institute entitlements.

### Infrastructure

- Existing HTTP client, TanStack Query, Zod, React Hook Form, and shared UI components.

### External Services

- Existing local StudentConnect backend only; no additional storage provider.

## 9. Implementation Plan

### Step 1 — Contract data layer

Add BE-10 schemas, strict API clients, institute-scoped query keys/hooks, error mapping, and contract tests. Keep evaluation/submission mutations out of the CRM scope.

### Step 2 — Assignment workspace and lifecycle

Build `/assignments`, supported search/filters, target selection using batches or explicit enrollments, draft form, detail, and confirmed lifecycle actions. Show creator/subject/course/branch where existing authorized APIs resolve them.

### Step 3 — Submission review and verification

Show paginated actual submissions, summaries returned by BE-10, backend lateness and status, and supported student context. Surface unavailable eligible/pending totals and private file transfer clearly. Verify actual local API flows and regress FE-08.

After each meaningful slice: implement → verify → continue.

## 10. Files

```text
features/academic-assignments/
├── api.ts
├── schema.ts
├── types.ts
├── keys.ts
├── errors.ts
├── hooks/
└── components/
app/(crm)/assignments/page.tsx
config/navigation.ts
docs/api/academic-assignments.md     # only if source review finds a discrepancy
docs/features/assignment-submissions.md
docs/STATE.md
```

Existing `features/assignments` is the professor-to-batch assignment feature and will not be repurposed.

## 11. Edge Cases

- One logical assignment may target multiple batches/enrollments; the backend deduplicates overlapping recipients.
- Draft target replacement is separate from creation; if it fails, retain and explain the created draft rather than invent rollback.
- Published batch targets and instructions are locked; only explicit enrollment additions are documented after publication.
- Published assignments accept late work until explicitly closed; passing a due date does not itself close the assignment.
- `is_late` is backend-derived; no frontend timezone comparison will replace it.
- BE-10 has no unpublish, reopen, or delete transition. Archive is terminal after close/cancel.
- Assignment summary has submitted/evaluated/returned/late counts only; no pending count or eligible denominator.
- Submission records can be updated in place after return; no submission attempt history is available.
- Missing file resolution prevents preview/download and prevents a trustworthy file picker.

## 12. Testing Plan

### Functional

- [ ] List, search, documented filters, and pagination with local API data.
- [ ] Target selection, draft create/edit, publish, close, cancel, archive, and invalid lifecycle response handling where permissions/fixtures allow.
- [ ] Submission list/detail and summary with actual backend records; verify late flag comes from API.
- [ ] Identity hydration, institute/branch/professor permission behavior, and unavailable fields.
- [ ] No eligible/pending estimate, upload/download, evaluation action, mock submission, or Student Portal change is introduced.

### UI

- [ ] Loading, empty, error, success, validation, and confirmation states.
- [ ] Light, dark, system, responsive layout, keyboard focus, and accessible labels.

### Integration

- [ ] Navigation and contextual academic labels.
- [ ] FE-08 Materials regression.
- [ ] Local API verification using existing real records; do not fabricate submissions.

### Technical

- [ ] TypeScript, targeted/full lint as applicable, tests, and production build.
- [ ] Existing architecture boundaries respected; no new dependency.

## 13. Implementation Notes

### Planned vs Actual

Implemented in `features/academic-assignments/` and `/assignments`. Includes validated BE-10 clients, institute-scoped queries and mutations, filters, draft creation/edit, batch/enrollment targeting, lifecycle controls, submission list/detail, and available summary counts. The feature brief assumes FE-08 file upload/private storage exists; repository docs and BE-09/BE-10 contracts confirm it does not. The form accepts known `{file_id,name}` references without offering upload or retrieval.

### Assumptions

- The user approved the documented BE-10 scope with its eligible-roster/pending-count and binary-file limitations.
- Creator display falls back to the backend creator ID if an authorized member lookup cannot resolve it.

## 14. Known Gaps

- An authoritative assignment eligible-enrollment roster/count endpoint is required for accurate pending counts and complete eligible roster, including explicit enrollment targets and historical eligibility.
- A private file picker/list, upload, authorized file resolution, and download/preview contract is required for complete attachment management.
- No change has been approved to BE-10 or FE-08 APIs; the CRM must not fill those gaps with guessed logic.

## 15. Completion

### Final Status

Implemented. Live local CRM verification is partial because the active institute has no assignments or submissions; no persistent test records were created.

### Verification Evidence

| ID | Expected | Evidence | Result |
|---|---|---|---|
| PLAN-01 | FE-09 contract matches BE-10 | `docs/api/academic-assignments.md` matches backend `dev` commit `ab6f7e788b653085e52d66d07ce704f837c302d9` | PASS |
| PLAN-02 | File capability is verified | FE-08/BE-09 and BE-10 document file references only; no upload/download/file-resolution route | PASS |
| PLAN-03 | Roster capability is verified | BE-10 exposes targets/submissions only; batch participants resolve effective batch participation but not historical explicit-enrollment eligibility | PASS |
| FE-01 | Authenticated route and API list | `/assignments` opened in local CRM; actual list request succeeded and showed the backend's empty state | PASS |
| FE-02 | Audience catalog and form | New-assignment form loaded live batch and active/on-hold enrollment options with course/branch labels; closed without saving | PASS |
| FE-03 | Contract unit coverage | `node --experimental-strip-types --test features/academic-assignments/academic-assignments.test.ts` — 4/4 passed | PASS |
| FE-04 | TypeScript and production build | `npx tsc --noEmit` and `npm run build -- --webpack` passed | PASS |
| FE-05 | Changed-file lint | Targeted ESLint passed. Full `npm run lint` remains blocked by existing error `features/fees/components/collect-payment-dialog.tsx:40` and its existing dependency warning | PARTIAL |
| FE-06 | Assignment lifecycle and submission review | No assignment/submission records exist in the active institute, so writes, lifecycle transitions, details, and submission review were not exercised against live data | NOT RUN |
| FE-07 | Browser verification | `/assignments` and new-assignment form inspected; no data was created | PASS |

### Verification

- [x] Feature implemented within documented BE-10 capabilities
- [ ] Live lifecycle, submission, FE-08 regression, and full accessibility/responsive scenarios require seeded assignment/submission data or broader manual review
- [x] Targeted lint, TypeScript, contract tests, production build, and whitespace checks passed
- [x] Contract and backend limitations recorded in this plan
- [x] User authorized implementation of the documented BE-10 scope
- [x] Feature documentation updated after implementation
- [x] `STATE.md` updated after implementation
- [x] `CHANGELOG.md` updated after implementation
- [ ] Successful commit made on feature branch (only after explicit user approval)
