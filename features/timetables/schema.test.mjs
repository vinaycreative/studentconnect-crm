import assert from "node:assert/strict"
import { describe, it } from "node:test"

import {
  holidayListParamsSchema,
  holidayMutationPayloadSchema,
  holidayUpdatePayloadSchema,
  lectureListParamsSchema,
  timetableCreatePayloadSchema,
  timetableUpdatePayloadSchema,
} from "./schema.ts"

const batchId = "11111111-1111-4111-8111-111111111111"
const professorId = "22222222-2222-4222-8222-222222222222"

describe("timetable API contracts", () => {
  it("accepts a valid recurring timetable payload", () => {
    const payload = {
      batch_id: batchId,
      professor_id: professorId,
      day_of_week: 1,
      start_time: "09:00",
      end_time: "10:30",
      effective_from: "2026-12-21",
    }

    assert.deepEqual(timetableCreatePayloadSchema.parse(payload), payload)
  })

  it("rejects invalid dates, reversed times, and undocumented fields", () => {
    const base = {
      batch_id: batchId,
      professor_id: professorId,
      day_of_week: 1,
      start_time: "09:00",
      end_time: "10:30",
      effective_from: "2026-12-21",
    }

    assert.equal(timetableCreatePayloadSchema.safeParse({ ...base, effective_from: "2026-02-30" }).success, false)
    assert.equal(timetableCreatePayloadSchema.safeParse({ ...base, start_time: "10:30", end_time: "09:00" }).success, false)
    assert.equal(timetableCreatePayloadSchema.safeParse({ ...base, timezone: "UTC" }).success, false)
  })

  it("requires a non-empty update and validates partial time ranges", () => {
    assert.equal(timetableUpdatePayloadSchema.safeParse({}).success, false)
    assert.equal(timetableUpdatePayloadSchema.safeParse({ end_time: "08:00", start_time: "09:00" }).success, false)
    assert.equal(timetableUpdatePayloadSchema.safeParse({ start_time: "09:00" }).success, true)
  })

  it("validates inclusive holiday and lecture date windows", () => {
    assert.equal(holidayListParamsSchema.safeParse({ from_date: "2026-12-22", to_date: "2026-12-21" }).success, false)
    assert.equal(holidayListParamsSchema.safeParse({ branch_id: batchId, from_date: "2026-12-21", to_date: "2026-12-21" }).success, true)
    assert.equal(lectureListParamsSchema.safeParse({ starts_after: "2026-12-22T00:00:00Z", starts_before: "2026-12-21T00:00:00Z" }).success, false)
  })

  it("validates holiday create and partial update payloads without rejecting overlaps", () => {
    const payload = {
      name: " Winter break ",
      description: " Institute closed ",
      branch_id: null,
      start_date: "2026-12-21",
      end_date: "2026-12-23",
    }
    assert.deepEqual(holidayMutationPayloadSchema.parse(payload), { ...payload, name: "Winter break", description: "Institute closed" })
    assert.equal(holidayMutationPayloadSchema.safeParse({ ...payload, start_date: "2026-12-24", end_date: "2026-12-23" }).success, false)
    assert.deepEqual(holidayUpdatePayloadSchema.parse({ name: "Winter break" }), { name: "Winter break" })
    assert.equal(holidayUpdatePayloadSchema.safeParse({}).success, false)
  })
})
