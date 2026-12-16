# FE-03 — Admissions & Course Enrollment

Status: Implemented (FE-10 refinement)
Branch: `feature/admissions-course-enrollment`

## Prompt review

The FE-03 prompt is directionally correct and gives the frontend enough product and API constraints. The implementation scope is the three documented admissions operations only:

- Create one admission atomically.
- List enrollments with server-side filters and pagination.
- View one enrollment with its fee agreement, installments, and batch assignment history.

Batch transfers, enrollment lifecycle changes, payments, refunds, and portal activation remain later work and are intentionally excluded.

Important contract clarifications:

- The create endpoint response is not stable enough to parse as a canonical enrollment object. The UI treats it as an opaque mutation result and refreshes list/detail queries afterward.
- The backend is authoritative for course pricing, discounts, charges, fee agreements, and installment reconciliation. The frontend preview is informational.
- A retry reuses the same idempotency key for the current admission attempt; a new admission gets a new key.
- A direct admission sends the backend's narrow `student` object. Existing-student admissions send `student_id`; the full student profile remains managed by the student profile flow.
- Enquiry conversion can create a new student or use the linked student. The backend owns conversion state; the frontend does not manually mark an enquiry converted. Other course interests remain untouched.
- Student profiles are institute-wide. Enrollments are branch-aware and must use the selected branch context and authorization rules.
- The enrollment list has no free-text search contract; it supports the documented IDs, status, limit, and offset filters.

## User flow

1. An authorized user opens Admissions, or chooses Convert to admission from an enquiry.
2. The form identifies a new or existing student. Enquiry conversion pre-fills contact details and restricts course choices to the enquiry's interests.
3. The user chooses one course, branch, optional academic session, optional initial batch, dates, and roll number.
4. The fee step previews the applicable branch-specific price, discount, scholarship, and charges, then generates an equal installment schedule from a simple installment count.
5. Review submits one atomic request. The amount collected today is then recorded as a separate idempotent payment mutation.
6. Success presents student, enrollment, fee-agreement, and receipt identifiers; payment failure preserves the successful admission and allows retry from the fee agreement.
7. The Admissions page lists enrollment records and opens a detail view for fee and installment history.

## Acceptance checklist

- [x] Shared admission form supports direct, existing-student, and enquiry entry points.
- [x] Create request uses the documented endpoint and strict payload schema.
- [x] List and detail use the documented endpoints and query parameters.
- [x] Permission and subscription checks are enforced through existing authorization and entitlement infrastructure.
- [x] Duplicate submission is prevented while the mutation is pending.
- [x] Loading, empty, error, retry, validation, success, and no-result states are present.
- [x] Shared full-page three-step workspace, direct/existing/enquiry entry points, complete profile fields, automatic fee plans, upfront payment collection, and independent idempotency keys.
- [ ] Local API verification with seeded data: creation, duplicate detection, pagination, permissions, and partial enquiry conversion.

## Verification

Run from the CRM repository:

```bash
npm run lint
npx tsc --noEmit
npm run build
```

The remaining API verification requires the local backend and test data; it must not reset a database without explicit confirmation.
