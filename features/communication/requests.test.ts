import assert from "node:assert/strict"
import test from "node:test"

import { http } from "@/lib/http"

import { previewCommunication } from "./requests.api"
import { communicationPreviewPayloadSchema } from "./requests.schema"
import {
  buildCommunicationPreviewPayload,
  canUseCustomComposition,
  deriveDefaultRequestType,
  isAuthoritativeTemplateVariable,
  sanitizeTemplateVariablesForPayload,
  validateCompositionState,
} from "./requests.utils"
import type { SafeTemplate } from "./templates.types"

const INSTITUTE_ID = "11111111-1111-4111-8111-111111111111"
const STUDENT_ID = "22222222-2222-4222-8222-222222222222"
const TEMPLATE_ID = "33333333-3333-4333-8333-333333333333"

const SAMPLE_TEMPLATE: SafeTemplate = {
  id: TEMPLATE_ID,
  ownership_model: "system",
  institute_id: null,
  template_key: "fees.reminder",
  event_type: null,
  category: "fees",
  channel: "sms",
  language: "en",
  name: "Fee reminder",
  subject: null,
  content: { body: "Hello {{student_name}}, fee due {{amount}}." },
  variable_schema: ["student_name", "amount"],
  mandatory_variables: ["student_name", "amount"],
  version_number: 1,
  status: "active",
  allow_customization: true,
  system_template_id: null,
  revision: 1,
  activated_at: null,
  archived_at: null,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
}

test("communicationPreviewPayloadSchema blocks custom SMS/WhatsApp, CRLF, and unsafe HTML", () => {
  assert.equal(
    communicationPreviewPayloadSchema.safeParse({
      request_type: "individual",
      category: "communication",
      channels: ["in_app", "email"],
      recipient_categories: ["student"],
      targets: [{ audience_type: "student", student_id: STUDENT_ID }],
      composition: {
        mode: "custom",
        title: "Notice",
        subject: "Important update",
        content: "Please check your portal.",
      },
    }).success,
    true
  )

  assert.equal(
    communicationPreviewPayloadSchema.safeParse({
      request_type: "individual",
      category: "communication",
      channels: ["sms"],
      recipient_categories: ["student"],
      targets: [{ audience_type: "student", student_id: STUDENT_ID }],
      composition: {
        mode: "custom",
        title: "Notice",
        content: "Hello",
      },
    }).success,
    false
  )

  assert.equal(
    communicationPreviewPayloadSchema.safeParse({
      request_type: "individual",
      category: "communication",
      channels: ["email"],
      recipient_categories: ["student"],
      targets: [{ audience_type: "student", student_id: STUDENT_ID }],
      composition: {
        mode: "custom",
        title: "Line\r\nInjection",
        content: "Hello",
      },
    }).success,
    false
  )

  assert.equal(
    communicationPreviewPayloadSchema.safeParse({
      request_type: "individual",
      category: "communication",
      channels: ["email"],
      recipient_categories: ["student"],
      targets: [{ audience_type: "student", student_id: STUDENT_ID }],
      composition: {
        mode: "custom",
        title: "Notice",
        content: "<script>alert(1)</script>",
      },
    }).success,
    false
  )
})

test("composition helpers handle request type, authoritative vars, and validation", () => {
  assert.equal(
    deriveDefaultRequestType(
      [
        {
          key: `student|||||${STUDENT_ID}|`,
          label: "Student A",
          target: { audience_type: "student", student_id: STUDENT_ID },
        },
      ],
      ["student"]
    ),
    "individual"
  )
  assert.equal(
    deriveDefaultRequestType(
      [
        {
          key: "all_students||||||",
          label: "All students",
          target: { audience_type: "all_students" },
        },
      ],
      ["student"]
    ),
    "bulk"
  )

  assert.equal(canUseCustomComposition(["in_app", "email"]), true)
  assert.equal(canUseCustomComposition(["in_app", "sms"]), false)
  assert.equal(canUseCustomComposition(["whatsapp"]), false)
  assert.equal(isAuthoritativeTemplateVariable("student_name"), true)
  assert.equal(isAuthoritativeTemplateVariable("amount"), false)

  assert.deepEqual(
    sanitizeTemplateVariablesForPayload(SAMPLE_TEMPLATE, {
      student_name: "Should be stripped",
      amount: " 1500 ",
      unknown: "ignored",
    }),
    { amount: "1500" }
  )

  const missingVar = validateCompositionState({
    requestType: "individual",
    category: "fees",
    audience: {
      targets: [
        {
          key: `student|||||${STUDENT_ID}|`,
          label: "Student A",
          target: { audience_type: "student", student_id: STUDENT_ID },
        },
      ],
      recipient_categories: ["student"],
      channels: ["sms"],
    },
    composition: {
      mode: "template",
      title: "",
      subject: "",
      content: "",
      selectedTemplate: SAMPLE_TEMPLATE,
      variables: {},
    },
  })
  assert.equal(missingVar.isValid, false)
  assert.ok(missingVar.errors.some((e) => e.includes("amount")))

  const payload = buildCommunicationPreviewPayload({
    requestType: "individual",
    category: "fees",
    audience: {
      targets: [
        {
          key: `student|||||${STUDENT_ID}|`,
          label: "Student A",
          target: { audience_type: "student", student_id: STUDENT_ID },
        },
      ],
      recipient_categories: ["student"],
      channels: ["sms"],
    },
    composition: {
      mode: "template",
      title: "",
      subject: "",
      content: "",
      selectedTemplate: SAMPLE_TEMPLATE,
      variables: { amount: "1500", student_name: "Override attempt" },
    },
  })
  assert.deepEqual(payload?.composition, {
    mode: "template",
    template_id: TEMPLATE_ID,
    template_key: "fees.reminder",
    language: "en",
    variables: { amount: "1500" },
  })
})

test("previewCommunication posts to /communication/preview and parses sms_estimate", async () => {
  const originalPost = http.post
  let capturedUrl = ""

  http.post = (async (url: string) => {
    capturedUrl = url
    return {
      data: {
        data: {
          request_type: "individual",
          category: "fees",
          channels: ["sms"],
          composition_mode: "template",
          recipient_count: 1,
          eligible_count: 1,
          channel_readiness: {
            sms: {
              provider: { available: false, simulated_available: true, reason: "SIMULATED_ONLY" },
              subscription_entitlement: { enabled: true, provider_ownership_model: "managed", unavailable_reason: null },
              sender: { available: true, simulated_available: true, reason: "READY" },
              template: { available: true, simulated_available: true, reason: "APPROVED" },
              sample_rendered: { body: "Hello Sample Student, fee due 1500." },
              sms_estimate: {
                encoding: "GSM-7",
                units: 35,
                segments: 1,
                singleSegmentLimit: 160,
                concatSegmentLimit: 153,
                hasExtendedGsmChars: false,
                warnings: [],
              },
            },
          },
          sample_recipients: [
            {
              recipient_type: "student",
              destination_masked: "******1234",
              eligibility_status: "eligible",
              eligibility_reason: null,
            },
          ],
          informational_only: true,
          external_delivery_enabled: false,
        },
      },
    }
  }) as typeof http.post

  try {
    const result = await previewCommunication(INSTITUTE_ID, {
      request_type: "individual",
      category: "fees",
      channels: ["sms"],
      recipient_categories: ["student"],
      targets: [{ audience_type: "student", student_id: STUDENT_ID }],
      composition: {
        mode: "template",
        template_id: TEMPLATE_ID,
        template_key: "fees.reminder",
        language: "en",
        variables: { amount: "1500" },
      },
    })
    assert.equal(
      capturedUrl,
      `/institutes/${INSTITUTE_ID}/communication/preview`
    )
    assert.equal(result.channel_readiness.sms?.sms_estimate?.segments, 1)
    assert.equal(result.external_delivery_enabled, false)

    await assert.rejects(() =>
      previewCommunication("bad-uuid", {
        request_type: "individual",
        category: "fees",
        channels: ["sms"],
        recipient_categories: ["student"],
        targets: [{ audience_type: "student", student_id: STUDENT_ID }],
        composition: {
          mode: "template",
          template_id: TEMPLATE_ID,
          language: "en",
          variables: {},
        },
      })
    )
  } finally {
    http.post = originalPost
  }
})
