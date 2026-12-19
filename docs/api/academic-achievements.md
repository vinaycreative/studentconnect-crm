# Student Achievements & Public Topper Showcase (BE-19)

CRM paths are under `/v1/institutes/:instituteId`; they require institute authentication/context, active subscription, and `academic.enabled`. Reads require `academic.achievements.read`; generation and guardian evidence/withdrawal require `academic.achievements.manage`; approval, publication, unpublication and featured ordering require `academic.achievements.publish`. Applicable exam/branch scope is enforced by backend authorization and RLS.

## CRM routes

| Method | Path | Request/query | Success |
|---|---|---|---:|
| POST | `/institutes/:instituteId/academic-exams/:examId/achievements/generate` | No body | 200; idempotently generates rank and qualifying reward achievements |
| GET | `/institutes/:instituteId/student-achievements` | Filters below | 200 `{data:{achievements:[...]},pagination}` |
| GET | `/institutes/:instituteId/student-achievements/:achievementId` | None | 200 `{data:{achievement}}` |
| GET | `/institutes/:instituteId/students/:studentId/achievements` | Filters except `student_id` | 200 `{data:{achievements:[...]},pagination}` |
| GET | `/institutes/:instituteId/academic-exams/:examId/toppers` | Achievement filters; exam ID is fixed by path | 200 `{data:{achievements:[...]},pagination}` |
| POST | `/institutes/:instituteId/student-achievements/:achievementId/approve` | No body | 200 `{data:{achievement}}` |
| POST | `/institutes/:instituteId/student-achievements/:achievementId/publish` | Publication body below | 200 `{data:{achievement}}` |
| POST | `/institutes/:instituteId/student-achievements/:achievementId/unpublish` | Optional `{reason?:string}` (max 1000) | 200 `{data:{achievement}}` |
| PATCH | `/institutes/:instituteId/student-achievements/:achievementId/feature` | `{is_featured:boolean,display_order?:integer}`; order defaults 0, range 0–100000 | 200 `{data:{achievement}}` |
| POST | `/institutes/:instituteId/student-achievements/:achievementId/guardian-consent` | Guardian evidence body below | 201 `{data:{consent}}` |
| POST | `/institutes/:instituteId/student-achievements/:achievementId/guardian-consent/withdraw` | `{reason:string}`; 1–1000 chars | 200 |

Achievement list filters: `limit` 1–100 default 50, `offset` >=0 default 0, optional `exam_id`, `student_id`, `course_id`, `batch_id`, `branch_id`, `scope_type` (`batch|branch|institute`), positive `rank`, `status` (`verified|approved|published|unpublished|invalidated`), `category` (`exam_rank|reward_recognition`), and `featured` (`true|false`). Unknown query keys are rejected. Rows include achievement status/timestamps, rank/result references, student display identity, public display snapshot and consent status.

Publish body is strict: `fields` (3–11 entries from `name|exam|rank|marks|percentage|achievement_date|course|batch|reward|headline|photo`), optional `headline` (max 200 chars), optional `is_featured` (default false), optional `display_order` (default 0, range 0–100000), and optional nullable offset timestamps `publish_starts_at`/`publish_ends_at` (end must be after start when both provided). Publication requires the achievement be approved and current consent to cover the requested fields. Although `photo` is syntactically accepted, storage is not available and photo publication returns `409 PUBLIC_PHOTO_STORAGE_UNAVAILABLE`; do not offer photo selection in CRM. Guardian evidence for minors/unknown age and disabling photos until revocable object access exist follow approved `DEC-2026-043`; public media remains gated on the outstanding storage capability.

Guardian evidence body: `guardian_name` (1–200), `relationship` (1–80), `document_id` UUID, and `fields` (one or more of the publishable fields except `photo`). The document must be verified, private, available, and categorized `achievement_public_consent`. Minors and profiles of unknown age require guardian consent evidence before public display. Withdrawing guardian consent unpublishes the achievement.

## Student consent and history

Student token routes under `/v1/student`:

| Method | Path | Contract |
|---|---|---|
| GET | `/student/achievements` | Own paginated history; limit 1–100 default 30, offset >=0 default 0 |
| POST | `/student/achievements/:achievementId/consent` | `{fields:[...]}`; at least one permitted public field; returns 201 consent |
| DELETE | `/student/achievements/:achievementId/consent` | Optional `{reason?:string}` (max 1000); withdraws own consent and returns consent |

The student token resolves one active linked profile; no student ID is accepted. Student account/JWT issuance is not part of the inspected backend source. CRM student profile/document APIs remain staff-only; see [students.md](students.md).

## Public showcase

Unauthenticated, institute-identifier scoped endpoints:

- `GET /v1/public/institutes/:identifier/achievements?exam_id=&limit=&offset=`
- `GET /v1/public/institutes/:identifier/achievements/featured?exam_id=&limit=&offset=`

`limit` is 1–50 default 30; `offset` >=0 default 0. Responses are rate limited, set `Cache-Control: no-store`, and return only approved, consented allowlisted display snapshots from valid finalized rankings within their publication windows. Public routes do not return private contact/profile fields. Photos remain unavailable until revocable object-scoped storage is implemented.

Achievement generation is based on finalized rankings and eligible confirmed/distributed awards; practice exams are excluded. Online achievements require official published result rows and finalized rankings, and online attempt results are not currently integrated. See [academic-rankings-rewards.md](academic-rankings-rewards.md) for ranking inputs.

## Backend source note

Detailed BE-16–BE-20 contracts are from local backend branch `feat/be16-examination-attempt-engine` at `08217c2`. Local backend `dev`/`origin/dev` remains `baa633d`; GitHub was unreachable during this task. See the provenance note in [examinations.md](examinations.md).
