# FE-16 — Examination Rankings & Rewards

## Goal

Add a Rankings & rewards view to eligible examination details using the synchronized BE-18 API. The view provides draft ranking configuration, finalized offline leaderboards, and reward lifecycle management while preserving backend ranks, scope permissions, and subscription gates.

## UI

- Add a dedicated detail tab for non-practice examinations.
- Show scope filters, student search, a rank-preserving leaderboard, server-provided top ranks, snapshot version, participant count, and finalization time.
- Configure batch, branch, and institute scopes plus student visibility while an exam is a draft.
- Create, edit, delete draft rewards and cancel published rewards with a required reason.
- Show loading, empty, error, permission, and unavailable states. Practice tests do not show rankings.

## API boundaries

- Use `docs/api/exam-rankings-rewards.md` and validate runtime response contracts.
- Do not calculate ranks, publish a public showcase, expose preliminary ranks, or alter the backend.
- Finalization is server-gated; refinalization requires a reason.
- Online competitive exam attempt results are not integrated with official result records, so ranking finalization is unavailable for those exams.
- The leaderboard omits reward award IDs, so confirm/distribute/cancel award actions cannot safely be called. Keep award state visible and explain the limitation.

## Verification

- Authenticated local CRM verified the Rankings & rewards tab and its online competitive limitation using a completed local exam. No records were changed.
- The local institute has no offline finalized ranking snapshot, so populated leaderboard rows, finalization, and reward mutations remain unverified in the browser.
- See `docs/CHANGELOG.md` for exact test, lint, typecheck, build, and known repository-wide lint outcomes.
