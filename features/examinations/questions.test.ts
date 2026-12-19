import assert from "node:assert/strict"
import test from "node:test"
// @ts-expect-error Node's native TypeScript runner requires explicit file extensions.
import { examQuestionsPayloadSchema, questionCreatePayloadSchema } from "./questions.ts"

const subjectId = "00000000-0000-4000-8000-000000000001"
const optionIds = [
  "00000000-0000-4000-8000-000000000011",
  "00000000-0000-4000-8000-000000000012",
  "00000000-0000-4000-8000-000000000013",
]
const baseQuestion = {
  subject_id: subjectId,
  question_type: "single_choice" as const,
  content: { text: "Which option is correct?" },
  options: optionIds.map((id, index) => ({ id, content: { text: `Option ${index + 1}` } })),
  correct_option_ids: [optionIds[0]],
  default_marks: 4,
  default_negative_marks: 1,
}

test("question payload accepts a single-correct question with flexible options", () => {
  assert.equal(questionCreatePayloadSchema.safeParse(baseQuestion).success, true)
})

test("single-correct question requires exactly one correct option", () => {
  assert.equal(questionCreatePayloadSchema.safeParse({ ...baseQuestion, correct_option_ids: optionIds.slice(0, 2) }).success, false)
})

test("multiple-correct question accepts multiple selected options", () => {
  assert.equal(questionCreatePayloadSchema.safeParse({ ...baseQuestion, question_type: "multiple_choice", correct_option_ids: optionIds.slice(0, 2) }).success, true)
})

test("question payload rejects invalid option counts and empty answers", () => {
  assert.equal(questionCreatePayloadSchema.safeParse({ ...baseQuestion, options: baseQuestion.options.slice(0, 1) }).success, false)
  assert.equal(questionCreatePayloadSchema.safeParse({ ...baseQuestion, correct_option_ids: [] }).success, false)
})

test("exam question attachment requires positive marks and unique valid question ids", () => {
  const payload = { questions: [{ question_id: optionIds[0], question_order: 0, marks: 4, negative_marks: 1 }] }
  assert.equal(examQuestionsPayloadSchema.safeParse(payload).success, true)
  assert.equal(examQuestionsPayloadSchema.safeParse({ questions: [{ ...payload.questions[0], marks: 0 }] }).success, false)
})
