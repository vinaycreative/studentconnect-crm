import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { eligibleWebsiteAchievementsResponseSchema, websiteTestimonialPayloadSchema, websiteTestimonialsResponseSchema } from "./marketing-schema"

const id = "11111111-1111-4111-8111-111111111111"

describe("WEB-CRM-05 marketing API contracts", () => {
  it("accepts only the backend-safe eligible achievement projection", () => {
    const response = { data: { limit: 50, offset: 0, achievements: [{ id, source_type: "internal", category: "exam_rank", status: "approved", verified_at: "2026-01-01T00:00:00Z", approved_at: "2026-01-02T00:00:00Z", title: "Top rank", consented_fields: ["name", "exam", "rank"] }] } }
    assert.equal(eligibleWebsiteAchievementsResponseSchema.safeParse(response).success, true)
    const leaked = eligibleWebsiteAchievementsResponseSchema.parse({ ...response, data: { ...response.data, achievements: [{ ...response.data.achievements[0], student_id: id }] } })
    assert.equal("student_id" in leaked.data.achievements[0], false)
    assert.equal(eligibleWebsiteAchievementsResponseSchema.safeParse({ data: { ...response.data, achievements: [{ ...response.data.achievements[0], source_type: "unknown" }] } }).success, false)
  })

  it("validates testimonial payloads and refuses HTML, invalid ratings, or server consent metadata", () => {
    const payload = { author_name: "A Student", author_type: "student", text: "Supportive teaching helped me.", course_or_designation: null, rating: 5, photo_asset_id: null, display_order: 0 }
    assert.equal(websiteTestimonialPayloadSchema.safeParse(payload).success, true)
    assert.equal(websiteTestimonialPayloadSchema.safeParse({ ...payload, text: "<script>alert(1)</script>" }).success, false)
    assert.equal(websiteTestimonialPayloadSchema.safeParse({ ...payload, rating: 6 }).success, false)
    assert.equal(websiteTestimonialPayloadSchema.safeParse({ ...payload, consent_confirmed_at: "2026-01-01T00:00:00Z" }).success, false)
    assert.equal(websiteTestimonialPayloadSchema.safeParse({ ...payload, photo_asset_id: "https://example.test/photo.jpg" }).success, false)
  })

  it("parses consent metadata from the server response", () => {
    const response = { data: { revision: 2, testimonials: [{ id, author_name: "A Parent", author_type: "parent", text: "Great support.", course_or_designation: null, rating: null, photo_asset_id: null, is_visible: false, display_order: 0, consent_confirmed_at: null, consent_confirmed_by: null, consent_withdrawn_at: null, consent_withdrawn_by: null, consent_withdrawal_reason: null }] } }
    assert.equal(websiteTestimonialsResponseSchema.safeParse(response).success, true)
    assert.equal(websiteTestimonialsResponseSchema.safeParse({ ...response, data: { ...response.data, revision: 0 } }).success, false)
  })
})
