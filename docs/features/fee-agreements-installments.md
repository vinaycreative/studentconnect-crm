# FE-05 — Fee Agreements & Installments

## Scope

Frontend integration for institute-wide fee agreement and installment reads. Admission remains the atomic creation workflow; this feature does not collect payments or modify financial records.

## Integrated contracts

- `GET /institutes/:instituteId/fee-agreements`
- `GET /institutes/:instituteId/fee-agreements/:agreementId`
- `GET /institutes/:instituteId/fee-agreements/enrollment/:enrollmentId`

The Fees page now uses server-side branch, due-status and pagination filters. Agreement details display backend-calculated pricing, discounts, scholarships, additional charges, effective/outstanding amounts, installment due status and payment allocation status. Zero-fee agreements are shown without fabricated schedules.

Enrollment details use the enrollment-specific agreement endpoint. No payment collection, receipts, fee adjustments, rescheduling, refunds or binary storage functionality was added.

## Permission behavior

Reads require `student.fees.read` or `student.fees.manage`; the UI also respects the resolved `fees.enabled` entitlement while the backend remains authoritative for subscription and branch authorization.

## Verification

Frontend lint, TypeScript compilation and production build pass. Live authenticated fee-agreement verification remains pending in this environment.
