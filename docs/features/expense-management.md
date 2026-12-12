# FE-08 — Expense Management

## Scope

Frontend integration for institute and branch operational expenses, real expense reporting, expense detail/void correction workflow, approved categories/payment methods, and stable idempotent creation. Payroll, vendors, taxation, ledgers and payment processing remain out of scope.

## Integrated contracts

- `POST /institutes/:instituteId/expenses`
- `GET /institutes/:instituteId/expenses`
- `GET /institutes/:instituteId/expenses/:expenseId`
- `POST /institutes/:instituteId/expenses/:expenseId/void`
- `GET /institutes/:instituteId/expenses/report`

Expenses are displayed in the existing Fees & Finance workflow with server-side branch/category/payment-method filters and pagination. Creation uses backend-generated expense codes and a stable idempotency key; voiding preserves the original record and requires confirmation plus a reason.

## Permission behavior

Reads require `finance.expenses.read` or `finance.expenses.manage`; mutations require `finance.expenses.manage`. The UI respects `fees.enabled`; backend subscription, all-branch and active-branch authorization remains authoritative.

## Verification

Frontend lint, TypeScript compilation and production build pass. Live expense creation/voiding was not submitted because it would create or alter local financial records; the live Fees page was checked for the expense list, report and form surfaces.
