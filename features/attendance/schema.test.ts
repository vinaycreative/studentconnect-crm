import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { checkVisitPayloadSchema, feeDecisionPayloadSchema, unifiedAttendanceResponseSchema } from "./schema"

const branchId = "11111111-1111-4111-8111-111111111111"
const studentId = "22222222-2222-4222-8222-222222222222"
const visitId = "33333333-3333-4333-8333-333333333333"
const lectureId = "44444444-4444-4444-8444-444444444444"
const enrollmentId = "55555555-5555-4555-8555-555555555555"

describe("unified attendance contracts", () => {
  it("accepts a card scan with explicit lecture and enrollment scope", () => {
    assert.deepEqual(checkVisitPayloadSchema.parse({ branch_id: branchId, card_token: "issued-token", lecture_id: lectureId, enrollment_id: enrollmentId }), {
      branch_id: branchId, card_token: "issued-token", lecture_id: lectureId, enrollment_id: enrollmentId,
    })
  })

  it("rejects unknown card scan fields rather than sending an invalid contract", () => {
    assert.equal(checkVisitPayloadSchema.safeParse({ branch_id: branchId, card_token: "issued-token", source: "manual" }).success, false)
  })

  it("requires exactly one student identifier for a fee decision", () => {
    const common = { branch_id: branchId, visit_id: visitId, lecture_id: lectureId, enrollment_id: enrollmentId, decision: "approve" as const, reason: "Reviewed with the institute manager", idempotency_key: "66666666-6666-4666-8666-666666666666" }
    assert.equal(feeDecisionPayloadSchema.safeParse({ ...common, card_token: "issued-token" }).success, true)
    assert.equal(feeDecisionPayloadSchema.safeParse({ ...common, student_id: studentId }).success, true)
    assert.equal(feeDecisionPayloadSchema.safeParse(common).success, false)
    assert.equal(feeDecisionPayloadSchema.safeParse({ ...common, card_token: "issued-token", student_id: studentId }).success, false)
  })

  it("parses lecture-selection and fee-approval outcomes from the unified envelope", () => {
    const selection = unifiedAttendanceResponseSchema.parse({ data: { outcome: "lecture_selection_required", lecture_candidates: [{ lecture_id: lectureId, title: "Algebra", batch_id: branchId }] } })
    assert.equal(selection.data.lecture_candidates?.[0]?.lecture_id, lectureId)
    const fee = unifiedAttendanceResponseSchema.parse({ data: { outcome: "fee_approval_required", fee_eligibility: { eligibility: "overdue", fee_agreement_id: null, currency: "INR", overdue_amount: "500", installments: [{ due_date: "2026-12-01", amount: "500", outstanding_amount: "500", overdue_days: 17 }], evaluated_on: "2026-12-18" }, approval_request: { required: true, visit_id: visitId, lecture_id: lectureId, enrollment_id: enrollmentId } } })
    assert.equal(fee.data.fee_eligibility?.overdue_amount, 500)
    assert.equal(fee.data.approval_request?.visit_id, visitId)
  })
})
