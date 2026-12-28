import assert from "node:assert/strict"
import test from "node:test"

import { http } from "@/lib/http"

import {
  cancelCommunicationRequest,
  estimateCommunicationCost,
  getCommunicationRequest,
  listCommunicationRequests,
  previewCommunication,
  rescheduleCommunicationRequest,
  submitCommunicationRequest,
} from "./requests.api"
import {
  IDEMPOTENCY_KEY_PATTERN,
  communicationPreviewPayloadSchema,
} from "./requests.schema"
import {
  buildCommunicationPreviewPayload,
  calculateRemainingCreditsMicroPaise,
  canCancelRequest,
  canRescheduleRequest,
  canUseCustomComposition,
  deriveDefaultRequestType,
  extractDateAndTimeInTimezone,
  formatMicroPaiseInr,
  generateIdempotencyKey,
  getRequestStatusBadge,
  hasUnfundedCredits,
  isAmbiguousSubmissionError,
  isAuthoritativeTemplateVariable,
  sanitizeTemplateVariablesForPayload,
  validateCompositionState,
  zonedDateTimeToIso,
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

test("micro-paise INR formatting, idempotency keys, and ambiguity helpers", () => {
  assert.equal(formatMicroPaiseInr("0"), "₹0.00")
  assert.equal(formatMicroPaiseInr("100000000"), "₹1.00")
  assert.equal(formatMicroPaiseInr("1250000000"), "₹12.50")
  assert.equal(formatMicroPaiseInr("12345000"), "₹0.1234")
  assert.equal(formatMicroPaiseInr(null), null)
  assert.equal(formatMicroPaiseInr("invalid"), null)

  assert.equal(hasUnfundedCredits({ estimated_unfunded_micro_paise: "100" }), true)
  assert.equal(hasUnfundedCredits({ estimated_unfunded_micro_paise: "0" }), false)
  assert.equal(hasUnfundedCredits({ estimated_unfunded_micro_paise: null }), false)
  assert.equal(
    calculateRemainingCreditsMicroPaise("25000000000", "640000000"),
    "24360000000"
  )
  assert.equal(formatMicroPaiseInr("24360000000"), "₹243.60")
  assert.equal(calculateRemainingCreditsMicroPaise(null, "640000000"), null)

  const key = generateIdempotencyKey()
  assert.equal(IDEMPOTENCY_KEY_PATTERN.test(key), true)

  assert.equal(isAmbiguousSubmissionError({ code: "NETWORK_ERROR" }), true)
  assert.equal(isAmbiguousSubmissionError({ status: 504 }), true)
  assert.equal(isAmbiguousSubmissionError({ status: 422 }), false)
})

test("estimateCommunicationCost and submitCommunicationRequest call exact endpoints", async () => {
  const originalPost = http.post
  const calls: Array<{ url: string; body: unknown }> = []

  http.post = (async (url: string, body: unknown) => {
    calls.push({ url, body })
    if (url.endsWith("/cost-estimate")) {
      return {
        data: {
          data: {
            estimate_at: "2026-12-27T05:00:00.000Z",
            request_type: "bulk",
            channels: ["in_app", "email"],
            intended_recipient_count: 10,
            eligible_in_app_recipient_count: 10,
            excluded_recipient_count: 0,
            channel_estimates: {
              in_app: {
                intended_recipient_count: 10,
                eligible_recipient_count: 10,
                excluded_recipient_count: 0,
                estimated_logical_deliveries: 10,
                estimated_billable_units: 10,
                billable_unit: "in_app_notification",
                pricing_available: true,
                unit_price_micro_paise: "0",
                gross_estimated_cost_micro_paise: "0",
                provider_ownership_model: "studentconnect",
                configured_allowance_limit: null,
                remaining_allowance: null,
                allowance_balance_available: false,
                estimate_is_final: false,
              },
              email: {
                intended_recipient_count: 10,
                eligible_recipient_count: 8,
                excluded_recipient_count: 2,
                estimated_logical_deliveries: 8,
                estimated_billable_units: 8,
                billable_unit: "email_recipient",
                pricing_available: null,
                provider_ownership_model: "institute",
                external_billing_responsibility: "institute",
                configured_allowance_limit: null,
                remaining_allowance: null,
                allowance_balance_available: false,
                estimate_is_final: false,
              },
            },
            gross_estimated_cost_micro_paise: null,
            estimated_cost_after_allowance_micro_paise: null,
            available_prepaid_credit_micro_paise: "500000000",
            estimated_credit_covered_micro_paise: null,
            estimated_unfunded_micro_paise: null,
            currency: "INR",
            estimate_is_final: false,
            actual_allowance_remaining_available: true,
            prepaid_credit_balance_available: true,
            limitations: ["Estimate is not a guaranteed final charge."],
            external_delivery_enabled: false,
          },
        },
      }
    }
    return {
      data: {
        data: {
          already_exists: false,
          request_id: TEMPLATE_ID,
          status: "queued",
          recipient_count: 10,
          external_simulation_only: false,
          external_delivery_enabled: false,
        },
      },
    }
  }) as typeof http.post

  try {
    const estimate = await estimateCommunicationCost(INSTITUTE_ID, {
      request_type: "bulk",
      category: "announcement",
      channels: ["in_app", "email"],
      recipient_categories: ["student"],
      targets: [{ audience_type: "all_students" }],
      composition: {
        mode: "custom",
        title: "Exam update",
        subject: "Schedule released",
        content: "Check the timetable.",
      },
    })
    assert.equal(estimate.channel_estimates.email?.pricing_available, null)
    assert.equal(estimate.gross_estimated_cost_micro_paise, null)

    const submission = await submitCommunicationRequest(INSTITUTE_ID, {
      request_type: "bulk",
      category: "announcement",
      channels: ["in_app", "email"],
      recipient_categories: ["student"],
      targets: [{ audience_type: "all_students" }],
      composition: {
        mode: "custom",
        title: "Exam update",
        subject: "Schedule released",
        content: "Check the timetable.",
      },
      idempotency_key: "comm-req-test-123",
      simulate_external: false,
      allow_partial_channels: true,
    })
    assert.equal(submission.status, "queued")
    assert.equal(submission.recipient_count, 10)
    assert.equal(
      calls[0]?.url,
      `/institutes/${INSTITUTE_ID}/communication/cost-estimate`
    )
    assert.equal(
      calls[1]?.url,
      `/institutes/${INSTITUTE_ID}/communication/requests`
    )
  } finally {
    http.post = originalPost
  }
})

test("timezone conversion, lifecycle guards, and status badges", () => {
  const iso = zonedDateTimeToIso("2027-01-10", "14:30", "Asia/Kolkata")
  assert.equal(iso, "2027-01-10T09:00:00.000Z")
  assert.deepEqual(extractDateAndTimeInTimezone(iso, "Asia/Kolkata"), {
    date: "2027-01-10",
    time: "14:30",
  })
  assert.equal(zonedDateTimeToIso("invalid", "14:30", "Asia/Kolkata"), null)

  assert.equal(canRescheduleRequest({ status: "scheduled" }), true)
  assert.equal(
    canRescheduleRequest({ status: "scheduled", announcement_id: TEMPLATE_ID }),
    false
  )
  assert.equal(canRescheduleRequest({ status: "queued" }), false)
  assert.equal(canCancelRequest({ status: "queued" }), true)
  assert.equal(canCancelRequest({ status: "completed" }), false)
  assert.equal(getRequestStatusBadge("partially_completed").label, "Partial")
})

test("list, get, reschedule, and cancel request endpoints use exact paths", async () => {
  const originalGet = http.get
  const originalPost = http.post
  const visited: string[] = []

  const sampleRecord = {
    id: TEMPLATE_ID,
    institute_id: INSTITUTE_ID,
    announcement_id: null,
    request_type: "bulk",
    category: "fees",
    composition_mode: "custom",
    status: "scheduled",
    scheduled_at: "2027-01-10T09:00:00.000Z",
    schedule_revision: 1,
    title: "Fee reminder",
    channels: ["in_app"],
    created_at: "2026-12-27T05:00:00.000Z",
    updated_at: "2026-12-27T05:00:00.000Z",
  }

  http.get = (async (url: string) => {
    visited.push(`GET ${url}`)
    if (url.endsWith("/requests")) {
      return {
        data: {
          data: {
            requests: [sampleRecord],
            total: 1,
            limit: 20,
            offset: 0,
          },
        },
      }
    }
    return { data: { data: sampleRecord } }
  }) as typeof http.get

  http.post = (async (url: string) => {
    visited.push(`POST ${url}`)
    return { data: { data: { ok: true } } }
  }) as typeof http.post

  try {
    const list = await listCommunicationRequests(INSTITUTE_ID, {
      status: "scheduled",
      limit: 20,
      offset: 0,
    })
    assert.equal(list.total, 1)
    assert.equal(list.requests[0]?.status, "scheduled")

    const detail = await getCommunicationRequest(INSTITUTE_ID, TEMPLATE_ID)
    assert.equal(detail.id, TEMPLATE_ID)

    await rescheduleCommunicationRequest(INSTITUTE_ID, TEMPLATE_ID, {
      scheduled_at: "2027-01-11T09:00:00.000Z",
      expected_schedule_revision: 1,
    })
    await cancelCommunicationRequest(INSTITUTE_ID, TEMPLATE_ID, {
      reason: "Postponed",
    })

    assert.deepEqual(visited, [
      `GET /institutes/${INSTITUTE_ID}/communication/requests`,
      `GET /institutes/${INSTITUTE_ID}/communication/requests/${TEMPLATE_ID}`,
      `POST /institutes/${INSTITUTE_ID}/communication/requests/${TEMPLATE_ID}/reschedule`,
      `POST /institutes/${INSTITUTE_ID}/communication/requests/${TEMPLATE_ID}/cancel`,
    ])

    await assert.rejects(() =>
      getCommunicationRequest(INSTITUTE_ID, "not-a-uuid")
    )
  } finally {
    http.get = originalGet
    http.post = originalPost
  }
})

test("contextual source_reference contract readiness for COM-FE-27", () => {
  // Contextual template request may omit explicit template_id/template_key.
  const contextualPayload = communicationPreviewPayloadSchema.safeParse({
    request_type: "individual",
    category: "fees",
    channels: ["in_app"],
    recipient_categories: ["student"],
    targets: [{ audience_type: "student", student_id: STUDENT_ID }],
    source_reference: {
      resource_type: "fee_installment",
      resource_id: TEMPLATE_ID,
    },
    composition: {
      mode: "template",
      variables: {},
    },
  })
  assert.equal(contextualPayload.success, true)

  // Non-contextual template request still strictly requires template_id or template_key.
  const nonContextualMissingTemplate = communicationPreviewPayloadSchema.safeParse({
    request_type: "individual",
    category: "fees",
    channels: ["in_app"],
    recipient_categories: ["student"],
    targets: [{ audience_type: "student", student_id: STUDENT_ID }],
    composition: {
      mode: "template",
      variables: {},
    },
  })
  assert.equal(nonContextualMissingTemplate.success, false)

  // Reject unsupported contextual resource_type.
  const invalidContext = communicationPreviewPayloadSchema.safeParse({
    request_type: "individual",
    category: "fees",
    channels: ["in_app"],
    recipient_categories: ["student"],
    targets: [{ audience_type: "student", student_id: STUDENT_ID }],
    source_reference: {
      resource_type: "unknown_resource",
      resource_id: TEMPLATE_ID,
    },
    composition: { mode: "template", variables: {} },
  })
  assert.equal(invalidContext.success, false)

  // Builder forwards source_reference cleanly.
  const built = buildCommunicationPreviewPayload({
    requestType: "individual",
    category: "fees",
    audience: {
      targets: [
        {
          key: `student:${STUDENT_ID}`,
          label: "Student",
          target: { audience_type: "student", student_id: STUDENT_ID },
        },
      ],
      recipient_categories: ["student"],
      channels: ["in_app"],
    },
    composition: {
      mode: "template",
      title: "",
      subject: "",
      content: "",
      selectedTemplate: null,
      variables: {},
    },
    sourceReference: {
      resource_type: "fee_installment",
      resource_id: TEMPLATE_ID,
    },
  })
  assert.deepEqual(built?.source_reference, {
    resource_type: "fee_installment",
    resource_id: TEMPLATE_ID,
  })
})
