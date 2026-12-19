import assert from "node:assert/strict"
import { describe, it } from "node:test"
// @ts-expect-error Node's native TypeScript runner requires explicit file extensions.
import { questionAnalyticsResponseSchema } from "./analytics.ts"

const questionId = "00000000-0000-4000-8000-000000000001"
const subjectId = "00000000-0000-4000-8000-000000000002"
const analytics = {
  data: {
    attempt_basis: "all",
    unique_participants: 3,
    participating_students: 3,
    completed_attempts: 4,
    questions: [{ question_id: questionId, exam_subject_id: subjectId, question_order: 0, question_type: "single_choice", question: { text: "Question?" }, attempts: 4, correct: 2, incorrect: 1, unanswered: 1, accuracy_percentage: 50, option_selection_counts: { option: 3 } }],
  },
}

describe("question analytics contract", () => {
  it("accepts documented aggregates and keeps students distinct from attempts", () => {
    const parsed = questionAnalyticsResponseSchema.parse(analytics).data
    assert.equal(parsed.unique_participants, 3)
    assert.equal(parsed.completed_attempts, 4)
    assert.equal(parsed.questions[0].accuracy_percentage, 50)
  })

  it("rejects unsupported attempt bases and invalid rates", () => {
    assert.equal(questionAnalyticsResponseSchema.safeParse({ data: { ...analytics.data, attempt_basis: "active" } }).success, false)
    assert.equal(questionAnalyticsResponseSchema.safeParse({ data: { ...analytics.data, questions: [{ ...analytics.data.questions[0], accuracy_percentage: 120 }] } }).success, false)
  })
})
