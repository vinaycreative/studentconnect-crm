# FE-06 — Fee Collections & Receipts

## Scope

Frontend integration for payment recording, confirmation/allocation mutation clients, payment history, collection reporting, fee-agreement collection actions, and backend-generated receipt presentation. Payment gateways, refunds, voids, adjustments, and installment rescheduling remain out of scope.

## Integrated contracts

- `POST /institutes/:instituteId/fee-agreements/:agreementId/payments`
- `POST /institutes/:instituteId/payments/:paymentId/confirm`
- `POST /institutes/:instituteId/payments/:paymentId/allocate`
- `GET /institutes/:instituteId/payments`
- `GET /institutes/:instituteId/payments/:paymentId`
- `GET /institutes/:instituteId/receipts`
- `GET /institutes/:instituteId/receipts/:receiptId`
- `GET /institutes/:instituteId/fee-collections/report`

The Fees page now includes collection reporting, server-side payment history filters/pagination, fee-agreement collection actions, idempotent payment form submission, pending/recorded status selection, and backend-authoritative payment/receipt detail parsing. Confirmed payments remain the only source of collection totals and receipts.

## Permission behavior

Reads require `student.fees.read` or `student.fees.manage`; mutations require `student.fees.manage`. The UI respects the resolved `fees.enabled` entitlement while the backend remains authoritative for subscription, collection-branch and enrollment-branch access.

## Verification

Frontend lint, TypeScript compilation and production build pass. Live authenticated full collection was verified with idempotent replay, automatic allocation, zero outstanding balance, and receipt snapshot rendering. The frontend receipt parser was corrected to use the backend contract field `receipt_data`.
