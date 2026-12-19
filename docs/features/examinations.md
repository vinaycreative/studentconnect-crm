# Examination Workspace & Unified Creation Flow (FE-12)

Unified CRM workspace for BE-11, BE-15, BE-16, BE-17 (read analytics), and BE-18 examinations under `/exams`.

## Scope

- Replaces the legacy BE-11 sheet-based workflow (`exam-form-sheet.tsx`, `exam-details-sheet.tsx`) with:
  - `/exams` — Unified workspace supporting All, Offline, Online competitive, and Practice tests with search, status, category (`exam_type`), branch, course, batch, overlapping date range filters, and server-side pagination.
  - `/exams/new` — Unified 3-step creation & draft editing flow (Details → Configuration → Review & Publication) supporting `?kind=`, `?draft=<examId>`, and `?duplicate=<examId>` (creates a new draft via standard create endpoints; no clone route exists).
  - `/exams/[examId]` — Adaptive examination details workspace adjusting tabs and lifecycle actions for offline, online competitive, and practice examinations.
- Preserves reusable BE-11 components (`exam-batches-section.tsx`, `exam-papers-section.tsx`, `exam-eligibility-section.tsx`, `exam-lifecycle-dialog.tsx`, `exam-status-badge.tsx`) and existing offline examination scheduling.
- Excludes ranking and reward configuration, tabs, and payloads from practice tests (`purpose === 'practice'`).
- Establishes the **FE-13 Question Builder integration boundary** using read-only `GET /academic-questions?subject_id=` and `PUT /academic-exams/:examId/papers/:paperId/questions`. Does not implement question bank authoring/CRUD, does not fabricate draft question counts, and does not bypass backend publication requirements (`EXAM_QUESTIONS_REQUIRED`, `EXAM_PAPER_QUESTIONS_REQUIRED`).

## API Contracts & Known Backend Boundaries

- Base BE-11 list endpoint (`GET /academic-exams`) uses strict query keys; `branch_id` and delivery/purpose filters are NOT sent to the backend. Branch narrows the batch picker server-side and filters displayed rows client-side alongside the mode tabs.
- No backend routes exist for exam duplication, rescheduling, reopening, archive, or deletion; only draft edits, offline `schedule`, online `publish-online`, `start`, `complete`, and `cancel` are exposed.
- No backend read route returns draft paper question links; the Questions tab displays only counts saved during the current session and relies on the backend during `publish-online`.
- Local `studentconnect-backend` checked out at `dev` (`baa633d`, BE-14) does not yet mount BE-15–BE-20 routes (`/academic-questions`, `/configuration`, `/publish-online`, `/rankings`, `/rewards` return `404 NOT_FOUND`); the UI handles `404 NOT_FOUND` gracefully with clear inline messaging while keeping BE-11 offline functionality fully operational.
- Student-facing attempt runtime and full Question Bank CRUD remain out of scope (FE-13 and Student Portal).

## Key Files

- Routes: `app/(crm)/exams/page.tsx`, `app/(crm)/exams/new/page.tsx`, `app/(crm)/exams/[examId]/page.tsx`
- Feature module: `features/exams/` (`api.ts`, `schema.ts`, `types.ts`, `errors.ts`, `keys.ts`, `permissions.ts`, `hooks/*`, `components/*`, `exams.test.ts`)
- Navigation: `config/navigation.ts` (`Academics → Examinations`, gated on `academic.exams.read` or `academic.exams.manage`)
