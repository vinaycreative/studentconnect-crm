import assert from "node:assert/strict"
import { describe, it } from "node:test"
// @ts-expect-error Node's native TypeScript runner requires explicit file extensions.
import { achievementListResponseSchema, achievementFiltersSchema, publishAchievementSchema, studentAchievementListResponseSchema } from "./schema.ts"

const ids = {
  achievement: "00000000-0000-4000-8000-000000000001",
  student: "00000000-0000-4000-8000-000000000002",
  ranking: "00000000-0000-4000-8000-000000000003",
  exam: "00000000-0000-4000-8000-000000000004",
  batch: "00000000-0000-4000-8000-000000000005",
  branch: "00000000-0000-4000-8000-000000000006",
  enrollment: "00000000-0000-4000-8000-000000000007",
}

describe("student achievement API contracts", () => {
  it("accepts the staff list join and preserves backend rank values", () => {
    const response = {
      data: { achievements: [{
        id: ids.achievement, student_id: ids.student, ranking_entry_id: ids.ranking, category: "exam_rank", reward_award_id: null,
        status: "verified", verified_at: "2026-12-19T10:00:00Z", approved_by: null, approved_at: null, published_at: null,
        unpublished_at: null, invalidated_at: null, invalidation_reason: null, is_featured: false, display_order: 0,
        publish_starts_at: null, publish_ends_at: null, public_display: {}, created_at: "2026-12-19T10:00:00Z", updated_at: "2026-12-19T10:00:00Z",
        academic_exam_ranking_entries: { rank: 1, obtained_marks: 95, maximum_marks: 100, percentage: 95, batch_id: ids.batch, branch_id: ids.branch, enrollment_id: ids.enrollment, academic_exam_rankings: { id: ids.ranking, exam_id: ids.exam, scope_type: "batch", version: 1, status: "finalized", finalized_at: "2026-12-19T10:00:00Z", participant_count: 1, academic_exams: { name: "Physics Unit Test", purpose: "offline", results_published_at: "2026-12-19T10:00:00Z" } }, student_enrollments: { course_id: ids.exam } },
        students: { first_name: "Aarav", last_name: "Sharma", student_code: "SC24001" }, student_achievement_consents: [],
      }] }, pagination: { total: 1, limit: 20, offset: 0 },
    }
    const parsed = achievementListResponseSchema.parse(response)
    assert.equal(parsed.data.achievements[0].academic_exam_ranking_entries.rank, 1)
  })

  it("accepts the reduced student history contract without staff-only fields", () => {
    const response = { data: { achievements: [{
      id: ids.achievement, category: "exam_rank", status: "published", verified_at: "2026-12-19T10:00:00Z", approved_at: null,
      published_at: "2026-12-19T11:00:00Z", unpublished_at: null, invalidated_at: null, invalidation_reason: null,
      public_display: {}, created_at: "2026-12-19T10:00:00Z",
      academic_exam_ranking_entries: { rank: 1, obtained_marks: 95, maximum_marks: 100, percentage: 95, batch_id: ids.batch, branch_id: ids.branch, academic_exam_rankings: { scope_type: "batch", version: 1, status: "finalized", finalized_at: "2026-12-19T10:00:00Z", academic_exams: { id: ids.exam, name: "Physics Unit Test" } } },
      student_achievement_consents: [{ status: "active", permitted_fields: ["name", "exam", "rank"], granted_at: "2026-12-19T11:00:00Z", withdrawn_at: null }],
    }] }, pagination: { total: 1, limit: 30, offset: 0 } }
    assert.equal(studentAchievementListResponseSchema.parse(response).data.achievements[0].status, "published")
  })

  it("keeps list filters to documented server-side fields", () => {
    assert.equal(achievementFiltersSchema.safeParse({ batch_id: ids.batch, rank: 1 }).success, true)
    assert.equal(achievementFiltersSchema.safeParse({ search: "Aarav" }).success, false)
  })

  it("requires the publication fields and rejects unsupported photo publishing", () => {
    const base = { fields: ["name", "exam", "rank"], is_featured: false, display_order: 0 }
    assert.equal(publishAchievementSchema.safeParse(base).success, true)
    assert.equal(publishAchievementSchema.safeParse({ ...base, fields: ["name", "exam"] }).success, false)
    assert.equal(publishAchievementSchema.safeParse({ ...base, fields: ["name", "exam", "rank", "photo"] }).success, false)
  })
})
