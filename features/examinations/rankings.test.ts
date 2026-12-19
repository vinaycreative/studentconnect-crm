import assert from "node:assert/strict"
import { describe, it } from "node:test"
// @ts-expect-error Node's native TypeScript runner requires explicit file extensions.
import { leaderboardSchema, rewardsSchema } from "./rankings-schema.ts"

const ids = { rank: "00000000-0000-4000-8000-000000000001", entry: "00000000-0000-4000-8000-000000000002", student: "00000000-0000-4000-8000-000000000003", enrollment: "00000000-0000-4000-8000-000000000004", batch: "00000000-0000-4000-8000-000000000005", reward: "00000000-0000-4000-8000-000000000006" }

describe("examination ranking and reward contracts", () => {
  it("preserves persisted ranks and optional linked reward status in leaderboard responses", () => {
    const response = { data: { ranking: { scope_type: "batch", scope_id: ids.batch, version: 2, finalized_at: "2026-12-19T10:00:00Z", participant_count: 2 }, entries: [{ id: ids.entry, student_id: ids.student, enrollment_id: ids.enrollment, batch_id: ids.batch, branch_id: null, rank: 1, obtained_marks: 90, maximum_marks: 100, percentage: 90, students: { id: ids.student, student_code: "SC01", first_name: "Aarav", last_name: "Sharma", photo_url: null }, rewards: [{ ranking_entry_id: ids.entry, status: "pending", academic_exam_rewards: { id: ids.reward, name: "Gold medal", description: null, value_amount: null, currency: null, scope_type: "batch", rank_from: 1, rank_through: 1 } }] }] }, pagination: { total: 2, limit: 20, offset: 0 } }
    assert.equal(leaderboardSchema.safeParse(response).success, true)
    assert.equal(leaderboardSchema.safeParse({ ...response, data: { ...response.data, entries: [{ ...response.data.entries[0], rank: 0 }] } }).success, false)
  })

  it("maps database batch and branch columns into a display scope identifier", () => {
    const parsed = rewardsSchema.parse({ data: { rewards: [{ id: ids.reward, exam_id: ids.rank, scope_type: "batch", batch_id: ids.batch, branch_id: null, rank_from: 1, rank_through: 3, name: "Medals", description: null, value_amount: "25.00", currency: "USD", status: "draft" }] } })
    assert.equal(parsed.data.rewards[0].scope_id, ids.batch)
    assert.equal(parsed.data.rewards[0].value_amount, 25)
  })
})
