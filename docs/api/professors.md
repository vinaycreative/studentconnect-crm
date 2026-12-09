# Institute Professors API

Read [README.md](README.md), [institutes.md](institutes.md), [members.md](members.md), and [permissions.md](permissions.md). All paths are relative to `/v1` and require institute context.

## 1. Endpoint summary

| Method | Endpoint | Success | Access |
|---|---|---:|---|
| GET | `/institutes/:instituteId/professors` | 200 | `professors.read` OR `professors.manage` |
| GET | `/institutes/:instituteId/professors/:professorId` | 200 | Same as list |
| POST | `/institutes/:instituteId/professors` | 201 | `professors.manage` |
| PATCH | `/institutes/:instituteId/professors/:professorId` | 200 | `professors.manage` |
| POST | `/institutes/:instituteId/professors/:professorId/deactivate` | 200 | `professors.manage` |
| POST | `/institutes/:instituteId/professors/:professorId/reactivate` | 200 | `professors.manage` |
| POST | `/institutes/:instituteId/professors/:professorId/archive` | 200 | `professors.manage` |

Mutations require an active institute, eligible subscription and `professors.manage`.

## 2. Create professor

Send exactly one of `member_id` or `member`:

```json
{
  "member": {
    "first_name": "Kavya",
    "last_name": "Rao",
    "email": "kavya@example.com",
    "branch_access_type": "selected",
    "branch_ids": ["BRANCH_UUID"]
  },
  "qualifications": "M.Ed.",
  "teaching_experience_months": 60,
  "bio": "Physics faculty"
}
```

`teaching_experience_months` is an integer from 0 to 1200. Response: `{ data: { professor } }`.

## 3. List and update

List supports `search`, `status`, `include_archived`, `member_id`, `branch_id`, `is_employee`, `min_experience_months`, `limit` and `offset`. Response: `{ data: { professors }, pagination }`.

Update accepts a nonempty subset of `qualifications`, `teaching_experience_months` and `bio`. Lifecycle endpoints require no body.

## 4. Errors

Handle `PERMISSION_DENIED`, `SUBSCRIPTION_REQUIRED`, `PROFESSOR_NOT_FOUND`, `INSTITUTE_NOT_ACTIVE`, lifecycle conflicts, `VALIDATION_ERROR`, and tenant/context errors through the common error contract.
