import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { HttpError } from "@/lib/http"

import {
  CONTEXTUAL_RESOURCE_METADATA,
  buildContextualComposerHref,
  formatContextualVariableLabel,
  formatContextualVariableValue,
  parseContextualComposerParams,
  sanitizeReturnToPath,
} from "./contextual.utils"
import { classifyCommunicationError, getCommunicationErrorMessage } from "./errors"
import { CONTEXTUAL_RESOURCE_TYPES } from "./requests.schema"
import {
  buildCommunicationPreviewPayload,
  validateCompositionState,
} from "./requests.utils"

const STUDENT_1 = "11111111-1111-4111-8111-111111111111"
const STUDENT_2 = "22222222-2222-4222-8222-222222222222"
const BATCH_ID = "33333333-3333-4333-8333-333333333333"
const ENQUIRY_ID = "44444444-4444-4444-8444-444444444444"
const INSTALLMENT_ID = "55555555-5555-4555-8555-555555555555"

describe("contextual communication bridge (COM-FE-21)", () => {
  it("builds privacy-safe URLs containing only UUIDs, enums, and relative return paths", () => {
    const href = buildContextualComposerHref({
      targets: [
        { type: "student", id: STUDENT_1 },
        { type: "student", id: STUDENT_2 },
      ],
      recipientCategories: ["student", "guardian"],
      category: "fees",
      returnTo: `/fees/collect/${STUDENT_1}`,
      sourceLabel: "Fee details",
    })
    assert.ok(href.startsWith("/communication/messages?"))
    assert.ok(href.includes("compose=1"))
    assert.ok(href.includes("recipient=student%2Cguardian"))
    assert.ok(href.includes("category=fees"))
    assert.ok(!href.includes("http"))
  })

  it("parses valid individual, guardian, batch, and enquiry contexts accurately", () => {
    const studentParams = new URLSearchParams(
      `compose=1&audience=student:${STUDENT_1}&recipient=guardian&category=student&returnTo=/students/${STUDENT_1}&source=Student+profile`
    )
    const parsedStudent = parseContextualComposerParams(studentParams)
    assert.ok(parsedStudent)
    assert.equal(parsedStudent.initialAudience.targets.length, 1)
    assert.deepEqual(parsedStudent.initialAudience.recipient_categories, ["guardian"])
    assert.equal(parsedStudent.initialCategory, "student")
    assert.equal(parsedStudent.returnTo, `/students/${STUDENT_1}`)
    assert.equal(parsedStudent.sourceLabel, "Student profile")

    const batchParams = new URLSearchParams(
      `compose=1&audience=batch:${BATCH_ID}&recipient=student&category=academic`
    )
    const parsedBatch = parseContextualComposerParams(batchParams)
    assert.equal(parsedBatch?.initialAudience.targets[0]?.target.audience_type, "batch")

    const enquiryParams = new URLSearchParams(
      `compose=1&audience=enquiry:${ENQUIRY_ID}&recipient=enquiry&category=enquiry`
    )
    const parsedEnquiry = parseContextualComposerParams(enquiryParams)
    assert.equal(parsedEnquiry?.initialAudience.targets[0]?.target.audience_type, "enquiry")
  })

  it("rejects invalid UUIDs, unsupported enums, and unsafe open-redirect paths", () => {
    assert.equal(sanitizeReturnToPath("https://evil.example"), null)
    assert.equal(sanitizeReturnToPath("//evil.example"), null)
    assert.equal(sanitizeReturnToPath("/students/123"), "/students/123")

    const bad = parseContextualComposerParams(
      new URLSearchParams(
        "compose=1&audience=student:not-a-uuid,unknown:123&recipient=invalid&category=fake&returnTo=https://evil.com"
      )
    )
    assert.ok(bad)
    assert.equal(bad.initialAudience.targets.length, 0)
    assert.deepEqual(bad.initialAudience.recipient_categories, ["student"])
    assert.equal(bad.initialCategory, undefined)
    assert.equal(bad.returnTo, null)
    assert.equal(parseContextualComposerParams(new URLSearchParams("")), null)
  })
})

describe("contextual communication contracts (COM-FE-27)", () => {
  it("defines exact backend-aligned metadata for all 10 COM-BE-35 resource types", () => {
    assert.equal(CONTEXTUAL_RESOURCE_TYPES.length, 10)
    for (const type of CONTEXTUAL_RESOURCE_TYPES) {
      const meta = CONTEXTUAL_RESOURCE_METADATA[type]
      assert.ok(meta, `missing metadata for ${type}`)
      assert.ok(meta.domainPermissions.length > 0)
    }
    assert.equal(CONTEXTUAL_RESOURCE_METADATA.batch.category, "student")
    assert.equal(CONTEXTUAL_RESOURCE_METADATA.enquiry.allowsInApp, false)
    assert.equal(CONTEXTUAL_RESOURCE_METADATA.enquiry.defaultTemplateKey, "enquiry.follow_up_due")
    assert.equal(CONTEXTUAL_RESOURCE_METADATA.fee_installment.defaultTemplateKey, "fees.installment_reminder_due")
    assert.equal(CONTEXTUAL_RESOURCE_METADATA.attendance_absence.defaultTemplateKey, "attendance.absence_finalized")
    assert.equal(CONTEXTUAL_RESOURCE_METADATA.lecture.defaultTemplateKey, "academic.lecture_rescheduled")
    assert.equal(CONTEXTUAL_RESOURCE_METADATA.holiday.defaultTemplateKey, "academic.holiday_changed")
    assert.equal(CONTEXTUAL_RESOURCE_METADATA.assignment.defaultTemplateKey, "academic.assignment_deadline_changed")
    assert.equal(CONTEXTUAL_RESOURCE_METADATA.examination.defaultTemplateKey, "exam.approaching")
    assert.equal(CONTEXTUAL_RESOURCE_METADATA.published_result.defaultTemplateKey, "exam.results_published")
    assert.equal(CONTEXTUAL_RESOURCE_METADATA.student.defaultTemplateKey, null)
    assert.equal(CONTEXTUAL_RESOURCE_METADATA.batch.defaultTemplateKey, null)
  })

  it("allows empty targets and omitted template id for mapped contextual system templates", () => {
    const sourceReference = {
      resource_type: "fee_installment" as const,
      resource_id: INSTALLMENT_ID,
    }
    const validation = validateCompositionState({
      requestType: "individual",
      category: "fees",
      audience: {
        targets: [],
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
      sourceReference,
    })
    assert.equal(validation.isValid, true)

    const payload = buildCommunicationPreviewPayload({
      requestType: "individual",
      category: "fees",
      audience: {
        targets: [],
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
      sourceReference,
    })
    assert.ok(payload)
    assert.deepEqual(payload.targets, [])
    assert.deepEqual(payload.source_reference, sourceReference)
    assert.equal(payload.composition.mode, "template")
  })

  it("blocks in_app for enquiry context and preserves non-contextual requirements", () => {
    const enquiryInvalid = validateCompositionState({
      requestType: "individual",
      category: "enquiry",
      audience: {
        targets: [],
        recipient_categories: ["enquiry"],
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
      sourceReference: { resource_type: "enquiry", resource_id: ENQUIRY_ID },
    })
    assert.equal(enquiryInvalid.isValid, false)
    assert.ok(enquiryInvalid.errors.some((e) => e.includes("In-app")))

    const nonContextualInvalid = validateCompositionState({
      requestType: "individual",
      category: "student",
      audience: {
        targets: [],
        recipient_categories: ["student"],
        channels: ["in_app"],
      },
      composition: {
        mode: "custom",
        title: "Hello",
        subject: "",
        content: "World",
        selectedTemplate: null,
        variables: {},
      },
    })
    assert.equal(nonContextualInvalid.isValid, false)
    assert.ok(nonContextualInvalid.errors.some((e) => e.includes("audience target")))
  })

  it("parses context_type and context_id deep links using backend category defaults", () => {
    const parsed = parseContextualComposerParams(
      new URLSearchParams(
        `compose=1&context_type=batch&context_id=${BATCH_ID}&category=academic`
      )
    )
    assert.ok(parsed)
    assert.deepEqual(parsed.initialSourceReference, {
      resource_type: "batch",
      resource_id: BATCH_ID,
    })
    assert.equal(parsed.initialCategory, "student")
  })

  it("classifies COM-BE-35 contextual errors and formats authoritative variables", () => {
    assert.equal(
      classifyCommunicationError(
        new HttpError("denied", { status: 403, code: "CONTEXT_PERMISSION_DENIED" })
      ),
      "permission_denied"
    )
    assert.equal(
      classifyCommunicationError(
        new HttpError("settled", { status: 409, code: "FEE_INSTALLMENT_SETTLED" })
      ),
      "conflict"
    )
    assert.ok(
      getCommunicationErrorMessage(
        new HttpError("settled", { status: 409, code: "FEE_INSTALLMENT_SETTLED" })
      ).includes("already settled")
    )
    assert.equal(formatContextualVariableLabel("outstanding_amount"), "Outstanding amount")
    assert.equal(formatContextualVariableValue("outstanding_amount", 5000), "₹5,000.00")
  })
})
