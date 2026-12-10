# Feature: Additional Institute Creation (FE-21)

Status: Implemented (Unit-Verified; Live Authenticated Backend Verification Blocked Pending Local Test Credentials)

Branch: `feature/additional-institutes`

## 1. Goal

### User problem

Authenticated users who have completed initial onboarding and hold an eligible owner subscription need a way to create additional institutes directly from the CRM without registering a new account, setting a new password, triggering email activation, or claiming a second trial.

### Outcome

The sidebar `InstituteSwitcher` checks account-level creation eligibility via `GET /institutes/onboarding/status` (using `can_create_additional_institute` and owner-level `institutes.limit` context when available), exposes a "Create institute" action, supports creating an additional institute with optional details and default branch configuration via `POST /institutes`, refreshes accessible institutes via `GET /institutes`, handles subscription/quota/slug errors cleanly, and supports switching into the newly created institute with an institute-scoped token and refreshed authorization, entitlements, and branch context.

## 2. User Flow

```text
Authenticated user opens sidebar InstituteSwitcher
  ↓
Checks GET /institutes/onboarding/status (can_create_additional_institute)
  + Owner-level institutes.limit entitlement/usage when viewing an owned institute
  ├─ Ineligible (onboarding incomplete / subscription restricted / quota exhausted)
  │    → Switcher indicates restriction; opening CreateInstituteSheet displays restriction details & Refresh
  └─ Eligible
       → User opens CreateInstituteSheet → fills institute & optional default branch fields
       → POST /institutes (account-level, instituteScoped: false, duplicate-submit guarded)
       ├─ 409 INSTITUTE_SLUG_TAKEN → inline slug field error + alert
       ├─ 403 ONBOARDING_REQUIRED / SETUP_REQUIRED / SUBSCRIPTION_ENTITLEMENT_REQUIRED / ENTITLEMENT_LIMIT_EXCEEDED
       │    → alert + eligibility invalidation
       └─ 201 Created
            → Refreshes GET /institutes + invalidates onboarding status & subscription queries
            → Success view displays generated code, slug, default branch & provisioned roles
            → User clicks "Switch to <Institute>" → POST /auth/institute/switch
                 → Scoped access token applied, previous tenant caches purged,
                   branch & permission context reset, authorization & entitlements re-fetched
```

## 3. Requirements

### Must Have

- Check eligibility via `GET /institutes/onboarding/status` using `can_create_additional_institute`.
- Respect owner-level `institutes.limit` entitlement without deriving quota from accessible institute counts (`accessibleInstitutes.length` or `workspace_count`).
- Provide a "Create institute" action in `components/layout/institute-switcher.tsx`.
- Support institute details, optional default branch (`name`, `code`), and optional owner display fields while omitting blank optional fields and rejecting/omitting unsupported fields.
- Keep creation account-level (`instituteScoped: false`, no `X-Institute-Id`, independent of selected institute and branch).
- Refresh accessible institutes (`GET /institutes`) after creation (including unscoped-token discovery fallback when a scoped JWT omits the newly created institute) and after ambiguous network errors.
- Support switching to the newly created institute via the existing `switchInstitute` flow (`POST /auth/institute/switch`), obtaining a scoped token and refreshing authorization, entitlements, and branch context.
- Prevent duplicate form submissions and handle loading, validation, error, restricted, and success states.

### Out of Scope

- New account registration, password creation, email activation, second trial claims, or backend changes.

## 4. Acceptance Criteria

- [x] AC-01: `GET /institutes/onboarding/status` and `POST /institutes` run as account-level requests (`instituteScoped: false`, Bearer auth, no `X-Institute-Id`).
- [x] AC-02: Eligibility uses `can_create_additional_institute` and owner-level `institutes.limit` entitlement/usage without calculating quota from accessible institute counts.
- [x] AC-03: Form validation and payload construction match `docs/api/additional-institutes.md` (blank optional fields omitted, normalized fields, optional `default_branch` & `owner`).
- [x] AC-04: Documented errors (`VALIDATION_ERROR`, `ONBOARDING_REQUIRED`, `SETUP_REQUIRED`, `SUBSCRIPTION_ENTITLEMENT_REQUIRED`, `ENTITLEMENT_LIMIT_EXCEEDED`, `ACCOUNT_NOT_ACTIVE`, `INSTITUTE_SLUG_TAKEN`, `INSTITUTE_CONFLICT`, 429, 500, network) are mapped cleanly.
- [x] AC-05: Accessible institute list refreshes after creation and switching to the newly created institute updates token scope, purges previous tenant caches, and resets branch/authorization/entitlement context.
- [ ] AC-06: Live local backend verification across eligible creation, restricted creation, exhausted quotas, duplicate slug handling, and switching to the newly created institute (**BLOCKED** — no authenticated local test credentials stored in workspace).

## 5. Architecture Check

### Does this fit the existing architecture?

Yes. Extends `features/institutes/` (`api.ts`, `schema.ts`, `types.ts`, `errors.ts`, `keys.ts`, `store.ts`, `service.ts`, `hooks/*`, `components/create-institute-sheet.tsx`) and integrates into `components/layout/institute-switcher.tsx`, reusing `lib/http.ts`, `features/auth`, and `features/subscriptions`.

### Existing patterns to reuse

- `lib/http.ts` (`http`, `HttpError`, `instituteScoped: false`)
- `features/auth/schema.ts` (`authAccountSchema`, `instituteSchema`, `instituteMemberSchema`, `instituteBranchSchema`, `instituteRoleSchema`, `instituteAccessStateSchema`, `instituteWithMembershipSchema`)
- `features/subscriptions/` (`useCurrentSubscription`, `selectOwnerUsageMetric`, `selectEntitlement`, `subscriptionQueryKeys`)
- `features/institutes/` (`fetchAllAccessibleInstitutes`, `switchToInstitute`, `useInstitute`)
- `components/ui/sheet.tsx`, `components/ui/dropdown-menu.tsx`, `components/ui/field.tsx`, `components/ui/alert.tsx`

### Architecture changes required

None.

## 6. Files

- `features/institutes/keys.ts`
- `features/institutes/schema.ts`
- `features/institutes/types.ts`
- `features/institutes/errors.ts`
- `features/institutes/api.ts`
- `features/institutes/store.ts`
- `features/institutes/service.ts`
- `features/institutes/hooks/use-onboarding-status.ts`
- `features/institutes/hooks/use-additional-institute-eligibility.ts`
- `features/institutes/hooks/use-create-additional-institute.ts`
- `features/institutes/components/create-institute-sheet.tsx`
- `features/institutes/index.ts`
- `features/institutes/additional-institutes.test.ts`
- `components/layout/institute-switcher.tsx`

## 7. Known Gaps

- Live authenticated API/browser verification against `http://localhost:4000/v1` and `http://localhost:3000` for eligible creation, restricted creation, exhausted quotas, duplicate slug conflict, and switching into a newly created institute is **BLOCKED** because local test account credentials are not stored in the repository.

## 8. Completion

### Final Status

Implemented — All 83 unit tests across 14 suites (`5` new FE-21 tests in `features/institutes/additional-institutes.test.ts`), `npx tsc --noEmit`, `npm run lint`, `npm run build`, and unauthenticated local server checks (`GET /v1/institutes/onboarding/status` -> `401 UNAUTHENTICATED`, `GET /` -> `200`, `GET /dashboard` -> `307`) passed.

### Verification Evidence

| ID | Expected | Evidence | Result |
| --- | --- | --- | --- |
| AC-01 | Account-level onboarding & creation requests omit `X-Institute-Id` | Unit test in `features/institutes/additional-institutes.test.ts` + unauthenticated live `401` check | PASS |
| AC-02 | Uses `can_create_additional_institute` & owner `institutes.limit` without counting workspaces | Unit test (`resolveAdditionalInstituteEligibility`) | PASS |
| AC-03 | Form validation & strict payload omission/normalization | Unit test (`createAdditionalInstituteFormSchema`, `toCreateAdditionalInstitutePayload`) | PASS |
| AC-04 | Documented error codes mapped cleanly | Unit test (`getCreateInstituteErrorMessage`, `isInstituteSlugTakenError`, `isInstituteQuotaExhaustedError`) | PASS |
| AC-05 | Discovery refresh + switch to new institute resets context & caches | Unit test (`createInstituteCoordinator.refreshAccessibleInstitutes` & `switchToInstitute`) | PASS |
| AC-06 | Live API verification with local test accounts | Blocked — no authenticated local test credentials in workspace | BLOCKED |
