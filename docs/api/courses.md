# Academic Courses API

Read [README.md](README.md), [institutes.md](institutes.md), and [branches.md](branches.md). All paths are relative to `/v1`.

## 1. Endpoint summary

| Method | Endpoint | Success | Access |
|---|---|---:|---|
| GET | `/institutes/:instituteId/courses` | 200 | `academic.courses.read` OR `.manage` |
| GET | `/institutes/:instituteId/courses/:courseId` | 200 | Same as list |
| POST | `/institutes/:instituteId/courses` | 201 | `academic.courses.manage` |
| PATCH | `/institutes/:instituteId/courses/:courseId` | 200 | `academic.courses.manage` |
| POST | `/institutes/:instituteId/courses/:courseId/deactivate` | 200 | `academic.courses.manage` |
| POST | `/institutes/:instituteId/courses/:courseId/reactivate` | 200 | `academic.courses.manage` |
| POST | `/institutes/:instituteId/courses/:courseId/archive` | 200 | `academic.courses.manage` |
| GET/PUT | `/institutes/:instituteId/courses/:courseId/branches` | 200 | Read/manage respectively |
| PUT/PATCH | `/institutes/:instituteId/courses/:courseId/branches/:branchId` | 200 | `academic.courses.manage` + branch access |
| GET | `/institutes/:instituteId/courses/:courseId/subjects` | 200 | Read permission |
| POST | `/institutes/:instituteId/courses/:courseId/subjects` | 201 | `academic.courses.manage` |
| PUT/PATCH | `/institutes/:instituteId/courses/:courseId/subjects/reorder` | 200 | `academic.courses.manage` |
| DELETE | `/institutes/:instituteId/courses/:courseId/subjects/:subjectId` | 200 | `academic.courses.manage` |

Definition mutations require `academic.enabled`, an eligible subscription and all-branch administrative access where the operation changes institute-wide availability.

## 2. Create course

```json
{
  "name": "JEE Foundation",
  "description": "Foundation preparation course",
  "duration_value": 12,
  "duration_unit": "months",
  "base_fee": 25000,
  "branch_availability_type": "selected",
  "branches": [
    { "branch_id": "BRANCH_UUID_1" },
    { "branch_id": "BRANCH_UUID_2", "fee_override": 27500 }
  ],
  "subjects": [
    { "subject_id": "SUBJECT_UUID_1", "sort_order": 0 },
    { "subject_id": "SUBJECT_UUID_2", "sort_order": 1 }
  ]
}
```

`base_fee` is nonnegative with at most two decimals. Duration fields must be supplied together or omitted. Branch and subject IDs must belong to the same institute. Response: `{ data: { course } }`.

## 3. Course relationships

Replace branch availability with:

```json
{
  "branch_availability_type": "selected",
  "branches": [{ "branch_id": "BRANCH_UUID", "fee_override": null }]
}
```

Assign one subject with `{ "subject_id": "SUBJECT_UUID", "sort_order": 0 }`. Reorder with `{ "subjects": [{ "subject_id": "SUBJECT_UUID", "sort_order": 0 }] }`. Relationship responses are wrapped in `{ data: ... }`; use the exact returned object instead of assuming a list key.

## 4. Errors

Handle `ENTITLEMENT_DISABLED`, `PERMISSION_DENIED`, `BRANCH_ACCESS_DENIED`, `SUBSCRIPTION_REQUIRED`, `COURSE_NOT_FOUND`, branch/course/subject validation errors, lifecycle conflicts, `VALIDATION_ERROR`, and tenant/context errors.
