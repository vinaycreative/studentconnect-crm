import type { AudienceSelectionValue } from "./audience.types"
import type {
  CommunicationCategory,
  CommunicationChannel,
  CommunicationRecipientCategory,
} from "./communication.types"
import {
  AUTHORITATIVE_TEMPLATE_VARIABLES,
  communicationPreviewPayloadSchema,
} from "./requests.schema"
import type {
  CommunicationPreviewPayload,
  CommunicationRequestType,
  CompositionFormState,
} from "./requests.types"
import type { SafeSenderIdentity, SenderDefault } from "./senders.types"
import type { SafeTemplate } from "./templates.types"

const AUTHORITATIVE_VAR_SET = new Set<string>(AUTHORITATIVE_TEMPLATE_VARIABLES)

export function isAuthoritativeTemplateVariable(variableName: string): boolean {
  return AUTHORITATIVE_VAR_SET.has(variableName)
}

export function canUseCustomComposition(
  channels: readonly CommunicationChannel[]
): boolean {
  return !channels.includes("sms") && !channels.includes("whatsapp")
}

export function deriveDefaultRequestType(
  targets: AudienceSelectionValue["targets"],
  recipientCategories: readonly CommunicationRecipientCategory[]
): CommunicationRequestType {
  if (targets.length === 1 && recipientCategories.length === 1) {
    const targetType = targets[0]!.target.audience_type
    const category = recipientCategories[0]!
    if (
      (targetType === "student" && category === "student") ||
      (targetType === "member" && category === "member") ||
      (targetType === "enquiry" && category === "enquiry")
    ) {
      return "individual"
    }
  }
  return "bulk"
}

export function sanitizeTemplateVariablesForPayload(
  template: Pick<SafeTemplate, "variable_schema">,
  values: Readonly<Record<string, string>>
): Record<string, string> {
  const allowed = new Set(template.variable_schema)
  const clean: Record<string, string> = {}
  for (const [key, raw] of Object.entries(values)) {
    if (isAuthoritativeTemplateVariable(key)) continue
    if (allowed.size > 0 && !allowed.has(key)) continue
    const trimmed = raw.trim()
    if (trimmed.length > 0) {
      clean[key] = trimmed
    }
  }
  return clean
}

export function getDefaultSenderForChannel(
  channel: Exclude<CommunicationChannel, "in_app">,
  senders: readonly SafeSenderIdentity[],
  defaults: readonly SenderDefault[]
): SafeSenderIdentity | null {
  const channelDefault = defaults.find((item) => item.channel === channel)
  if (channelDefault) {
    const matched = senders.find(
      (sender) =>
        sender.id === channelDefault.sender_identity_id &&
        sender.channel === channel
    )
    if (matched) return matched
  }
  return null
}

export type CompositionValidationResult = {
  isValid: boolean
  errors: string[]
}

export function validateCompositionState(input: {
  requestType: CommunicationRequestType
  category: CommunicationCategory
  audience: AudienceSelectionValue
  composition: CompositionFormState
}): CompositionValidationResult {
  const errors: string[] = []
  const { audience, composition } = input

  if (audience.targets.length === 0) {
    errors.push("Select at least one audience target.")
  }
  if (audience.recipient_categories.length === 0) {
    errors.push("Select at least one recipient category.")
  }
  if (audience.channels.length === 0) {
    errors.push("Select at least one communication channel.")
  }

  if (composition.mode === "custom") {
    if (!canUseCustomComposition(audience.channels)) {
      errors.push(
        "Custom content is not allowed for SMS or WhatsApp. Switch to a template."
      )
    }
    if (composition.title.trim().length === 0) {
      errors.push("Enter a message title.")
    }
    if (
      audience.channels.includes("email") &&
      composition.subject.trim().length === 0 &&
      composition.title.trim().length === 0
    ) {
      errors.push("Enter an email subject or message title.")
    }
    if (composition.content.trim().length === 0) {
      errors.push("Enter message content.")
    }
  } else {
    const tpl = composition.selectedTemplate
    if (!tpl) {
      errors.push("Select a compatible active template.")
    } else {
      if (tpl.status !== "active") {
        errors.push("Selected template must be active.")
      }
      if (!audience.channels.includes(tpl.channel)) {
        errors.push(
          `Selected template targets ${tpl.channel}, which is not in the selected channels.`
        )
      }
      const missingMandatory = tpl.mandatory_variables.filter(
        (variable) =>
          !isAuthoritativeTemplateVariable(variable) &&
          !(composition.variables[variable]?.trim().length > 0)
      )
      if (missingMandatory.length > 0) {
        errors.push(
          `Enter required variable${missingMandatory.length === 1 ? "" : "s"}: ${missingMandatory.join(", ")}.`
        )
      }
    }
  }

  if (errors.length === 0) {
    const payload = buildCommunicationPreviewPayload(input)
    if (!payload) {
      errors.push("Composition does not satisfy backend validation rules.")
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  }
}

export function buildCommunicationPreviewPayload(input: {
  requestType: CommunicationRequestType
  category: CommunicationCategory
  audience: AudienceSelectionValue
  composition: CompositionFormState
}): CommunicationPreviewPayload | null {
  const { requestType, category, audience, composition } = input
  if (
    audience.targets.length === 0 ||
    audience.recipient_categories.length === 0 ||
    audience.channels.length === 0
  ) {
    return null
  }

  const candidate = {
    request_type: requestType,
    category,
    channels: audience.channels,
    recipient_categories: audience.recipient_categories,
    targets: audience.targets.map((item) => item.target),
    composition:
      composition.mode === "custom"
        ? {
            mode: "custom" as const,
            title: composition.title.trim(),
            ...(audience.channels.includes("email") &&
            composition.subject.trim().length > 0
              ? { subject: composition.subject.trim() }
              : {}),
            content: composition.content.trim(),
          }
        : composition.selectedTemplate
          ? {
              mode: "template" as const,
              template_id: composition.selectedTemplate.id,
              template_key: composition.selectedTemplate.template_key,
              language: composition.selectedTemplate.language,
              variables: sanitizeTemplateVariablesForPayload(
                composition.selectedTemplate,
                composition.variables
              ),
            }
          : null,
    attachments: [],
  }

  if (!candidate.composition) return null

  const parsed = communicationPreviewPayloadSchema.safeParse(candidate)
  return parsed.success ? parsed.data : null
}

const MICRO_PAISE_PER_INR = BigInt("100000000")

/**
 * Exact BigInt formatter for INR micro-paise decimal strings
 * (`1 INR = 100,000,000 micro-paise` per `docs/api/communication-accounting.md`).
 * Returns `null` when the value is unavailable so missing prices never render as ₹0.00.
 */
export function formatMicroPaiseInr(
  value: string | null | undefined
): string | null {
  if (value === null || value === undefined || !/^-?[0-9]+$/.test(value)) {
    return null
  }
  const amount = BigInt(value)
  const negative = amount < BigInt(0)
  const abs = negative ? -amount : amount
  const rupees = abs / MICRO_PAISE_PER_INR
  const remainder = abs % MICRO_PAISE_PER_INR
  const fractionalRaw = remainder.toString().padStart(8, "0")
  const trimmed = fractionalRaw.replace(/0+$/, "")
  const decimals = trimmed.length <= 2 ? fractionalRaw.slice(0, 2) : trimmed.slice(0, 4)
  return `${negative ? "-" : ""}₹${rupees.toString()}.${decimals}`
}

export function generateIdempotencyKey(): string {
  const random =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
  return `comm-req-${random}`
}

export function hasUnfundedCredits(
  estimate:
    | { estimated_unfunded_micro_paise?: string | null }
    | null
    | undefined
): boolean {
  const raw = estimate?.estimated_unfunded_micro_paise
  if (!raw || !/^-?[0-9]+$/.test(raw)) return false
  return BigInt(raw) > BigInt(0)
}

export function calculateRemainingCreditsMicroPaise(
  availableMicroPaise: string | null | undefined,
  costAfterAllowanceMicroPaise: string | null | undefined
): string | null {
  if (
    !availableMicroPaise ||
    !costAfterAllowanceMicroPaise ||
    !/^-?[0-9]+$/.test(availableMicroPaise) ||
    !/^-?[0-9]+$/.test(costAfterAllowanceMicroPaise)
  ) {
    return null
  }
  return (
    BigInt(availableMicroPaise) - BigInt(costAfterAllowanceMicroPaise)
  ).toString()
}

export function isAmbiguousSubmissionError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false
  const err = error as { status?: number | null; code?: string | null }
  if (err.code === "NETWORK_ERROR" || err.code === "TIMEOUT" || err.code === "ECONNABORTED") {
    return true
  }
  return err.status === null || err.status === 502 || err.status === 503 || err.status === 504
}
