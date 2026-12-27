import { formatMicroPaiseInr } from "./requests.utils"
import type {
  CreditLedgerEntry,
  CreditLedgerTransactionType,
  CreditPurchaseFundingStatus,
  CreditPurchasePaymentStatus,
  CreditPurchaseStatus,
} from "./credits.types"

export const CREDIT_TRANSACTION_TYPE_LABELS: Readonly<
  Record<CreditLedgerTransactionType, string>
> = {
  verified_funding: "Credit purchase",
  verified_test_purchase: "Test purchase",
  reservation: "Credit hold",
  settlement: "Communication charge",
  release: "Hold released",
  adjustment: "Credit adjustment",
  compensating_adjustment: "Compensating adjustment",
}

export const CREDIT_TRANSACTION_TYPE_DESCRIPTIONS: Readonly<
  Record<CreditLedgerTransactionType, string>
> = {
  verified_funding:
    "Prepaid credits added after verified payment capture.",
  verified_test_purchase:
    "Test-mode credit funding entry.",
  reservation:
    "Internal hold placed on available credits for pending communication. Not a completed debit.",
  settlement:
    "Finalized charge settled from verified billable communication.",
  release:
    "Previously reserved credits returned to available balance. Not a refund.",
  adjustment:
    "Authorized platform credit adjustment.",
  compensating_adjustment:
    "Compensating entry correcting an earlier accounting movement.",
}

export function getCreditTransactionTypeLabel(
  type: CreditLedgerTransactionType
): string {
  return CREDIT_TRANSACTION_TYPE_LABELS[type] ?? type.replaceAll("_", " ")
}

export type CreditDirectionMeta = {
  kind: "added" | "deducted" | "held" | "released" | "neutral"
  /** Explicit text indicator so direction never relies on color alone. */
  label: string
  /** Optional sign prefix derived strictly from actual backend deltas. */
  sign: "+" | "−" | ""
  tone: "success" | "danger" | "warning" | "neutral"
}

/**
 * Derives human-readable movement direction strictly from backend-provided
 * `available_balance_delta_micro_paise` and `reserved_balance_delta_micro_paise`.
 * Never guesses signs solely from transaction type.
 */
export function getLedgerEntryDirection(
  entry: Pick<
    CreditLedgerEntry,
    | "available_balance_delta_micro_paise"
    | "reserved_balance_delta_micro_paise"
    | "amount_micro_paise"
  >
): CreditDirectionMeta {
  const zero = BigInt(0)
  const availDelta = BigInt(entry.available_balance_delta_micro_paise)
  const resDelta = BigInt(entry.reserved_balance_delta_micro_paise)

  // Internal hold: available goes down, reserved goes up by matching movement.
  if (availDelta < zero && resDelta > zero) {
    return { kind: "held", label: "Held", sign: "", tone: "warning" }
  }
  // Hold release: reserved goes down, available goes up.
  if (availDelta > zero && resDelta < zero) {
    return { kind: "released", label: "Released", sign: "", tone: "neutral" }
  }
  // Completed charge settling a hold (reserved decreases, available unchanged) or direct debit.
  if (availDelta < zero || resDelta < zero) {
    return { kind: "deducted", label: "Deducted", sign: "−", tone: "danger" }
  }
  // Credit added to available balance.
  if (availDelta > zero) {
    return { kind: "added", label: "Added", sign: "+", tone: "success" }
  }
  if (resDelta > zero) {
    return { kind: "held", label: "Held", sign: "", tone: "warning" }
  }
  return { kind: "neutral", label: "Recorded", sign: "", tone: "neutral" }
}

/**
 * Formats a micro-paise integer string safely as INR without displaying `₹0.00`
 * for null/unavailable values. Uses `BigInt` via `formatMicroPaiseInr`.
 */
export function formatSignedMicroPaiseDelta(
  value: string | null | undefined
): string {
  if (!value || !/^-?[0-9]+$/.test(value)) {
    return "—"
  }
  const amount = BigInt(value)
  if (amount === BigInt(0)) {
    return "₹0.00"
  }
  const absFormatted = formatMicroPaiseInr(
    (amount < BigInt(0) ? -amount : amount).toString()
  )
  if (!absFormatted) {
    return "—"
  }
  return amount > BigInt(0) ? `+${absFormatted}` : `−${absFormatted}`
}

export function isPositiveMicroPaise(value: string | null | undefined): boolean {
  if (!value || !/^-?[0-9]+$/.test(value)) {
    return false
  }
  return BigInt(value) > BigInt(0)
}

export function isZeroMicroPaise(value: string | null | undefined): boolean {
  if (!value || !/^-?[0-9]+$/.test(value)) {
    return false
  }
  return BigInt(value) === BigInt(0)
}

export function getPurchaseStatusMeta(status: CreditPurchaseStatus): {
  label: string
  tone: "success" | "warning" | "danger" | "neutral"
} {
  switch (status) {
    case "paid":
      return { label: "Paid", tone: "success" }
    case "pending":
    case "initializing":
    case "order_creating":
      return { label: "Pending", tone: "warning" }
    case "reconciliation_required":
      return { label: "Needs reconciliation", tone: "warning" }
    case "financial_exception":
      return { label: "Financial review", tone: "danger" }
    case "failed":
      return { label: "Failed", tone: "danger" }
    default:
      return { label: status, tone: "neutral" }
  }
}

export function getPaymentStatusMeta(status: CreditPurchasePaymentStatus): {
  label: string
  tone: "success" | "warning" | "danger" | "neutral"
} {
  switch (status) {
    case "captured":
      return { label: "Captured", tone: "success" }
    case "authorized":
      return { label: "Authorized (uncaptured)", tone: "warning" }
    case "pending":
      return { label: "Pending", tone: "warning" }
    case "failed":
      return { label: "Failed", tone: "danger" }
    case "refunded":
      return { label: "Refunded", tone: "neutral" }
    case "disputed":
      return { label: "Disputed", tone: "danger" }
    default:
      return { label: status, tone: "neutral" }
  }
}

export function getFundingStatusMeta(status: CreditPurchaseFundingStatus): {
  label: string
  tone: "success" | "warning"
} {
  return status === "funded"
    ? { label: "Credited", tone: "success" }
    : { label: "Not credited", tone: "warning" }
}
