import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { HttpError, http } from "@/lib/http"

import { communicationQueryKeys } from "./keys"
import {
  getMemberNotificationPreferences,
  updateMemberNotificationPreferences,
} from "./preferences.api"
import {
  memberNotificationPreferencesSchema,
  updateMemberNotificationPreferencesPayloadSchema,
} from "./preferences.schema"

const INST_A = "11111111-1111-4111-8111-111111111111"
const INST_B = "22222222-2222-4222-8222-222222222222"

const SAMPLE_PREFERENCES = {
  version: 1 as const,
  updated_at: "2026-12-26T12:00:00.000Z",
  channels: {
    in_app: true,
    email: true,
    sms: false,
    whatsapp: false,
  },
  categories: {
    announcement: true,
    enquiry: true,
    student: true,
    fees: true,
    attendance: true,
    academic: true,
    exam: true,
    website: false,
    communication: true,
  },
}

describe("member notification preferences (COM-FE-04)", () => {
  it("scopes preference query keys by active institute", () => {
    const keyA = communicationQueryKeys.preferences(INST_A)
    const keyB = communicationQueryKeys.preferences(INST_B)
    assert.deepEqual(keyA, ["institute", INST_A, "communication", "preferences"])
    assert.notDeepEqual(keyA, keyB)
  })

  it("validates strict preference response including sparse/empty defaults and non-empty patch payloads", () => {
    assert.equal(
      memberNotificationPreferencesSchema.safeParse(SAMPLE_PREFERENCES).success,
      true
    )
    // Live backend returns empty objects until a member saves overrides
    // (eligibility treats omitted flags as enabled; only explicit `false` opts out).
    assert.equal(
      memberNotificationPreferencesSchema.safeParse({
        version: 1,
        updated_at: null,
        channels: {},
        categories: {},
      }).success,
      true
    )
    assert.equal(
      updateMemberNotificationPreferencesPayloadSchema.safeParse({}).success,
      false
    )
    assert.equal(
      updateMemberNotificationPreferencesPayloadSchema.safeParse({
        channels: {},
        categories: {},
      }).success,
      false
    )
    assert.equal(
      updateMemberNotificationPreferencesPayloadSchema.safeParse({
        channels: { email: false },
      }).success,
      true
    )
    // Reject unsupported keys such as quiet_hours or frequency.
    assert.equal(
      updateMemberNotificationPreferencesPayloadSchema.safeParse({
        quiet_hours: { enabled: true },
      }).success,
      false
    )
  })

  it("calls GET and PATCH /members/me/communication-preferences with institute context", async () => {
    const calls: Array<{
      method: string | undefined
      url: string | undefined
      data: unknown
      instituteId: string | undefined
    }> = []

    const originalAdapter = http.defaults.adapter
    http.defaults.adapter = async (config) => {
      calls.push({
        method: config.method,
        url: config.url,
        data:
          typeof config.data === "string"
            ? JSON.parse(config.data)
            : config.data,
        instituteId: config.instituteId,
      })

      return {
        data: { data: SAMPLE_PREFERENCES },
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      }
    }

    try {
      const current = await getMemberNotificationPreferences(INST_A)
      assert.equal(current.version, 1)
      assert.equal(current.channels.in_app, true)

      const updated = await updateMemberNotificationPreferences(INST_A, {
        categories: { website: false },
      })
      assert.equal(updated.categories.website, false)

      assert.deepEqual(
        calls.map((c) => [c.method, c.url, c.instituteId]),
        [
          ["get", `/institutes/${INST_A}/members/me/communication-preferences`, INST_A],
          ["patch", `/institutes/${INST_A}/members/me/communication-preferences`, INST_A],
        ]
      )
      assert.deepEqual(calls[1]?.data, { categories: { website: false } })
    } finally {
      http.defaults.adapter = originalAdapter
    }
  })

  it("rejects invalid institute IDs before transport", async () => {
    await assert.rejects(
      () => getMemberNotificationPreferences("invalid"),
      (error: unknown) =>
        error instanceof HttpError && error.code === "VALIDATION_ERROR"
    )
  })
})
