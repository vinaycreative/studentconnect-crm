# Academic Rankings & Rewards (BE-18, in progress)

All CRM paths are under `/v1/institutes/:instituteId`; institute authentication, subscription, `academic.enabled`, RBAC, branch, and teacher scope apply.

## CRM APIs

| Method | Path | Purpose |
|---|---|---|
| PUT | `/academic-exams/:examId/rankings` | Draft configuration `{ enabled, scopes: ['batch'|'branch'|'institute'][], visibility: 'private'|'own_rank'|'full_leaderboard' }` |
| POST | `/academic-exams/:examId/rankings/finalize` | Create finalized snapshots after result/closure gates pass; refinalize corrected results with a reason |
| GET | `/academic-exams/:examId/leaderboard` | Finalized scope leaderboard. Query `scope_type`, optional `scope_id`, `search`, `student_id`, `limit`, `offset` |
| GET | `/academic-exams/:examId/rewards` | List configured rewards after exam scope authorization |
| POST | `/academic-exams/:examId/rewards` | Add draft reward with scope, rank range, name, optional description/value/currency |
| PATCH | `/academic-exams/:examId/rewards/:rewardId` | Update draft reward |
| DELETE | `/academic-exams/:examId/rewards/:rewardId` | Remove draft reward |
| POST | `/academic-exams/:examId/rewards/:rewardId/cancel` | Cancel announced reward with reason and cancel pending/confirmed awards |
| POST | `/academic-exams/:examId/reward-awards/:awardId/:action` | `confirm`, `distribute`, or reasoned `cancel` |

The leaderboard is ranked over a persisted scope snapshot. Search/pagination do not recompute rank. Fields include student profile projection, enrollment, historical batch/branch, marks, maximum, percentage, rank, and matching rewards. Staff scope is checked against the exam before service-role hydration.

## Student API

`GET /v1/student/institutes/:instituteId/exams/:examId/rankings` returns the authenticated student's own finalized ranks and awards, plus up to 100 leaderboard entries when the exam allows `full_leaderboard`. `private` rankings are unavailable; `own_rank` returns only the student's ranks. Access also requires a linked active profile and an eligibility roster row for that exam.

## Known limitations

The finalize endpoint accepts `{ "reason": "..." }` when a ranking snapshot already exists. It keeps prior snapshots as superseded and preserves their award allocations for staff review; new awards are attached to the new snapshot. Online ranked results must first be integrated with official `academic_student_exam_results`. Subject-level ranking breakdowns and live student-auth/attempt end-to-end verification remain outstanding. No endpoint exposes preliminary rankings.

## Authorization and scope

CRM read routes require institute authentication/context and `academic.exams.read`; mutation routes require institute authentication/context, active subscription, `academic.enabled`, and `academic.exams.manage`. Every operation is scoped to the institute and authorized examination; branch and professor teaching scope apply. The student route uses the student bearer token and derives student identity from that token. It requires a linked active profile and an eligibility roster entry for the examination.

## Payloads and validation

Ranking configuration is a strict body:

```json
{"enabled":true,"scopes":["batch","branch"],"visibility":"own_rank"}
```

`scopes` accepts up to three unique supported values (`batch|branch|institute`); visibility is `private|own_rank|full_leaderboard` and defaults to `private`. Ranking finalization accepts `{}` or `{ "reason": "Correction explanation" }`; a reason is required when replacing an existing finalized snapshot.

Leaderboard requires `scope_type=batch|branch|institute`; `scope_id` is required for batch/branch and forbidden for institute scope. Optional filters are UUID `student_id`, trimmed `search` (max 100), `limit` (1–100, default 50), and nonnegative `offset` (default 0). Results paginate a persisted finalized snapshot; filtering never recalculates rank. A missing finalized snapshot returns `404 RANKING_NOT_FINALIZED`.

Reward create requires `scope_type`, conditional `scope_id`, positive `rank_from` and `rank_through` with through >= from, and trimmed `name` (1–160). Optional `description` is nullable/max 2000; `value_amount` is nullable/nonnegative; `currency` is nullable three-letter uppercase code. Scope is immutable on PATCH; name/rank/value fields follow create validation. Cancel requires `{ "reason": "..." }` with 1–1000 characters. Award action is one of `confirm`, `distribute`, or `cancel`; cancellation requires a reason.

## Responses and lifecycle

Configuration and finalization return `{data:...}`. Leaderboard returns `{data:{ranking,entries:[...]},pagination:{total,limit,offset}}`; ranking metadata includes scope, version, finalized timestamp, and participant count. Entries include student projection, enrollment, historical batch/branch, marks, maximum, percentage, rank, and attached rewards. Reward list returns `{data:{rewards:[...]}}`; reward mutations return `{data:{reward}}` except delete, which returns `{data:...}`. Student ranking response includes own rank/award information and at most 100 leaderboard rows when full-leaderboard visibility permits.

Reward awards progress through backend-managed pending, confirmed, distributed, or cancelled states. Distribution records reward status; it does not create a fee credit, payment, invoice, or other financial transaction. Reward cancellation cancels eligible pending/confirmed awards. Treat database lifecycle errors as authoritative; do not infer action availability from rank alone.

Ranking finalization requires the backend's result and closure gates. Refinalization supersedes the prior snapshot and preserves its awards for staff review; new allocations attach to the new snapshot. No preliminary ranking route exists. Tie handling follows the persisted backend ranking calculation; do not calculate ties in the client.

## Examples

```http
GET /v1/institutes/{instituteId}/academic-exams/{examId}/leaderboard?scope_type=batch&scope_id={batchId}&limit=20&offset=0
Authorization: Bearer {institute_access_token}
```

```json
{"data":{"ranking":{"scope_type":"batch","scope_id":"<batch UUID>","version":1,"finalized_at":"<timestamp>","participant_count":0},"entries":[]},"pagination":{"total":0,"limit":20,"offset":0}}
```

## Limitations

Online attempt scores are not integrated into official `academic_student_exam_results`, so online competitive results cannot currently feed ranking finalization, rewards, or achievement generation. Subject-level ranking breakdowns and end-to-end student authentication/attempt verification are absent. Rankings and rewards do not perform financial adjustments.
