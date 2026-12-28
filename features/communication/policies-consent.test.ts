import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { HttpError, http } from "@/lib/http"

import { communicationQueryKeys } from "./keys"
import {
  getStudentCommunicationConsent,
  recordStudentCommunicationConsent,
  updateInstituteCommunicationPolicies,
} from "./policies-consent.api"
import {
  recordStudentConsentPayloadSchema,
  updateInstitutePoliciesPayloadSchema,
} from "./policies-consent.schema"

const INST_A = "11111111-1111-4111-8111-111111111111"
const STUDENT_ID = "88888888-8888-4888-8888-888888888888"
const DOC_ID = "99999999-9999-4999-8999-999999999999"
const CONTACT_REF = "a".repeat(64)

describe("institute policies & recipient consent (COM-FE-08)", () => {
  it("scopes student consent query keys by institute, student, channel, and category", () => {
    const feesSms = communicationQueryKeys.studentConsent(
      INST_A,
      STUDENT_ID,
      "sms",
      "fees"
    )
    const feesEmail = communicationQueryKeys.studentConsent(
      INST_A,
      STUDENT_ID,
      "email",
      "fees"
    )
    assert.deepEqual(feesSms, [
      "institute",
      INST_A,
      "communication",
      "student-consent",
      STUDENT_ID,
      "sms",
      "fees",
    ])
    assert.notDeepEqual(feesSms, feesEmail)
  })

  it("enforces institute policy quiet hours and non-empty patch validation", () => {
    assert.equal(
      updateInstitutePoliciesPayloadSchema.safeParse({ expected_version: 0 })
        .success,
      false
    )
    assert.equal(
      updateInstitutePoliciesPayloadSchema.safeParse({
        expected_version: 1,
        quiet_hours: { enabled: true, start: "09:00", end: "09:00" },
      }).success,
      false
    )
    assert.equal(
      updateInstitutePoliciesPayloadSchema.safeParse({
        expected_version: 1,
        categories: { fees: false, subscription: true },
        category_channels: { fees: { sms: true, whatsapp: null } },
        guardians: { enabled: true, targeting: "primary" },
        quiet_hours: { enabled: true, start: "21:00", end: "08:00" },
        low_credit_threshold_micro_paise: null,
      }).success,
      true
    )
    assert.equal(
      updateInstitutePoliciesPayloadSchema.safeParse({
        expected_version: 1,
        category_channels: { fees: { sms: false } },
      }).success,
      true
    )
  })

  it("enforces evidence_document_id strictly for consent grants and forbids it for revoke/opt_out", () => {
    assert.equal(
      recordStudentConsentPayloadSchema.safeParse({
        channel: "sms",
        category: "fees",
        contact_ref: CONTACT_REF,
        action: "consent",
      }).success,
      false
    )
    assert.equal(
      recordStudentConsentPayloadSchema.safeParse({
        channel: "sms",
        category: "fees",
        contact_ref: CONTACT_REF,
        action: "consent",
        evidence_document_id: DOC_ID,
      }).success,
      true
    )
    assert.equal(
      recordStudentConsentPayloadSchema.safeParse({
        channel: "sms",
        category: "fees",
        contact_ref: CONTACT_REF,
        action: "revoke",
        evidence_document_id: DOC_ID,
      }).success,
      false
    )
    assert.equal(
      recordStudentConsentPayloadSchema.safeParse({
        channel: "sms",
        category: "fees",
        contact_ref: CONTACT_REF,
        action: "opt_out",
      }).success,
      true
    )
  })

  it("calls documented institute policies and student consent endpoints", async () => {
    const calls: Array<{
      method: string | undefined
      url: string | undefined
      data: unknown
      params: unknown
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
        params: config.params,
      })

      if (config.url?.endsWith("/communication/settings")) {
        return {
          data: {
            data: {
              version: 2,
              timezone: "Asia/Kolkata",
              updated_at: "2026-12-27T05:15:00.000Z",
              updated_by_member_id: null,
              channels: { in_app: true, email: false, sms: false, whatsapp: false },
              categories: { fees: false },
              events: {},
              reminders: {},
              guardians: { enabled: true, targeting: "primary" },
              quiet_hours: { enabled: true, start: "21:00", end: "08:00" },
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
            channel: "sms",
            category: "fees",
            contacts: [
              {
                subject_type: "guardian",
                guardian_slot: 0,
                contact_ref: CONTACT_REF,
                state: config.method === "patch" ? "consent" : "missing",
                effective_at:
                  config.method === "patch" ? "2026-12-27T05:15:00.000Z" : null,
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

    try {
      const updated = await updateInstituteCommunicationPolicies(INST_A, {
        expected_version: 1,
        categories: { fees: false },
      })
      assert.equal(updated.version, 2)

      const fetched = await getStudentCommunicationConsent(INST_A, STUDENT_ID, {
        channel: "sms",
        category: "fees",
      })
      assert.equal(fetched.contacts[0]?.state, "missing")

      const recorded = await recordStudentCommunicationConsent(
        INST_A,
        STUDENT_ID,
        {
          channel: "sms",
          category: "fees",
          contact_ref: CONTACT_REF,
          action: "consent",
          evidence_document_id: DOC_ID,
        }
      )
      assert.equal(recorded.contacts[0]?.state, "consent")

      assert.deepEqual(
        calls.map((c) => [c.method, c.url]),
        [
          ["patch", `/institutes/${INST_A}/communication/settings`],
          [
            "get",
            `/institutes/${INST_A}/students/${STUDENT_ID}/communication-consent`,
          ],
          [
            "patch",
            `/institutes/${INST_A}/students/${STUDENT_ID}/communication-consent`,
          ],
        ]
      )
      assert.deepEqual(calls[1]?.params, { channel: "sms", category: "fees" })
    } finally {
      http.defaults.adapter = originalAdapter
    }
  })

  it("rejects invalid student IDs before transport", async () => {
    await assert.rejects(
      () =>
        getStudentCommunicationConsent(INST_A, "bad-id", {
          channel: "sms",
          category: "fees",
        }),
      (error: unknown) =>
        error instanceof HttpError && error.code === "VALIDATION_ERROR"
    )
  })
})
