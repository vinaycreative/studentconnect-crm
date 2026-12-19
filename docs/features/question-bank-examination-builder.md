# FE-13 Question Bank & Examination Builder

## Scope

The permission-gated `/examinations/questions` workspace lists active academic questions. Online competitive exams and practice tests have a Questions step between configuration and review. Teachers can select existing questions or create a single- or multiple-correct MCQ directly into the question bank and add it to the current paper. Offline exams retain their existing flow.

The question editor accepts question and option text, correct option(s), explanation, and marks. The question bank supports text search, subject/type filters, and client-side paging of the latest 100 active questions returned by the API. It does not fabricate chapter, difficulty, media, equation, or edit/archive controls.

## API behavior and constraints

- `GET /academic-questions?subject_id=` returns active questions, up to 100, ordered by update time; there is no pagination contract.
- `POST /academic-questions` creates single-choice or multiple-choice questions using the backend's JSON content fields and option IDs.
- `PUT /academic-exams/:examId/papers/:paperId/questions` replaces a paper's question links. The builder submits the full selected set for each paper.
- `POST /academic-exams/:examId/publish-online` publishes a question-backed exam. Backend scheduling requires each paper's `starts_at` and `ends_at`, so online papers use the availability window.
- Subject selection is limited to the intersection of subjects attached to selected batch courses, based on the course-subject API.
- Positive and negative marks are set per selected question. The builder requires at least one question per paper before publishing; saving a draft without questions remains supported.

The CRM currently cannot edit or archive questions, read correct-answer IDs from the question list, retrieve question links for a saved draft, or display published question snapshots from exam details. Therefore a saved online draft's paper/audience/schedule are locked in its edit form to avoid replacing hidden question links. Name and instructions remain editable. Question media, equations, chapter/topic/difficulty metadata, and drag sorting are omitted because the synchronized contracts do not provide them.

## Verification

- Contract tests: `node --experimental-strip-types --test features/examinations/schema.test.ts features/examinations/questions.test.ts`.
- Focused ESLint and TypeScript checks pass; production build is verified separately.
- Live authenticated CRM verification covered question bank navigation, filters, question creation, competitive exam selection and publication, practice test direct question creation and publication, practice draft creation, and the saved online draft editing guard.
- Live published exams: `/examinations/1c890dbd-e2e4-4d26-bf4d-eb21870f377c` and `/examinations/80db5786-5010-47f1-99f9-033f1081fd07`.
- Branch/role-denied access was not verified because the available live session uses an owner/admin account. API contract gaps listed above also limit draft question review and subsequent editing.
