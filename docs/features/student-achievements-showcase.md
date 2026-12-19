# FE-17 — Student Achievements & Topper Showcase

## Goal

Build an evidence-based Student Achievements workspace and consent-gated Topper Showcase using the BE-19 contracts. The provided reference pairs examination ranks/rewards with an Academic Achievements list and a compact Topper Showcase. Preserve the established CRM shell and use real records only.

## Scope and routes

- `/achievements`: central list with tabs for All Achievements, Top Performers, Achievement History, and Topper Showcase; current-page search, exam, branch, course, batch, scope, status, and server pagination filters.
- A compact achievement detail drawer for student/exam/rank/reward data, verification, approval, consent, public visibility, and available history.
- A Topper Showcase management view within the achievements workspace, with eligible-record selection, feature ordering, publish/unpublish, and a sanitized public preview.
- A private Achievements tab on student profiles.
- An idempotent “Generate achievements” action from eligible finalized examination rankings; the backend remains the source of rank and achievement records.
- An Achievements entry in the existing Examinations navigation group. Rankings & Rewards remains in the examination detail view.

## API-backed interaction plan

- Use `GET /student-achievements`, detail, student-history, and exam-toppers endpoints for reads.
- Call the idempotent exam generation endpoint only from an eligible finalized ranking. Never calculate ranks or generate practice-test achievements in the client.
- Keep approval, consent, publication, unpublication, featuring, and withdrawal separate. Approval alone never publishes a record.
- Require active consent and approval before publication. Use the verified, private consent document required by the backend for guardian consent. Adult student consent is provided only by the student-authenticated endpoint; the CRM displays its state but cannot impersonate that action.
- Build preview content only from the backend's sanitized public response. Never include internal identifiers, student codes, contacts, guardian data, or fee information.

## Reference-led layout

```text
Academic Achievements                         [Topper Showcase]
[All Achievements] [Top Performers] [Achievement History]
[Search] [Exam] [Branch] [Batch] [Scope] [Status]
----------------------------------------------------------------
Student | Achievement | Exam | Course / Batch | Rank | Marks | Date | Status | Visibility
... paginated rows ...

Detail drawer: student + exam | rank and reward | approval | consent | public display

Topper Showcase: eligible published cards | display order | public preview
```

The list stays table-first and dense. The Top Performer view uses a restrained top-three presentation like the reference. A detail drawer carries administrative workflow, while the preview uses only public-display fields.

### Visual direction

- Palette: white paper `#FFFFFF`, ink `#17191D`, cobalt action `#155EEF`, pale blue `#EEF4FF`, award gold `#F5B941`, restrained violet `#8B5CF6`, and neutral rules `#E5E7EB`. Implementation maps these roles to the existing semantic CRM tokens rather than hardcoding colors.
- Type: existing Geist family; compact bold page title, medium table labels, and tabular numerals for rank/marks.
- Hierarchy: table and filters first; one compact public-preview card style; use gold only to identify the first rank. No decorative gradients or extra KPI tiles beyond the reference's small achievement summary row.

## Known API boundaries

- Online competitive achievements cannot be produced until online attempts are integrated with official results. Offline finalized rankings are supported; practice tests are excluded.
- The backend currently rejects public photo publication with `PUBLIC_PHOTO_STORAGE_UNAVAILABLE` and exposes no revocable media route. Do not show or publish student photos in the preview until supported.
- Adult student consent can only be created/withdrawn by the student-authenticated routes; the CRM can display the consent state and manage guardian consent when evidence requirements are satisfied.
- History shown in the drawer is limited to the history returned by the detail contract; do not infer reward changes or ranking corrections.
- The staff achievement join returns a reward award ID but not its configured reward name. The UI must not present that internal ID as a reward label.
- Achievement read routes enforce `academic.achievements.read`; `academic.achievements.manage` alone does not grant list/detail access even if API reference text suggests either permission.

## Acceptance checks

- List and detail use backend-generated records, preserve shared rank and historic exam identity, and honor institute/branch/role scopes.
- Filters and pagination are server-driven. Loading, empty, error, and permission states are explicit.
- A record cannot be published without approval and active consent. Declined/withdrawn consent hides public visibility without deleting the private achievement or reward history.
- The preview renders only sanitized public-display data; photo remains unavailable until the API supports it.
- Student profiles show private achievements to authorized staff, regardless of showcase publication.
- Existing FE-16 ranking/reward actions continue to work; generation is idempotent and unavailable for practice exams.

## Verification plan

Use local CRM and backend records to verify list/filter/pagination, details, approval and guardian-consent eligibility, publication/feature ordering, sanitized preview, student history, and exam generation from a finalized ranking. Do not create synthetic achievements or publish student information as test data. Run focused contract tests, ESLint, TypeScript, production build, and `git diff --check`. Record mutations that cannot be exercised because suitable authorized records/evidence are absent.

## Implementation and verification — 2026-12-19

- Implemented the workspace and student profile history; connected achievement generation to eligible finalized offline examination rankings without calculating rank in the client.
- Authenticated local CRM verified `/achievements`, Examinations navigation, all four views, and an existing local test student's empty Achievements tab. The API returned zero achievement records, so detail, approval, guardian consent, publication, featuring, and generation mutations were not exercised.
- Four new achievement contract tests pass; relevant exam contract tests pass. TypeScript, changed-file ESLint, `next build --webpack`, and `git diff --check` pass. Full `npm run lint` remains blocked by the existing unrelated fee dialog lint error at `features/fees/components/collect-payment-dialog.tsx:40`.
- The implementation was visually reviewed in the local CRM. The open route is `http://localhost:3000/achievements`.
