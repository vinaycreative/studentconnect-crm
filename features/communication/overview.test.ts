import assert from "node:assert/strict"
import { describe, it } from "node:test"

import {
  buildOperationalAttentionItems,
  buildOverviewDateRange,
  formatScheduleDateBadge,
  summarizeAutomationCounts,
} from "./overview.utils"

describe("communication overview utils (COM-FE-20)", () => {
  it("builds exact institute-timezone reporting date ranges", () => {
    const now = new Date("2026-12-15T10:00:00.000Z")
    const seven = buildOverviewDateRange("7d", "Asia/Kolkata", now)
    assert.equal(seven.label, "Last 7 days")
    assert.equal(seven.from, "2026-12-08T18:30:00.000Z")
    assert.equal(seven.to, "2026-12-15T18:30:00.000Z")

    const month = buildOverviewDateRange("month", "Asia/Kolkata", now)
    assert.equal(month.label, "This month")
    assert.equal(month.from, "2026-11-30T18:30:00.000Z")
  })

  it("summarizes enabled and disabled configured automation rules", () => {
    const counts = summarizeAutomationCounts(
      {
        "enquiry.created": { enabled: true },
        "fees.payment_confirmed": { enabled: false },
      },
      {
        fee_upcoming: { enabled: true },
        fee_overdue: { enabled: true },
        exam_schedule: undefined,
      }
    )
    assert.deepEqual(counts, {
      enabledCount: 3,
      disabledCount: 1,
      totalConfigured: 4,
    })
  })

  it("formats schedule calendar badges in institute timezone", () => {
    const badge = formatScheduleDateBadge(
      "2026-12-28T03:30:00.000Z",
      "Asia/Kolkata"
    )
    assert.equal(badge.day, "28")
    assert.equal(badge.month, "DEC")
    assert.equal(badge.time, "9:00 AM")
  })

  it("builds deduplicated operational attention items from backend state only", () => {
    const items = buildOperationalAttentionItems({
      subscriptionRestricted: false,
      entitlements: [
        {
          channel: "sms",
          enabled: true,
          ownership: { managed: true, institute: false },
          included_monthly_allowance: {
            configured: true,
            limit: 100,
            unlimited: false,
            remaining: 0,
            source: "plan",
            period: "monthly",
          },
          source: "plan",
          provider_account: {
            available: false,
            simulated_available: false,
            provider: "msg91",
            ownership_model: "managed",
            reason: "PROVIDER_NOT_SELECTED",
          },
          unavailable_reason: null,
        },
      ],
      usagePeriods: [
        {
          id: "22222222-2222-4222-8222-222222222222",
          channel: "sms",
          period_start: "2026-11-30T18:30:00.000Z",
          period_end: "2026-12-31T18:30:00.000Z",
          timezone_snapshot: "Asia/Kolkata",
          subscription_id: null,
          plan_version_id: null,
          included_allowance_limit: 100,
          reserved_units: 0,
          consumed_units: 100,
          is_test: false,
          created_at: "2026-12-01T00:00:00.000Z",
        },
      ],
      failedDeliveriesCount: 3,
      uncertainDeliveriesCount: 1,
      pendingPurchases: undefined,
      canManageSettings: true,
      canViewDeliveries: true,
      canViewCredits: true,
      canViewUsage: true,
    })

    assert.equal(items.length, 4)
    assert.deepEqual(
      items.map((item) => item.id),
      [
        "channel-setup-sms",
        "allowance-exhausted-sms",
        "uncertain-deliveries",
        "failed-deliveries",
      ]
    )
    assert.deepEqual(
      items.map((item) => item.href),
      [
        "/communication/settings/channels",
        "/communication/settings/usage",
        "/communication/history",
        "/communication/history",
      ]
    )
  })
})
