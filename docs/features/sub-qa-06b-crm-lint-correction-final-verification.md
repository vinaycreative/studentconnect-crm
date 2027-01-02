# SUB-QA-06B — CRM Lint Correction & Final Verification

**Date:** 2027-01-02  
**Status:** PARTIAL — lint, TypeScript and production build pass; existing website tests remain failing.

## A. Executive summary

The fee collection dialog's one ESLint error and one React dependency warning are resolved. Its automatic branch selection now derives from current institute context instead of mirroring that context into state through an effect. The full CRM test run is not green: 278 of 281 tests passed, with three existing website test failures. No backend, Student Portal, Public Website, payment API, or database changes were made.

## B. Lint correction

Before the change, `npm run lint` reported:

- `react-hooks/set-state-in-effect` on the synchronous `setBranchId(initial)` call inside the branch initialization effect.
- `react-hooks/exhaustive-deps` because that effect read `availableBranches` but depended on `branches.data` instead.

The root cause was storing a value that is fully determined by `selectedBranchId` and the active branch query result. `branchId` now derives as the selected branch when it is in the active branch list, otherwise the first active branch ID, otherwise an empty string while branches load. No rule suppression or new hooks were added.

## C. Fee collection behavior review

The change preserves the previous automatic branch choice and leaves the fee workflow implementation untouched:

- The active selected branch remains preferred; the first active branch remains the fallback while that context is unavailable or not in the list.
- Dialog open/close behavior and form state are unchanged. The amount still starts empty, the payment date defaults to today, and method/status retain their existing defaults. Successful submission still closes the dialog, clears the amount, and rotates the idempotency key.
- Agreement ID, amount conversion, validation through `createPaymentSchema`, optional reference/notes, pending/recorded selection, submission loading state, error handling, and the existing record-payment mutation are unchanged.
- `canManage` still controls branch-query enablement and the caller's collection controls. Subscription read-only handling, institute authorization, and API contracts were not modified.

The dialog has no existing component-level test harness. Behavior preservation was checked by reviewing the caller, component, schema and mutation hook, then running lint, TypeScript and production build. No actual payment, receipt, or financial transaction was submitted.

## D. Automated verification

| Command | Result |
| --- | --- |
| `npm run lint` | PASS — exit 0, zero errors and zero warnings |
| `npx tsc --noEmit` | PASS — exit 0 |
| `npm run build` | PASS — exit 0, 85/85 routes generated |
| `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/v1 NEXT_PUBLIC_WEBSITE_PREVIEW_ORIGIN=http://localhost:3002 npx tsx --test features/websites/lifecycle.test.ts` | PASS — 5/5 tests |
| Full existing CRM test command (below) | PARTIAL — 278/281 tests passed; 3 failed |

```sh
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/v1 NEXT_PUBLIC_WEBSITE_PREVIEW_ORIGIN=http://localhost:3002 npx tsx --test --test-concurrency=1 $(rg --files features -g '*.test.ts' | sort) proxy.test.ts
```

There is no `npm test` script in `package.json`; CRM tests use the existing `tsx`/Node test-runner setup. The three full-suite failures are:

1. `features/websites/settings-schema.test.ts`: canonical preview test accepts `https://evil.example/` where it expects `null`.
2. `features/websites/websites.test.ts`: unconfigured overview fixture omits required `default_domain_suffix`.
3. `features/websites/websites.test.ts`: suspension copy assertion expects the phrase “business operations,” while the current message says the subscription is unavailable or expired and preserves website configuration.

The historical SUB-FE-10 preview environment failure was reproduced with `NEXT_PUBLIC_WEBSITE_PREVIEW_ORIGIN` unset: its preview-ticket test returns `WEBSITE_PREVIEW_ORIGIN_NOT_CONFIGURED` (4/5 lifecycle tests pass). Supplying the documented origin makes that lifecycle test pass (5/5). This is a test invocation configuration requirement, not a preview implementation failure. The other three failures are unrelated to this dialog correction and remain unchanged.

## E. Files changed

- `features/fees/components/collect-payment-dialog.tsx` — derive the automatic branch ID instead of setting state in an effect.
- `docs/features/sub-qa-06b-crm-lint-correction-final-verification.md` — record findings, checks, and limitations.
- `docs/CHANGELOG.md` — add the SUB-QA-06B result.
- `docs/STATE.md` — update the current task, latest verification status, branch and outstanding tests.

## F. Remaining limitations

- Three existing website tests fail in the full CRM suite; the exact failures are listed above. They were not changed because they are outside this fee lint task.
- Fee dialog open/reopen and submission were not exercised in an authenticated browser. No component test framework is configured, and no real or synthetic financial transaction was submitted.
- Trial, subscription settings, quota/allowance/storage presentation, read-only behavior, institute isolation, and website management restrictions were preserved by scope and source review; this task did not repeat cross-application lifecycle tests.

## G. Final readiness

CRM static verification is complete: lint, TypeScript and production build pass. Overall SUB-QA-06B status is **PARTIAL** because the full existing CRM suite still has three website test failures and the dialog was not exercised in an authenticated UI. SUB-QA-06C shared isolated cross-application lifecycle verification can begin with these test failures recorded; Milestone 07 remains open.
