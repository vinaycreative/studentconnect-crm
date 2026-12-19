import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  EXAM_BATCHES_MAX_COUNT,
  EXAM_PAPERS_MAX_COUNT,
  academicExamSchema,
  buildCreateExamPayload,
  buildUpdateExamPatch,
  cancelExamPayloadSchema,
  computeDraftQuestionSummary,
  createBankQuestionPayloadSchema,
  createExamPayloadSchema,
  createExamRewardPayloadSchema,
  examEligibilityResponseSchema,
  examPaperInputSchema,
  getExamKind,
  getLifecycleActionsForExam,
  leaderboardParamsSchema,
  listExamsParamsSchema,
  normalizeListExamsParams,
  onlineExamConfigurationSchema,
  rankingConfigPayloadSchema,
  replaceExamBatchesPayloadSchema,
  replaceExamPapersPayloadSchema,
  setPaperQuestionsPayloadSchema,
  updateExamPayloadSchema,
  updateExamRewardPayloadSchema,
// @ts-expect-error Node's built-in TypeScript runner resolves source files by explicit extension.
} from "./schema.ts"

const instituteId = "11111111-1111-4111-8111-111111111111"
const examId = "22222222-2222-4222-8222-222222222222"
const batchId = "33333333-3333-4333-8333-333333333333"
const batchId2 = "44444444-4444-4444-8444-444444444444"
const courseId = "55555555-5555-4555-8555-555555555555"
const subjectId = "66666666-6666-4666-8666-666666666666"
const memberId = "77777777-7777-4777-8777-777777777777"
const paperId = "88888888-8888-4888-8888-888888888888"
const enrollmentId = "99999999-9999-4999-8999-999999999999"
const assignmentId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const studentId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const questionId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"

const baseExamPayload = {
  id: examId,
  institute_id: instituteId,
  name: "Midterm 1",
  description: null,
  exam_type: "midterm",
  start_date: "2027-02-01",
  end_date: "2027-02-03",
  status: "draft",
  results_published_at: null,
  results_published_by: null,
  created_by: memberId,
  scheduled_at: null,
  scheduled_by: null,
  started_at: null,
  started_by: null,
  completed_at: null,
  completed_by: null,
  cancelled_at: null,
  cancelled_by: null,
  cancellation_reason: null,
  created_at: "2027-01-01T00:00:00Z",
  updated_at: "2027-01-01T00:00:00Z",
  batches: [],
  courses: [],
  papers: [],
}

describe("examination request contracts (BE-11)", () => {
  it("normalizes and validates strict list query parameters", () => {
    const normalized = normalizeListExamsParams({
      status: "draft",
      exam_type: "midterm",
      course_id: courseId,
      batch_id: batchId,
      start_from: "2027-02-01",
      start_through: "2027-02-10",
      search: "  Midterm  ",
      limit: 20,
      offset: 0,
    })
    assert.deepEqual(normalized, {
      status: "draft",
      exam_type: "midterm",
      course_id: courseId,
      batch_id: batchId,
      start_from: "2027-02-01",
      start_through: "2027-02-10",
      search: "Midterm",
      limit: 20,
      offset: 0,
    })

    // Rejects unsupported query keys (e.g. branch_id, purpose)
    assert.equal(listExamsParamsSchema.safeParse({ branch_id: batchId }).success, false)
    assert.equal(listExamsParamsSchema.safeParse({ purpose: "practice" }).success, false)
    assert.equal(
      listExamsParamsSchema.safeParse({
        start_from: "2027-02-10",
        start_through: "2027-02-01",
      }).success,
      false
    )
  })

  it("builds valid create payloads and minimal update patches", () => {
    const created = buildCreateExamPayload({
      name: "  Midterm 1  ",
      description: "   ",
      exam_type: "midterm",
      start_date: "2027-02-01",
      end_date: "2027-02-03",
    })
    assert.deepEqual(created, {
      name: "Midterm 1",
      description: null,
      exam_type: "midterm",
      start_date: "2027-02-01",
      end_date: "2027-02-03",
    })

    assert.equal(
      createExamPayloadSchema.safeParse({
        name: "Invalid range",
        exam_type: "unit_test",
        start_date: "2027-02-05",
        end_date: "2027-02-03",
      }).success,
      false
    )

    const patch = buildUpdateExamPatch(
      {
        name: "Midterm 1",
        description: null,
        exam_type: "midterm",
        start_date: "2027-02-01",
        end_date: "2027-02-03",
      },
      {
        name: "Midterm 1",
        description: "Updated notes",
        exam_type: "midterm",
        start_date: "2027-02-01",
        end_date: "2027-02-04",
      }
    )
    assert.deepEqual(patch, {
      description: "Updated notes",
      end_date: "2027-02-04",
    })
    assert.equal(updateExamPayloadSchema.safeParse({}).success, false)
  })

  it("validates participating batches, papers, and cancellation payloads", () => {
    assert.equal(
      replaceExamBatchesPayloadSchema.safeParse({
        batches: [batchId, batchId2],
      }).success,
      true
    )
    assert.equal(
      replaceExamBatchesPayloadSchema.safeParse({
        batches: [batchId, batchId],
      }).success,
      false
    )
    assert.equal(
      replaceExamBatchesPayloadSchema.safeParse({
        batches: Array.from(
          { length: EXAM_BATCHES_MAX_COUNT + 1 },
          (_, index) =>
            `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`
        ),
      }).success,
      false
    )
    assert.equal(
      examPaperInputSchema.safeParse({
        subject_id: subjectId,
        title: "Physics",
        max_marks: 100,
        passing_marks: 35,
        starts_at: "2027-02-01T09:00:00+05:30",
        ends_at: "2027-02-01T12:00:00+05:30",
      }).success,
      true
    )
    assert.equal(
      examPaperInputSchema.safeParse({
        title: "Paper",
        max_marks: 50,
        starts_at: "2027-02-01T09:00:00Z",
        ends_at: null,
      }).success,
      false
    )
    assert.equal(
      replaceExamPapersPayloadSchema.safeParse({
        papers: Array.from({ length: EXAM_PAPERS_MAX_COUNT + 1 }, () => ({
          title: "Paper",
          max_marks: 10,
        })),
      }).success,
      false
    )
    assert.equal(cancelExamPayloadSchema.safeParse({ reason: "a".repeat(1001) }).success, false)
  })
})

describe("online examination, question links, and rankings/rewards contracts (BE-16–BE-18)", () => {
  it("validates online configuration with explicit visibility fields", () => {
    assert.equal(
      onlineExamConfigurationSchema.safeParse({
        purpose: "competitive",
        availability_starts_at: "2027-02-01T09:00:00+05:30",
        availability_ends_at: "2027-02-02T09:00:00+05:30",
        duration_minutes: 60,
        max_attempts: 1,
        shuffle_questions: true,
        shuffle_options: true,
        result_visibility: "after_publication",
        answer_visibility: "after_publication",
      }).success,
      true
    )

    // Practice unlimited attempts (0) allowed
    assert.equal(
      onlineExamConfigurationSchema.safeParse({
        purpose: "practice",
        availability_starts_at: "2027-02-01T09:00:00+05:30",
        availability_ends_at: "2027-02-07T21:00:00+05:30",
        duration_minutes: null,
        max_attempts: 0,
        shuffle_questions: false,
        shuffle_options: false,
        result_visibility: "immediate_score",
        answer_visibility: "after_submission",
      }).success,
      true
    )

    // End before start rejected
    assert.equal(
      onlineExamConfigurationSchema.safeParse({
        purpose: "practice",
        availability_starts_at: "2027-02-07T21:00:00+05:30",
        availability_ends_at: "2027-02-01T09:00:00+05:30",
        duration_minutes: 30,
        max_attempts: 0,
        result_visibility: "immediate_score",
        answer_visibility: "after_submission",
      }).success,
      false
    )
  })

  it("validates paper question link payloads strictly", () => {
    assert.equal(
      setPaperQuestionsPayloadSchema.safeParse({
        questions: [
          {
            question_id: questionId,
            question_order: 0,
            marks: 4,
            negative_marks: 1,
          },
        ],
      }).success,
      true
    )
    assert.equal(
      setPaperQuestionsPayloadSchema.safeParse({ questions: [] }).success,
      false
    )
  })

  it("enforces ranking scope and reward value/currency pair rules", () => {
    assert.equal(
      rankingConfigPayloadSchema.safeParse({
        enabled: true,
        scopes: ["batch", "institute"],
        visibility: "own_rank",
      }).success,
      true
    )
    assert.equal(
      rankingConfigPayloadSchema.safeParse({
        enabled: true,
        scopes: [],
        visibility: "private",
      }).success,
      false
    )
    assert.equal(
      rankingConfigPayloadSchema.safeParse({
        enabled: false,
        scopes: ["batch"],
        visibility: "private",
      }).success,
      false
    )

    assert.equal(
      createExamRewardPayloadSchema.safeParse({
        scope_type: "institute",
        rank_from: 1,
        rank_through: 3,
        name: "Top 3 Trophy",
        value_amount: 5000,
        currency: "INR",
      }).success,
      true
    )
    // Rejects mismatched value/currency
    assert.equal(
      createExamRewardPayloadSchema.safeParse({
        scope_type: "institute",
        rank_from: 1,
        rank_through: 1,
        name: "Prize",
        value_amount: 1000,
        currency: null,
      }).success,
      false
    )
    // Rejects scope fields in reward update
    assert.equal(
      updateExamRewardPayloadSchema.safeParse({
        scope_type: "institute",
        rank_from: 1,
        rank_through: 1,
        name: "Prize",
      }).success,
      false
    )
    assert.equal(
      leaderboardParamsSchema.safeParse({ scope_type: "institute" }).success,
      true
    )
    assert.equal(
      leaderboardParamsSchema.safeParse({ scope_type: "batch" }).success,
      false
    )
  })

  it("distinguishes offline, online competitive, and practice exams and lifecycle actions", () => {
    const legacyOffline = academicExamSchema.parse(baseExamPayload)
    assert.equal(getExamKind(legacyOffline), "offline")
    assert.deepEqual(getLifecycleActionsForExam(legacyOffline), [
      "schedule",
      "cancel",
    ])

    const onlineComp = academicExamSchema.parse({
      ...baseExamPayload,
      delivery_mode: "online",
      purpose: "competitive",
      rankings_enabled: true,
      ranking_scopes: ["batch"],
      ranking_visibility: "full_leaderboard",
    })
    assert.equal(getExamKind(onlineComp), "online_competitive")
    assert.deepEqual(getLifecycleActionsForExam(onlineComp), [
      "publish_online",
      "cancel",
    ])

    const practice = academicExamSchema.parse({
      ...baseExamPayload,
      delivery_mode: "online",
      purpose: "practice",
      max_attempts: 0,
    })
    assert.equal(getExamKind(practice), "practice")
    assert.deepEqual(getLifecycleActionsForExam(practice), [
      "publish_online",
      "cancel",
    ])
  })

  it("parses both draft preview and frozen snapshot eligibility responses", () => {
    const draft = examEligibilityResponseSchema.parse({
      data: {
        snapshot: false,
        students: [
          {
            exam_subject_id: paperId,
            enrollment_id: enrollmentId,
            batch_assignment_id: assignmentId,
            batch_id: batchId,
            student_id: studentId,
            enrollment_code: "ENR-001",
            first_name: "Asha",
            last_name: "Rao",
          },
        ],
      },
      pagination: { total: 1, limit: 20, offset: 0 },
    })
    assert.equal(draft.data.snapshot, false)

    const scheduled = examEligibilityResponseSchema.parse({
      data: {
        snapshot: true,
        students: [
          {
            exam_subject_id: paperId,
            enrollment_id: enrollmentId,
            batch_assignment_id: assignmentId,
            batch_id: batchId,
            student_id: studentId,
            enrollment_code: "ENR-001",
            first_name: "Asha",
            last_name: "Rao",
            attendance_status: "pending",
          },
        ],
      },
      pagination: { total: 1, limit: 20, offset: 0 },
    })
    assert.equal(scheduled.data.snapshot, true)
    assert.equal(scheduled.data.students[0]?.attendance_status, "pending")
  })
})

describe("question bank authoring & builder summary (FE-13)", () => {
  const optA = "12121212-1212-4121-8121-121212121212"
  const optB = "23232323-2323-4232-8232-232323232323"
  const optC = "34343434-3434-4343-8343-343434343434"

  it("validates single-choice and multiple-choice questions and option counts", () => {
    // Valid single-choice with 3 options (not hardcoded to 4)
    assert.equal(
      createBankQuestionPayloadSchema.safeParse({
        subject_id: subjectId,
        question_type: "single_choice",
        content: { text: "What is $2 + 2$?" },
        options: [
          { id: optA, content: { text: "3" } },
          { id: optB, content: { text: "4" } },
          { id: optC, content: { text: "5" } },
        ],
        correct_option_ids: [optB],
        explanation: { text: "$2 + 2 = 4$" },
        default_marks: 4,
        default_negative_marks: 1,
      }).success,
      true
    )

    // Single-choice with 2 correct answers rejected
    assert.equal(
      createBankQuestionPayloadSchema.safeParse({
        subject_id: subjectId,
        question_type: "single_choice",
        content: { text: "Test?" },
        options: [
          { id: optA, content: { text: "A" } },
          { id: optB, content: { text: "B" } },
        ],
        correct_option_ids: [optA, optB],
      }).success,
      false
    )

    // Valid multiple-choice with 2 correct answers
    assert.equal(
      createBankQuestionPayloadSchema.safeParse({
        subject_id: subjectId,
        question_type: "multiple_choice",
        content: { text: "Select primes" },
        options: [
          { id: optA, content: { text: "2" } },
          { id: optB, content: { text: "3" } },
          { id: optC, content: { text: "4" } },
        ],
        correct_option_ids: [optA, optB],
      }).success,
      true
    )

    // Rejects fewer than 2 options
    assert.equal(
      createBankQuestionPayloadSchema.safeParse({
        subject_id: subjectId,
        question_type: "single_choice",
        content: { text: "Only one?" },
        options: [{ id: optA, content: { text: "A" } }],
        correct_option_ids: [optA],
      }).success,
      false
    )

    // Rejects correct_option_id not in options
    assert.equal(
      createBankQuestionPayloadSchema.safeParse({
        subject_id: subjectId,
        question_type: "single_choice",
        content: { text: "Bad ref?" },
        options: [
          { id: optA, content: { text: "A" } },
          { id: optB, content: { text: "B" } },
        ],
        correct_option_ids: [optC],
      }).success,
      false
    )

    // Rejects duplicate option IDs
    assert.equal(
      createBankQuestionPayloadSchema.safeParse({
        subject_id: subjectId,
        question_type: "single_choice",
        content: { text: "Dup ID?" },
        options: [
          { id: optA, content: { text: "A" } },
          { id: optA, content: { text: "B" } },
        ],
        correct_option_ids: [optA],
      }).success,
      false
    )
  })

  it("computes accurate draft question and marks summary across papers and subjects", () => {
    const summary = computeDraftQuestionSummary([
      {
        question_type: "single_choice",
        paper_id: paperId,
        subject_id: subjectId,
        marks: 4,
        negative_marks: 1,
      },
      {
        question_type: "multiple_choice",
        paper_id: paperId,
        subject_id: subjectId,
        marks: 4,
        negative_marks: 0,
      },
    ])
    assert.equal(summary.totalQuestions, 2)
    assert.equal(summary.singleChoiceCount, 1)
    assert.equal(summary.multipleChoiceCount, 1)
    assert.equal(summary.totalMaxMarks, 8)
    assert.equal(summary.totalNegativeMarks, 1)
    assert.equal(summary.byPaper[paperId]?.questions, 2)
    assert.equal(summary.bySubject[subjectId]?.maxMarks, 8)
  })
})
