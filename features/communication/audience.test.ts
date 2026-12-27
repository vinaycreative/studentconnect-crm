import assert from "node:assert/strict"
import test from "node:test"

import { http } from "@/lib/http"

import { previewAudience } from "./audience.api"
import {
  audiencePreviewPayloadSchema,
  audienceTargetSchema,
} from "./audience.schema"
import {
  canonicalAudienceTargetKey,
  deduplicateSelectedTargets,
  formatAudienceExclusionReason,
  isAudiencePreviewCompatible,
  isInstituteWideAudienceTarget,
} from "./audience.utils"

const INSTITUTE_ID = "11111111-1111-4111-8111-111111111111"
const BRANCH_ID = "22222222-2222-4222-8222-222222222222"
const STUDENT_ID = "33333333-3333-4333-8333-333333333333"
const ENQUIRY_ID = "44444444-4444-4444-8444-444444444444"

test("audienceTargetSchema enforces exact single-reference rules", () => {
  assert.equal(
    audienceTargetSchema.safeParse({ audience_type: "all_students" }).success,
    true
  )
  assert.equal(
    audienceTargetSchema.safeParse({
      audience_type: "all_students",
      branch_id: BRANCH_ID,
    }).success,
    false
  )
  assert.equal(
    audienceTargetSchema.safeParse({
      audience_type: "branch_students",
      branch_id: BRANCH_ID,
    }).success,
    true
  )
  assert.equal(
    audienceTargetSchema.safeParse({
      audience_type: "branch_students",
    }).success,
    false
  )
  assert.equal(
    audienceTargetSchema.safeParse({
      audience_type: "student",
      student_id: STUDENT_ID,
      branch_id: BRANCH_ID,
    }).success,
    false
  )
  assert.equal(
    audienceTargetSchema.safeParse({
      audience_type: "enquiry",
      enquiry_id: ENQUIRY_ID,
    }).success,
    true
  )
})

test("audiencePreviewPayloadSchema rejects duplicate channels and enquiry category", () => {
  assert.equal(
    audiencePreviewPayloadSchema.safeParse({
      targets: [{ audience_type: "student", student_id: STUDENT_ID }],
      recipient_categories: ["student"],
      channels: ["in_app", "email"],
    }).success,
    true
  )
  assert.equal(
    audiencePreviewPayloadSchema.safeParse({
      targets: [{ audience_type: "student", student_id: STUDENT_ID }],
      recipient_categories: ["student"],
      channels: ["email", "email"],
    }).success,
    false
  )
  assert.equal(
    audiencePreviewPayloadSchema.safeParse({
      targets: [{ audience_type: "enquiry", enquiry_id: ENQUIRY_ID }],
      recipient_categories: ["enquiry"],
      channels: ["email"],
    }).success,
    false
  )
})

test("audience utilities deduplicate canonical keys and check preview compatibility", () => {
  const keyA = canonicalAudienceTargetKey({
    audience_type: "student",
    student_id: STUDENT_ID,
  })
  const keyB = canonicalAudienceTargetKey({
    audience_type: "student",
    student_id: STUDENT_ID,
    branch_id: null,
  })
  assert.equal(keyA, keyB)

  const deduped = deduplicateSelectedTargets([
    {
      key: keyA,
      label: "Student A",
      target: { audience_type: "student", student_id: STUDENT_ID },
    },
    {
      key: keyB,
      label: "Student A duplicate",
      target: { audience_type: "student", student_id: STUDENT_ID },
    },
  ])
  assert.equal(deduped.length, 1)
  assert.equal(isInstituteWideAudienceTarget("all_enquiries"), true)
  assert.equal(isInstituteWideAudienceTarget("branch_students"), false)

  assert.equal(
    isAudiencePreviewCompatible(
      [{ audience_type: "branch_students", branch_id: BRANCH_ID }],
      ["student", "guardian"]
    ),
    true
  )
  assert.equal(
    isAudiencePreviewCompatible(
      [{ audience_type: "enquiry", enquiry_id: ENQUIRY_ID }],
      ["enquiry"]
    ),
    false
  )
  assert.equal(
    isAudiencePreviewCompatible(
      [{ audience_type: "all_students" }],
      ["enquiry"]
    ),
    false
  )
  assert.equal(
    formatAudienceExclusionReason("CONSENT_MISSING"),
    "Required consent not recorded"
  )
  assert.equal(
    formatAudienceExclusionReason("CUSTOM_NEW_CODE"),
    "custom new code"
  )
})

test("previewAudience posts to audience-preview endpoint and parses envelope", async () => {
  const originalPost = http.post
  let capturedUrl = ""
  let capturedBody: unknown = null

  http.post = (async (url: string, body: unknown) => {
    capturedUrl = url
    capturedBody = body
    return {
      data: {
        data: {
          semantics: "union",
          recipient_count: 5,
          student_count: 3,
          member_count: 0,
          guardian_count: 2,
          eligible_count: 4,
          eligible_in_app_count: 3,
          suppressed_count: 1,
          invalid_count: 0,
          channel_summary: {
            in_app: { eligible: 3, deferred: 0, suppressed: 0, invalid: 0 },
            email: { eligible: 1, deferred: 0, suppressed: 1, invalid: 0 },
          },
          exclusion_reasons: { CONSENT_MISSING: 1 },
          informational_only: true,
        },
      },
    }
  }) as typeof http.post

  try {
    const result = await previewAudience(INSTITUTE_ID, {
      targets: [{ audience_type: "branch_students", branch_id: BRANCH_ID }],
      recipient_categories: ["student", "guardian"],
      channels: ["in_app", "email"],
    })
    assert.equal(
      capturedUrl,
      `/institutes/${INSTITUTE_ID}/communication/audience-preview`
    )
    assert.deepEqual(capturedBody, {
      targets: [{ audience_type: "branch_students", branch_id: BRANCH_ID }],
      recipient_categories: ["student", "guardian"],
      channels: ["in_app", "email"],
    })
    assert.equal(result.recipient_count, 5)
    assert.equal(result.eligible_count, 4)
    assert.equal(result.exclusion_reasons.CONSENT_MISSING, 1)
    assert.equal(result.informational_only, true)

    await assert.rejects(() =>
      previewAudience("not-a-uuid", {
        targets: [{ audience_type: "all_students" }],
        recipient_categories: ["student"],
        channels: ["in_app"],
      })
    )
  } finally {
    http.post = originalPost
  }
})
