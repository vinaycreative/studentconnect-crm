import assert from "node:assert/strict"
import test from "node:test"

import { http } from "@/lib/http"

import {
  getCommunicationEvents,
  getCommunicationReminders,
  patchCommunicationEvents,
  putCommunicationReminders,
} from "./automations.api"
import {
  CONFIGURABLE_EVENTS_CATALOG,
  DEFAULT_REMINDER_POLICIES,
  REMINDER_DEFINITIONS,
  formatOffsetSummary,
  getAllowedRecipientsForCategory,
  parseIntegerOffsetList,
  validateAutomationTargetPolicy,
} from "./automations.utils"

const INSTITUTE_ID = "11111111-1111-4111-8111-111111111111"

test("automation catalog, allowlists, guardian rule, and offset parsing", () => {
  assert.equal(CONFIGURABLE_EVENTS_CATALOG.length, 37)
  assert.equal(REMINDER_DEFINITIONS.length, 6)
  assert.deepEqual(getAllowedRecipientsForCategory("enquiry"), ["member"])
  assert.deepEqual(getAllowedRecipientsForCategory("subscription"), ["member"])
  assert.deepEqual(getAllowedRecipientsForCategory("fees"), [
    "student",
    "member",
    "guardian",
  ])

  // Verify approved built-in reminder defaults (COM-BE-26-37 / docs/api/communication-settings-consent.md).
  assert.deepEqual(DEFAULT_REMINDER_POLICIES.fee_upcoming.days_before, [3, 0])
  assert.deepEqual(
    DEFAULT_REMINDER_POLICIES.fee_overdue.days_after,
    [3, 6, 9, 12, 15]
  )
  assert.deepEqual(DEFAULT_REMINDER_POLICIES.assignment_deadline.hours_before, [24])
  assert.equal(DEFAULT_REMINDER_POLICIES.exam_schedule.hours_before, 24)
  assert.deepEqual(DEFAULT_REMINDER_POLICIES.subscription_expiry.days_before, [7, 1])

  assert.equal(
    formatOffsetSummary([3, 0], "day", "before"),
    "3 days before, and on due date"
  )
  assert.equal(
    formatOffsetSummary([3, 6, 9, 12, 15], "day", "after"),
    "3 days, 6 days, 9 days, 12 days and 15 days after"
  )
  assert.equal(
    formatOffsetSummary([7, 1], "day", "before"),
    "7 days and 1 day before"
  )

  assert.equal(
    validateAutomationTargetPolicy("enquiry", {
      enabled: true,
      channels: ["in_app"],
      recipients: ["student"],
    }) !== null,
    true
  )
  assert.equal(
    validateAutomationTargetPolicy("fees", {
      enabled: true,
      channels: ["in_app"],
      recipients: ["guardian"],
    }) !== null,
    true
  )
  assert.equal(
    validateAutomationTargetPolicy("fees", {
      enabled: true,
      channels: ["sms"],
      recipients: ["guardian"],
    }),
    null
  )

  assert.deepEqual(parseIntegerOffsetList("7, 3, 0", 0, 90), {
    values: [7, 3, 0],
    error: null,
  })
  assert.equal(parseIntegerOffsetList("3, 3", 0, 90).error !== null, true)
  assert.equal(parseIntegerOffsetList("95", 0, 90).error !== null, true)
  assert.equal(parseIntegerOffsetList("0", 1, 90).error !== null, true)
})

test("events and reminders APIs call exact endpoints and reject invalid UUIDs", async () => {
  const originalGet = http.get
  const originalPatch = http.patch
  const originalPut = http.put
  const visited: string[] = []

  http.get = (async (url: string) => {
    visited.push(`GET ${url}`)
    if (url.endsWith("/events")) {
      return {
        data: {
          data: {
            version: 1,
            timezone: "Asia/Kolkata",
            updated_at: null,
            updated_by_member_id: null,
            events: {},
          },
        },
      }
    }
    return {
      data: {
        data: {
          version: 1,
          timezone: "Asia/Kolkata",
          updated_at: null,
          updated_by_member_id: null,
          reminders: {},
        },
      },
    }
  }) as typeof http.get

  http.patch = (async (url: string) => {
    visited.push(`PATCH ${url}`)
    return {
      data: {
        data: {
          version: 2,
          timezone: "Asia/Kolkata",
          updated_at: "2026-12-27T05:00:00.000Z",
          updated_by_member_id: null,
          events: {
            "fees.payment_confirmed": {
              enabled: true,
              channels: ["in_app"],
              recipients: ["student"],
            },
          },
        },
      },
    }
  }) as typeof http.patch

  http.put = (async (url: string) => {
    visited.push(`PUT ${url}`)
    return {
      data: {
        data: {
          version: 3,
          timezone: "Asia/Kolkata",
          updated_at: "2026-12-27T05:00:00.000Z",
          updated_by_member_id: null,
          reminders: {
            fee_upcoming: {
              enabled: true,
              channels: ["in_app"],
              recipients: ["student"],
              days_before: [3, 0],
            },
          },
        },
      },
    }
  }) as typeof http.put

  try {
    await getCommunicationEvents(INSTITUTE_ID)
    await patchCommunicationEvents(INSTITUTE_ID, {
      expected_version: 1,
      events: {
        "fees.payment_confirmed": {
          enabled: true,
          channels: ["in_app"],
          recipients: ["student"],
        },
      },
    })
    // Resetting an event override back to its built-in default sends null.
    await patchCommunicationEvents(INSTITUTE_ID, {
      expected_version: 2,
      events: {
        "fees.payment_confirmed": null,
      },
    })
    await getCommunicationReminders(INSTITUTE_ID)
    await putCommunicationReminders(INSTITUTE_ID, {
      expected_version: 2,
      reminders: {
        fee_upcoming: {
          enabled: true,
          channels: ["in_app"],
          recipients: ["student"],
          days_before: [3, 0],
        },
      },
    })

    assert.deepEqual(visited, [
      `GET /institutes/${INSTITUTE_ID}/communication/events`,
      `PATCH /institutes/${INSTITUTE_ID}/communication/events`,
      `PATCH /institutes/${INSTITUTE_ID}/communication/events`,
      `GET /institutes/${INSTITUTE_ID}/communication/reminders`,
      `PUT /institutes/${INSTITUTE_ID}/communication/reminders`,
    ])

    await assert.rejects(() => getCommunicationEvents("bad-uuid"))
  } finally {
    http.get = originalGet
    http.patch = originalPatch
    http.put = originalPut
  }
})
