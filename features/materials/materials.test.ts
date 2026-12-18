import assert from "node:assert/strict"
import { describe, it } from "node:test"

import {
  createMaterialPayloadSchema,
  setMaterialTargetsPayloadSchema,
  updateMaterialPayloadSchema,
// @ts-expect-error Node's built-in TypeScript runner resolves source files by explicit extension.
} from "./schema.ts"

const subjectId = "11111111-1111-4111-8111-111111111111"
const fileId = "22222222-2222-4222-8222-222222222222"
const courseId = "33333333-3333-4333-8333-333333333333"

describe("academic material request contracts", () => {
  it("accepts a supported external resource", () => {
    const result = createMaterialPayloadSchema.safeParse({
      title: "Lecture recording",
      resource_type: "video_link",
      external_url: "https://media.example.org/lecture/1",
      subject_id: subjectId,
    })
    assert.equal(result.success, true)
  })

  it("requires exactly one source and pairs it with its resource type", () => {
    assert.equal(createMaterialPayloadSchema.safeParse({ title: "Notes", resource_type: "document", file_id: fileId }).success, true)
    assert.equal(createMaterialPayloadSchema.safeParse({ title: "Notes", resource_type: "document", external_url: "https://example.org/notes" }).success, false)
    assert.equal(createMaterialPayloadSchema.safeParse({ title: "Notes", resource_type: "external_link", file_id: fileId, external_url: "https://example.org/notes" }).success, false)
  })

  it("rejects non-public or insecure link sources", () => {
    for (const external_url of ["http://example.org", "https://localhost/resource", "https://127.0.0.1/resource", "https://[::1]/resource", "https://user:pass@example.org/resource"]) {
      assert.equal(createMaterialPayloadSchema.safeParse({ title: "Link", resource_type: "external_link", external_url }).success, false, external_url)
    }
  })

  it("accepts only non-empty draft patches", () => {
    assert.equal(updateMaterialPayloadSchema.safeParse({ title: "Updated notes" }).success, true)
    assert.equal(updateMaterialPayloadSchema.safeParse({}).success, false)
    assert.equal(updateMaterialPayloadSchema.safeParse({ status: "published" }).success, false)
  })

  it("accepts course and batch target unions, up to the API limit", () => {
    assert.equal(setMaterialTargetsPayloadSchema.safeParse({ targets: [{ course_id: courseId }] }).success, true)
    assert.equal(setMaterialTargetsPayloadSchema.safeParse({ targets: [{ course_id: courseId, batch_id: fileId }] }).success, false)
    assert.equal(setMaterialTargetsPayloadSchema.safeParse({ targets: Array.from({ length: 101 }, () => ({ course_id: courseId })) }).success, false)
  })
})
