import assert from "node:assert/strict"
import test from "node:test"

import {
  createEnquiryPayloadSchema,
  createFollowupPayloadSchema,
  updateEnquiryPayloadSchema,
  updateFollowupPayloadSchema,
} from "./schema"
import { enquiryQueryKeys } from "./keys"

const uuid = "11111111-1111-4111-8111-111111111111"

test("enquiry creation requires a usable contact method and normalizes defaults", () => {
  assert.throws(() => createEnquiryPayloadSchema.parse({ student_name: "Student" }))
  const value = createEnquiryPayloadSchema.parse({ student_name: " Student ", phone: " 9000 " })
  assert.equal(value.student_name, "Student")
  assert.equal(value.source, "other")
  assert.deepEqual(value.course_ids, [])
})

test("enquiry updates stay strict and reject converted status", () => {
  assert.throws(() => updateEnquiryPayloadSchema.parse({ status: "not-a-status" }))
  assert.throws(() => updateEnquiryPayloadSchema.parse({ status: "lost", unsupported: true }))
  assert.equal(updateEnquiryPayloadSchema.parse({ status: "lost", lost_reason: "Duplicate" }).status, "lost")
})

test("follow-up inputs enforce documented fields and strictness", () => {
  assert.throws(() => createFollowupPayloadSchema.parse({ member_id: uuid, interaction_type: "call", unknown: true }))
  assert.equal(createFollowupPayloadSchema.parse({ member_id: uuid, interaction_type: "call" }).status, "pending")
  assert.equal(updateFollowupPayloadSchema.parse({ status: "cancelled" }).status, "cancelled")
})

test("query keys isolate enquiry data by institute and request filters", () => {
  const first = enquiryQueryKeys.list(uuid, { limit: 20, offset: 0 })
  const second = enquiryQueryKeys.list("22222222-2222-4222-8222-222222222222", { limit: 20, offset: 0 })
  assert.notDeepEqual(first, second)
  assert.deepEqual(enquiryQueryKeys.followups(uuid, "33333333-3333-4333-8333-333333333333").slice(0, 2), ["institute", uuid])
})
