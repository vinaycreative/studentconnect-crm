# FE-16 — Finance Operations

## Scope

Improve the existing Fees workspace for receptionist and accountant daily work without introducing a second finance module or changing backend contracts.

The first slice focuses on:

- Date- and branch-scoped collection totals.
- Today and last-seven-days collection presets.
- Overdue fee queue with student, enrollment, installment count and outstanding amount.
- One-click access to the existing payment collection flow.
- Date-scoped payment history with status filtering.
- A dedicated student account search and detail page with course/batch context, installments, balances, paginated payment history and one-click collection.
- Existing fee agreement, receipt, correction and expense workflows below the daily desk.

## Integrated contracts

- `GET /institutes/:instituteId/fee-collections/report`
- `GET /institutes/:instituteId/fee-agreements?due_status=overdue`
- `GET /institutes/:instituteId/payments`
- Existing fee agreement detail, payment collection and receipt contracts.
- `GET /institutes/:instituteId/students?search=...` and student overview/detail APIs.
- Student-scoped enrollment, fee agreement, payment and batch detail APIs for `/fees/collect` and `/fees/collect/:studentId`.

The frontend uses backend-derived due status, balances, allocation state and collection totals. It does not calculate authoritative financial state or create duplicate payment flows.

## Permission behavior

Reads require `student.fees.read` or `student.fees.manage`; collection actions require `student.fees.manage`. Existing entitlement, institute and branch restrictions remain backend-authoritative.

## Verification

- TypeScript compilation passed.
- ESLint passed.
- Production build passed.
- Authenticated browser verification remains pending because the current local browser session is signed out.

## Follow-up scope

Fee reminder history, bulk reminders, cashier shift closing and per-collector settlement remain future backend-supported slices. They do not block the daily collection workspace.
