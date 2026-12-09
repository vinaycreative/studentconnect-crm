# Academic Subjects API

Read [README.md](README.md) and [institutes.md](institutes.md). All paths are relative to `/v1`.

## 1. Endpoint summary

| Method | Endpoint | Success | Access |
|---|---|---:|---|
| GET | `/institutes/:instituteId/subjects` | 200 | `academic.subjects.read` OR `.manage` |
| GET | `/institutes/:instituteId/subjects/:subjectId` | 200 | Same as list |
| POST | `/institutes/:instituteId/subjects` | 201 | `academic.subjects.manage` |
| PATCH | `/institutes/:instituteId/subjects/:subjectId` | 200 | `academic.subjects.manage` |
| POST | `/institutes/:instituteId/subjects/:subjectId/deactivate` | 200 | `academic.subjects.manage` |
| POST | `/institutes/:instituteId/subjects/:subjectId/reactivate` | 200 | `academic.subjects.manage` |
| POST | `/institutes/:instituteId/subjects/:subjectId/archive` | 200 | `academic.subjects.manage` |

Mutations require `academic.enabled`, an eligible subscription and an active institute.

## 2. Create and list

```json
{
  "name": "Physics",
  "description": "Core physics subject"
}
```

Response: `{ data: { subject } }`. List supports `search`, `status`, `include_archived`, `course_id`, `limit` and `offset`, returning `{ data: { subjects }, pagination }`.

## 3. Errors

Handle `ENTITLEMENT_DISABLED`, `PERMISSION_DENIED`, `SUBSCRIPTION_REQUIRED`, `SUBJECT_NOT_FOUND`, lifecycle conflicts, `VALIDATION_ERROR`, and tenant/context errors.
