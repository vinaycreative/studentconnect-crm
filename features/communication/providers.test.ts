import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { HttpError, http } from "@/lib/http"

import { communicationQueryKeys } from "./keys"
import {
  activateInstituteProvider,
  createInstituteProvider,
  disableInstituteProvider,
  listInstituteProviders,
  listManagedProviders,
  replaceProviderCredentials,
  selectChannelProvider,
  updateInstituteProvider,
  validateInstituteProvider,
} from "./providers.api"
import { safeProviderConfigSchema } from "./providers.schema"
import {
  buildProviderConfigPayload,
  buildProviderCredentialsPayload,
  getProviderFormSpec,
  getProviderStatusBadge,
} from "./providers.utils"

const INST_A = "11111111-1111-4111-8111-111111111111"
const CFG_ID = "66666666-6666-4666-8666-666666666666"

const SAFE_CONFIG = {
  id: CFG_ID,
  ownership_model: "institute" as const,
  institute_id: INST_A,
  channel: "email" as const,
  provider: "resend" as const,
  account_label: "Primary Resend",
  provider_account_id: "resend-main",
  is_simulated: true,
  status: "draft" as const,
  config: { sending_domain: "mail.example.com" },
  credentials_configured: true,
  credentials_updated_at: "2026-12-27T05:00:00.000Z",
  version: 1,
  validated_at: null,
  verified_at: null,
  verification_mode: null,
  last_error_code: null,
  created_at: "2026-12-27T05:00:00.000Z",
  updated_at: "2026-12-27T05:00:00.000Z",
}

describe("communication providers (COM-FE-06)", () => {
  it("scopes managed and institute provider keys by institute", () => {
    assert.deepEqual(
      communicationQueryKeys.managedProviders(INST_A).slice(0, 4),
      ["institute", INST_A, "communication", "providers"]
    )
    assert.notDeepEqual(
      communicationQueryKeys.managedProviders(INST_A),
      communicationQueryKeys.instituteProviders(INST_A)
    )
  })

  it("strips secret fields from safe provider response parsing and builds clean payloads", () => {
    const parsed = safeProviderConfigSchema.parse({
      ...SAFE_CONFIG,
      credential_envelope: "should-not-pass-through",
      api_key: "secret-leak",
    })
    assert.equal("credential_envelope" in parsed, false)
    assert.equal("api_key" in parsed, false)

    const smtpSpec = getProviderFormSpec("email", "smtp")
    assert.ok(smtpSpec)
    assert.deepEqual(
      buildProviderConfigPayload(smtpSpec, {
        host: " smtp.example.com ",
        port: "587",
        secure: true,
        require_tls: false,
        connection_timeout_ms: "",
      }),
      {
        host: "smtp.example.com",
        port: 587,
        secure: true,
        require_tls: false,
      }
    )
    assert.deepEqual(
      buildProviderCredentialsPayload(smtpSpec, {
        username: " mailer ",
        password: "   ",
      }),
      { username: "mailer" }
    )
    assert.equal(getProviderStatusBadge("active").tone, "success")
    assert.equal(getProviderStatusBadge("invalid").tone, "danger")
  })

  it("calls all documented institute provider lifecycle endpoints", async () => {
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

      if (config.url?.endsWith("/providers/managed") || config.url?.endsWith("/providers")) {
        if (config.method === "get") {
          return {
            data: {
              data: {
                providers: [SAFE_CONFIG],
                pagination: { limit: 50, offset: 0, total: 1, has_more: false },
              },
            },
            status: 200,
            statusText: "OK",
            headers: {},
            config,
          }
        }
      }

      if (config.url?.endsWith("/validate")) {
        return {
          data: {
            data: {
              provider: { ...SAFE_CONFIG, status: "verified", verification_mode: "simulated" },
              validation_outcome: "verified",
              remote_verified: false,
              note: "Simulated local verification only.",
            },
          },
          status: 200,
          statusText: "OK",
          headers: {},
          config,
        }
      }

      if (config.url?.endsWith("/select")) {
        return {
          data: {
            data: {
              version: 2,
              email_provider_config_id: CFG_ID,
              sms_provider_config_id: null,
              whatsapp_provider_config_id: null,
              updated_at: "2026-12-27T05:01:00.000Z",
            },
          },
          status: 200,
          statusText: "OK",
          headers: {},
          config,
        }
      }

      return {
        data: { data: SAFE_CONFIG },
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      }
    }

    try {
      await listManagedProviders(INST_A)
      await listInstituteProviders(INST_A)
      await createInstituteProvider(INST_A, {
        channel: "email",
        provider: "resend",
        account_label: "Primary Resend",
        provider_account_id: "resend-main",
        is_simulated: true,
        config: { sending_domain: "mail.example.com" },
      })
      await updateInstituteProvider(INST_A, CFG_ID, {
        expected_version: 1,
        account_label: "Updated Resend",
      })
      await replaceProviderCredentials(INST_A, CFG_ID, {
        expected_version: 1,
        credentials: { api_key: "re_test_1234567890" },
      })
      const validated = await validateInstituteProvider(INST_A, CFG_ID, {
        expected_version: 1,
        simulate_verification: true,
      })
      assert.equal(validated.remote_verified, false)
      await activateInstituteProvider(INST_A, CFG_ID, 2)
      await disableInstituteProvider(INST_A, CFG_ID, 3)
      await selectChannelProvider(INST_A, {
        expected_version: 1,
        channel: "email",
        provider_config_id: CFG_ID,
      })

      assert.deepEqual(
        calls.map((c) => [c.method, c.url]),
        [
          ["get", `/institutes/${INST_A}/communication/providers/managed`],
          ["get", `/institutes/${INST_A}/communication/providers`],
          ["post", `/institutes/${INST_A}/communication/providers`],
          ["patch", `/institutes/${INST_A}/communication/providers/${CFG_ID}`],
          [
            "put",
            `/institutes/${INST_A}/communication/providers/${CFG_ID}/credentials`,
          ],
          [
            "post",
            `/institutes/${INST_A}/communication/providers/${CFG_ID}/validate`,
          ],
          [
            "post",
            `/institutes/${INST_A}/communication/providers/${CFG_ID}/activate`,
          ],
          [
            "post",
            `/institutes/${INST_A}/communication/providers/${CFG_ID}/disable`,
          ],
          ["post", `/institutes/${INST_A}/communication/providers/select`],
        ]
      )
      // Ensure non-secret update never carries credentials.
      assert.equal("credentials" in (calls[3]?.data as Record<string, unknown>), false)
    } finally {
      http.defaults.adapter = originalAdapter
    }
  })

  it("rejects invalid provider config IDs before transport", async () => {
    await assert.rejects(
      () => activateInstituteProvider(INST_A, "invalid"),
      (error: unknown) =>
        error instanceof HttpError && error.code === "VALIDATION_ERROR"
    )
  })
})
