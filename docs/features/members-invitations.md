# Feature: FE-10 — Members & Invitations Management

Status: Implemented (Unit-, Static-, Build-, & Unauthenticated-Browser-Verified; Authenticated Seeded-Account & Both Invitation Acceptance E2E Blocked Pending Local Credentials & Email/Token Delivery)

Branch: `feature/roles-permissions`

## 1. Goal

### User problem

Authorized institute owners and staff managers need a centralized workspace to search, filter, paginate, inspect, create, edit, assign roles and branch access for, and manage the lifecycle of institute members, as well as send, resend, revoke, and inspect CRM invitations—while invitees need a clean activation-page acceptance experience for both new-account creation and existing-account linking.

### Outcome

- `/members` provides the Members & Invitations workspace backed by `docs/api/members.md` and `docs/api/permissions.md` (`GET/POST /members`, `GET/PATCH /members/:memberId`, `POST /members/:memberId/deactivate|reactivate|archive`, `GET /invitations`, `POST /members/:memberId/invite`, `POST /invitations/:invitationId/resend|revoke`, `GET/PUT/POST/DELETE /members/:memberId/roles*`, `GET /members/:memberId/permissions`, `GET/PUT /members/:memberId/branches`).
- `/activate` and `/activate-account` detect `sc_inv_` invitation tokens and inspect/accept them via `POST /institutes/invitations/inspect` and `POST /institutes/invitations/accept` (never sending invitation tokens to owner activation endpoints), supporting both `create_account` and `link_existing_account` flows and preserving the invitation token through `/` login without logging or `localStorage` persistence.

## 2. User Flow

```text
Sidebar (People → Members & Invitations) or Settings → Members & invitations (/members)
  ↓
RouteAuthorizationGuard checks members.read | members.manage | members.invite
  ├─ Lacks all three → Access restricted
  └─ Authorized
       ├─ Members tab: server-side search, status/CRM-access/invitation/branch-scope/branch/role filters, limit/offset pagination
       ├─ Invitations tab: server-side email search, status filter, optional member filter, limit/offset pagination, expiry/outcome status
       ├─ MemberDetailsSheet: profile, notification preferences, roles/effective permissions, authorized branches, member invitation history
       ├─ MemberFormSheet: create member (with initial branch & role assignments) / edit profile & notification preferences
       ├─ MemberRolesDialog & MemberBranchesDialog: permissions.md role & branch assignment endpoints
       ├─ MemberLifecycleDialog: deactivate / reactivate / archive with owner & archived protections
       └─ MemberInviteDialog / InvitationActionDialog: send, resend, revoke invitations

Invitee opens /activate?token=sc_inv_... (or /activate-account?token=sc_inv_...)
  ↓
POST /institutes/invitations/inspect (unauthenticated)
  ├─ Expired / Revoked / Already accepted / Invalid / Ineligible → dedicated status card
  ├─ flow === "create_account" → password setup → POST /institutes/invitations/accept (no Bearer header)
  └─ flow === "link_existing_account" → sign in at /?next=/activate?token=sc_inv_... → accept with Bearer token
       → Removes ?token from URL, refreshes accessible institutes, switches to joined institute, and refreshes me/authorization
```

## 3. Acceptance Criteria

- [x] AC-01: Member listing supports server-side search, filters (`status`, `include_archived`, `branch_access_type`, `branch_id`, `role_id`, `has_auth`, `invitation_status`), and limit/offset pagination.
- [x] AC-02: Member details, create, edit (with strict diffing & explicit `null` clearing), and lifecycle actions (`deactivate`, `reactivate`, `archive`) integrate all documented contracts.
- [x] AC-03: Role assignments and all/selected branch access assignments use `docs/api/permissions.md` endpoints and respect owner protection, delegation authority, and branch scope boundaries.
- [x] AC-04: Invitations tab and member invitation history support send, resend, revoke, and expiry/status tracking.
- [x] AC-05: `/activate` & `/activate-account` inspect `sc_inv_` tokens via `/institutes/invitations/inspect`, handle expired/revoked/already-accepted/invalid states separately, support both `create_account` and `link_existing_account`, preserve tokens across `/` login without logging or `localStorage`, remove the token from the URL on acceptance, and refresh institute list, membership, roles, and branch authorization.
- [ ] AC-06: Live E2E verification with seeded local accounts, unauthorized/owner-protection checks, and both invitation acceptance flows (blocked by missing local account credentials and local SMTP/invitation token delivery).

## 4. Known Blockers

- **Seeded credentials & local email/token delivery:** No seeded owner/admin/restricted account credentials or local SMTP inbox / backend invitation token retrieval endpoint are present in this workspace, blocking live authenticated CRM testing and live `create_account` / `link_existing_account` acceptance testing against `http://localhost:4000/v1`.

## 5. Verification Evidence

| Check | Scope | Result |
|---|---|---|
| `npx tsx --test features/members/members.test.ts features/roles/roles.test.ts features/branches/branches.test.ts features/institutes/*.test.ts` | 38 unit tests across 5 suites (6 new FE-10 tests) | PASS |
| `npx tsc --noEmit` | Full TypeScript typecheck | PASS |
| `npm run lint` | ESLint & React Compiler rules | PASS |
| `npm run build` | Next.js production build (incl. `/members`, `/activate`, `/activate-account`, `/`) | PASS |
| `agent-browser` live check | `/activate?token=sc_inv_invalid_test` (`POST /institutes/invitations/inspect` -> invalid state), `/?next=/activate?token=sc_inv_invalid_test` (invitation login banner), `/activate?token=owner_invalid_test` (activation separation) | PASS (Unauthenticated) / BLOCKED (Authenticated & Email Flows) |
