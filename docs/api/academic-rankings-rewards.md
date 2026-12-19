# Academic Rankings & Rewards (BE-18)

## CRM APIs

All CRM paths are under `/v1/institutes/:instituteId`. Institute auth/context and applicable exam/branch/teacher RLS apply. Configuration/finalization and reward mutations require active subscription, `academic.enabled`, and `academic.exams.manage`; leaderboard and reward reads require `academic.exams.read`.

| Method | Path | Request/query | Response |
|---|---|---|---|
| PUT | `/institutes/:instituteId/academic-exams/:examId/rankings` | `{enabled:boolean,scopes:('batch'|'branch'|'institute')[],visibility?:'private'|'own_rank'|'full_leaderboard'}`; scopes max 3; visibility defaults private | `{data:...}` |
| POST | `/institutes/:instituteId/academic-exams/:examId/rankings/finalize` | `{reason?:string}`; nonempty 1–1000 chars when provided | `{data:...}` |
| GET | `/institutes/:instituteId/academic-exams/:examId/leaderboard` | `scope_type` required; `scope_id` required for batch/branch and omitted for institute; optional `search` max 100, `student_id`, `limit` 1–100 default 50, `offset` >=0 default 0 | `{data:{ranking,entries:[...]},pagination}` |
| GET | `/institutes/:instituteId/academic-exams/:examId/rewards` | None | `{data:{rewards:[...]}}` |
| POST | `/institutes/:instituteId/academic-exams/:examId/rewards` | Reward body below | 201 `{data:{reward}}` |
| PATCH | `/institutes/:instituteId/academic-exams/:examId/rewards/:rewardId` | Requires `rank_from`, `rank_through`, `name`; optional `description`, `value_amount`, `currency`; scope is immutable | `{data:{reward}}` |
| DELETE | `/institutes/:instituteId/academic-exams/:examId/rewards/:rewardId` | None | `{data:...}` |
| POST | `/institutes/:instituteId/academic-exams/:examId/rewards/:rewardId/cancel` | `{reason:string}`; 1–1000 chars | `{data:{reward}}` |
| POST | `/institutes/:instituteId/academic-exams/:examId/reward-awards/:awardId/:action` | `action` is `confirm|distribute|cancel`; `cancel` requires `{reason:string}`, other actions take no required body | `{data:{award}}` |

Reward create body: `scope_type` (`batch|branch|institute`), `scope_id` (required for batch/branch, omitted for institute), positive integer `rank_from` and `rank_through` with `rank_through >= rank_from`, `name` (1–160 chars), optional nullable `description` (max 2000), optional nullable `value_amount` (>=0), and optional nullable uppercase three-letter `currency`. Update accepts `rank_from`, `rank_through`, `name`, `description`, `value_amount`, and `currency`; it does not accept scope fields. Unknown keys are rejected.

Rankings are persisted snapshots for batch, branch or institute scope. `academic_exam_rankings` identifies the exam, scope, version, status and finalization; `academic_exam_ranking_entries` records participant, enrollment and historical batch/branch, score, percentage and shared rank. `academic_exam_rewards` configures scope/rank-range awards and `academic_exam_reward_awards` tracks each award against a ranking entry. Finalization requires the backend result/closure gates. A first finalization may omit reason; refinalization after corrected results requires a reason. Prior snapshots become superseded and remain available historically; award allocations are preserved for staff review and new awards attach to the new snapshot. Equal scores share rank. Absent/incomplete results are excluded, consistent with the official result attendance rules in `DEC-2026-042`. The current backend awards each tied winner the full configured award; no approved BE-18 decision records the tie cost policy, so account for total award quantity/value before confirming distribution. No subject-level ranking breakdown or live/preliminary leaderboard is exposed.

Leaderboard entries are read from the finalized snapshot; search/pagination do not recalculate rank. They include student profile projection, enrollment, historical batch/branch, marks, maximum, percentage, rank and matching reward awards. Staff scope is validated before protected profile fields are hydrated. Not-finalized scope returns `404 RANKING_NOT_FINALIZED`.

## Student ranking endpoint

`GET /v1/student/institutes/:instituteId/exams/:examId/rankings` requires a student-scoped token, linked active profile and an eligibility roster row. It returns the student's own finalized ranks and awards. Private rankings return `404 RANKING_NOT_FOUND`; `own_rank` reveals only own rows; `full_leaderboard` additionally includes up to 100 entries. The student endpoint does not accept a student ID.

This is a separate authentication boundary from CRM institute bearer APIs. Student account/token issuance is not implemented in the inspected BE-16–BE-20 source. Online results cannot currently feed rankings because online attempt evaluation is not connected to official result rows; practice exams are not ranking inputs.

## Related contracts and provenance

Official exam results and correction rules are documented in [exam-results.md](exam-results.md); exam configuration and lifecycle are in [examinations.md](examinations.md). The detailed BE-16–BE-20 contract is from local backend branch `feat/be16-examination-attempt-engine` at `08217c2`. Local backend `dev`/`origin/dev` remains at `baa633d`; GitHub was unreachable during this task. See the source note in [examinations.md](examinations.md).
