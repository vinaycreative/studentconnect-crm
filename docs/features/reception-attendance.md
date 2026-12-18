# Feature: Reception Attendance & Scanner Terminal

Status: Needs Review

Branch: `feature/reception-attendance`

## 1. Goal

### User problem

Receptionists need a fast way to record physical student visits using ID cards or manual lookup.

### Outcome

Reception staff can select an authorized active branch, choose check-in or check-out mode, scan card tokens, search active student profiles for manual visits, and monitor today's reception activity and current occupancy.

## 2. User Flow

```text
Sidebar → Reception Attendance → Select branch and mode
  → Scan ID card or search student → Backend records visit
  → Review activity and open visits
```

## 3. Requirements

### Must Have

- Use only documented reception attendance APIs; keep reception separate from lecture and daily academic attendance.
- Send scanner tokens directly to the selected check-in/check-out endpoint; do not resolve cards client-side first.
- Support keyboard-wedge scanners that type a token and press Enter, and manual student lookup with a required reason.
- Preserve branch and mode per queued scan; serialize requests and do not retry uncertain mutations.
- Show actionable errors, recent daily visits, and current open visits with pagination-aware counts.
- Enforce `institute.attendance.*`, authorized branch scope, and `academic.enabled` entitlement.

### Out of Scope

- Backend changes, scanner SDKs, global keyboard listeners, or academic attendance marking.
- Claims of physical scanner hardware verification.

## 4. Acceptance Criteria

- [x] Sidebar route is gated by reception attendance read/manage permissions.
- [x] Authorized branch selection, check-in/out mode, and focused scanner input work on keyboard.
- [x] Scanner requests call documented endpoints and queued requests preserve the scan-time branch/mode.
- [x] Manual student search submits a documented manual visit with a required reason.
- [x] Successful mutations invalidate today's visits and open visits; permission/API/network errors remain understandable.
- [x] Loading, error, empty, success, responsive, keyboard and theme states are implemented.
- [ ] Typecheck, lint, build, focused tests and representative live mutation scenarios are all verified.

## 5. Architecture Check

### Does this fit the existing architecture?

Yes. Feature-local API/schema/hooks use `lib/http.ts` and TanStack Query; the existing authorization, institute, branch, student and UI systems are reused.

### Existing patterns to reuse

- `useAuthorization`, `useInstitute`, `useInstituteEntitlements`, `useStudentsList`
- `lib/http.ts`, institute-scoped query keys, shared UI primitives

### Architecture changes required

None.

## 6. Pages & UI

- `/attendance` — receptionist scanner terminal, daily activity and occupancy.
- Scanner terminal — explicit mode toggle, scan queue feedback and focus handling.
- Manual visit dialog — active student search and required reason.

## 7. Data & API

| Data | Source | Purpose |
|---|---|---|
| Authorized branches | Self-authorization | Restrict branch choices |
| Active branch status | Branch API | Prevent new check-ins at inactive branches |
| Today's visits | `GET /attendance/visits` | Recent activity and daily counts |
| Open visits | `GET /attendance/on-premises` | Occupancy and open visit list |
| Card scans | `POST /attendance/check-in`, `/check-out` | Record visits transactionally |
| Manual visits | `POST /attendance/manual` | Record a reasoned manual visit |
| Student choices | Existing student list API | Select a student for manual visit |

No attendance statistics endpoint exists. Daily totals are limited to the documented visits pagination result; occupancy uses the backend total.

## 8. Dependencies

- Existing branches, institutes/authorization, students, subscriptions and shared UI infrastructure.
- No new package dependencies.

## 9. Implementation Plan

1. Add reception API schemas, client, query keys and mutations.
2. Build the terminal, manual visit flow, activity/occupancy lists and navigation.
3. Verify supported local API behavior and run focused tests, lint, typecheck and build.

## 10. Files

`features/attendance/*`, `app/(crm)/attendance/page.tsx`, `config/navigation.ts`, project state and changelog.

## 11. Edge Cases

- Duplicate scan responses, rapid consecutive scans, mode/branch changes during a request, uncertain network result, revoked/replaced card, inactive student, existing open visit, original-branch checkout, permission loss, empty search and API pagination.

## 12. Testing Plan

- Functional: check-in/out payloads, manual reason validation, branch/mode capture, queueing and refresh behavior.
- UI: loading/error/empty/success, mobile, light/dark/system and keyboard focus.
- Integration: documented API routes and no academic attendance side effects.
- Technical: focused unit tests, TypeScript, ESLint and production build.

## 13. Implementation Notes

Backend success responses for mutations contain the visit but no student summary. Recent activity and on-premises endpoints return student and branch summaries.

## 14. Known Gaps

- The API provides no dedicated attendance statistics endpoint; the page will label only values that can be derived from documented list results.
- A physical scanner is unavailable for hardware verification; browser keyboard input can be simulated.

## 15. Completion

Implemented; needs review because the local account had no known disposable student/card fixture for safe mutation verification.

### Verification Evidence

| ID | Expected | Evidence | Result |
|---|---|---|---|
| AC-01 | Sidebar route follows attendance read/manage permission | `/attendance` appeared in the authenticated local CRM for the owner account; page checks read access and controls check manage access | PASS |
| AC-02 | Branch context, terminal and empty states render | Local CRM loaded the authorized Main Branch and showed zero open visits / zero visits today | PASS |
| AC-03 | Check-in/out use documented API and preserve branch/mode | Feature API posts documented payload; scan-queue unit test verified FIFO, distinct branch/mode capture, failure continuation and no retry | PASS |
| AC-04 | Manual visit requires student and reason | Manual dialog searches active student profiles and disables submission until both selection and reason exist; no mutation submitted | PASS (UI/code) |
| AC-05 | Mutations refresh activity and occupancy | Mutation hooks invalidate the reception attendance query root | PASS (code) |
| AC-06 | Local live check-in/out/manual and error cases | `Reception Test Student` issued card checked in, duplicate check-in returned “Student is already checked in,” and check-out closed the visit; occupancy returned to zero. Manual and other negative cases remain unverified. | PARTIAL |
| AC-07 | Typecheck, lint and build | `next build --webpack` passed and includes TypeScript; changed-file ESLint passed; full ESLint has an unrelated pre-existing error in fees dialog | PARTIAL |
