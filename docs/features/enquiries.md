# Feature: FE-01 — Enquiry Management & Follow-ups

Status: Implemented — static/unit/build verified; authenticated local E2E pending backend availability and credentials

Branch: `feature/enquiry-management`

## 1. Goal

Replace the `/enquiries` mock page with a tenant-aware, permission-aware CRM workspace backed by the seven endpoints in [`docs/api/enquiries.md`](../api/enquiries.md). Staff can search and filter enquiries, inspect and edit enquiry data, manage course interests and assignments, and maintain interaction/follow-up history without exposing unsupported conversion or reassignment behavior.

## 2. Scope

### In scope

- `GET /enquiries` with server-side search, status/source/branch/assignee filters, and limit/offset pagination.
- `GET /enquiries/:enquiryId` details.
- `POST /enquiries` creation.
- `PATCH /enquiries/:enquiryId` editing, status and loss-reason management, course-interest replacement, branch and assignee selection.
- `GET /enquiries/:enquiryId/followups` interaction history.
- `POST /enquiries/:enquiryId/followups` interaction/follow-up creation.
- `PATCH /enquiries/:enquiryId/followups/:followupId` follow-up completion/cancellation/editing within the documented backend limitations.
- Centralized authorization, active subscription/institute gating, branch scope, loading/empty/error/validation states, and tenant-isolated query caches.

### Out of scope

- Enquiry-to-admission conversion or student creation (FE-03).
- Delete, global follow-up listing, separate interaction-history endpoint, or follow-up reassignment.
- Clearing nullable values where the backend RPC does not reliably support it.
- Backend, infrastructure, or shared architecture changes.

## 3. User flow

```text
/enquiries
  → RouteAuthorizationGuard: student.enquiries.read | student.enquiries.manage
  → EnquiryManagementView
      → server-side search/filter/pagination
      → click row → EnquiryDetailsSheet
          → edit → EnquiryFormSheet
          → follow-up history → Followups section
          → schedule/log interaction → FollowupFormSheet
          → complete/cancel → FollowupFormSheet/status action
      → Add enquiry → EnquiryFormSheet
```

The workspace reuses the existing shell, `PageHeader`, `SectionCard`, table primitives, `Sheet`, `Field`, `Select`, `Textarea`, `StatusBadge`, `MemberSelector`, authorized branch data, course query, `lib/http.ts`, TanStack Query, and centralized institute authorization patterns.

## 4. Acceptance criteria

- [x] AC-01: The page loads only backend enquiry records and integrates all seven documented endpoints with exact paths, envelopes, fields, enums, and status codes.
- [x] AC-02: Listing sends server-side `search`, `status`, `source`, `branch_id`, `assigned_member_id`, `limit`, and `offset`; pagination total is treated as authoritative and filter changes reset the offset.
- [x] AC-03: Create and edit forms validate the documented fields, require a contact method on create, support course IDs, branch, active counselor/member assignment, status and loss reason, and reject unsupported conversion behavior.
- [x] AC-04: Details show API fields, course-interest IDs resolved through existing authorized course data where available, branch/member labels through existing authorized data, and follow-up history without invented response fields.
- [x] AC-05: Follow-up creation and updates support interaction type, notes, outcome, schedule/completion timestamps, pending/completed/cancelled status, and display backend lifecycle errors. Reassignment and unsupported nullable clearing are not exposed.
- [x] AC-06: Permission, subscription, institute-status, branch-scope, loading, empty, network/server error, validation, mutation success, and mutation failure states are handled consistently with completed modules.
- [x] AC-07: Query keys include the active institute ID; successful mutations invalidate enquiry list/detail/follow-up queries without duplicating server state in Zustand.
- [x] AC-08: Existing mock consumers are migrated or preserved only where unrelated dashboard/notification prototypes still require them; no unrelated feature is refactored.
- [x] AC-09: Unit tests, TypeScript, lint, production build, and applicable local route/API checks pass. Authenticated live verification is reported separately if fixtures are unavailable.

## 5. Architecture and impact check

This fits the established feature architecture. New code will live under `features/enquiries/` with `api.ts`, `types.ts`, `schema.ts`, `keys.ts`, `errors.ts`, `permissions.ts`, hooks, components, tests, and an index barrel. The route page will render the feature management view. No shared store, HTTP client, query infrastructure, backend contract, or UI primitive changes are planned.

The existing `lib/data/enquiries.ts` mock is page-specific but also feeds dashboard/sidebar/notification prototypes. The implementation will inspect those consumers before removing or changing the mock and will avoid breaking unrelated prototype surfaces.

## 6. Implementation slices

1. Define exact client schemas/types, API functions, error mapping, query keys, permission helpers, and focused tests.
2. Implement list view with server filters, pagination, authorization gate, loading/empty/error states, and live table columns.
3. Implement enquiry create/edit/details flows with branch/member/course selectors and backend-safe status/loss-reason behavior.
4. Implement follow-up history and create/update flows with lifecycle validation and documented limitations.
5. Remove the `/enquiries` page’s mock dependency, update feature/project documentation, run final regression checks, and record evidence.

## 7. Verification plan

| ID | Evidence |
| --- | --- |
| AC-01–AC-02 | Enquiry feature unit tests assert request paths, query serialization, response parsing, pagination and query-key isolation. |
| AC-03–AC-05 | Schema, payload, error mapping and mutation invalidation tests; component states covered where practical. |
| AC-06–AC-08 | Authorization/error tests, TypeScript, lint, build, and static inspection of mock consumers. |
| AC-09 | `npx tsc --noEmit`, `npm run lint`, `npm run build`, focused feature tests, and local HTTP/browser checks when authenticated fixtures permit. |

## 8. Verification evidence

| Check | Result |
| --- | --- |
| `npx tsx --test features/enquiries/enquiries.test.ts` | PASS — 4/4 contract/query tests |
| `npx tsc --noEmit` | PASS |
| `npm run lint` | PASS |
| `npm run build` | PASS — `/enquiries` generated successfully |
| Local backend health/API smoke check | BLOCKED — `localhost:4000` was not running; authenticated test data/credentials were unavailable |

## 9. Known backend constraints carried into the UI

- `status: "converted"` is accepted by the enquiry validator but rejected by persistence; conversion remains FE-03.
- Pending follow-ups require `followup_at` and completed follow-ups require `completed_at` at the database layer.
- Follow-up PATCH accepts `member_id` in validation but the repository does not forward it; reassignment will not be offered.
- Repository/RPC null coalescing means nullable clearing is not reliably supported; the UI will not promise clear-field actions.
- Backend does not hydrate course, branch, or member names in enquiry responses; existing authorized feature queries are the only label sources.
