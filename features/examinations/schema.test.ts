import assert from "node:assert/strict"
import { describe, it } from "node:test"
// @ts-expect-error Node's native TypeScript runner requires explicit file extensions.
import { examConfigurationPayloadSchema, examCreatePayloadSchema, examListParamsSchema, examPapersPayloadSchema, examSchema } from "./schema.ts"

describe("examination API contracts", () => {
  it("defaults list pagination and rejects unsupported query keys", () => {
    assert.deepEqual(examListParamsSchema.parse({}), { limit: 50, offset: 0 })
    assert.equal(examListParamsSchema.safeParse({ branch_id: "anything" }).success, false)
    assert.equal(examListParamsSchema.safeParse({ start_from: "2027-02-02", start_through: "2027-02-01" }).success, false)
  })

  it("requires a valid exam name and date range", () => {
    assert.equal(examCreatePayloadSchema.safeParse({ name: "Midterm", exam_type: "midterm", start_date: "2027-02-01", end_date: "2027-02-02" }).success, true)
    assert.equal(examCreatePayloadSchema.safeParse({ name: " ", exam_type: "midterm", start_date: "2027-02-02", end_date: "2027-02-01" }).success, false)
  })

  it("requires paired, ordered paper times and bounded marks", () => {
    const paper = { subject_id: null, title: "Mathematics", max_marks: 100, passing_marks: 40, starts_at: "2027-02-01T09:00:00+05:30", ends_at: "2027-02-01T10:00:00+05:30", instructions: null, sort_order: 0 }
    assert.equal(examPapersPayloadSchema.safeParse({ papers: [paper] }).success, true)
    assert.equal(examPapersPayloadSchema.safeParse({ papers: [{ ...paper, passing_marks: 101 }] }).success, false)
    assert.equal(examPapersPayloadSchema.safeParse({ papers: [{ ...paper, ends_at: null }] }).success, false)
  })

  it("enforces valid online availability and one competitive attempt", () => {
    const configuration = { purpose: "competitive", availability_starts_at: "2027-02-01T09:00:00+05:30", availability_ends_at: "2027-02-02T09:00:00+05:30", duration_minutes: null, max_attempts: 1, shuffle_questions: false, shuffle_options: false, result_visibility: "immediate_score", answer_visibility: "after_submission" }
    assert.equal(examConfigurationPayloadSchema.safeParse(configuration).success, true)
    assert.equal(examConfigurationPayloadSchema.safeParse({ ...configuration, max_attempts: 0 }).success, false)
    assert.equal(examConfigurationPayloadSchema.safeParse({ ...configuration, availability_ends_at: configuration.availability_starts_at }).success, false)
  })

  it("maps backend online exam columns into the shared detail configuration", () => {
    const exam = examSchema.parse({ id: "00000000-0000-4000-8000-000000000001", name: "Competitive", description: null, exam_type: "mock_test", status: "draft", start_date: "2027-02-01", end_date: "2027-02-02", delivery_mode: "online", purpose: "competitive", availability_starts_at: "2027-02-01T09:00:00+05:30", availability_ends_at: "2027-02-02T09:00:00+05:30", duration_minutes: 60, max_attempts: 1, shuffle_questions: true, shuffle_options: false, result_visibility: "immediate_score", answer_visibility: "after_submission", batches: [], courses: [], papers: [] })
    assert.equal(exam.configuration?.purpose, "competitive")
    assert.equal(exam.configuration?.duration_minutes, 60)
  })
})
