import type {
  CommunicationChannelEntitlement,
  ProviderOwnershipModel,
} from "./channel-settings.types"

const PROVIDER_LABELS: Readonly<Record<string, string>> = {
  resend: "Resend",
  smtp: "SMTP",
  ses: "Amazon SES",
  msg91: "MSG91",
  meta_cloud: "Meta Cloud API",
}

const PROVIDER_REASON_DESCRIPTIONS: Readonly<Record<string, string>> = {
  CHANNEL_DISABLED:
    "This channel is currently turned off in institute communication settings.",
  PROVIDER_NOT_SELECTED:
    "No provider is selected for this channel yet. Configure or select a provider to make it ready.",
  PROVIDER_UNAVAILABLE:
    "The selected provider is currently unavailable or disabled.",
  PROVIDER_INVALID:
    "The selected provider configuration is invalid and must be updated.",
  PROVIDER_NOT_VERIFIED:
    "The selected provider has not been verified yet.",
  SIMULATED_ONLY:
    "Configured in simulation mode only. Messages will not be sent externally.",
  INTEGRATION_NOT_IMPLEMENTED:
    "Live external delivery for this provider is not enabled on the server.",
}

const INTEGRATION_STATUS_LABELS: Readonly<Record<string, string>> = {
  adapter_ready_dispatch_disabled: "Dispatch disabled",
  deferred: "Deferred",
  simulated_only: "Simulated only",
  ready: "Ready",
}

export function formatProviderName(provider: string | null | undefined): string {
  if (!provider) {
    return "Not selected"
  }
  return PROVIDER_LABELS[provider] ?? provider.replaceAll("_", " ")
}

export function formatOwnershipModelLabel(
  model: ProviderOwnershipModel | null | undefined
): string {
  if (model === "managed") {
    return "StudentConnect-managed"
  }
  if (model === "institute") {
    return "Institute-owned"
  }
  return "Not selected"
}

export function formatProviderReason(reason: string | null | undefined): string {
  if (!reason) {
    return "Provider status unavailable."
  }
  return (
    PROVIDER_REASON_DESCRIPTIONS[reason] ??
    reason.toLowerCase().replaceAll("_", " ")
  )
}

export function formatIntegrationStatus(status: string): string {
  return (
    INTEGRATION_STATUS_LABELS[status] ?? status.replaceAll("_", " ")
  )
}

export type ExternalAvailabilityBadge = {
  label: string
  tone: "success" | "warning" | "danger" | "neutral"
  explanation: string
}

/**
 * Formats backend-provided channel entitlement and provider readiness without
 * independently reproducing backend routing or subscription logic.
 */
export function describeExternalChannelAvailability(
  instituteEnabled: boolean,
  entitlement: CommunicationChannelEntitlement | null | undefined
): ExternalAvailabilityBadge {
  if (!entitlement) {
    return {
      label: "Availability unknown",
      tone: "neutral",
      explanation:
        "Effective availability could not be loaded for this channel.",
    }
  }

  if (entitlement.unavailable_reason === "SUBSCRIPTION_INACTIVE") {
    return {
      label: "Subscription inactive",
      tone: "danger",
      explanation:
        "An active subscription or trial is required before this channel can send.",
    }
  }

  if (entitlement.unavailable_reason === "CHANNEL_ENTITLEMENT_DISABLED") {
    return {
      label: "Not in plan",
      tone: "danger",
      explanation:
        "This channel is not enabled on the institute's current subscription plan.",
    }
  }

  if (!instituteEnabled) {
    return {
      label: "Disabled",
      tone: "neutral",
      explanation:
        "Turned off in institute settings. No new messages will be sent through this channel.",
    }
  }

  const { available, simulated_available: simulatedAvailable, reason } =
    entitlement.provider_account

  if (available) {
    return {
      label: "Available for delivery",
      tone: "success",
      explanation: "Provider is configured and available for permitted delivery.",
    }
  }

  if (simulatedAvailable) {
    return {
      label: "Simulated only",
      tone: "warning",
      explanation: formatProviderReason(reason),
    }
  }

  if (reason === "PROVIDER_NOT_SELECTED") {
    return {
      label: "Not configured",
      tone: "warning",
      explanation: formatProviderReason(reason),
    }
  }

  if (
    reason === "PROVIDER_NOT_VERIFIED" ||
    reason === "PROVIDER_INVALID" ||
    reason === "PROVIDER_UNAVAILABLE" ||
    reason === "INTEGRATION_NOT_IMPLEMENTED"
  ) {
    return {
      label: "Configured but unavailable",
      tone: "warning",
      explanation: formatProviderReason(reason),
    }
  }

  return {
    label: "Configured but unavailable",
    tone: "neutral",
    explanation: formatProviderReason(reason),
  }
}

export function describeSubscriptionEntitlement(
  entitlement: CommunicationChannelEntitlement | null | undefined,
  canReadEntitlements: boolean
): {
  label: string
  tone: "success" | "danger" | "neutral"
} {
  if (!canReadEntitlements) {
    return { label: "Permission required", tone: "neutral" }
  }
  if (!entitlement) {
    return { label: "Unavailable", tone: "neutral" }
  }
  if (entitlement.enabled) {
    return { label: "Included in plan", tone: "success" }
  }
  if (entitlement.unavailable_reason === "SUBSCRIPTION_INACTIVE") {
    return { label: "Subscription inactive", tone: "danger" }
  }
  return { label: "Restricted by plan", tone: "danger" }
}
