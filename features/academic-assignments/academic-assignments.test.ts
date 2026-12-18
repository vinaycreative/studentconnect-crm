import assert from "node:assert/strict"
import { describe, it } from "node:test"
// @ts-expect-error Node's built-in TypeScript runner resolves source files by explicit extension.
import { assignmentPayloadSchema, assignmentListParamsSchema, targetsPayloadSchema, validateEvaluationPayload } from "./schema.ts"

const batchId = "11111111-1111-4111-8111-111111111111"
const enrollmentId = "22222222-2222-4222-8222-222222222222"
const fileId = "33333333-3333-4333-8333-333333333333"

describe("academic assignment request contracts", () => {
  it("accepts documented assignment fields and an existing private-file reference", () => {
    const result = assignmentPayloadSchema.safeParse({
      title: "Unit 2 worksheet", description: "Show your working", submission_mode: "either",
      subject_id: null, max_marks: 20, due_at: "2027-01-15T18:00:00+05:30",
      attachments: [{ file_id: fileId, name: "worksheet.pdf" }],
    })
    assert.equal(result.success, true)
  })

  it("rejects unsupported fields, invalid deadlines and incomplete file references", () => {
    const base = { title: "Worksheet", submission_mode: "online" }
    assert.equal(assignmentPayloadSchema.safeParse({ ...base, publish_at: "2027-01-01" }).success, false)
    assert.equal(assignmentPayloadSchema.safeParse({ ...base, due_at: "2027-01-15T18:00:00" }).success, false)
    assert.equal(assignmentPayloadSchema.safeParse({ ...base, attachments: [{ file_id: fileId, name: " " }] }).success, false)
    assert.equal(assignmentPayloadSchema.safeParse({ ...base, max_marks: 0 }).success, false)
  })

  it("accepts only batch or individual enrollment targets and enforces the backend cap", () => {
    assert.equal(targetsPayloadSchema.safeParse({ targets: [{ batch_id: batchId }, { enrollment_id: enrollmentId }] }).success, true)
    assert.equal(targetsPayloadSchema.safeParse({ targets: [{ batch_id: batchId, enrollment_id: enrollmentId }] }).success, false)
    assert.equal(targetsPayloadSchema.safeParse({ targets: Array.from({ length: 501 }, () => ({ batch_id: batchId })) }).success, false)
  })

  it("accepts only documented list query fields", () => {
    assert.equal(assignmentListParamsSchema.safeParse({ status: "published", search: "physics", limit: 100, offset: 0 }).success, true)
    assert.equal(assignmentListParamsSchema.safeParse({ branch_id: batchId }).success, false)
  })

  it("accepts zero marks, nullable feedback and return status, while enforcing assignment maximum", () => {
    assert.deepEqual(validateEvaluationPayload({ marks_obtained: 0, feedback: "Needs another attempt", return_to_student: true }, 20), { success: true, data: { marks_obtained: 0, feedback: "Needs another attempt", return_to_student: true } })
    assert.equal(validateEvaluationPayload({ marks_obtained: 20, feedback: null, return_to_student: false }, 20).success, true)
    const invalid = validateEvaluationPayload({ marks_obtained: 20.01, return_to_student: false }, 20)
    assert.equal(invalid.success, false)
    if (!invalid.success) assert.equal(invalid.message, "Marks cannot exceed 20.")
    assert.equal(validateEvaluationPayload({ marks_obtained: null, feedback: null, return_to_student: false }, null).success, true)
    assert.equal(validateEvaluationPayload({ marks_obtained: 0, feedback: null, return_to_student: false }, null).success, false)
    assert.equal(validateEvaluationPayload({ marks_obtained: -1, return_to_student: false }, 20).success, false)
  })
})
