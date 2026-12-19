# Question Bank & Examination Question Builder (FE-13)

Reusable CRM question bank (`/questions`) and examination question builder (`/exams/[examId]?tab=questions`) supporting both online competitive examinations and practice tests.

## Scope

- Reuses `features/exams/` API client, query keys, error mapping, permissions, and UI primitives.
- **Question Bank (`/questions`)**: Active question listing (`GET /academic-questions?subject_id=`, capped at 100 by backend), local search & question type filtering, bulk selection, Student/Staff preview, question creation (`POST /academic-questions`), and duplicate-as-new creation (requires re-selecting correct answer because `GET` omits `correct_option_ids`).
- **Shared Question Editor (`QuestionEditorForm`)**: Single-correct and multiple-correct MCQs, 2–10 configurable answer options (add, edit, remove, reorder), optional explanation, default positive/negative marks, inline `$...$` formula preview (`QuestionTextPreview`, zero extra deps / no `dangerouslySetInnerHTML`), and fast consecutive entry (`Save & add another`).
- **Examination Question Builder (`ExamQuestionsSection`)**: Identical workflow for online competitive exams and practice tests — add from Question Bank (single/bulk, duplicate prevention, preview) OR create directly inline (saves to reusable bank + appends to draft paper), reorder, edit per-exam marks/negative marks without modifying shared bank records, live marks/type summary, and atomic save via `PUT /academic-exams/:examId/papers/:paperId/questions`.
- **Published Snapshot Integrity**: Locked non-draft exams display immutable published snapshot analytics (`GET .../question-analytics`) with no draft edit actions.

## Honest Backend Boundaries

- No edit, archive, delete, duplicate, chapter, topic, difficulty, or pagination endpoints exist on `academic_questions` in BE-15–BE-20.
- No image upload, private media storage, or signed object-access endpoints exist for questions.
- No read endpoint exposes existing draft `academic_exam_question_links`; the builder tracks session-added/saved items in memory (no answer keys stored in `localStorage`/`sessionStorage`) and relies on backend validation during `publish-online`.
- Multiple-correct evaluation uses exact-set matching (no partial credit).
- Local `studentconnect-backend` on port `4000` is currently at `dev` (`baa633d`, BE-14), so `/academic-questions` returns `404 NOT_FOUND` until BE-15–BE-20 is started.
