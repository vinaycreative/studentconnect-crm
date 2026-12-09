# Academic Sessions API

Read [README.md](README.md) and [institutes.md](institutes.md) for shared request and context rules. All paths are relative to `/v1` and require `academic.sessions.read`/`academic.sessions.manage` as described below.

## 1. Endpoint summary

| Method | Endpoint | Success | Access |
|---|---|---:|---|
| GET | `/institutes/:instituteId/academic-sessions` | 200 | `academic.sessions.read` OR `.manage` |
| GET | `/institutes/:instituteId/academic-sessions/:sessionId` | 200 | Same as list |
| POST | `/institutes/:instituteId/academic-sessions` | 201 | `academic.sessions.manage` |
| PATCH | `/institutes/:instituteId/academic-sessions/:sessionId` | 200 | `academic.sessions.manage` |
| POST | `/institutes/:instituteId/academic-sessions/:sessionId/activate` | 200 | `academic.sessions.manage` |
| POST | `/institutes/:instituteId/academic-sessions/:sessionId/complete` | 200 | `academic.sessions.manage` |
| POST | `/institutes/:instituteId/academic-sessions/:sessionId/archive` | 200 | `academic.sessions.manage` |

Mutations also require the `academic.enabled` entitlement and an eligible subscription.

## 2. Create and list

```json
{
  "name": "2026–2027",
  "start_date": "2026-06-01",
  "end_date": "2027-05-31"
}
```

Dates use `YYYY-MM-DD`; end date cannot precede start date. Response: `{ data: { session } }`.

List supports `search`, `status` (`upcoming`, `active`, `completed`, `archived`), `include_archived`, date ranges, `limit` and `offset`. Response: `{ data: { sessions }, pagination }`.

## 3. Errors

Handle `ENTITLEMENT_DISABLED`, `PERMISSION_DENIED`, `SUBSCRIPTION_REQUIRED`, `SESSION_NOT_FOUND`, lifecycle conflicts, `VALIDATION_ERROR`, and tenant/context errors.
