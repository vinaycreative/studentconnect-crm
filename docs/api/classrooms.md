# Institute Classrooms API

Read [README.md](README.md), [institutes.md](institutes.md), and [branches.md](branches.md). All paths are relative to `/v1`.

## 1. Endpoint summary

| Method | Endpoint | Success | Access |
|---|---|---:|---|
| GET | `/institutes/:instituteId/classrooms` | 200 | `academic.classrooms.read` OR `.manage` |
| GET | `/institutes/:instituteId/classrooms/:classroomId` | 200 | Same as list |
| POST | `/institutes/:instituteId/classrooms` | 201 | `academic.classrooms.manage` |
| PATCH | `/institutes/:instituteId/classrooms/:classroomId` | 200 | `academic.classrooms.manage` |
| POST | `/institutes/:instituteId/classrooms/:classroomId/deactivate` | 200 | `academic.classrooms.manage` |
| POST | `/institutes/:instituteId/classrooms/:classroomId/reactivate` | 200 | `academic.classrooms.manage` |
| POST | `/institutes/:instituteId/classrooms/:classroomId/archive` | 200 | `academic.classrooms.manage` |

Mutations require `academic.enabled`, an eligible subscription and access to the target active branch.

## 2. Create classroom

```json
{
  "branch_id": "BRANCH_UUID",
  "name": "Room 204",
  "capacity": 40,
  "description": "Physics classroom",
  "amenities": {
    "has_whiteboard": true,
    "has_wifi": true,
    "seating_type": "desks"
  }
}
```

Capacity is a positive integer or null. Amenities are strictly validated; supported seating types are `desks`, `chairs`, `benches`, `lab_stations`, `auditorium` and `mixed`. Response: `{ data: { classroom } }`.

## 3. List and update

List supports `search`, `branch_id`, `status`, `include_archived`, `limit` and `offset`, returning `{ data: { classrooms }, pagination }`.

Update accepts a nonempty subset of `name`, `capacity`, `description` and `amenities`. Lifecycle endpoints require no body.

## 4. Errors

Handle `ENTITLEMENT_DISABLED`, `PERMISSION_DENIED`, `BRANCH_ACCESS_DENIED`, `SUBSCRIPTION_REQUIRED`, `CLASSROOM_NOT_FOUND`, lifecycle conflicts, `VALIDATION_ERROR`, and tenant/context errors.
