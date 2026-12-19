import assert from "node:assert/strict"
import { describe, it } from "node:test"
// @ts-expect-error Node's native TypeScript runner requires explicit file extensions.
import { examResultsResponseSchema, examResultsSummaryResponseSchema, examResultEventsResponseSchema, marksEntriesPayloadSchema, resultCorrectionPayloadSchema } from "./results-schema.ts"

const enrollmentResult = {
  enrollment_id: "00000000-0000-4000-8000-000000000010", enrollment_code: "ENR-10", enrollment_status: "active", student_id: "00000000-0000-4000-8000-000000000020", student_code: "SC10", first_name: "Aarav", last_name: "Sharma",
  batch_assignment_id: "00000000-0000-4000-8000-000000000030", batch_id: "00000000-0000-4000-8000-000000000040", batch_code: "JEE-A", batch_name: "JEE A", branch_id: null, course_id: "00000000-0000-4000-8000-000000000050", course_code: "JEE", course_name: "JEE Course",
  total_papers: 1, resolved_papers: 0, pending_papers: 1, ungraded_present_papers: 0, absent_papers: 0, excused_papers: 0, total_max_marks: null, total_obtained_marks: null, percentage: null, result_status: "incomplete",
  papers: [{ exam_subject_id: "00000000-0000-4000-8000-000000000060", subject_id: null, title: "Physics", max_marks: 100, passing_marks: 40, result_id: "00000000-0000-4000-8000-000000000070", attendance_status: "pending", marks_obtained: null, effective_obtained_marks: null, counted_in_totals: false, outcome: "incomplete", remarks: null, entered_by: null, reviewed_by: null, reviewed_at: null, sort_order: 0 }],
}

describe("examination result API contracts", () => {
  it("accepts the backend roster with distinct incomplete, zero and absent representations", () => {
    assert.equal(examResultsResponseSchema.safeParse({ data: { exam: {}, results: [enrollmentResult] }, pagination: { total: 1, limit: 100, offset: 0 } }).success, true)
    assert.equal(examResultsResponseSchema.safeParse({ data: { exam: {}, results: [{ ...enrollmentResult, papers: [{ ...enrollmentResult.papers[0], attendance_status: "present", marks_obtained: 0 }] }] }, pagination: { total: 1, limit: 100, offset: 0 } }).success, true)
    assert.equal(examResultsResponseSchema.safeParse({ data: { exam: {}, results: [{ ...enrollmentResult, papers: [{ ...enrollmentResult.papers[0], attendance_status: "absent", marks_obtained: null }] }] }, pagination: { total: 1, limit: 100, offset: 0 } }).success, true)
  })

  it("validates real summary and event field names", () => {
    assert.equal(examResultsSummaryResponseSchema.safeParse({ data: { summary: { exam_id: "id", exam_status: "completed", results_published_at: null, results_published_by: null, is_published: false, can_publish: false, total_enrollments: 0, incomplete: 0, passed: 0, failed: 0, excused: 0, total_paper_rows: 0, pending_paper_rows: 0, ungraded_present_rows: 0, papers: [] } } }).success, true)
    assert.equal(examResultEventsResponseSchema.safeParse({ data: { events: [{ id: "event", result_id: null, event_type: "published", previous_state: null, new_state: { published: true }, reason: null, created_at: "2026-12-19T10:00:00Z", actor_member_id: "member" }] }, pagination: { total: 1, limit: 100, offset: 0 } }).success, true)
  })

  it("rejects out-of-range, over-precision, duplicate, and invalid correction marks", () => {
    const entry = { exam_subject_id: "00000000-0000-4000-8000-000000000060", enrollment_id: "00000000-0000-4000-8000-000000000010", attendance_status: "present", marks_obtained: 0 }
    assert.equal(marksEntriesPayloadSchema.safeParse({ entries: [entry] }).success, true)
    assert.equal(marksEntriesPayloadSchema.safeParse({ entries: [{ ...entry, marks_obtained: 1.234 }] }).success, false)
    assert.equal(marksEntriesPayloadSchema.safeParse({ entries: [{ ...entry, attendance_status: "absent", marks_obtained: 0 }] }).success, false)
    assert.equal(marksEntriesPayloadSchema.safeParse({ entries: [entry, entry] }).success, false)
    assert.equal(resultCorrectionPayloadSchema.safeParse({ attendance_status: "present", marks_obtained: 1, reason: "Correction" }).success, true)
    assert.equal(resultCorrectionPayloadSchema.safeParse({ attendance_status: "present", reason: "Correction" }).success, false)
    assert.equal(resultCorrectionPayloadSchema.safeParse({ attendance_status: "absent", marks_obtained: 0, reason: "Correction" }).success, false)
  })
})
