import assert from "node:assert/strict"
import { describe, it } from "node:test"
// @ts-expect-error Node's native TypeScript runner requires explicit file extensions.
import { courseReportResponseSchema, studentReportResponseSchema } from "./schema.ts"

const id = (suffix: string) => `00000000-0000-4000-8000-${suffix.padStart(12, "0")}`
const attendance = { sessions: 0, present: 0, late: 0, absent: 0, excused: 0, attended: 0, eligible_marks: 0, attendance_percentage: null }
const assignments = { eligible_assignments: 0, submitted_assignments: 0, pending_assignments: 0, overdue_assignments: 0, completion_percentage: null, evaluated_assignments: 0, pending_evaluations: 0, awarded_marks: 0, max_marks: 0, grading_percentage: null }

describe("student academic performance contract", () => {
  it("preserves per-enrollment metrics and unavailable denominators", () => {
    const response = studentReportResponseSchema.parse({ data: { student: { id: id("1"), student_code: "SC-1", first_name: "Aarav", last_name: null, status: "active" }, enrollments: [
      { enrollment_id: id("2"), enrollment_code: "EN-1", branch_id: id("3"), course: { id: id("4"), code: "PHY", name: "Physics" }, batch_allocations: [], daily_attendance: attendance, lecture_attendance: attendance, assignments, examinations: { published_exams: 1, passed: 1, failed: 0, excused: 0, total_obtained_marks: 80, total_max_marks: 100, percentage: 80, history: [], by_subject: [] } },
      { enrollment_id: id("5"), enrollment_code: "EN-2", branch_id: id("6"), course: { id: id("7"), code: "CHEM", name: "Chemistry" }, batch_allocations: [], daily_attendance: attendance, lecture_attendance: attendance, assignments, examinations: { published_exams: 0, passed: 0, failed: 0, excused: 0, total_obtained_marks: 0, total_max_marks: 0, percentage: null, history: [], by_subject: [] } },
    ] } })
    assert.equal(response.data.enrollments.length, 2)
    assert.equal(response.data.enrollments[0].examinations.percentage, 80)
    assert.equal(response.data.enrollments[1].examinations.percentage, null)
    assert.equal(response.data.enrollments[1].lecture_attendance.attendance_percentage, null)
  })
})

describe("course academic performance contract", () => {
  it("parses authorized batch summaries using the API batch_id field", () => {
    const response = courseReportResponseSchema.parse({ data: {
      course: { id: id("1"), code: "PHY", name: "Physics", status: "active" },
      participating_batch_count: 1,
      eligible_student_count: 0,
      daily_attendance: attendance,
      lecture_attendance: attendance,
      examinations: { published_exams: 0, total_obtained_marks: 0, total_max_marks: 0, percentage: null },
      batches: [{ batch_id: id("2"), code: "PHY-A", name: "Physics A", status: "active" }],
    } })

    assert.equal(response.data.batches[0].batch_id, id("2"))
  })
})
