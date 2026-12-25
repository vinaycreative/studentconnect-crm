# Student Achievements & Public Topper Showcase (BE-19)

CRM routes are under `/v1/institutes/:instituteId`. Institute auth, active subscription, `academic.enabled`, RBAC and applicable branch scope are required. Public institute identifiers use the existing slug/code resolver convention.

## CRM APIs

| Method | Path | Purpose |
|---|---|---|
| POST | `/academic-exams/:examId/achievements/generate` | Idempotently generate top-three achievements from current finalized rankings and eligible confirmed/distributed awards |
| GET | `/student-achievements` | Paginated/filterable achievement history |
| GET | `/student-achievements/:achievementId` | Achievement detail and consent status |
| POST | `/student-achievements/external` | Create an external examination or award record, optionally linked to a student |
| POST | `/student-achievements/:achievementId/verify` | Record the authorized verification action for an external achievement |
| GET | `/students/:studentId/achievements` | Student achievement history |
| GET | `/academic-exams/:examId/toppers` | Top-three achievement history for an exam |
| POST | `/student-achievements/:achievementId/approve` | Approve a verified record |
| POST | `/student-achievements/:achievementId/publish` | Publish approved fields with active consent, optional headline, featured order and date window |
| POST | `/student-achievements/:achievementId/unpublish` | Revoke public display |
| PATCH | `/student-achievements/:achievementId/feature` | Set featured ordering for a published record |
| POST | `/student-achievements/:achievementId/guardian-consent` | Record verified guardian consent for a minor/unknown-age profile |
| POST | `/student-achievements/:achievementId/guardian-consent/withdraw` | Withdraw guardian consent and unpublish |

Publish fields are allowlisted: `name`, `exam`, `rank`, `marks`, `percentage`, `achievement_date`, `course`, `batch`, `reward`, `headline`, and `photo`. `photo` currently returns `409 PUBLIC_PHOTO_STORAGE_UNAVAILABLE`; photo URLs are never published. Guardian evidence must be a verified, private, available `achievement_public_consent` document.

## Student APIs

Under `/v1/student`: `GET /achievements`, `POST /achievements/:achievementId/consent`, and `DELETE /achievements/:achievementId/consent`. These require existing student authentication and a linked profile. Account issuance is not implemented yet.

## Public APIs

- `GET /v1/public/institutes/:identifier/achievements?exam_id=&limit=&offset=`
- `GET /v1/public/institutes/:identifier/achievements/featured?exam_id=&limit=&offset=`

Public responses include only consented allowlisted display snapshots from currently valid finalized rankings, with publication windows and rank/result state checked at read time. Responses are rate limited and `Cache-Control: no-store`.

## Dependencies and limits

Practice exams are excluded. Online achievements require official published result rows and finalized rankings; BE-16 online attempt integration remains pending. Custom-domain institute resolution and revocable public media access await their shared infrastructure..

## Authorization and data scope

All paths are relative to `/v1`. CRM list/detail/generation requires institute bearer authentication, matching institute context, active subscription, `academic.enabled`, and the corresponding `academic.achievements.read` or `academic.achievements.manage` permission. External creation and verification require `academic.achievements.manage`. Approval/publication/featured controls require `academic.achievements.publish`; guardian consent recording and withdrawal require `academic.achievements.manage`. Branch and institute row-level policies still apply. Student routes require student bearer authentication and resolve the linked profile from the token. Public institute routes do not require authentication and are rate limited.

## CRM filters and payloads

Paginated CRM lists accept `limit` (1–100, default 50) and `offset` (default 0), plus applicable filters: `exam_id`, `student_id`, `course_id`, `batch_id`, `branch_id`, `scope_type` (`batch|branch|institute`), positive `rank`, status (`pending_verification|verified|approved|published|unpublished|invalidated`), category (`exam_rank|reward_recognition|external_exam|external_award`), and `featured=true|false`. Student-specific list omits `student_id`; exam toppers are limited to top-three `exam_rank` records. Unknown query keys are rejected.

External creation accepts strict `{student_id?,category,title,source_name,description?,year,marketing_description?}`. `student_id` may be null or omitted; category is `external_exam|external_award`; title/source are 1–200 characters, description up to 3000, marketing description up to 2000, and year 1900–2200. HTML markup is rejected. Creation does not mark the record verified. Verification is a separate authorized POST after evidence review. Student-linked external publication additionally follows field-scoped student or guardian consent; institute-level external records follow their supported external publication flow.

Approval, generation and feature mutation use the route-defined RPC and return `{data:{achievement}}` or `{data:...}`. Publish body is strict: `fields` (3–11 unique allowlisted values), optional `headline` (max 200), `is_featured` (default false), `display_order` (0–100000, default 0), and optional offset `publish_starts_at`/`publish_ends_at` (when both supplied, end must be later). At least three display fields are required. Unpublish accepts optional `{reason}` (max 1000). Feature PATCH requires `is_featured` and optional `display_order`.

Guardian consent requires `{guardian_name,relationship,document_id,fields}`. Name is 1–200, relationship 1–80, document ID is a UUID, and fields are a nonempty subset of consentable fields. Evidence must be a verified, private, available document of type `achievement_public_consent`. Guardian withdrawal requires a nonempty reason (max 1000). Student consent accepts `{fields:[...]}` with at least one allowed field; DELETE consent accepts optional `{reason}` (max 1000).

## Response shape and privacy

CRM list and student history return `{data:{achievements:[...]},pagination:{total,limit,offset}}`; detail returns `{data:{achievement}}`. Public routes return a paginated data envelope of sanitized `public_display` snapshots only. Public fields are allowlisted and require current consent, a valid finalized ranking, valid result state, and an active publication window. Consent withdrawal or result/ranking invalidation removes public eligibility at read time. Public responses send `Cache-Control: no-store` and are limited to 60 requests per minute per client/institute identifier.

The publish field `photo` is currently not usable: attempting to publish it returns `409 PUBLIC_PHOTO_STORAGE_UNAVAILABLE`, and no photo URL is exposed. No upload or signed media route is defined. Student account issuance is not part of this API.

## Lifecycle and errors

Achievement generation is idempotent for eligible top-three ranks and eligible confirmed/distributed rewards. The lifecycle is backend-controlled: generated verified record → approved → published; an approved/published record can be unpublished, consent can be withdrawn, and invalidation follows source ranking/result corrections. Practice exams do not generate achievements. Public ranking data is never inferred client-side.

Relevant errors include `ACHIEVEMENT_NOT_FOUND`, `PUBLIC_PHOTO_STORAGE_UNAVAILABLE`, `ACHIEVEMENT_CONSENT_REQUIRED`, `ACHIEVEMENT_NOT_APPROVED`, `ACHIEVEMENT_NOT_PUBLISHABLE`, `GUARDIAN_CONSENT_EVIDENCE_INVALID`, `STUDENT_PROFILE_NOT_FOUND`, and common `VALIDATION_ERROR`, permission, tenant, and scope errors. Backend error mapping is authoritative.

## Examples

```http
GET /v1/public/institutes/{identifier}/achievements/featured?limit=10&offset=0
```

```json
{"data":{"achievements":[]},"pagination":{"total":0,"limit":10,"offset":0}}
```

```json
{"fields":["name","exam","rank","percentage"],"headline":"Top performer","is_featured":true,"display_order":1}
```

## Confirmed gaps

BE-19 achievements are based on finalized rankings and published official results. Online competitive attempts are not reconciled into official results, so online-origin achievements are unavailable. Custom-domain institute lookup and revocable public photo delivery are not implemented. Practice exams are excluded. No financial adjustment occurs when reward recognition is displayed.
