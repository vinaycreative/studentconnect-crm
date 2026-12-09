# Institute Employees API

Read [README.md](README.md), [institutes.md](institutes.md), and [members.md](members.md) first. All paths are relative to `/v1` and use institute context.

## 1. Endpoint summary

| Method | Endpoint | Success | Access |
|---|---|---:|---|
| GET | `/institutes/:instituteId/employees` | 200 | `employees.read` OR `employees.manage` |
| GET | `/institutes/:instituteId/employees/:employeeId` | 200 | Same as list |
| POST | `/institutes/:instituteId/employees` | 201 | `employees.manage` |
| PATCH | `/institutes/:instituteId/employees/:employeeId` | 200 | `employees.manage` |
| POST | `/institutes/:instituteId/employees/:employeeId/deactivate` | 200 | `employees.manage` |
| POST | `/institutes/:instituteId/employees/:employeeId/reactivate` | 200 | `employees.manage` |
| POST | `/institutes/:instituteId/employees/:employeeId/terminate` | 200 | `employees.manage` |
| POST | `/institutes/:instituteId/employees/:employeeId/archive` | 200 | `employees.manage` |

All mutations require an active institute, eligible subscription and `employees.manage`. The employee limit is evaluated per institute.

## 2. Create employee

An employee can reference an existing member or create a member atomically. Send exactly one of `member_id` or `member`.

```json
{
  "member": {
    "first_name": "Meera",
    "last_name": "Patel",
    "email": "meera@example.com",
    "branch_access_type": "selected",
    "branch_ids": ["BRANCH_UUID"]
  },
  "designation": "Operations Coordinator",
  "employment_type": "full_time",
  "joining_date": "2026-07-01",
  "leaving_date": null
}
```

`employment_type` is `full_time`, `part_time`, `contract` or `temporary`. Dates use `YYYY-MM-DD`; leaving date cannot precede joining date. Response: `{ data: { employee } }`.

## 3. List and lifecycle

List supports `search`, `status` (`active`, `inactive`, `terminated`, `archived`), `include_archived`, `employment_type`, `member_id`, `branch_id`, `is_professor`, `joining_date_from`, `joining_date_to`, `limit` and `offset`. Response: `{ data: { employees }, pagination }`.

Update accepts any nonempty subset of `designation`, `employment_type`, `joining_date` and `leaving_date`. Termination optionally accepts `{ "leaving_date": "2027-03-31" }`. Other lifecycle endpoints require no body.

## 4. Errors

Handle `PERMISSION_DENIED`, `SUBSCRIPTION_REQUIRED`, `ENTITLEMENT_LIMIT_EXCEEDED`, `EMPLOYEE_NOT_FOUND`, `INSTITUTE_NOT_ACTIVE`, lifecycle conflict codes, `VALIDATION_ERROR`, and tenant/context errors through the common error contract.
