# FE-04 — Student Batch Allocation

## Scope

Frontend integration for batch assignment, atomic batch transfers, enrollment lifecycle updates, and batch participant rosters. Existing batch configuration remains in `features/batches`; enrollment actions live in `features/admissions`.

## Integrated contracts

- `POST /institutes/:instituteId/enrollments/:enrollmentId/batch-assignments`
- `POST /institutes/:instituteId/enrollments/:enrollmentId/batch-transfers`
- `PATCH /institutes/:instituteId/enrollments/:enrollmentId/status`
- `GET /institutes/:instituteId/batches/:batchId/students`

Assignments are selected from active/upcoming batches filtered by course, branch and session. Roll numbers may be omitted so the backend allocates them. Enrollment detail retains the historical assignment timeline. Batch details show the effective roster with date filtering and pagination.

## Permission behavior

Enrollment actions are shown only with `student.batch_assignments.manage` or `student.enrollment_lifecycle.manage` as appropriate. Participant reads use `student.batch_assignments.read` or `student.batch_assignments.manage`; the backend remains authoritative for subscription, entitlement and branch restrictions.

## Verification

Local browser verification covered creating compatible test batches, assigning an existing admission with automatic roll allocation, refreshed enrollment history, and compatible-batch selection. Transfer error handling remains visible when the backend returns `ADMISSION_OPERATION_FAILED`; no backend code was changed by FE-04.
