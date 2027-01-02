# SUB-QA-06C.2 — Student Quota Usage Verification & Correction

- **Status:** PASS — confirmed CRM cache invalidation defect corrected and verified against the isolated integration backend.
- **Date:** 2027-01-02
- **Scope:** CRM source, focused regression test, and authenticated isolated browser verification. Backend and database schema were not changed.

## Approved counting policy

The SUB-BE-05 policy defines `students.limit` as institute-scoped active student profiles: distinct `public.students` rows for the institute where `status = 'active'`. Enrollments are not counted. Inactive and archived profiles remain directory records but do not consume quota. The applicable trial limit is 100 (Starter 200, Growth 400, Professional 500).

Backend `subscriptions.repository.ts` calculates this metric from active student rows grouped by institute. CRM's quota badge reads the authoritative institute entitlement snapshot. The directory can include archived records, so its total is not expected to equal active usage.

## Environment and reproduction

The original `STU-DE2EA385` fixture was absent after the disposable isolated environment was prepared. The existing synthetic owner and institute were reused: owner `sub-be-11.2ab7a048@example.com`, institute `8e069c03-1699-4268-b176-2bc57c94aaca` (`INST-E7EDDDE4`, Allowance Institute). The integration project marker was `studentconnect-backend-integration-v1`; the backend at `127.0.0.1:4010` ran commit `3970940`, and CRM ran from an isolated worktree at `localhost:3101`. Normal development apps and database were left untouched. No database reset was run for this task.

Before creating the replacement synthetic fixture, the directory held zero rows and the badge showed `0 / 100`. Creating `STU-2FB1D536` as active immediately displayed `1 / 100`. Archiving it immediately returned the badge to `0 / 100`; the directory still showed one archived record. A second student, `STU-5FA0F665`, repeated the active transition (`1 / 100`) and archive transition (`0 / 100`). Neither transition required a page reload after the correction.

After archive, the authenticated API returned HTTP 200 for `/subscriptions/current`, `/subscriptions/usage`, `/institutes/{id}/entitlements`, `/institutes/{id}/usage`, and `/institutes/{id}/students?limit=100&offset=0`. Entitlement and usage responses agreed: `students.limit` enabled, used 0, limit 100, remaining 100, tracked true. The directory response had total 1 and the synthetic student status `archived`. The current overview's top-level and nested access mode were `full`.

## Root cause and correction

The backend value matched the approved policy. CRM was displaying a stale entitlement snapshot because student create/update/import mutations refreshed student queries but did not invalidate institute entitlement and usage queries. The indicator already selected the correct `students.limit` metric and used institute-scoped query keys; no usage calculation or metric mapping change was needed.

The correction reuses `useInvalidateInstituteUsage()` after student create/update/import, student active-status changes through portal restriction, and admission/draft completion paths that create student profiles. The invalidator accepts the mutation's institute ID so cache refresh remains scoped correctly if the active institute changes while a mutation is pending. An import error also refreshes usage because a partial import may have created profiles. No optimistic counters or directory-derived calculations were added.

## Verification and limits

- Focused tests: `NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:4010/v1 NEXT_PUBLIC_WEBSITE_PREVIEW_ORIGIN=http://127.0.0.1:3103 npx tsx --test --test-concurrency=1 features/students/students.test.ts features/students/portal-access.test.ts features/students/id-card-batching.test.ts features/subscriptions/subscriptions.test.ts` — 20/20 passed.
- Authenticated CRM browser: create and archive each updated the quota badge immediately; no console warnings/errors were reported.
- API and UI confirmed active versus archived behavior. Activation/reactivation, inactive transition, admission creation, import partial failure, deletion, exhausted/over-limit boundaries, loading/error states, and institute switching were not separately exercised live. Focused invalidation test confirms only the target institute's entitlement and usage query keys are invalidated.
- `npm run lint` — PASS; `npx tsc --noEmit` — PASS; `npm run build` — PASS (85/85 routes generated).
- Applicable focused suite — PASS, 20/20 (command and environment recorded above).

SUB-QA-06C.2 resolves the observed stale quota display. SUB-QA-06C.3 — Complete Shared Test Fixtures may begin.
