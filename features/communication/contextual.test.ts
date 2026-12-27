import assert from "node:assert/strict"
import { describe, it } from "node:test"

import {
  buildContextualComposerHref,
  parseContextualComposerParams,
  sanitizeReturnToPath,
} from "./contextual.utils"

const STUDENT_1 = "11111111-1111-4111-8111-111111111111"
const STUDENT_2 = "22222222-2222-4222-8222-222222222222"
const BATCH_ID = "33333333-3333-4333-8333-333333333333"
const ENQUIRY_ID = "44444444-4444-4444-8444-444444444444"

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
