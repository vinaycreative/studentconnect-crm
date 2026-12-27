import type { DeliveryStatus } from "./communication.types"
import { PERMANENT_FAILURE_CODES } from "./deliveries.schema"

const PERMANENT_SET = new Set<string>(PERMANENT_FAILURE_CODES)

export function getDeliveryStatusMeta(status: DeliveryStatus): {
  label: string
  description: string
  tone: "success" | "warning" | "danger" | "neutral"
} {
  switch (status) {
    case "delivered":
      return {
        label: "Delivered",
        description: "Confirmed delivery",
        tone: "success",
      }
    case "provider_accepted":
      return {
        label: "Provider accepted",
        description: "Accepted by provider; final delivery not yet confirmed",
        tone: "warning",
      }
    case "queued":
      return {
        label: "Queued",
        description: "StudentConnect accepted the message for processing",
        tone: "neutral",
      }
    case "processing":
      return {
        label: "Processing",
        description: "Backend is preparing or submitting the message",
        tone: "warning",
      }
    case "deferred":
      return {
        label: "Deferred",
        description: "Temporarily delayed (for example quiet hours)",
        tone: "neutral",
      }
    case "retry_scheduled":
      return {
        label: "Retry scheduled",
        description: "Queued for an automatic retry attempt",
        tone: "warning",
      }
    case "failed":
      return {
        label: "Failed",
        description: "Delivery failed",
        tone: "danger",
      }
    case "uncertain":
      return {
        label: "Unknown outcome",
        description: "No final confirmation — reconciliation required",
        tone: "warning",
      }
    case "suppressed":
      return {
        label: "Suppressed",
        description: "Skipped due to preferences, consent, or policy",
        tone: "neutral",
      }
    case "cancelled":
      return {
        label: "Cancelled",
        description: "Cancelled before submission",
        tone: "neutral",
      }
  }
}

export function canRetryDelivery(record: {
  status: DeliveryStatus
  last_error_code?: string | null
}): boolean {
  if (record.status !== "failed") return false
  if (record.last_error_code && PERMANENT_SET.has(record.last_error_code)) {
    return false
  }
  return true
}

export function canReconcileDelivery(record: {
  status: DeliveryStatus
}): boolean {
  return record.status === "uncertain"
}

export function canCancelDelivery(record: {
  status: DeliveryStatus
}): boolean {
  return (
    record.status === "queued" ||
    record.status === "deferred" ||
    record.status === "retry_scheduled"
  )
}

export function isPermanentDeliveryFailure(
  errorCode: string | null | undefined
): boolean {
  return Boolean(errorCode && PERMANENT_SET.has(errorCode))
}
