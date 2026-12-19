# FE-12 Examination Workspace

## Scope

The `/examinations` workspace lists institute examinations and provides offline, competitive, and practice views. `/examinations/new` creates drafts through the synchronized examination APIs; `/examinations/[examId]` shows type-aware details and supported lifecycle actions. The UI follows the supplied reference with a dedicated permission-gated sidebar group, compact listing filters, a side-by-side type/details step, and a numbered three-step flow. Its implemented sidebar destination is All examinations; other destinations remain omitted until their features exist.

## API behavior

- Listing, detail, draft create/update, batch replacement, paper replacement, offline scheduling, start, complete, and cancel use `docs/api/examinations.md` contracts.
- Online configuration and ranking/reward draft configuration use the documented configuration and rankings endpoints.
- The backend stores online delivery, purpose, and availability as top-level `academic_exams` columns. The CRM normalizes those fields for shared type-aware rendering; configuration writes return an acknowledgement rather than an exam representation.
- Dates and paper times are converted with the institute timezone; scheduling and roster eligibility remain backend-authoritative.
- Search, status, category, course, batch, and date filters are sent only through supported list parameters. Branch/course selectors scope the batch picker; there is no `branch_id` exam-list query parameter.

## Verification

- Focused contract tests: `node --experimental-strip-types --test features/examinations/schema.test.ts`.
- Focused lint, TypeScript, and Webpack production build pass.
- Browser review on the authenticated CRM verified the listing, existing rows, search/status filters, separate examination sidebar group, type-specific competitive/practice configuration, draft details, and draft editor. Successfully created and verified `FE-12 Live CRM Draft Verification` (offline, two subject papers) and `FE-12 Online Draft Verification` (competitive, two subject papers, one batch, one-hour availability). Both remain drafts; publication was not attempted. The updated workflow was visually checked in the live CRM, including an unsaved multi-paper offline review and competitive configuration summary.

## API limits

- The API has no duplicate, reschedule/reopen, archive, or delete actions; those controls are omitted.
- Draft edit supports metadata, participating batches, subject papers, and online availability/attempt settings.
- FE-13 question selection is required to publish competitive or practice exams. Positive/negative question marking is configured with question selection, not the online exam configuration endpoint.
- Online attempt results are not integrated into official results or rankings. Ranking finalization is therefore not presented as an available action here.
- Branch is not a supported examination-list filter. Backend branch access continues to enforce authorization for data and mutations.

