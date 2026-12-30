# Academic Materials & Resources API

Source: StudentConnect backend `dev` commit `ab6f7e788b653085e52d66d07ce704f837c302d9`; `src/modules/academic/materials/`, `docs/features/academic-materials.md` (BE-09).

## Scope, authentication and authorization

All paths include `/v1`. These are institute CRM staff APIs. Student ID in a route is a CRM lookup parameter; requests still authenticate as institute staff. No Student Portal token or student self-service route is implemented.

- Every endpoint requires institute Bearer authentication and matching institute context.
- Staff reads require `academic.materials.read` or `academic.materials.manage`.
- Creation, editing, target changes and lifecycle transitions require `academic.materials.manage`, an active subscription, `academic.enabled`, an active institute, and branch authorization.
- The student lookup additionally requires `student.enrollments.read` or `.manage`, access to the student's enrollments/branches, and evaluates current material audience eligibility.
- Professors may manage batch-targeted materials only when they have an effective active teaching assignment for the batch.

## Endpoint index

| Method | Path | Purpose | Success |
|---|---|---|---:|
| GET | `/v1/institutes/:instituteId/academic-materials` | Staff list | 200 |
| GET | `/v1/institutes/:instituteId/academic-materials/:materialId` | Detail and audience targets | 200 |
| POST | `/v1/institutes/:instituteId/academic-materials` | Create draft | 201 |
| PATCH | `/v1/institutes/:instituteId/academic-materials/:materialId` | Edit draft | 200 |
| PUT | `/v1/institutes/:instituteId/academic-materials/:materialId/targets` | Replace course/batch audience | 200 |
| POST | `/v1/institutes/:instituteId/academic-materials/:materialId/publish` | Publish | 200 |
| POST | `/v1/institutes/:instituteId/academic-materials/:materialId/unpublish` | Return published item to draft | 200 |
| POST | `/v1/institutes/:instituteId/academic-materials/:materialId/archive` | Archive | 200 |
| GET | `/v1/institutes/:instituteId/students/:studentId/academic-materials` | Staff-only eligible student lookup | 200 |

## Resource and response shapes

```ts
type ResourceType = "document" | "image" | "external_link" | "video_link"
type MaterialStatus = "draft" | "published" | "archived"
interface AcademicMaterial {
  id: string; institute_id: string; subject_id: string | null
  title: string; description: string | null; resource_type: ResourceType
  file_id: string | null; external_url: string | null; status: MaterialStatus
  published_at: string | null; created_by: string
  created_at: string; updated_at: string
}
interface AcademicMaterialTarget {
  id: string; institute_id: string; material_id: string
  course_id: string | null; batch_id: string | null
}
```

Staff list rows include a `targets` array. Detail returns `{ data: { material: { ...AcademicMaterial, targets } } }`. Create/update/target/lifecycle mutation RPCs return `{ data: { material, targets } }`. Student lookup returns `{ data: { materials: [{ material, targets }] }, pagination: { total, limit, offset } }`. Staff list is `{ data: { materials: [...] }, pagination: { total, limit, offset } }`.

## List and retrieve

`GET /v1/institutes/:instituteId/academic-materials`

All filters are optional:

| Query | Validation | Default |
|---|---|---|
| `status` | `draft`, `published`, `archived` | — |
| `resource_type` | `document`, `image`, `external_link`, `video_link` | — |
| `subject_id` | UUID | — |
| `course_id` | UUID; filters through target rows | — |
| `batch_id` | UUID; filters through target rows | — |
| `search` | Trimmed title substring, max 100 chars | — |
| `limit` | Integer 1–100 | 50 |
| `offset` | Integer >=0 | 0 |

Sorted by `updated_at` descending, then ID ascending. Search sanitizes wildcard punctuation before filtering. When both course and batch are provided, both target filters apply. Example: `GET /v1/institutes/<instituteId>/academic-materials?status=published&resource_type=document&batch_id=<batchId>&limit=25&offset=0`.

`GET /v1/institutes/:instituteId/academic-materials/:materialId` returns the selected material and all visible targets. Not found returns `404 MATERIAL_NOT_FOUND`.

`GET /v1/institutes/:instituteId/students/:studentId/academic-materials` accepts only `limit` 1–100 (default 50) and `offset` >=0 (default 0). It returns only published materials currently accessible to the student and is staff initiated. Empty results return an empty array and `total: 0`.

## Create a material

`POST /v1/institutes/:instituteId/academic-materials`

Strict JSON body:

```ts
interface CreateMaterialInput {
  title: string                         // required, trimmed, 1..200
  description?: string | null           // <=4000
  resource_type: ResourceType           // required
  subject_id?: string | null            // UUID or null
  file_id?: string | null               // UUID or null
  external_url?: string | null          // HTTPS URL or null
}
```

Exactly one of `file_id` and `external_url` must be supplied. `document` and `image` use `file_id`; `external_link` and `video_link` use `external_url`. URLs must use public HTTPS, have no embedded username/password, and cannot target localhost/loopback. Unknown fields are rejected.

File-reference request example:

```json
{
  "title":"Chapter 1 notes", "description":"Read before class",
  "resource_type":"document", "subject_id":"<subject UUID>",
  "file_id":"<existing private shared_files UUID>"
}
```

External link request example:

```json
{"title":"Lecture recording","resource_type":"video_link","external_url":"https://media.example.org/lecture/1"}
```

Response is HTTP 201 `{ data: { material, targets: [] } }`. A newly created material is a draft; it is not visible through the student lookup until published to an eligible audience.

## Update draft material

`PATCH /v1/institutes/:instituteId/academic-materials/:materialId`

Accepts a nonempty strict subset of `title`, `description`, `resource_type`, `subject_id`, `file_id`, `external_url`; supplied fields follow create validation. Unknown fields and empty updates are rejected. The backend validates the resulting resource/source pair and only permits editing a draft. It does not expose arbitrary status edits. Success returns `{ data: { material, targets } }`.

## Set audience targets

`PUT /v1/institutes/:instituteId/academic-materials/:materialId/targets`

Replaces the full target set. Body requires `targets` array, max 100 entries; each entry is exactly one of `{ "course_id":"<UUID>" }` or `{ "batch_id":"<UUID>" }`. Empty array is valid for a draft, but publication requires at least one valid target. No direct student, direct branch, or institute-wide target type exists.

```json
{"targets":[{"course_id":"<course UUID>"},{"batch_id":"<batch UUID>"}]}
```

Server verifies institute and branch access, target activity/compatibility and professor teaching scope. Returns `{ data: { material, targets } }`. Published target rows cannot be arbitrarily replaced; respect the returned lifecycle conflict.

## Publish, unpublish and archive

These `POST` lifecycle routes take no body (or `{}` if the client requires JSON) and return `{ data: { material, targets } }`.

- Draft → `publish`: requires at least one valid target and records `published_at`.
- Published → `unpublish`: returns item to draft; future student lookup no longer includes it.
- Draft or unpublished item → `publish`: may be published again after target validation.
- Eligible non-archived item → `archive`: archive is terminal. No delete or restore route exists.
- Editing content is a draft-only operation.

## Access, files and errors

Course-targeted published content is accessible to a student with an active profile and active course enrollment. Batch-targeted content also requires a current effective batch assignment. Completed/cancelled enrollments lose current access. Staff permission and branch/teaching scope still apply independently.

Academic material and assignment DTOs reference private file metadata by `file_id`; their JSON APIs do not accept multipart/base64 content. The separate server-mediated file API is:

| Method and path | Contract |
| --- | --- |
| `PUT /v1/institutes/:instituteId/academic-files` | Institute Bearer auth, matching context, active subscription, `academic.enabled`, and either `academic.materials.manage` or `academic.assignments.manage`. Raw `application/octet-stream` body; send `x-file-name` (1–200 characters; no slash, backslash, CR/LF or NUL) and `x-file-mime-type`. Returns `201 { data: { file } }` with an available private file summary. |
| `GET /v1/institutes/:instituteId/academic-files/:fileId/download?type=material|assignment|submission&id=<uuid>` | Institute auth/context, active subscription, `academic.enabled`, and a relevant materials/assignments read or manage permission. Parent record must reference the file. Returns `{ data: { url, expires_in_seconds: 60 } }`. |

The raw upload is limited to 20 MiB and validates MIME type and content signature. Supported MIME types are PDF, legacy and OOXML Word/Excel/PowerPoint, PNG, JPEG, WebP, UTF-8 plain text, UTF-8 CSV and ZIP. Uploads are persisted through private shared-file metadata and storage verification; files are not directly uploaded with signed URLs. The institute-scoped `storage.bytes.limit` applies to pending/available private file bytes across shared-file consumers; the published plan limits are documented in [subscriptions.md](subscriptions.md). A storage quota rejection is `403 ENTITLEMENT_LIMIT_EXCEEDED`; missing/disabled entitlement and subscription errors remain distinct. Per-file errors are `413 FILE_SIZE_INVALID`, `415 FILE_TYPE_NOT_ALLOWED`, `415 FILE_CONTENT_TYPE_MISMATCH`, and a missing/incorrect upload body is `415 FILE_BODY_REQUIRED`. Other confirmed errors include `400 INVALID_FILE_NAME`, `400 FILE_UPLOADER_REQUIRED`, `502 ACADEMIC_FILE_UPLOAD_FAILED`, and `404 ACADEMIC_FILE_NOT_FOUND` for unavailable or unauthorized parent/file associations.

Student Portal file download is a separate student-authenticated route and is outside the CRM file contract. Do not expose storage keys or permanent public file URLs.

Errors use `{ "error": { "code": "...", "message": "..." } }`. Relevant errors include `400 VALIDATION_ERROR`, `FILE_NOT_AVAILABLE`, `401 UNAUTHENTICATED`, `403 PERMISSION_DENIED`, `BRANCH_ACCESS_DENIED`, `SUBSCRIPTION_REQUIRED`, `ENTITLEMENT_DISABLED`, `PROFESSOR_ASSIGNMENT_REQUIRED`, `ENROLLMENT_NOT_ELIGIBLE`, `404 MATERIAL_NOT_FOUND`/`NOT_FOUND`, and `409 INSTITUTE_NOT_ACTIVE`, `BRANCH_NOT_ACTIVE`, or database-mapped lifecycle/target conflicts. The common academic error mapper returns `409 CONFLICT` for an unmapped uniqueness conflict; other unexpected database errors flow to the shared error handler. Error codes are for client mapping; messages are descriptive.

## Frontend integration

Keep `file_id` separate from `external_url` in form state and only show the applicable source input for the selected resource type. Invalidate list/detail/student-material queries after lifecycle or target changes. A successful publish can change visibility immediately; an archive/unpublish should remove the item from the current student lookup. Do not build a student login flow or binary-transfer UI against this API.

Sources: backend `materials.*`, `academic-files.routes.ts`, `academic-files.service.ts`, SUB-BE-10 storage quota feature record and SUB-BE-16 verification. Source review only; the documentation update makes no backend changes.
