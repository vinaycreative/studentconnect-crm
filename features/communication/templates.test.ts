import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { HttpError, http } from "@/lib/http"

import { communicationQueryKeys } from "./keys"
import {
  activateTemplate,
  archiveTemplate,
  createTemplateApproval,
  createTemplateVersion,
  customizeTemplate,
  listTemplateApprovals,
  listTemplateVariables,
  listTemplates,
  previewTemplate,
  restoreDefaultTemplate,
  simulateTemplateApprovalOutcome,
  updateDraftTemplate,
} from "./templates.api"
import {
  formatTemplatePlaceholder,
  getApprovalStatusBadge,
  getTemplateStatusBadge,
} from "./templates.utils"

const INST_A = "11111111-1111-4111-8111-111111111111"
const TPL_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const PROVIDER_ID = "66666666-6666-4666-8666-666666666666"
const APPROVAL_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"

const SAMPLE_TEMPLATE = {
  id: TPL_ID,
  ownership_model: "institute" as const,
  institute_id: INST_A,
  template_key: "fees.payment_received",
  event_type: null,
  category: "fees" as const,
  channel: "email" as const,
  language: "en",
  name: "Payment received",
  subject: "Receipt for {{student_name}}",
  content: {
    subject: "Receipt for {{student_name}}",
    text: "Received {{payment_amount}}",
    use_layout: true,
  },
  variable_schema: ["student_name", "payment_amount"],
  mandatory_variables: ["student_name"],
  version_number: 1,
  status: "draft" as const,
  allow_customization: true,
  system_template_id: TPL_ID,
  revision: 1,
  activated_at: null,
  archived_at: null,
  created_at: "2026-12-27T05:25:00.000Z",
  updated_at: "2026-12-27T05:25:00.000Z",
}

const SAMPLE_APPROVAL = {
  id: APPROVAL_ID,
  ownership_model: "institute" as const,
  institute_id: INST_A,
  template_id: TPL_ID,
  provider_config_id: PROVIDER_ID,
  sender_identity_id: null,
  provider: "resend" as const,
  channel: "email" as const,
  language: "en",
  provider_template_ref: null,
  provider_template_category: null,
  approval_status: "not_submitted" as const,
  approval_mode: "simulated",
  is_simulated: true,
  rejection_reason: null,
  submitted_at: null,
  decided_at: null,
  version: 1,
  created_at: "2026-12-27T05:25:00.000Z",
  updated_at: "2026-12-27T05:25:00.000Z",
}

describe("communication templates (COM-FE-09)", () => {
  it("scopes template keys and formats placeholders and status badges", () => {
    assert.deepEqual(
      communicationQueryKeys.templatesList(INST_A).slice(0, 4),
      ["institute", INST_A, "communication", "templates"]
    )
    assert.equal(formatTemplatePlaceholder("student_name"), "{{student_name}}")
    assert.equal(getTemplateStatusBadge("active").tone, "success")
    assert.equal(getApprovalStatusBadge("pending_approval").tone, "warning")
    assert.equal(getApprovalStatusBadge("rejected").tone, "danger")
  })

  it("calls all documented institute template and approval endpoints", async () => {
    const calls: Array<{ method: string | undefined; url: string | undefined }> = []
    const originalAdapter = http.defaults.adapter

    http.defaults.adapter = async (config) => {
      calls.push({ method: config.method, url: config.url })

      if (config.url?.endsWith("/templates/variables")) {
        return {
          data: {
            data: {
              variables: [
                {
                  id: "student_name",
                  type: "string",
                  privacy: "recipient",
                  channels: ["in_app", "email", "sms", "whatsapp"],
                  sampleValue: "Aarav Sharma",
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

      if (config.url?.endsWith("/templates") && config.method === "get") {
        return {
          data: {
            data: {
              templates: [SAMPLE_TEMPLATE],
              pagination: { limit: 20, offset: 0, total: 1, has_more: false },
            },
          },
          status: 200,
          statusText: "OK",
          headers: {},
          config,
        }
      }

      if (config.url?.endsWith("/restore-default")) {
        return {
          data: { data: { restored: true, disabled_override_count: 1 } },
          status: 200,
          statusText: "OK",
          headers: {},
          config,
        }
      }

      if (config.url?.endsWith("/preview")) {
        return {
          data: {
            data: {
              template_id: TPL_ID,
              template_key: "fees.payment_received",
              channel: "email",
              language: "en",
              version_number: 1,
              rendered: { subject: "Receipt for Aarav Sharma", text: "Received 15000" },
              variables_used: { student_name: "Aarav Sharma" },
              informational_only: true,
            },
          },
          status: 200,
          statusText: "OK",
          headers: {},
          config,
        }
      }

      if (config.url?.endsWith("/templates/approvals") && config.method === "get") {
        return {
          data: { data: { approvals: [SAMPLE_APPROVAL] } },
          status: 200,
          statusText: "OK",
          headers: {},
          config,
        }
      }

      if (config.url?.includes("/approvals")) {
        return {
          data: { data: SAMPLE_APPROVAL },
          status: 200,
          statusText: "OK",
          headers: {},
          config,
        }
      }

      return {
        data: { data: SAMPLE_TEMPLATE },
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      }
    }

    try {
      await listTemplateVariables(INST_A)
      await listTemplates(INST_A, { channel: "email" })
      await customizeTemplate(INST_A, {
        system_template_id: TPL_ID,
        content: { subject: "Hi", text: "Hello" },
      })
      await updateDraftTemplate(INST_A, TPL_ID, {
        expected_revision: 1,
        name: "Updated name",
      })
      await createTemplateVersion(INST_A, TPL_ID, {
        content: { subject: "Hi v2", text: "Hello v2" },
      })
      const rendered = await previewTemplate(INST_A, TPL_ID, {
        variables: { student_name: "Aarav" },
      })
      assert.equal(rendered.informational_only, true)
      await activateTemplate(INST_A, TPL_ID, 1)
      await archiveTemplate(INST_A, TPL_ID)
      await restoreDefaultTemplate(INST_A, {
        template_key: "fees.payment_received",
        channel: "email",
        language: "en",
      })
      await listTemplateApprovals(INST_A, TPL_ID)
      await createTemplateApproval(INST_A, {
        template_id: TPL_ID,
        provider_config_id: PROVIDER_ID,
        is_simulated: true,
      })
      await simulateTemplateApprovalOutcome(INST_A, APPROVAL_ID, {
        expected_version: 1,
        outcome: "approved",
      })

      assert.deepEqual(
        calls.map((c) => [c.method, c.url]),
        [
          ["get", `/institutes/${INST_A}/communication/templates/variables`],
          ["get", `/institutes/${INST_A}/communication/templates`],
          ["post", `/institutes/${INST_A}/communication/templates/customize`],
          ["patch", `/institutes/${INST_A}/communication/templates/${TPL_ID}`],
          ["post", `/institutes/${INST_A}/communication/templates/${TPL_ID}/versions`],
          ["post", `/institutes/${INST_A}/communication/templates/${TPL_ID}/preview`],
          ["post", `/institutes/${INST_A}/communication/templates/${TPL_ID}/activate`],
          ["post", `/institutes/${INST_A}/communication/templates/${TPL_ID}/archive`],
          ["post", `/institutes/${INST_A}/communication/templates/restore-default`],
          ["get", `/institutes/${INST_A}/communication/templates/approvals`],
          ["post", `/institutes/${INST_A}/communication/templates/approvals`],
          [
            "post",
            `/institutes/${INST_A}/communication/templates/approvals/${APPROVAL_ID}/simulate-outcome`,
          ],
        ]
      )
    } finally {
      http.defaults.adapter = originalAdapter
    }
  })

  it("rejects invalid template IDs before transport", async () => {
    await assert.rejects(
      () => activateTemplate(INST_A, "invalid", 1),
      (error: unknown) =>
        error instanceof HttpError && error.code === "VALIDATION_ERROR"
    )
  })
})
