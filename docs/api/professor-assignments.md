# Professor Subject and Batch Assignments API

Read [README.md](README.md), [institutes.md](institutes.md), [professors.md](professors.md), [subjects.md](subjects.md), and [batches.md](batches.md). All paths are relative to `/v1`.

## 1. Professor expertise

| Method | Endpoint | Success | Access |
|---|---|---:|---|
| GET | `/institutes/:instituteId/professor-subjects` | 200 | `academic.professor_assignments.read` OR `.manage` |
| GET | `/institutes/:instituteId/professors/:professorId/subjects` | 200 | Same as read |
| POST | `/institutes/:instituteId/professors/:professorId/subjects` | 200 | `academic.professor_assignments.manage` |
| DELETE | `/institutes/:instituteId/professors/:professorId/subjects/:subjectId` | 200 | `academic.professor_assignments.manage` |

Assign a subject:

```json
{ "subject_id": "SUBJECT_UUID" }
```

The professor and subject must belong to the same institute.

## 2. Batch teaching assignments

| Method | Endpoint | Success | Access |
|---|---|---:|---|
| GET | `/institutes/:instituteId/professor-assignments` | 200 | `academic.professor_assignments.read` OR `.manage` |
| GET | `/institutes/:instituteId/professor-assignments/:assignmentId` | 200 | Same as list |
| POST | `/institutes/:instituteId/professor-assignments` | 201 | `academic.professor_assignments.manage` |
| PATCH | `/institutes/:instituteId/professor-assignments/:assignmentId` | 200 | `academic.professor_assignments.manage` |
| POST | `/institutes/:instituteId/professor-assignments/:assignmentId/deactivate` | 200 | `.manage` |
| POST | `/institutes/:instituteId/professor-assignments/:assignmentId/reactivate` | 200 | `.manage` |
| POST | `/institutes/:instituteId/professor-assignments/:assignmentId/complete` | 200 | `.manage` |
| POST | `/institutes/:instituteId/professor-assignments/:assignmentId/cancel` | 200 | `.manage` |

Create body:

```json
{
  "professor_id": "PROFESSOR_UUID",
  "batch_id": "BATCH_UUID",
  "subject_id": "SUBJECT_UUID",
  "start_date": "2026-07-01",
  "end_date": null,
  "status": "active"
}
```

The subject is optional, but when provided it must be assigned to the professor and belong to the batch course. Dates use `YYYY-MM-DD`; end date cannot precede start date. Response: `{ data: { assignment } }`.

List filters: `professor_id`, `batch_id`, `branch_id`, `course_id`, `subject_id`, `status`, `effective_on`, `limit` and `offset`. Response: `{ data: { assignments }, pagination }`.

## 3. Errors

Handle `ENTITLEMENT_DISABLED`, `PERMISSION_DENIED`, `SUBSCRIPTION_REQUIRED`, `PROFESSOR_NOT_FOUND`, `BATCH_NOT_FOUND`, `SUBJECT_NOT_FOUND`, assignment validation/conflict errors, lifecycle conflicts, `VALIDATION_ERROR`, and tenant/context errors.
