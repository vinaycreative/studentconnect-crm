import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { HttpError, http } from "@/lib/http"

import { communicationQueryKeys } from "./keys"
import {
  getUnreadNotificationCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  markNotificationsRead,
} from "./notifications.api"
import {
  formatNotificationTimestamp,
  formatUnreadNotificationBadge,
  getNotificationActionLabel,
  resolveNotificationDestination,
} from "./notifications.utils"

const INST_A = "11111111-1111-4111-8111-111111111111"
const INST_B = "22222222-2222-4222-8222-222222222222"
const MEMBER_ID = "33333333-3333-4333-8333-333333333333"
const NOTIF_ID = "44444444-4444-4444-8444-444444444444"
const RESOURCE_ID = "55555555-5555-4555-8555-555555555555"

describe("CRM notifications (COM-FE-03)", () => {
  it("scopes notification list and unread-count keys by institute and params", () => {
    const listA = communicationQueryKeys.notificationsList(INST_A, {
      limit: 10,
      offset: 0,
      read_status: "all",
    })
    const listB = communicationQueryKeys.notificationsList(INST_B, {
      limit: 10,
      offset: 0,
      read_status: "all",
    })
    assert.deepEqual(listA.slice(0, 4), [
      "institute",
      INST_A,
      "communication",
      "notifications",
    ])
    assert.notDeepEqual(listA, listB)
    assert.notDeepEqual(
      communicationQueryKeys.notificationsUnreadCount(INST_A),
      communicationQueryKeys.notificationsUnreadCount(INST_B)
    )
  })

  it("formats unread badge counts and timestamps", () => {
    assert.equal(formatUnreadNotificationBadge(0), "")
    assert.equal(formatUnreadNotificationBadge(-3), "")
    assert.equal(formatUnreadNotificationBadge(7), "7")
    assert.equal(formatUnreadNotificationBadge(99), "99")
    assert.equal(formatUnreadNotificationBadge(120), "99+")

    const now = new Date("2026-12-26T12:00:00.000Z")
    assert.equal(
      formatNotificationTimestamp("2026-12-26T11:59:40.000Z", now),
      "Just now"
    )
    assert.equal(
      formatNotificationTimestamp("2026-12-26T11:55:00.000Z", now),
      "5 minutes ago"
    )
    assert.equal(
      formatNotificationTimestamp("2026-12-01T10:00:00.000Z", now),
      "Dec 1, 2026"
    )
    assert.equal(formatNotificationTimestamp("not-a-date", now), "")
  })

  it("maps only verified backend action_data payloads to safe internal routes", () => {
    assert.equal(
      resolveNotificationDestination({
        resource_type: "institute_member_invitation",
        resource_id: RESOURCE_ID,
        action: "view",
      }),
      "/members"
    )
    assert.equal(
      resolveNotificationDestination({
        resource_type: "student",
        resource_id: RESOURCE_ID,
        action: "view",
      }),
      `/students/${RESOURCE_ID}`
    )
    assert.equal(
      resolveNotificationDestination({
        resource_type: "student",
        resource_id: "../../admin",
        action: "view",
      }),
      "/students"
    )
    assert.equal(
      resolveNotificationDestination({
        resource_type: "academic_exam",
        resource_id: RESOURCE_ID,
        action: "view",
      }),
      `/examinations/${RESOURCE_ID}`
    )
    assert.equal(
      resolveNotificationDestination({
        resource_type: "fee_agreement",
        resource_id: RESOURCE_ID,
        action: "view",
      }),
      "/fees"
    )
    assert.equal(
      resolveNotificationDestination({
        resource_type: "communication_credit_purchase",
        resource_id: RESOURCE_ID,
        action: "view",
      }),
      "/communication/settings/usage/credits"
    )
    assert.equal(
      resolveNotificationDestination({
        resource_type: "announcement",
        resource_id: RESOURCE_ID,
        action: "view",
      }),
      "/communication/announcements"
    )
    // COM-FE-28 subscription & operational notifications
    assert.equal(
      resolveNotificationDestination({
        resource_type: "platform_subscription",
        resource_id: RESOURCE_ID,
        action: "view",
      }),
      "/settings/subscription"
    )
    assert.equal(
      getNotificationActionLabel(
        { resource_type: "platform_subscription", action: "view" },
        "subscription.expiring"
      ),
      "Renew subscription"
    )
    assert.equal(
      resolveNotificationDestination({
        resource_type: "communication_credit_ledger",
        resource_id: RESOURCE_ID,
        action: "view",
      }),
      "/communication/settings/usage/credits"
    )
    assert.equal(
      resolveNotificationDestination({
        resource_type: "communication_provider_config",
        resource_id: RESOURCE_ID,
        action: "view",
      }),
      "/communication/settings/channels/providers"
    )
    assert.equal(
      resolveNotificationDestination(
        {
          resource_type: "communication_request",
          resource_id: RESOURCE_ID,
          action: "view",
        },
        "communication.delivery_terminal_failure"
      ),
      "/communication/history"
    )
    assert.equal(
      getNotificationActionLabel(
        { resource_type: "communication_request", action: "view" },
        "communication.delivery_terminal_failure"
      ),
      "View history"
    )
    // Legacy compatibility
    assert.equal(
      resolveNotificationDestination({
        resource_type: "student_enquiry_followup",
        resource_id: RESOURCE_ID,
        action: "view",
      }),
      "/enquiries"
    )
    assert.equal(
      resolveNotificationDestination({
        resource_type: "fee_installment",
        resource_id: RESOURCE_ID,
        action: "view",
      }),
      "/fees"
    )
    // Reject unsupported resource types, non-view actions, and external URLs.
    assert.equal(
      resolveNotificationDestination({
        resource_type: "unknown_event",
        resource_id: RESOURCE_ID,
        action: "view",
      }),
      null
    )
    assert.equal(
      resolveNotificationDestination({
        resource_type: "student",
        resource_id: RESOURCE_ID,
        action: "delete",
      }),
      null
    )
    assert.equal(
      resolveNotificationDestination({
        url: "https://example.com/phish",
      }),
      null
    )
    assert.equal(resolveNotificationDestination(null), null)
  })

  it("calls documented notification endpoints and validates response envelopes", async () => {
    const calls: Array<{
      method: string | undefined
      url: string | undefined
      params: unknown
      data: unknown
      instituteId: string | undefined
    }> = []

    const originalAdapter = http.defaults.adapter
    http.defaults.adapter = async (config) => {
      calls.push({
        method: config.method,
        url: config.url,
        params: config.params,
        data:
          typeof config.data === "string"
            ? JSON.parse(config.data)
            : config.data,
        instituteId: config.instituteId,
      })

      if (config.url?.endsWith("/notifications/unread-count")) {
        return {
          data: { data: { unread_count: 3 } },
          status: 200,
          statusText: "OK",
          headers: {},
          config,
        }
      }
      if (config.url?.endsWith("/notifications/read-all")) {
        return {
          data: { data: { updated_count: 3 } },
          status: 200,
          statusText: "OK",
          headers: {},
          config,
        }
      }
      if (config.url?.endsWith("/notifications/read")) {
        return {
          data: {
            data: {
              updated_count: 1,
              notifications: [
                { id: NOTIF_ID, read_at: "2026-12-26T12:00:00.000Z" },
              ],
            },
          },
          status: 200,
          statusText: "OK",
          headers: {},
          config,
        }
      }
      if (config.url?.endsWith(`/notifications/${NOTIF_ID}/read`)) {
        return {
          data: {
            data: { id: NOTIF_ID, read_at: "2026-12-26T12:00:00.000Z" },
          },
          status: 200,
          statusText: "OK",
          headers: {},
          config,
        }
      }
      return {
        data: {
          data: {
            notifications: [
              {
                id: NOTIF_ID,
                institute_id: INST_A,
                member_id: MEMBER_ID,
                notification_type: "member_invitation_issued",
                title: "Institute invitation",
                message: "You have been invited to join an institute.",
                action_data: {
                  resource_type: "institute_member_invitation",
                  resource_id: RESOURCE_ID,
                  action: "view",
                },
                read_at: null,
                created_at: "2026-12-26T11:55:00.000Z",
                expires_at: null,
              },
            ],
            pagination: { limit: 10, offset: 0, total: 1, has_more: false },
          },
        },
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      }
    }

    try {
      const list = await listNotifications(INST_A, {
        limit: 10,
        offset: 0,
        read_status: "all",
      })
      assert.equal(list.notifications.length, 1)
      assert.equal(list.notifications[0]?.read_at, null)

      const count = await getUnreadNotificationCount(INST_A)
      assert.equal(count.unread_count, 3)

      const single = await markNotificationRead(INST_A, NOTIF_ID)
      assert.equal(single.id, NOTIF_ID)

      const bulk = await markNotificationsRead(INST_A, [NOTIF_ID])
      assert.equal(bulk.updated_count, 1)

      const all = await markAllNotificationsRead(INST_A)
      assert.equal(all.updated_count, 3)

      assert.deepEqual(
        calls.map((c) => [c.method, c.url, c.instituteId]),
        [
          ["get", `/institutes/${INST_A}/notifications`, INST_A],
          ["get", `/institutes/${INST_A}/notifications/unread-count`, INST_A],
          ["patch", `/institutes/${INST_A}/notifications/${NOTIF_ID}/read`, INST_A],
          ["post", `/institutes/${INST_A}/notifications/read`, INST_A],
          ["post", `/institutes/${INST_A}/notifications/read-all`, INST_A],
        ]
      )
      assert.deepEqual(calls[0]?.params, {
        limit: 10,
        offset: 0,
        read_status: "all",
      })
      assert.deepEqual(calls[3]?.data, { notification_ids: [NOTIF_ID] })
    } finally {
      http.defaults.adapter = originalAdapter
    }
  })

  it("rejects invalid notification UUIDs before sending requests", async () => {
    await assert.rejects(
      () => markNotificationRead(INST_A, "invalid-id"),
      (error: unknown) =>
        error instanceof HttpError && error.code === "VALIDATION_ERROR"
    )
  })
})
