# SUB-FE-01 — CRM API Documentation Synchronization

**Status:** Complete for CRM documentation; frontend integration not started.

## Authoritative source

Backend repository: `../studentconnect-backend`, branch `dev`, revision `3aae363ebc4bc0ace2a3f831a894cca595a8c265` (SUB-BE-16 merge). Source review included backend `docs/api/plans.md`, `docs/features/sub-be-01-approved-subscription-specification.md`, SUB-BE-03 through SUB-BE-16 feature records, subscription/plan DTOs and routes, academic file routes/services, and storage/communication allowance implementations.

## Coverage and outcome

- Screened all 54 files in CRM `docs/api/` for subscription, entitlement, quota, storage and lifecycle references.
- Reviewed all eight CRM subscription/catalog GET contracts: public plan list/detail; owner current/history/entitlements/usage; institute entitlements/usage. These routes already existed; no subscription route was added, removed or deprecated by SUB-BE-01–16.
- Documented the existing academic file upload and download routes in the CRM API reference because SUB-BE-10 changed their storage quota behavior and prior CRM docs incorrectly said binary file transfer was unavailable.
- Synchronized 19 resource entitlement groups (owner institute count and 18 institute-scoped resource groups), the communication allowance keys/periods, exact storage byte values, access-mode behavior and related operation errors. Each published plan version has 22 numeric entitlement values and 15 shared Boolean features.
- `staff_accounts.limit` is published but usage remains untracked pending approved counting semantics. Communication trial-extension and allowance-transition policy decisions remain open. Subscription billing schemas, invoice/checkout/payment APIs and payment implementation are not present in this scope.

## Documentation changed

- `docs/api/subscriptions.md` — DTO fields, public catalog, entitlement keys/scopes/limits, usage semantics, lifecycle and errors.
- `docs/api/README.md` — backend source revision, API index and institute entitlement/usage route inventory.
- `docs/api/academic-materials.md` and `docs/api/academic-assignments.md` — private academic file transfer and storage quota behavior.
- `docs/api/website-media.md` — website asset storage quota and related errors.
- `docs/api/websites.md` and `docs/api/public-websites.md` — CRM read-only website access, preview-session restriction and neutral public suspension contract.
- `docs/api/communication-accounting.md` — whole-trial email allowance period, units and reservation errors.
- `docs/api/admissions.md`, `docs/api/students.md`, `docs/api/enquiries.md`, `docs/api/professors.md`, `docs/api/academic-sessions.md`, `docs/api/courses.md`, `docs/api/subjects.md`, `docs/api/batches.md`, `docs/api/classrooms.md`, `docs/api/examinations.md`, and `docs/api/communication-templates.md`, `docs/api/communication-senders.md` — resource quota/error and lifecycle references.
- `docs/CHANGELOG.md` — task completion entry.
- `docs/STATE.md` — current task, branch and next-stage snapshot.

## Verification and scope

`git diff --check` passes. No application code, backend code, migrations, database state, payment functionality or Platform Administration application was changed. Backend live tests were not rerun for this documentation task; commercial catalog values and published versions are sourced from SUB-BE-16 local live verification. Other unresolved policy and external website/CDN limitations remain in the backend feature records.

Ready for SUB-FE-02 — Existing CRM Subscription Implementation Audit & Integration Planning, after review of this synchronized API documentation.
