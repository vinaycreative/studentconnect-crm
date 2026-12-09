# Academic Batches API

Read [README.md](README.md), [institutes.md](institutes.md), [branches.md](branches.md), and [courses.md](courses.md). All paths are relative to `/v1`.

## 1. Endpoint summary

| Method | Endpoint | Success | Access |
|---|---|---:|---|
| GET | `/institutes/:instituteId/batches` | 200 | `academic.batches.read` OR `.manage` |
| GET | `/institutes/:instituteId/batches/:batchId` | 200 | Same as list |
| POST | `/institutes/:instituteId/batches` | 201 | `academic.batches.manage` |
| PATCH | `/institutes/:instituteId/batches/:batchId` | 200 | `academic.batches.manage` |
| POST | `/institutes/:instituteId/batches/:batchId/activate` | 200 | `academic.batches.manage` |
| POST | `/institutes/:instituteId/batches/:batchId/complete` | 200 | `academic.batches.manage` |
| POST | `/institutes/:instituteId/batches/:batchId/cancel` | 200 | `academic.batches.manage` |
| POST | `/institutes/:instituteId/batches/:batchId/archive` | 200 | `academic.batches.manage` |

Mutations require `academic.enabled`, an eligible subscription and access to the target active branch.

## 2. Create batch

```json
{
  "branch_id": "BRANCH_UUID",
  "course_id": "COURSE_UUID",
  "session_id": "SESSION_UUID",
  "name": "Morning Batch A",
  "description": "Weekday morning batch",
  "capacity": 30,
  "start_date": "2026-07-01",
  "end_date": "2027-03-31",
  "status": "active"
}
```

`branch_id`, `course_id`, and optional `session_id` must belong to the same institute. Status on creation is `upcoming` or `active`; lifecycle endpoints control later transitions. Response: `{ data: { batch } }`.

## 3. List and update

List supports `search`, `branch_id`, `course_id`, `session_id`, `status`, `include_archived`, `limit` and `offset`, returning `{ data: { batches }, pagination }`.

Update accepts a nonempty subset of `name`, `session_id`, `description`, `capacity`, `start_date` and `end_date`. Dates must remain ordered. Lifecycle endpoints require no body.

## 4. Errors

Handle `ENTITLEMENT_DISABLED`, `PERMISSION_DENIED`, `BRANCH_ACCESS_DENIED`, `SUBSCRIPTION_REQUIRED`, `BATCH_NOT_FOUND`, branch/course/session validation errors, lifecycle conflicts, and tenant/context errors.
