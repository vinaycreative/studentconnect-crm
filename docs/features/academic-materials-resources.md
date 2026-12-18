# FE-08 — Academic Materials & Resources

Status: Implemented; authenticated local API verification pending

Branch: `feature/academic-materials-resources`

## 1. Goal

### User problem

Staff and teachers need one place to organize learning materials and share them with eligible course or batch audiences.

### Outcome

Authorized staff can list, search, create, edit, target, publish, unpublish, and archive academic materials using the BE-09 contract. The CRM never claims to upload, preview, or download private files unless a documented backend flow exists.

## 2. User Flow

```text
Academics → Materials
    ↓
Search and filter accessible materials
    ↓
Create a draft link or reference an existing private file ID
    ↓
Choose course/batch targets and inspect the audience
    ↓
Publish, unpublish, edit a draft, or archive
```

## 3. Requirements

### Must Have

- Use the documented staff list/detail/create/update/targets/publish/unpublish/archive and student-lookup endpoints only.
- Support the documented resource types: `document`, `image`, `external_link`, and `video_link`.
- Support only course and batch targets; allow a multi-target audience in one material record.
- Display author ID, dates, status and target information returned by the API; resolve target names from existing CRM APIs.
- Keep branch and creator filters client-derived because BE-09 does not accept `branch_id` or `created_by` list filters.
- Respect draft-only editing, published/unpublished transitions, and terminal archive behavior.
- Preserve backend authorization, institute isolation, branch access, and professor assignment enforcement.
- Clearly state the file-transfer limitation: BE-09 has no binary upload, file picker/list, file download, signed URL, streaming, or private-file resolution endpoint. File-backed materials can reference only an existing private `shared_files` UUID.

### Out of Scope / Backend Blockers

- Binary upload, drag/drop, progress, cancellation, MIME/size validation, storage cleanup, private download, and file preview. No such backend contract or service exists in current `dev`.
- Student Portal changes or a student-facing material library.
- Institute-wide, branch-only, direct-student, scheduled publication, delete, restore, or material version-history behavior.
- Implementing a new storage provider or backend endpoint.

## 4. Acceptance Criteria

- [ ] `/materials` lists accessible material records with search, pagination, and documented filters.
- [ ] Branch/course/batch/subject/creator filtering is derived without adding undocumented API query fields.
- [ ] Create, edit, targets replacement, publish, unpublish, and archive use BE-09 request/response contracts and show partial-save/API errors clearly.
- [ ] Audience targets are loaded from active branch/course/batch/subject APIs; a material is not duplicated for multiple targets.
- [ ] Detail view shows only available backend fields and offers external-link open actions. File rows are labeled as private references with no invented download/preview URL.
- [ ] Teacher access relies on backend assignment authorization; CRM does not broaden access.
- [ ] Loading, empty, error, validation, pending, and destructive-confirmation states are implemented.
- [ ] Existing course, batch, subject, and academic navigation remains functional.

## 5. Architecture Check

### Does this fit the existing architecture?

Yes. Reuse institute-scoped API services, TanStack Query hooks/keys, Zod schemas, `lib/http.ts`, academic query hooks, permission/entitlement patterns, sheets/dialogs, and Academics navigation.

### Existing patterns to reuse

- `features/courses`, `features/batches`, `features/subjects`, and `features/members` API/hooks for target selectors and labels.
- Existing course/batch/subject detail sheets for links into the shared `/materials` workspace with optional filters.
- `docs/api/academic-materials.md` for strict resource, target, lifecycle, and file-reference behavior.

### Architecture changes required

None. No backend or storage changes are in scope.

## 6. Pages & UI

### Pages / Routes

- `/materials` — shared searchable materials workspace under Academics.
- Existing course/batch/subject detail views — contextual link into `/materials` with a supported filter where practical.

### Components

- Materials list/filter workspace, draft form, target selector, material detail sheet, lifecycle confirmation dialog, and an explicit private-file capability notice.

### Relevant States

- Loading, empty, API error/retry, form validation, pending mutation, target replacement failure after draft creation, publication status, and archive confirmation.

## 7. Data & API

| Data | Source | Purpose |
|---|---|---|
| Materials and targets | `GET /institutes/:id/academic-materials` | Searchable workspace and detail summaries |
| Material detail | `GET /institutes/:id/academic-materials/:materialId` | Full record and audience targets |
| Material mutations | `POST` / `PATCH` / `PUT .../:id/targets` | Draft creation/edit and audience replacement |
| Lifecycle | `POST .../:id/publish`, `/unpublish`, `/archive` | Documented publication state changes |
| Branch/course/batch/subject labels | Existing CRM APIs | Target pickers and audience descriptions |
| Creator labels | Existing staff/member API where an ID maps | Creator filter and display; otherwise show a short author ID |

API source verified against backend `dev` commit `ab6f7e788b653085e52d66d07ce704f837c302d9`, matching the frontend API document. No API-doc sync is needed.

## 8. Dependencies

### Existing Features

- Branches, courses, batches, subjects, members, authorization, and subscriptions.

### Infrastructure

- Existing CRM HTTP client, TanStack Query, Zod, UI primitives, and navigation.

### External Services

- Local StudentConnect backend only. No storage provider or document-rendering library is introduced.

## 9. Implementation Plan

### Step 1 — Contract and data layer

Add exact material/target/list/create/update/lifecycle schemas, API functions, institute-scoped query keys/hooks, and backend error mapping. Do not add upload/download routes.

### Step 2 — Workspace and lifecycle

Build `/materials` with server-supported filters plus derived branch/creator filters, pagination, resource details, strict forms, audience replacement, and publish/unpublish/archive confirmation.

### Step 3 — Academic context and verification

Add contextual links from course/batch/subject detail views where the existing layout supports them. Verify supported backend workflows locally and explicitly record upload/download/preview limitations and any unavailable permission fixtures.

## 10. Files

```text
features/materials/
├── api.ts
├── schema.ts
├── types.ts
├── keys.ts
├── errors.ts
├── hooks/
└── components/
app/(crm)/materials/page.tsx
config/navigation.ts
features/courses/components/course-details-sheet.tsx
features/batches/components/batch-details-sheet.tsx
features/subjects/components/subject-details-sheet.tsx
docs/api/academic-materials.md          # only if source review finds a discrepancy
docs/features/academic-materials-resources.md
docs/STATE.md
```

## 11. Edge Cases

- Exactly one of `file_id` and `external_url` is accepted, with type-specific source pairing.
- Creating a draft and then replacing targets are separate backend mutations. If target replacement fails, keep the draft visible and provide retry; there is no delete rollback.
- Publishing requires at least one valid target. Published target replacement can conflict; show the backend response.
- Only drafts are editable. Unpublish returns to draft; archive is terminal; no delete or restore API exists.
- Course targets may span eligible branches, while batch targets belong to one branch; derive branch filtering from existing course availability/batch data.
- Resource type changes must preserve a valid resulting source pair.
- Private file IDs are references only. Never render storage keys, fabricate public URLs, or imply a download/preview capability.

## 12. Testing Plan

### Functional

- [ ] List/search/pagination and supported filters against local backend data.
- [ ] External link and video link draft creation, target replacement, publish/unpublish/archive, and draft edit.
- [ ] Existing private file reference behavior only if a valid authorized fixture already exists.
- [ ] Course and multiple-batch targeting; backend constraints on invalid combinations/targets.
- [x] Backend authorization is enforced for the local account: an unassigned batch target returned `PROFESSOR_ASSIGNMENT_REQUIRED`, and the course target returned `PERMISSION_DENIED`; the CRM surfaced both and did not broaden access.
- [ ] Student eligibility lookup only through documented staff endpoint where an authorized student fixture is available; no Student Portal UI.
- [x] Confirm no binary transfer/download/preview is exposed by this frontend; the UI clearly states the BE-09 limitation.

### Technical

- [x] TypeScript: `npx tsc --noEmit` passed after the build generated Next route types.
- [x] Targeted ESLint on FE-08 and its navigation/detail-view integrations passed.
- [ ] Full ESLint is blocked by an existing `react-hooks/set-state-in-effect` error in `features/fees/components/collect-payment-dialog.tsx:40`.
- [x] Contract tests: `node --experimental-strip-types --test features/materials/materials.test.ts` passed (5/5).
- [x] Production build: `npm run build -- --webpack` passed. Default Turbopack build hit a sandbox port-binding error before compilation.
- [ ] Full authorized audience replacement, publish/unpublish, private-file fixture behavior, and FE-05–FE-07 live regression remain unverified; the local account could not target a course or an unassigned batch.

## 13. Implementation Notes

### Planned vs Actual

The user approved the documented BE-09 scope. The CRM workspace, route, sidebar item, course/batch/subject contextual links, API clients, query/mutation hooks, schemas, validation, lifecycle controls, and contract tests are implemented. Local API verification confirmed list, create, edit, details, and archive for a temporary link draft. Target replacement was denied by backend authorization for this account (unassigned batch and course scope), so publishing and unpublishing could not be exercised. The test draft was archived. The backend has no file transfer APIs, so the feature accepts only existing private file IDs for document/image records and provides full external-link workflows.

### Assumptions

- For file-backed resource creation, a valid `file_id` must already exist in private `shared_files`; FE-08 cannot create that file.
- No student-facing interface is required in this task.

## 14. Known Gaps

- Upload, download, signed URLs, file metadata resolution, and preview are absent from the latest backend `dev`. The frontend cannot safely implement those user-requested workflows without a backend contract/service.
- BE-09 does not expose branch or creator list filters; those filters must be derived from records the caller can already read.

## 15. Approval

- Plan review: Approved by user to build the documented BE-09 scope.
- Architectural approval: Not required; no shared architecture change is planned.

## 16. Verification Results

| Check | Result | Evidence |
|---|---|---|
| Request contract tests | PASS | 5 schema tests for source pairing, URL restrictions, patch rules and target validation |
| TypeScript | PASS | `npx tsc --noEmit` after build-generated route types were available |
| Changed-file lint | PASS | ESLint over FE-08, route, navigation, and linked academic detail sheets |
| Full lint | BLOCKED | Existing unrelated lint error at `features/fees/components/collect-payment-dialog.tsx:40` |
| Production build | PASS | `npm run build -- --webpack`; default Turbopack was blocked by sandbox port binding |
| Authenticated local API verification | PARTIAL | List, draft create/edit/detail/archive passed; audience replacement returned the expected backend assignment/permission errors for this local account, preventing publish/unpublish checks |
