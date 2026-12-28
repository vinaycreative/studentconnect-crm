import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { HttpError, http } from "@/lib/http"

import {
  getCommunicationEntitlements,
  getCommunicationSettings,
  getSupportedCommunicationProviders,
  updateCommunicationChannelSettings,
} from "./channel-settings.api"
import { updateCommunicationChannelsPayloadSchema } from "./channel-settings.schema"
import type { CommunicationChannelEntitlement } from "./channel-settings.types"
import {
  describeExternalChannelAvailability,
  describeSubscriptionEntitlement,
  formatOwnershipModelLabel,
  formatProviderName,
} from "./channel-settings.utils"
import { communicationQueryKeys } from "./keys"

const INST_A = "11111111-1111-4111-8111-111111111111"

function makeEntitlement(
  overrides: Partial<CommunicationChannelEntitlement> = {}
): CommunicationChannelEntitlement {
  return {
    channel: "email",
    enabled: true,
    ownership: { managed: true, institute: true },
    included_monthly_allowance: {
      configured: false,
      limit: null,
      unlimited: false,
      remaining: null,
      source: "default_disabled",
      period: "institute_calendar_month",
    },
    source: "plan",
    provider_account: {
      available: false,
      simulated_available: false,
      provider: null,
      ownership_model: null,
      reason: "PROVIDER_NOT_SELECTED",
    },
    unavailable_reason: null,
    ...overrides,
  }
}

describe("communication channel settings & availability (COM-FE-05)", () => {
  it("scopes supported-providers query key under the active institute", () => {
    assert.deepEqual(communicationQueryKeys.supportedProviders(INST_A), [
      "institute",
      INST_A,
      "communication",
      "providers",
      "supported",
    ])
  })

  it("distinguishes subscription restrictions, institute disablement, simulation, and missing provider setup", () => {
    assert.equal(
      describeExternalChannelAvailability(
        true,
        makeEntitlement({ unavailable_reason: "SUBSCRIPTION_INACTIVE", enabled: false })
      ).label,
      "Subscription inactive"
    )
    assert.equal(
      describeExternalChannelAvailability(
        true,
        makeEntitlement({
          unavailable_reason: "CHANNEL_ENTITLEMENT_DISABLED",
          enabled: false,
        })
      ).label,
      "Not in plan"
    )
    assert.equal(
      describeExternalChannelAvailability(false, makeEntitlement()).label,
      "Disabled"
    )
    assert.equal(
      describeExternalChannelAvailability(true, makeEntitlement()).label,
      "Not configured"
    )
    assert.equal(
      describeExternalChannelAvailability(
        true,
        makeEntitlement({
          provider_account: {
            available: false,
            simulated_available: false,
            provider: "resend",
            ownership_model: "managed",
            reason: "PROVIDER_UNAVAILABLE",
          },
        })
      ).label,
      "Configured but unavailable"
    )
    assert.equal(
      describeExternalChannelAvailability(
        true,
        makeEntitlement({
          provider_account: {
            available: true,
            simulated_available: false,
            provider: "resend",
            ownership_model: "managed",
            reason: "READY",
          },
        })
      ).label,
      "Available for delivery"
    )
    assert.equal(
      describeExternalChannelAvailability(
        true,
        makeEntitlement({
          provider_account: {
            available: false,
            simulated_available: true,
            provider: "resend",
            ownership_model: "managed",
            reason: "SIMULATED_ONLY",
          },
        })
      ).label,
      "Simulated only"
    )
    assert.equal(
      describeExternalChannelAvailability(
        true,
        makeEntitlement({
          provider_account: {
            available: true,
            simulated_available: false,
            provider: "resend",
            ownership_model: "managed",
            reason: "READY",
          },
        })
      ).label,
      "Available for delivery"
    )

    assert.equal(describeSubscriptionEntitlement(null, false).label, "Permission required")
    assert.equal(
      describeSubscriptionEntitlement(makeEntitlement(), true).label,
      "Included in plan"
    )
    assert.equal(formatProviderName("meta_cloud"), "Meta Cloud API")
    assert.equal(formatOwnershipModelLabel("managed"), "StudentConnect-managed")
    assert.equal(formatOwnershipModelLabel("institute"), "Institute-owned")
  })

  it("validates strict channel patch payloads requiring expected_version and at least one channel", () => {
    assert.equal(
      updateCommunicationChannelsPayloadSchema.safeParse({
        expected_version: 0,
        channels: {},
      }).success,
      false
    )
    assert.equal(
      updateCommunicationChannelsPayloadSchema.safeParse({
        expected_version: -1,
        channels: { email: true },
      }).success,
      false
    )
    assert.equal(
      updateCommunicationChannelsPayloadSchema.safeParse({
        expected_version: 2,
        channels: { email: true },
      }).success,
      true
    )
  })

  it("calls documented settings, entitlements, and supported-providers endpoints", async () => {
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

      if (config.url?.endsWith("/communication/entitlements")) {
        return {
          data: {
            data: {
              institute_id: INST_A,
              subscription_status: "active",
              subscription_id: null,
              plan_version_id: null,
              business_operations_enabled: true,
              prepaid_credits_eligible: false,
              prepaid_credits_source: "default_disabled",
              channels: [makeEntitlement()],
              actual_allowance_remaining_available: false,
              credit_balance_available: false,
            },
          },
          status: 200,
          statusText: "OK",
          headers: {},
          config,
        }
      }

      if (config.url?.endsWith("/communication/providers/supported")) {
        return {
          data: {
            data: {
              providers: [
                {
                  provider: "resend",
                  channel: "email",
                  supported_ownership_models: ["managed", "institute"],
                  required_credential_fields: ["api_key"],
                  optional_credential_fields: ["webhook_signing_secret"],
                  supports_callbacks: true,
                  supports_templates: false,
                  integration_status: "adapter_ready_dispatch_disabled",
                },
              ],
            },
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
            version: config.method === "patch" ? 1 : 0,
            timezone: "Asia/Kolkata",
            updated_at:
              config.method === "patch" ? "2026-12-27T05:00:00.000Z" : null,
            updated_by_member_id: null,
            channels: {
              in_app: true,
              email: config.method === "patch",
              sms: false,
              whatsapp: false,
            },
            categories: {},
            events: {},
            reminders: {},
            guardians: { enabled: false, targeting: "primary" },
            quiet_hours: { enabled: true, start: "21:00", end: "08:00" },
          },
        },
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      }
    }

    try {
      const settings = await getCommunicationSettings(INST_A)
      assert.equal(settings.version, 0)
      assert.equal(settings.channels.email, false)

      const updated = await updateCommunicationChannelSettings(INST_A, {
        expected_version: 0,
        channels: { email: true },
      })
      assert.equal(updated.version, 1)
      assert.equal(updated.channels.email, true)

      const entitlements = await getCommunicationEntitlements(INST_A)
      assert.equal(entitlements.channels[0]?.provider_account.reason, "PROVIDER_NOT_SELECTED")

      const providers = await getSupportedCommunicationProviders(INST_A)
      assert.equal(providers[0]?.provider, "resend")

      assert.deepEqual(
        calls.map((c) => [c.method, c.url, c.instituteId]),
        [
          ["get", `/institutes/${INST_A}/communication/settings`, INST_A],
          ["patch", `/institutes/${INST_A}/communication/settings`, INST_A],
          ["get", `/institutes/${INST_A}/communication/entitlements`, INST_A],
          [
            "get",
            `/institutes/${INST_A}/communication/providers/supported`,
            INST_A,
          ],
        ]
      )
      assert.deepEqual(calls[1]?.data, {
        expected_version: 0,
        channels: { email: true },
      })
    } finally {
      http.defaults.adapter = originalAdapter
    }
  })

  it("rejects invalid institute IDs before transport", async () => {
    await assert.rejects(
      () => getCommunicationSettings("bad-id"),
      (error: unknown) =>
        error instanceof HttpError && error.code === "VALIDATION_ERROR"
    )
  })
})
