import assert from "node:assert/strict"
import test from "node:test"

import { studentQueryKeys } from "./keys"
import {
  createStudentPayloadSchema,
  importPayloadSchema,
  updateStudentPayloadSchema,
} from "./schema"

const instituteId = "11111111-1111-4111-8111-111111111111"

test("student creation accepts the documented minimum and defaults", () => {
  const student = createStudentPayloadSchema.parse({ first_name: " Aarav " })

  assert.equal(student.first_name, "Aarav")
  assert.deepEqual(student.guardian_details, undefined)
  assert.deepEqual(student.education_details, undefined)
})

test("student payloads enforce guardian limits and primary selection", () => {
  assert.throws(() =>
    createStudentPayloadSchema.parse({
      first_name: "Aarav",
      guardian_details: [
        { name: "One", relationship: "Father", is_primary: true },
        { name: "Two", relationship: "Mother", is_primary: true },
      ],
    })
  )

  assert.throws(() =>
    updateStudentPayloadSchema.parse({
      guardian_details: Array.from({ length: 11 }, (_, index) => ({
        name: `Guardian ${index}`,
        relationship: "Parent",
      })),
    })
  )
})

test("student import enforces the synchronous JSON row contract", () => {
  assert.throws(() => importPayloadSchema.parse({ rows: [] }))
  assert.throws(() =>
    importPayloadSchema.parse({
      rows: Array.from({ length: 1001 }, () => ({ first_name: "Aarav" })),
    })
  )
  assert.deepEqual(importPayloadSchema.parse({ rows: [{ first_name: "Aarav" }] }).rows, [{ first_name: "Aarav" }])
})

test("student query keys are institute-scoped and include server filters", () => {
  const first = studentQueryKeys.list(instituteId, {
    search: "Aarav",
    status: "active",
    limit: 20,
    offset: 40,
  })
  const second = studentQueryKeys.list("22222222-2222-4222-8222-222222222222", {
    search: "Aarav",
    status: "active",
    limit: 20,
    offset: 40,
  })

  assert.notDeepEqual(first, second)
  assert.deepEqual(first.slice(0, 2), ["institute", instituteId])
})
