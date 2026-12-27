import { formatMicroPaiseInr } from "./requests.utils"
import type {
  CreditLedgerEntry,
  CreditLedgerTransactionType,
  CreditPurchaseCheckoutOrder,
  CreditPurchaseFundingStatus,
  CreditPurchasePaymentStatus,
  CreditPurchaseRecord,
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

const MICRO_PAISE_PER_INR = BigInt("100000000")
const MICRO_PAISE_PER_PAISE = BigInt("1000000")

/**
 * Exact string-based INR → micro-paise parser (`1 INR = 100,000,000 micro-paise`).
 * Accepts whole rupees or up to 2 decimal places (whole paise) with ZERO floating-point math.
 */
export function parseInrInputToMicroPaise(
  raw: string
): { ok: true; microPaise: string; paise: number } | { ok: false; error: string } {
  const cleaned = raw.trim().replaceAll(",", "")
  if (!cleaned) {
    return { ok: false, error: "Enter a purchase amount in INR." }
  }
  if (cleaned.startsWith("-")) {
    return { ok: false, error: "Purchase amount must be greater than zero." }
  }
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(cleaned)
  if (!match) {
    return {
      ok: false,
      error: "Enter a valid INR amount with up to 2 decimal places (whole paise).",
    }
  }
  const rupees = BigInt(match[1]!)
  const paiseStr = (match[2] ?? "").padEnd(2, "0")
  const paiseFraction = BigInt(paiseStr)
  const totalMicroPaise =
    rupees * MICRO_PAISE_PER_INR + paiseFraction * MICRO_PAISE_PER_PAISE
  if (totalMicroPaise <= BigInt(0)) {
    return { ok: false, error: "Purchase amount must be greater than zero." }
  }
  const totalPaise = totalMicroPaise / MICRO_PAISE_PER_PAISE
  if (totalPaise > BigInt(Number.MAX_SAFE_INTEGER)) {
    return { ok: false, error: "Amount exceeds the supported limit." }
  }
  return {
    ok: true,
    microPaise: totalMicroPaise.toString(),
    paise: Number(totalPaise),
  }
}

export function formatPaiseInr(paise: number | null | undefined): string {
  if (
    paise === null ||
    paise === undefined ||
    !Number.isSafeInteger(paise) ||
    paise < 0
  ) {
    return "—"
  }
  return (
    formatMicroPaiseInr((BigInt(paise) * MICRO_PAISE_PER_PAISE).toString()) ??
    "—"
  )
}

export function generatePurchaseIdempotencyKey(): string {
  const random =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
  return `comm-credit-${random}`
}

export function isCheckoutOrderResponse(
  result: unknown
): result is CreditPurchaseCheckoutOrder {
  return Boolean(
    result &&
      typeof result === "object" &&
      "razorpay_order_id" in result &&
      typeof (result as CreditPurchaseCheckoutOrder).razorpay_order_id ===
        "string" &&
      "razorpay_key_id" in result
  )
}

export function isPurchaseTerminal(
  purchase: Pick<CreditPurchaseRecord, "purchase_status" | "funding_status">
): boolean {
  return (
    purchase.funding_status === "funded" ||
    purchase.purchase_status === "paid" ||
    purchase.purchase_status === "failed" ||
    purchase.purchase_status === "financial_exception"
  )
}

export function canResumePurchaseCheckout(
  purchase: Pick<
    CreditPurchaseRecord,
    "purchase_status" | "funding_status" | "gateway_order_id"
  >
): boolean {
  return (
    purchase.funding_status !== "funded" &&
    Boolean(purchase.gateway_order_id) &&
    (purchase.purchase_status === "pending" ||
      purchase.purchase_status === "reconciliation_required")
  )
}

export function canReconcilePurchase(
  purchase: Pick<CreditPurchaseRecord, "purchase_status" | "funding_status">
): boolean {
  return (
    purchase.funding_status !== "funded" &&
    purchase.purchase_status !== "financial_exception" &&
    purchase.purchase_status !== "initializing"
  )
}

const PURCHASE_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  CREDIT_PURCHASES_UNAVAILABLE:
    "Online credit purchases are not enabled on this server yet. Contact your administrator to configure Razorpay test or live credentials.",
  PREPAID_CREDITS_NOT_ENTITLED:
    "Your current subscription plan does not include prepaid communication credits.",
  PURCHASE_BRANCH_ACCESS_DENIED:
    "Institute-wide (all-branch) access or owner role is required to purchase communication credits.",
  PURCHASE_AMOUNT_OUTSIDE_POLICY:
    "The entered amount is outside the configured minimum or maximum purchase limits.",
  PURCHASE_AMOUNT_PRECISION_INVALID:
    "Purchase amount must be an exact whole paise amount (up to 2 decimal places).",
  PURCHASE_IDEMPOTENCY_CONFLICT:
    "This payment attempt conflicted with an earlier amount. Start a fresh purchase attempt.",
  PURCHASE_RECONCILIATION_REQUIRED:
    "Order creation outcome is uncertain. Refresh or reconcile your existing purchase before trying again.",
  PAYMENT_SIGNATURE_INVALID:
    "Payment verification failed because the signature could not be validated. Do not pay again until you check purchase status.",
  PAYMENT_DETAILS_MISMATCH:
    "Provider payment details did not match this purchase order. Please contact support before retrying.",
  PAYMENT_NOT_CAPTURED:
    "Payment has not been captured yet. Credits are added only after captured payment verification.",
  PURCHASE_FUNDING_FAILED:
    "Payment was captured, but credit allocation requires reconciliation. Do not pay again.",
}

export function getCreditPurchaseErrorMessage(
  error: unknown,
  fallback: string
): string {
  if (error && typeof error === "object" && "code" in error) {
    const code = (error as { code?: unknown }).code
    if (typeof code === "string" && PURCHASE_ERROR_MESSAGES[code]) {
      return PURCHASE_ERROR_MESSAGES[code]
    }
  }
  return fallback
}
