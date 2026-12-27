import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { HttpError, http } from "@/lib/http"

import { communicationQueryKeys } from "./keys"
import {
  activateSenderIdentity,
  createSenderIdentity,
  disableSenderIdentity,
  getSenderIdentity,
  listAvailableSenders,
  listInstituteSenders,
  listSenderDefaults,
  setDefaultSenderIdentity,
  simulateSenderVerification,
  updateSenderIdentity,
} from "./senders.api"
import type { SafeSenderIdentity } from "./senders.types"
import {
  describeSenderReadiness,
  getIdentityTypesForChannel,
} from "./senders.utils"

const INST_A = "11111111-1111-4111-8111-111111111111"
const PROVIDER_ID = "66666666-6666-4666-8666-666666666666"
const SENDER_ID = "77777777-7777-4777-8777-777777777777"

function makeSender(
  overrides: Partial<SafeSenderIdentity> = {}
): SafeSenderIdentity {
  return {
    id: SENDER_ID,
    ownership_model: "institute",
    institute_id: INST_A,
    provider_config_id: PROVIDER_ID,
    channel: "email",
    provider: "resend",
    identity_type: "email_address",
    display_name: "Bright Academy",
    sender_value: "hello@bright.example.com",
    reply_to_email: "support@bright.example.com",
    provider_identity_ref: null,
    metadata: {},
    is_simulated: true,
    verification_status: "unverified",
    verification_mode: null,
    verified_at: null,
    activation_status: "inactive",
    failure_reason: null,
    version: 1,
    created_at: "2026-12-27T05:00:00.000Z",
    updated_at: "2026-12-27T05:00:00.000Z",
    ...overrides,
  }
}

describe("communication sender identities (COM-FE-07)", () => {
  it("scopes sender keys under active institute and returns compatible types per channel", () => {
    assert.deepEqual(
      communicationQueryKeys.availableSenders(INST_A).slice(0, 4),
      ["institute", INST_A, "communication", "senders"]
    )
    assert.deepEqual(
      getIdentityTypesForChannel("email").map((t) => t.value),
      ["email_address", "email_domain"]
    )
    assert.deepEqual(
      getIdentityTypesForChannel("sms").map((t) => t.value),
      ["sms_sender_id"]
    )
    assert.deepEqual(
      getIdentityTypesForChannel("whatsapp").map((t) => t.value),
      ["whatsapp_phone"]
    )
  })

  it("distinguishes verification, activation, rejection, and simulated readiness", () => {
    assert.equal(describeSenderReadiness(makeSender()).label, "Awaiting verification")
    assert.equal(
      describeSenderReadiness(makeSender({ verification_status: "verified" })).label,
      "Ready to activate"
    )
    assert.equal(
      describeSenderReadiness(
        makeSender({
          verification_status: "verified",
          activation_status: "active",
          verification_mode: "simulated",
        })
      ).label,
      "Simulated ready"
    )
    assert.equal(
      describeSenderReadiness(
        makeSender({
          is_simulated: false,
          verification_status: "verified",
          activation_status: "active",
          verification_mode: "remote",
        })
      ).label,
      "Active"
    )
    assert.equal(
      describeSenderReadiness(makeSender({ verification_status: "rejected" })).label,
      "Not eligible"
    )
    assert.equal(
      describeSenderReadiness(makeSender({ activation_status: "disabled" })).label,
      "Disabled"
    )
  })

  it("calls all documented institute sender identity endpoints", async () => {
    const calls: Array<{ method: string | undefined; url: string | undefined }> = []
    const originalAdapter = http.defaults.adapter
    const sample = makeSender()

    http.defaults.adapter = async (config) => {
      calls.push({ method: config.method, url: config.url })

      if (config.url?.endsWith("/sender-identities/defaults")) {
        if (config.method === "get") {
          return {
            data: {
              data: {
                defaults: [
                  {
                    institute_id: INST_A,
                    channel: "email",
                    provider_config_id: PROVIDER_ID,
                    sender_identity_id: SENDER_ID,
                    updated_at: "2026-12-27T05:00:00.000Z",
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
              institute_id: INST_A,
              channel: "email",
              provider_config_id: PROVIDER_ID,
              sender_identity_id: SENDER_ID,
              updated_at: "2026-12-27T05:00:00.000Z",
            },
          },
          status: 200,
          statusText: "OK",
          headers: {},
          config,
        }
      }

      if (
        config.method === "get" &&
        (config.url?.endsWith("/sender-identities") ||
          config.url?.endsWith("/sender-identities/available"))
      ) {
        return {
          data: {
            data: {
              sender_identities: [sample],
              pagination: { limit: 50, offset: 0, total: 1, has_more: false },
            },
          },
          status: 200,
          statusText: "OK",
          headers: {},
          config,
        }
      }

      return {
        data: { data: sample },
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      }
    }

    try {
      await listAvailableSenders(INST_A, { channel: "email" })
      await listInstituteSenders(INST_A)
      await getSenderIdentity(INST_A, SENDER_ID)
      await createSenderIdentity(INST_A, {
        provider_config_id: PROVIDER_ID,
        identity_type: "email_address",
        display_name: "Bright Academy",
        sender_value: "hello@bright.example.com",
        is_simulated: true,
      })
      await updateSenderIdentity(INST_A, SENDER_ID, {
        expected_version: 1,
        display_name: "Bright Academy Support",
      })
      await simulateSenderVerification(INST_A, SENDER_ID, {
        expected_version: 1,
        outcome: "verified",
      })
      await activateSenderIdentity(INST_A, SENDER_ID, 2)
      await disableSenderIdentity(INST_A, SENDER_ID, 3)
      await listSenderDefaults(INST_A)
      await setDefaultSenderIdentity(INST_A, {
        channel: "email",
        provider_config_id: PROVIDER_ID,
        sender_identity_id: SENDER_ID,
      })

      assert.deepEqual(
        calls.map((c) => [c.method, c.url]),
        [
          ["get", `/institutes/${INST_A}/communication/sender-identities/available`],
          ["get", `/institutes/${INST_A}/communication/sender-identities`],
          ["get", `/institutes/${INST_A}/communication/sender-identities/${SENDER_ID}`],
          ["post", `/institutes/${INST_A}/communication/sender-identities`],
          ["patch", `/institutes/${INST_A}/communication/sender-identities/${SENDER_ID}`],
          [
            "post",
            `/institutes/${INST_A}/communication/sender-identities/${SENDER_ID}/simulate-verification`,
          ],
          [
            "post",
            `/institutes/${INST_A}/communication/sender-identities/${SENDER_ID}/activate`,
          ],
          [
            "post",
            `/institutes/${INST_A}/communication/sender-identities/${SENDER_ID}/disable`,
          ],
          ["get", `/institutes/${INST_A}/communication/sender-identities/defaults`],
          ["put", `/institutes/${INST_A}/communication/sender-identities/defaults`],
        ]
      )
    } finally {
      http.defaults.adapter = originalAdapter
    }
  })

  it("rejects invalid sender IDs before transport", async () => {
    await assert.rejects(
      () => getSenderIdentity(INST_A, "invalid"),
      (error: unknown) =>
        error instanceof HttpError && error.code === "VALIDATION_ERROR"
    )
  })
})
