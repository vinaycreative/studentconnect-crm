import assert from "node:assert/strict"
import { beforeEach, describe, it } from "node:test"

import { http } from "@/lib/http"

import {
  getCommunicationPrice,
  getCommunicationUsage,
} from "./usage-pricing.api"
import {
  buildRecentMonthOptions,
  computeAdditionalUnits,
  computeRemainingAllowance,
  computeUsagePercent,
  formatPriceUnavailableReason,
  formatSubscriptionStatusLabel,
  formatUsagePeriodBounds,
} from "./usage-pricing.utils"

const INSTITUTE_ID = "11111111-1111-4111-8111-111111111111"
const PERIOD_ID = "22222222-2222-4222-8222-222222222222"
const PRICE_ID = "33333333-3333-4333-8333-333333333333"

describe("usage-pricing utils", () => {
  it("computes allowance usage percentage safely", () => {
    assert.equal(computeUsagePercent(1240, 2000), 62)
    assert.equal(computeUsagePercent(2500, 2000), 100)
    assert.equal(computeUsagePercent(0, 500), 0)
    assert.equal(computeUsagePercent(50, null), null)
    assert.equal(computeUsagePercent(50, 0), null)
    assert.equal(computeUsagePercent(-1, 100), null)
  })

  it("computes remaining and additional units accurately", () => {
    assert.equal(computeRemainingAllowance(380, 500), 120)
    assert.equal(computeRemainingAllowance(600, 500), 0)
    assert.equal(computeRemainingAllowance(50, null), null)
    assert.equal(computeAdditionalUnits(380, 500), 0)
    assert.equal(computeAdditionalUnits(620, 500), 120)
    assert.equal(computeAdditionalUnits(50, null), null)
  })

  it("distinguishes trial from active subscription status", () => {
    assert.deepEqual(formatSubscriptionStatusLabel("trial"), {
      label: "Trial",
      tone: "warning",
    })
    assert.deepEqual(formatSubscriptionStatusLabel("active"), {
      label: "Active",
      tone: "success",
    })
    assert.deepEqual(formatSubscriptionStatusLabel("expired"), {
      label: "Expired",
      tone: "danger",
    })
  })

  it("formats calendar month period boundaries in institute timezone", () => {
    const formatted = formatUsagePeriodBounds(
      "2026-11-30T18:30:00.000Z",
      "2026-12-31T18:30:00.000Z",
      "Asia/Kolkata"
    )
    assert.equal(formatted.rangeLabel, "1 Dec – 31 Dec 2026")
    assert.equal(formatted.nextResetLabel, "1 January 2027")
  })

  it("builds recent month options ordered newest first", () => {
    const options = buildRecentMonthOptions(
      "Asia/Kolkata",
      3,
      new Date("2026-12-15T06:00:00.000Z")
    )
    assert.equal(options.length, 3)
    assert.equal(options[0]?.key, "2026-12")
    assert.equal(options[1]?.key, "2026-11")
    assert.equal(options[2]?.key, "2026-10")
  })

  it("formats unavailable price reasons without masking missing prices", () => {
    assert.equal(
      formatPriceUnavailableReason("PROVIDER_OWNERSHIP_NOT_ENTITLED"),
      "Current provider ownership is not included in this subscription."
    )
    assert.equal(
      formatPriceUnavailableReason(null),
      "Pricing is currently unavailable."
    )
  })
})

describe("usage-pricing api", () => {
  let lastRequest: { url?: string; config?: Record<string, unknown> } = {}
  let mockResponse: unknown = {}

  beforeEach(() => {
    lastRequest = {}
    mockResponse = {}
    http.get = (async (url: string, config?: Record<string, unknown>) => {
      lastRequest = { url, config }
      return { data: mockResponse }
    }) as typeof http.get
  })

  it("rejects invalid institute UUIDs before sending requests", async () => {
    await assert.rejects(
      () => getCommunicationUsage("not-a-uuid"),
      /valid UUID/
    )
    await assert.rejects(
      () =>
        getCommunicationPrice("not-a-uuid", {
          channel: "email",
          category: "standard",
          billable_unit: "email_recipient",
        }),
      /valid UUID/
    )
    assert.equal(lastRequest.url, undefined)
  })

  it("calls GET /communication/usage and parses periods + pagination", async () => {
    mockResponse = {
      data: {
        periods: [
          {
            id: PERIOD_ID,
            channel: "email",
            period_start: "2026-11-30T18:30:00.000Z",
            period_end: "2026-12-31T18:30:00.000Z",
            timezone_snapshot: "Asia/Kolkata",
            subscription_id: null,
            plan_version_id: null,
            included_allowance_limit: 2000,
            reserved_units: "10",
            consumed_units: 1240,
            is_test: false,
            created_at: "2026-12-01T00:00:00.000Z",
          },
        ],
        pagination: { limit: 50, offset: 0, total: 1 },
      },
    }

    const result = await getCommunicationUsage(INSTITUTE_ID, {
      channel: "email",
      limit: 50,
      offset: 0,
    })

    assert.equal(lastRequest.url, `/institutes/${INSTITUTE_ID}/communication/usage`)
    assert.equal(lastRequest.config?.instituteId, INSTITUTE_ID)
    assert.equal(result.periods[0]?.consumed_units, 1240)
    assert.equal(result.periods[0]?.reserved_units, 10)
    assert.equal(result.periods[0]?.included_allowance_limit, 2000)
  })

  it("calls GET /communication/prices and parses exact micro-paise string", async () => {
    mockResponse = {
      data: {
        available: true,
        reason: null,
        external_billing_responsibility: "studentconnect",
        price: {
          id: PRICE_ID,
          version: 1,
          channel: "whatsapp",
          provider: "meta_cloud",
          provider_ownership_model: "managed",
          destination_scope: "GLOBAL",
          category: "utility",
          billable_unit: "whatsapp_message",
          currency: "INR",
          selling_price_micro_paise: "20000000",
          effective_from: "2026-01-01T00:00:00.000Z",
          effective_to: null,
        },
      },
    }

    const result = await getCommunicationPrice(INSTITUTE_ID, {
      channel: "whatsapp",
      category: "utility",
      billable_unit: "whatsapp_message",
    })

    assert.equal(
      lastRequest.url,
      `/institutes/${INSTITUTE_ID}/communication/prices`
    )
    assert.equal(lastRequest.config?.instituteId, INSTITUTE_ID)
    assert.equal(result.available, true)
    assert.equal(result.price?.selling_price_micro_paise, "20000000")
  })
})
