# Feature: Student Profiles & Guardian Information

Status: FE-13 implemented locally; authenticated local E2E pending

Branch: `feature/student-profiles`

## 1. Goal

### User problem

The CRM student page currently uses fabricated local data and does not manage institute-wide student profiles.

### Outcome

Authorized institute users can create, find, inspect, edit, import, export, and lifecycle-manage student profiles, including guardian, education, notification, notes, and document metadata information.

## 2. User Flow

```text
/students
    ↓
Student directory with server-side filters and pagination
    ↓
Add student / open student details
    ↓
Create or edit profile through the documented API
    ↓
Refresh institute-scoped queries and show success/error feedback
```

Student registration requires only `first_name`. The backend generates the student code. Guardians and education are nested JSON values; there is no separate guardian CRUD API.

## 3. Requirements

### Must Have

- Use all nine documented student endpoint operations.
- Keep student profile queries institute-wide and omit branch filters.
- Enforce profile and document permissions independently through existing authorization helpers.
- Support active, inactive, and archived status values through the PATCH status field.
- Preserve complete nested guardian and education values when editing; PATCH does not merge nested objects.
- Enforce up to ten guardians and at most one primary guardian.
- Handle duplicate, validation, subscription, permission, and partial-import errors honestly.
- Treat import as synchronous and non-atomic; refresh after partial failure and never retry the full batch automatically.
- Treat export as raw CSV with the documented 100-record limit.
- Register only real private storage references; do not implement binary upload/download.

### Out of Scope

- Admissions, enrollment, batches, attendance, fees, or student authentication.
- Separate guardian CRUD, delete routes, archive routes, binary storage adapters, signed download URLs, or import jobs.
- Fabricated fee, branch, course, batch, or document statistics.

## 4. Acceptance Criteria

- [ ] Student list uses backend search, status, email/phone filters, pagination, and `pagination.total`.
- [ ] Create, detail, edit, and status update use the documented contracts.
- [ ] Guardian and education values are preserved on edit and primary-guardian validation is enforced.
- [ ] Import accepts at most 1,000 JSON rows and handles partial failure without blind retry.
- [ ] Export downloads raw CSV and communicates the 100-record limit.
- [ ] Document listing, metadata registration, verification, and rejection respect independent permissions.
- [ ] Loading, empty, validation, error, success, and subscription-restricted states are handled.
- [x] The directory navigates to a dedicated profile route while preserving browser history, filters, and pagination when returning.
- [x] The profile consumes the BE-13 overview endpoint and student-specific enrollment, fee, payment, adjustment, refund, and document filters without client-side institute-wide filtering.

## 5. Architecture Check

### Does this fit the existing architecture?

Yes. The feature reuses `lib/http.ts`, the institute context, authorization helpers, TanStack Query, existing shadcn primitives, and the established feature-module layout.

### Existing patterns to reuse

- Institute-scoped query keys and `useInstitute`.
- `useAuthorization` and `useInstituteEntitlements`.
- Feature-local API, schemas, types, hooks, and tests.
- `PageHeader`, `SectionCard`, sheets, dialogs, alerts, and Sonner feedback.

### Architecture changes required

None.

## 6. Pages & UI

### Pages / Routes

- `/students` — institute-wide student directory and profile workspace.
- `/students/[studentId]` — dedicated student profile with overview, enrollments, fees & payments, documents, and activity tabs.

### Components

- `StudentManagementView` — listing, filters, pagination, actions, and authorization states.
- `StudentForm` — create/edit profile, guardians, education, notifications, notes, and status.
- `StudentDetails` — profile and document metadata view.
- `ImportDialog` — documented JSON import contract.
- `DocumentDialog` — private storage metadata registration only.

### Relevant States

- Loading, empty, error, validation, success, disabled, access denied, subscription restricted, and partial import failure.

## 7. Data & API

### API Flow

```text
StudentManagementView
  ↓
useStudentsList / mutation hooks
  ↓
TanStack Query
  ↓
features/students/api.ts
  ↓
lib/http.ts
  ↓
/v1/institutes/:instituteId/students
```

The list uses `search`, `status`, `email`, `phone`, `limit`, and `offset`. Profile APIs use profile permissions; document APIs use document permissions. No branch query is sent.

## 8. Dependencies

### Existing Features

- Institutes and authorization for tenant context, permissions, and subscription state.

### Infrastructure

- `lib/http.ts`, TanStack Query, Sonner, existing UI primitives, and Zod.

### External Services

- None. Storage references are supplied by an existing approved storage flow when available.

## 9. Implementation Plan

### Step 1 — Contract layer

Add strict student, document, list, import, and mutation schemas; typed API functions; and institute-scoped query keys.

### Step 2 — Query and mutation layer

Add list, detail, document, create, update, import, export, register, and verify/reject hooks with relevant invalidation.

### Step 3 — CRM UI

Replace the mock student page with the directory, profile form, details sheet, import, export, and document metadata controls.

### Step 4 — Verification and documentation

Add focused contract/query tests, run lint/typecheck/build, record limitations, and update project state.

## 10. Files

```text
features/students/
├── api.ts
├── components/student-management-view.tsx
├── hooks/use-students.ts
├── hooks/use-student-mutations.ts
├── keys.ts
├── schema.ts
├── students.test.ts
└── types.ts

app/(crm)/students/page.tsx
docs/features/student-profiles.md
docs/STATE.md
```

## 11. Edge Cases

- Shared guardian contact information is not by itself a duplicate.
- Duplicate detection is backend-owned and surfaces `STUDENT_DUPLICATE_SUSPECTED`.
- A later import row can fail after earlier rows have been created.
- Nested PATCH values must be sent as complete intended values.
- Nullable clearing behavior follows the backend RPC limitations.
- Export is limited to 100 matching records.
- Document registration cannot fabricate a storage reference.

## 12. Testing Plan

### Functional

- [ ] Validate creation minimums, guardian limits, primary selection, and import maximum.
- [ ] Verify all nine endpoint request/response contracts with local authorized fixtures.
- [ ] Verify duplicate, status, partial import, export, and document flows.

### UI

- [ ] Loading, empty, error, validation, success, disabled, and restricted states.
- [ ] Light, dark, system, responsive, and keyboard interaction checks.

### Technical

- [ ] TypeScript, ESLint, production build, and focused tests pass.
- [ ] No branch filter or unrelated enrollment/fee data is introduced.

## 13. Implementation Notes

### Planned vs Actual

The existing uncommitted implementation was moved onto this feature branch and completed with contract validation, focused tests, and workflow documentation.

### Assumptions

The existing local authentication and institute context provide the authorized fixtures required for live API verification.

## 14. Known Gaps

- Live authenticated verification depends on available local credentials and backend availability.
- No binary storage integration is provided by the documented API.
- Existing dashboard/sidebar mock consumers remain outside this feature; student API data is not mapped into fee, branch, course, or batch fields.

## 15. Completion

### Final Status

In Progress

### Verification Evidence

| ID | Expected | Evidence | Result |
|---|---|---|---|
| AC-01 | Contract schemas reject invalid student payloads | `features/students/students.test.ts` is present and included in TypeScript checking; direct Node execution is blocked by the repository's missing TypeScript test-runner configuration | BLOCKED |
| AC-02 | TypeScript and lint pass | `npx tsc --noEmit`; `npm run lint` | PASS |
| AC-03 | Production build passes | `npm run build` | PASS |

### Documentation

- [x] Feature document created
- [ ] `STATE.md` updated after final verification
- [ ] `CHANGELOG.md` updated if work is accepted
- [ ] `DECISIONS.md` updated when required
- [ ] Commit created only after explicit user approval

The repository currently has no `test` script or installed TypeScript test runner. Adding one is outside this focused integration change and requires an explicit dependency/tooling decision.
