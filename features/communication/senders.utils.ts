import type { ExternalCommunicationChannel } from "./channel-settings.types"
import type { SafeProviderConfig } from "./providers.types"
import type {
  SafeSenderIdentity,
  SenderActivationStatus,
  SenderIdentityType,
  SenderVerificationStatus,
} from "./senders.types"

export function getIdentityTypesForChannel(
  channel: ExternalCommunicationChannel
): ReadonlyArray<{ value: SenderIdentityType; label: string }> {
  switch (channel) {
    case "email":
      return [
        { value: "email_address", label: "Email address" },
        { value: "email_domain", label: "Email domain" },
      ]
    case "sms":
      return [{ value: "sms_sender_id", label: "SMS sender ID / header" }]
    case "whatsapp":
      return [{ value: "whatsapp_phone", label: "WhatsApp phone (E.164)" }]
  }
}

export function formatIdentityTypeLabel(type: SenderIdentityType): string {
  switch (type) {
    case "email_address":
      return "Email address"
    case "email_domain":
      return "Email domain"
    case "sms_sender_id":
      return "SMS sender ID"
    case "whatsapp_phone":
      return "WhatsApp phone"
  }
}

export function getVerificationStatusBadge(status: SenderVerificationStatus): {
  label: string
  tone: "success" | "warning" | "danger" | "neutral"
} {
  switch (status) {
    case "verified":
      return { label: "Verified", tone: "success" }
    case "pending_verification":
      return { label: "Pending verification", tone: "warning" }
    case "rejected":
      return { label: "Rejected", tone: "danger" }
    case "revoked":
      return { label: "Revoked", tone: "danger" }
    case "unverified":
      return { label: "Unverified", tone: "neutral" }
  }
}

export function getActivationStatusBadge(status: SenderActivationStatus): {
  label: string
  tone: "success" | "warning" | "danger" | "neutral"
} {
  switch (status) {
    case "active":
      return { label: "Active", tone: "success" }
    case "inactive":
      return { label: "Inactive", tone: "neutral" }
    case "disabled":
      return { label: "Disabled", tone: "neutral" }
  }
}

export function describeSenderReadiness(
  sender: SafeSenderIdentity,
  provider?: SafeProviderConfig | null
): { label: string; tone: "success" | "warning" | "danger" | "neutral" } {
  if (sender.activation_status === "disabled") {
    return { label: "Disabled", tone: "neutral" }
  }
  if (
    sender.verification_status === "rejected" ||
    sender.verification_status === "revoked"
  ) {
    return { label: "Not eligible", tone: "danger" }
  }
  if (sender.verification_status !== "verified") {
    return { label: "Awaiting verification", tone: "warning" }
  }
  if (sender.activation_status !== "active") {
    return { label: "Ready to activate", tone: "warning" }
  }
  if (provider && (provider.status === "disabled" || provider.status === "invalid")) {
    return { label: "Provider unavailable", tone: "danger" }
  }
  if (sender.is_simulated || sender.verification_mode === "simulated") {
    return { label: "Simulated ready", tone: "warning" }
  }
  return { label: "Active", tone: "success" }
}
