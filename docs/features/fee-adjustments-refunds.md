# FE-07 — Fee Adjustments & Refunds

## Scope

Frontend integration for append-only fee adjustments, installment rescheduling mutation clients, adjustment/refund history, partial/full refund actions, payment voiding, and correction query invalidation. Online refund processing, gateways, and unrelated accounting remain out of scope.

## Integrated contracts

- `POST /institutes/:instituteId/fee-agreements/:agreementId/adjustments`
- `POST /institutes/:instituteId/fee-agreements/:agreementId/installments/reschedule`
- `GET /institutes/:instituteId/fee-adjustments`
- `GET /institutes/:instituteId/fee-refunds`
- `POST /institutes/:instituteId/payments/:paymentId/refunds`
- `POST /institutes/:instituteId/payments/:paymentId/void`
- `POST /institutes/:instituteId/allocations/:allocationId/reverse`

Fees now exposes backend-authoritative adjustment and refund history plus confirmed-payment correction actions. Financial submissions require explicit browser confirmation, stable idempotency keys for adjustments/refunds, exact decimal validation, and mutation query invalidation.

## Permission behavior

Reads require `student.fees.read` or `student.fees.manage`; mutations require `student.fees.manage`. The UI respects `fees.enabled` while backend subscription, tenant, enrollment-branch and refund-branch checks remain authoritative.

## Verification

Frontend lint, TypeScript compilation and production build pass. Live financial mutation verification was not submitted because it would create or alter real local financial records; the live Fees page was checked for the new correction surfaces.
