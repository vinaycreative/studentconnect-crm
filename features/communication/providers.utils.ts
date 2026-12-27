import type { ExternalCommunicationChannel } from "./channel-settings.types"
import type {
  CommunicationProviderId,
  CommunicationProviderStatus,
} from "./providers.types"

export type ProviderConfigFieldSpec = {
  key: string
  label: string
  type: "text" | "number" | "boolean" | "select"
  required?: boolean
  defaultValue?: string | number | boolean
  placeholder?: string
  description?: string
  options?: ReadonlyArray<{ value: string; label: string }>
}

export type ProviderCredentialFieldSpec = {
  key: string
  label: string
  required?: boolean
  placeholder?: string
  description?: string
}

export type ProviderFormSpec = {
  channel: ExternalCommunicationChannel
  provider: CommunicationProviderId
  label: string
  configFields: readonly ProviderConfigFieldSpec[]
  credentialFields: readonly ProviderCredentialFieldSpec[]
}

/**
 * Exact non-secret config and sensitive credential fields aligned with
 * backend `src/modules/communication/providers/registry.ts`.
 * Deferred `ses` is intentionally excluded from institute creation forms.
 */
export const PROVIDER_FORM_SPECS: readonly ProviderFormSpec[] = [
  {
    channel: "email",
    provider: "resend",
    label: "Resend",
    configFields: [
      {
        key: "sending_domain",
        label: "Sending domain",
        type: "text",
        required: true,
        placeholder: "mail.example.com",
      },
      {
        key: "account_ref",
        label: "Account reference",
        type: "text",
        placeholder: "Optional provider reference",
      },
      {
        key: "daily_quota_limit",
        label: "Daily quota limit",
        type: "number",
        placeholder: "Optional",
      },
      {
        key: "monthly_quota_limit",
        label: "Monthly quota limit",
        type: "number",
        placeholder: "Optional",
      },
      {
        key: "rate_limit_per_second",
        label: "Rate limit / second",
        type: "number",
        placeholder: "Optional",
      },
    ],
    credentialFields: [
      {
        key: "api_key",
        label: "API key",
        required: true,
        placeholder: "Minimum 10 characters",
      },
      {
        key: "webhook_signing_secret",
        label: "Webhook signing secret",
        placeholder: "Optional (minimum 24 characters)",
      },
    ],
  },
  {
    channel: "email",
    provider: "smtp",
    label: "SMTP",
    configFields: [
      {
        key: "host",
        label: "SMTP host",
        type: "text",
        required: true,
        placeholder: "smtp.example.com",
      },
      {
        key: "port",
        label: "Port",
        type: "number",
        required: true,
        defaultValue: 587,
        placeholder: "587",
      },
      {
        key: "secure",
        label: "Use TLS/SSL on connect (secure)",
        type: "boolean",
        defaultValue: true,
      },
      {
        key: "require_tls",
        label: "Require STARTTLS",
        type: "boolean",
        defaultValue: true,
      },
      {
        key: "connection_timeout_ms",
        label: "Connection timeout (ms)",
        type: "number",
        defaultValue: 10000,
        description: "Between 1,000 and 30,000 ms.",
      },
    ],
    credentialFields: [
      {
        key: "username",
        label: "Username",
        required: true,
      },
      {
        key: "password",
        label: "Password",
        required: true,
      },
    ],
  },
  {
    channel: "sms",
    provider: "msg91",
    label: "MSG91",
    configFields: [
      {
        key: "route",
        label: "Route",
        type: "select",
        defaultValue: "transactional",
        options: [
          { value: "transactional", label: "Transactional" },
          { value: "promotional", label: "Promotional" },
        ],
      },
      {
        key: "country_code",
        label: "Country code",
        type: "text",
        defaultValue: "91",
        placeholder: "91",
      },
      {
        key: "region",
        label: "Region (ISO 2-letter)",
        type: "text",
        defaultValue: "IN",
        placeholder: "IN",
      },
      {
        key: "dlt_entity_id",
        label: "DLT Principal Entity ID",
        type: "text",
        placeholder: "Optional (10–25 digits)",
      },
      {
        key: "daily_quota_limit",
        label: "Daily quota limit",
        type: "number",
        placeholder: "Optional",
      },
      {
        key: "monthly_quota_limit",
        label: "Monthly quota limit",
        type: "number",
        placeholder: "Optional",
      },
      {
        key: "rate_limit_per_second",
        label: "Rate limit / second",
        type: "number",
        placeholder: "Optional",
      },
    ],
    credentialFields: [
      {
        key: "auth_key",
        label: "Auth key",
        required: true,
        placeholder: "Minimum 8 characters",
      },
      {
        key: "webhook_secret",
        label: "Webhook secret",
        placeholder: "Optional (minimum 24 characters)",
      },
    ],
  },
  {
    channel: "whatsapp",
    provider: "meta_cloud",
    label: "Meta Cloud API",
    configFields: [
      {
        key: "waba_id",
        label: "WhatsApp Business Account ID (WABA ID)",
        type: "text",
        required: true,
        placeholder: "Numeric ID (5–32 digits)",
      },
      {
        key: "api_version",
        label: "Graph API version",
        type: "text",
        defaultValue: "v27.0",
        placeholder: "v27.0",
      },
      {
        key: "account_ref",
        label: "Account reference",
        type: "text",
        placeholder: "Optional reference",
      },
      {
        key: "daily_quota_limit",
        label: "Daily quota limit",
        type: "number",
        placeholder: "Optional",
      },
      {
        key: "monthly_quota_limit",
        label: "Monthly quota limit",
        type: "number",
        placeholder: "Optional",
      },
      {
        key: "rate_limit_per_second",
        label: "Rate limit / second",
        type: "number",
        placeholder: "Optional",
      },
    ],
    credentialFields: [
      {
        key: "access_token",
        label: "Access token",
        required: true,
        placeholder: "Minimum 16 characters",
      },
      {
        key: "app_secret",
        label: "App secret",
        placeholder: "Optional (minimum 16 characters)",
      },
      {
        key: "webhook_verify_token",
        label: "Webhook verify token",
        placeholder: "Optional (minimum 24 characters)",
      },
    ],
  },
  {
    channel: "whatsapp",
    provider: "msg91",
    label: "MSG91",
    configFields: [
      {
        key: "account_ref",
        label: "Account reference",
        type: "text",
        placeholder: "Optional reference",
      },
      {
        key: "integrated_number",
        label: "Integrated WhatsApp number",
        type: "text",
        placeholder: "Optional E.164 number",
      },
      {
        key: "daily_quota_limit",
        label: "Daily quota limit",
        type: "number",
        placeholder: "Optional",
      },
      {
        key: "monthly_quota_limit",
        label: "Monthly quota limit",
        type: "number",
        placeholder: "Optional",
      },
      {
        key: "rate_limit_per_second",
        label: "Rate limit / second",
        type: "number",
        placeholder: "Optional",
      },
    ],
    credentialFields: [
      {
        key: "auth_key",
        label: "Auth key",
        required: true,
        placeholder: "Minimum 8 characters",
      },
      {
        key: "webhook_secret",
        label: "Webhook secret",
        placeholder: "Optional (minimum 24 characters)",
      },
    ],
  },
] as const

export function getProviderFormSpecsForChannel(
  channel: ExternalCommunicationChannel
): readonly ProviderFormSpec[] {
  return PROVIDER_FORM_SPECS.filter((spec) => spec.channel === channel)
}

export function getProviderFormSpec(
  channel: ExternalCommunicationChannel,
  provider: CommunicationProviderId
): ProviderFormSpec | null {
  return (
    PROVIDER_FORM_SPECS.find(
      (spec) => spec.channel === channel && spec.provider === provider
    ) ?? null
  )
}

export function getProviderStatusBadge(status: CommunicationProviderStatus): {
  label: string
  tone: "success" | "warning" | "danger" | "neutral"
} {
  switch (status) {
    case "active":
      return { label: "Active", tone: "success" }
    case "verified":
      return { label: "Verified", tone: "success" }
    case "validated":
      return { label: "Validated", tone: "warning" }
    case "draft":
      return { label: "Draft", tone: "neutral" }
    case "disabled":
      return { label: "Disabled", tone: "neutral" }
    case "invalid":
      return { label: "Invalid", tone: "danger" }
  }
}

export function buildProviderConfigPayload(
  spec: ProviderFormSpec,
  values: Record<string, string | boolean>
): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  for (const field of spec.configFields) {
    const raw = values[field.key]
    if (field.type === "boolean") {
      result[field.key] = raw === true
      continue
    }
    const text = typeof raw === "string" ? raw.trim() : ""
    if (!text) {
      continue
    }
    if (field.type === "number") {
      const parsed = Number(text)
      if (!Number.isNaN(parsed)) {
        result[field.key] = parsed
      }
      continue
    }
    result[field.key] = text
  }
  return result
}

export function buildProviderCredentialsPayload(
  spec: ProviderFormSpec,
  values: Record<string, string>
): Record<string, string> {
  const result: Record<string, string> = {}
  for (const field of spec.credentialFields) {
    const value = (values[field.key] ?? "").trim()
    if (value.length > 0) {
      result[field.key] = value
    }
  }
  return result
}
