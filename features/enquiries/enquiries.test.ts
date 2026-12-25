import assert from "node:assert/strict"
import test from "node:test"

import {
  createEnquiryPayloadSchema,
  createFollowupPayloadSchema,
  enquirySchema,
  updateEnquiryPayloadSchema,
  updateFollowupPayloadSchema,
  websiteAttributionSchema,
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

test("website enquiry attribution accepts only displayable persisted fields and handles older missing values", () => {
  assert.equal(websiteAttributionSchema.nullable().parse(null), null)
  const attribution = websiteAttributionSchema.parse({ hostname: "academy.studentconnect.com", landing_path: "/courses/math", referrer: null, utm_source: "newsletter", utm_medium: null, utm_campaign: null, utm_content: null, utm_term: null })
  assert.equal(attribution?.hostname, "academy.studentconnect.com")
  assert.throws(() => websiteAttributionSchema.parse({ landing_path: "x".repeat(1001) }))
  const enquiry = enquirySchema.parse({ id: uuid, institute_id: uuid, branch_id: null, student_id: null, enquiry_code: "ENQ-1", student_name: "Visitor", email: null, phone: null, guardian_name: null, guardian_phone: null, source: "website", source_details: {}, assigned_member_id: null, message: null, status: "new", lost_reason: null, converted_at: null, created_by: null, created_at: "2026-12-24T12:00:00.000Z", updated_at: "2026-12-24T12:00:00.000Z", course_ids: [], website_attribution: { hostname: "academy.studentconnect.com", landing_path: "/contact", referrer: null, utm_source: null, utm_medium: null, utm_campaign: null, utm_content: null, utm_term: null } })
  assert.equal(enquiry.website_attribution?.landing_path, "/contact")
})
