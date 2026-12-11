# Branches API

**Status:** Available. Covers branch listing, details, creation, updates and lifecycle operations.

Base URL: `http://localhost:4000/v1`. All paths below are relative to this base URL. All endpoints require an institute bearer access token and valid institute context. Path IDs are UUIDs. If supplied, `X-Institute-Id` must match the route and token scope. JSON bodies use `Content-Type: application/json`.

## 1. Types

```ts
type BranchStatus = "active" | "inactive" | "archived"
interface InstituteBranch {
  id: string
  institute_id: string
  code: string
  name: string
  email: string | null
  phone: string | null
  address: string | null
  city: string | null
  state: string | null
  postal_code: string | null
  is_default: boolean
  status: BranchStatus
  created_at: string
  updated_at: string
}
interface BranchInput {
  name: string
  email?: string | null
  phone?: string | null
  address?: string | null
  city?: string | null
  state?: string | null
  postal_code?: string | null
}
interface Pagination {
  total: number
  limit: number
  offset: number
}
```

## 2. Endpoint index

Prefix: `/institutes/:instituteId/branches` (denoted B below).

| Method | Path                    | Status | Permission                           |
| ------ | ----------------------- | ------ | ------------------------------------ |
| GET    | B                       | 200    | `branches.read` OR `branches.manage` |
| GET    | B/:branchId             | 200    | `branches.read` OR `branches.manage` |
| POST   | B                       | 201    | `branches.manage`                    |
| PATCH  | B/:branchId             | 200    | `branches.manage`                    |
| POST   | B/:branchId/deactivate  | 200    | `branches.manage`                    |
| POST   | B/:branchId/activate    | 200    | `branches.manage`                    |
| POST   | B/:branchId/archive     | 200    | `branches.manage`                    |
| POST   | B/:branchId/set-default | 200    | `branches.manage`                    |

Owner permission bypass does not bypass subscription, institute status, or usage limits. Mutations require effective subscription eligibility (`business_operations_enabled`) and an active institute. Creating branches and changing the default require all-branch access or ownership. Other writes are subject to branch scope and backend lifecycle checks.

## 3. List branches

`GET /institutes/:instituteId/branches`

| Query parameter  | Type / allowed values            | Default |
| ---------------- | -------------------------------- | ------- |
| status           | `active`, `inactive`, `archived` | Omitted |
| include_archived | `true` or `false`                | false   |
| limit            | integer 1–100                    | 50      |
| offset           | integer >= 0                     | 0       |

An explicit status takes precedence over include_archived. Without either filter, active and inactive branches are returned, excluding archived. Results are filtered by backend authorization and sorted default first, then creation time ascending, then name ascending. No search or branch_id query filter is defined for this endpoint.

Example: `GET /institutes/550e8400-e29b-41d4-a716-446655440000/branches?status=active&limit=50&offset=0`

200 response (illustrative values):

```json
{
  "data": {
    "branches": [
      {
        "id": "550e8400-e29b-41d4-a716-446655440001",
        "institute_id": "550e8400-e29b-41d4-a716-446655440000",
        "code": "MAIN",
        "name": "Main Branch",
        "email": null,
        "phone": null,
        "address": null,
        "city": "Nashik",
        "state": "Maharashtra",
        "postal_code": null,
        "is_default": true,
        "status": "active",
        "created_at": "2026-12-04T09:00:00Z",
        "updated_at": "2026-12-04T09:00:00Z"
      }
    ]
  },
  "pagination": { "total": 1, "limit": 50, "offset": 0 }
}
```

Response type: `{ data: { branches: InstituteBranch[] }; pagination: Pagination }`. Empty pages retain the filtered total.

## 4. Branch details

`GET /institutes/:instituteId/branches/:branchId`

No body or query parameters. Response 200: `{ data: { branch: InstituteBranch } }`.

If not visible, owner/all-branch members receive `404 BRANCH_NOT_FOUND`; selected-branch members receive `403 BRANCH_ACCESS_DENIED`.

## 5. Create branch

`POST /institutes/:instituteId/branches`

```json
{
  "name": "College Road Branch",
  "email": "branch@example.com",
  "phone": "+919876543210",
  "address": "College Road",
  "city": "Nashik",
  "state": "Maharashtra",
  "postal_code": "422005"
}
```

| Field       | Required | Validation                                             |
| ----------- | -------- | ------------------------------------------------------ |
| name        | Yes      | trimmed, 1–160 characters                              |
| email       | No       | valid email, max 320, normalized lowercase, nullable   |
| phone       | No       | E.164, normalized spaces/parentheses/hyphens, nullable |
| address     | No       | trimmed, 1–500, nullable                               |
| city        | No       | trimmed, 1–120, nullable                               |
| state       | No       | trimmed, 1–120, nullable                               |
| postal_code | No       | trimmed, 1–20, nullable                                |

Unknown fields rejected. Code, status, default flag and institute ID are not accepted in the body. Backend allocates the branch code and enforces `branches.limit`.

Response 201: `{ data: { branch: InstituteBranch } }`.

## 6. Update branch

`PATCH /institutes/:instituteId/branches/:branchId`

Accepts `Partial<BranchInput>` with the same validation as creation. At least one field required. Unknown fields rejected. Omitted fields are unchanged; explicit null clears nullable fields. Name cannot be null. Empty strings are not valid substitutes for null.

```json
{ "name": "College Road Campus", "email": null }
```

Response 200: `{ data: { branch: InstituteBranch } }`.

## 7. Lifecycle operations

All return 200 `{ data: { branch: InstituteBranch } }`.

| Endpoint (POST)         | Body                                 | Behavior                               |
| ----------------------- | ------------------------------------ | -------------------------------------- |
| B/:branchId/deactivate  | `{ replacement_branch_id?: string }` | Deactivate branch                      |
| B/:branchId/activate    | None                                 | Reactivate inactive branch             |
| B/:branchId/archive     | `{ replacement_branch_id?: string }` | Archive branch                         |
| B/:branchId/set-default | None                                 | Set active branch as institute default |

Deactivate/archive accept `{}` if replacement is unnecessary. A default branch requires an eligible active replacement in the same institute when being deactivated/archived. Example body: `{"replacement_branch_id":"550e8400-e29b-41d4-a716-446655440002"}`. Unknown fields rejected. Archived branches cannot be edited or reactivated. Only active branches can be made default. No DELETE endpoint is defined.

## 8. Operational branch context

`GET /institutes/:instituteId/me/authorization` (see [permissions.md](permissions.md)) returns `branch_access` for the current member without requiring branch management/read permissions. It is the branch selector's primary authorization source; the branch list endpoint can return 403 for members who lack both branch permissions.

The authorization response contains effective access type, all-branch flag, authorized IDs and branch summaries. Authorized summaries can include inactive branches; archived branches are excluded. Only active authorized branches are operational selection candidates. A selected member can have no active authorized branches. Do not substitute an unauthorized default branch or widen their scope.

No branch-switch endpoint or branch-scoped JWT is defined in this module. Branch selection is a client-side operational context within the selected institute. An All Branches selection is a UI value, not a UUID; it must never be sent as a branch ID. The institute-scoped token remains in use. Other APIs define their own branch filter/body requirements; do not assume a universal branch filter or header.

## 9. Error codes

All errors follow `{ "error": { "code": "...", "message": "..." } }`.

| HTTP | Code                                | Meaning                                        |
| ---- | ----------------------------------- | ---------------------------------------------- |
| 400  | VALIDATION_ERROR                    | Invalid parameters, fields or operation        |
| 400  | INSTITUTE_CONTEXT_REQUIRED          | Missing institute context                      |
| 400  | CONFLICTING_INSTITUTE_CONTEXT       | Route/header conflict                          |
| 401  | UNAUTHENTICATED                     | Authentication required                        |
| 403  | CROSS_TENANT_ACCESS_DENIED          | Token belongs to different institute           |
| 403  | INSTITUTE_ACCESS_DENIED             | Institute membership denied                    |
| 403  | PERMISSION_DENIED                   | Missing permission                             |
| 403  | BRANCH_ACCESS_DENIED                | Outside authorized scope                       |
| 403  | SUBSCRIPTION_REQUIRED               | Business operations not enabled                |
| 403  | ENTITLEMENT_DISABLED                | Branch entitlement disabled                    |
| 403  | ENTITLEMENT_LIMIT_EXCEEDED          | Branch usage limit reached                     |
| 404  | BRANCH_NOT_FOUND                    | Branch not found                               |
| 409  | INSTITUTE_NOT_ACTIVE                | Institute not active for mutation              |
| 409  | DEFAULT_BRANCH_REPLACEMENT_REQUIRED | Eligible replacement needed                    |
| 409  | INVALID_REPLACEMENT_BRANCH          | Replacement not eligible                       |
| 409  | BRANCH_ARCHIVED                     | Archived branch cannot be modified/reactivated |
| 409  | BRANCH_ALREADY_ARCHIVED             | Already archived                               |
| 409  | BRANCH_ALREADY_INACTIVE             | Already inactive                               |
| 409  | BRANCH_ALREADY_ACTIVE               | Already active                                 |
| 409  | INACTIVE_DEFAULT_BRANCH             | Default must be active                         |
| 409  | BRANCH_CONFLICT                     | Branch code conflict                           |

Common authentication/session errors and 500 INTERNAL_ERROR also apply; see [authentication.md](authentication.md). Use error codes rather than message text.
