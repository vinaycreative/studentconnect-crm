import { zonedDateTimeToIso } from "./requests.utils"
import type {
  CommunicationBillableUnit,
  CommunicationUsagePeriod,
} from "./usage-pricing.types"

export type CalendarMonthOption = {
  /** Stable key (`YYYY-MM`). */
  key: string
  /** Display label (e.g. `December 2026`). */
  label: string
  /** Period range label (e.g. `1 Dec – 31 Dec 2026`). */
  rangeLabel: string
  /** Next reset label (e.g. `1 January 2027`). */
  nextResetLabel: string
  /** Inclusive ISO UTC start timestamp in the institute timezone. */
  from: string
  /** Exclusive ISO UTC end timestamp in the institute timezone. */
  to: string
}

const PRICE_REASON_LABELS: Readonly<Record<string, string>> = {
  PROVIDER_OWNERSHIP_NOT_ENTITLED:
    "Current provider ownership is not included in this subscription.",
  PROVIDER_NOT_AVAILABLE:
    "No active provider is currently available for this channel.",
  PRICE_NOT_CONFIGURED: "No active price is configured for this channel.",
  PRICE_NOT_FOUND: "No active price is configured for this channel.",
}

const BILLING_UNIT_LABELS: Readonly<Record<CommunicationBillableUnit, string>> =
  {
    email_recipient: "Email recipient",
    sms_segment: "SMS segment",
    whatsapp_message: "WhatsApp message",
  }

export function getBillingUnitLabel(unit: CommunicationBillableUnit): string {
  return BILLING_UNIT_LABELS[unit]
}

export function formatPriceUnavailableReason(
  reason: string | null | undefined
): string {
  if (!reason) {
    return "Pricing is currently unavailable."
  }
  return (
    PRICE_REASON_LABELS[reason] ?? reason.toLowerCase().replaceAll("_", " ")
  )
}

/**
 * Computes percentage of monthly allowance used, returning `null` when the
 * allowance is unlimited (`limit === null`), disabled (`limit === 0`), or invalid.
 * Result is clamped to `0–100` for visual progress bars.
 */
export function computeUsagePercent(
  used: number,
  limit: number | null | undefined
): number | null {
  if (
    limit === null ||
    limit === undefined ||
    !Number.isFinite(limit) ||
    limit <= 0 ||
    !Number.isFinite(used) ||
    used < 0
  ) {
    return null
  }
  return Math.min(100, Math.round((used / limit) * 100))
}

/**
 * Calculates units exceeding a finite monthly allowance. Returns `null` when
 * the allowance is unlimited (`null`) or unconfigured.
 */
export function computeAdditionalUnits(
  usedAndReserved: number,
  limit: number | null | undefined
): number | null {
  if (limit === null || limit === undefined || !Number.isFinite(limit)) {
    return null
  }
  return Math.max(0, usedAndReserved - limit)
}

/**
 * Calculates remaining allowance units. Returns `null` when unlimited.
 */
export function computeRemainingAllowance(
  usedAndReserved: number,
  limit: number | null | undefined
): number | null {
  if (limit === null || limit === undefined || !Number.isFinite(limit)) {
    return null
  }
  return Math.max(0, limit - usedAndReserved)
}

export function formatUsageNumber(value: number): string {
  return new Intl.NumberFormat("en-IN").format(value)
}

export function formatSubscriptionStatusLabel(
  status: string | null | undefined
): { label: string; tone: "success" | "warning" | "danger" | "neutral" } {
  switch (status) {
    case "active":
      return { label: "Active", tone: "success" }
    case "trial":
      return { label: "Trial", tone: "warning" }
    case "past_due":
      return { label: "Past due", tone: "warning" }
    case "expired":
      return { label: "Expired", tone: "danger" }
    case "cancelled":
      return { label: "Cancelled", tone: "danger" }
    case "suspended":
      return { label: "Suspended", tone: "danger" }
    case "unsubscribed":
      return { label: "No active plan", tone: "neutral" }
    default:
      return {
        label: status ? status.replaceAll("_", " ") : "Unknown",
        tone: "neutral",
      }
  }
}

export function formatUsagePeriodBounds(
  periodStart: string,
  periodEnd: string,
  timeZone: string
): { rangeLabel: string; nextResetLabel: string } {
  const startDate = new Date(periodStart)
  const endDate = new Date(periodEnd)
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return { rangeLabel: "—", nextResetLabel: "—" }
  }

  // `periodEnd` is exclusive (midnight on the 1st of next month).
  const inclusiveEndDate = new Date(endDate.getTime() - 1000)
  try {
    const startFmt = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      day: "numeric",
      month: "short",
    }).format(startDate)
    const endFmt = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(inclusiveEndDate)
    const resetFmt = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(endDate)
    return {
      rangeLabel: `${startFmt} – ${endFmt}`,
      nextResetLabel: resetFmt,
    }
  } catch {
    return { rangeLabel: "—", nextResetLabel: "—" }
  }
}

function getYearMonthInTimezone(
  now: Date,
  timeZone: string
): { year: number; month: number } {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
    }).formatToParts(now)
    const map: Record<string, string> = {}
    for (const part of parts) {
      if (part.type !== "literal") map[part.type] = part.value
    }
    return { year: Number(map.year), month: Number(map.month) }
  } catch {
    return { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 }
  }
}

/**
 * Generates recent calendar-month query windows in the institute's IANA
 * timezone for filtering `GET /communication/usage`.
 */
export function buildRecentMonthOptions(
  timeZone: string,
  count = 6,
  now: Date = new Date()
): CalendarMonthOption[] {
  const safeTimezone = timeZone || "UTC"
  const { year: startYear, month: startMonth } = getYearMonthInTimezone(
    now,
    safeTimezone
  )

  const options: CalendarMonthOption[] = []
  for (let i = 0; i < count; i += 1) {
    const totalMonths = startYear * 12 + (startMonth - 1) - i
    const year = Math.floor(totalMonths / 12)
    const monthIndex = ((totalMonths % 12) + 12) % 12
    const month = monthIndex + 1

    const nextTotalMonths = totalMonths + 1
    const nextYear = Math.floor(nextTotalMonths / 12)
    const nextMonth = ((nextTotalMonths % 12) + 12) % 12 + 1

    const fromStr = `${year}-${String(month).padStart(2, "0")}-01`
    const toStr = `${nextYear}-${String(nextMonth).padStart(2, "0")}-01`

    const from =
      zonedDateTimeToIso(fromStr, "00:00", safeTimezone) ??
      new Date(Date.UTC(year, monthIndex, 1)).toISOString()
    const to =
      zonedDateTimeToIso(toStr, "00:00", safeTimezone) ??
      new Date(Date.UTC(nextYear, nextMonth - 1, 1)).toISOString()

    const midMonth = new Date(Date.UTC(year, monthIndex, 15))
    let label: string
    try {
      label = new Intl.DateTimeFormat("en-GB", {
        timeZone: "UTC",
        month: "long",
        year: "numeric",
      }).format(midMonth)
    } catch {
      label = `${year}-${String(month).padStart(2, "0")}`
    }

    const { rangeLabel, nextResetLabel } = formatUsagePeriodBounds(
      from,
      to,
      safeTimezone
    )

    options.push({
      key: `${year}-${String(month).padStart(2, "0")}`,
      label,
      rangeLabel,
      nextResetLabel,
      from,
      to,
    })
  }
  return options
}

export function findLatestUsagePeriodForChannel(
  periods: readonly CommunicationUsagePeriod[] | undefined,
  channel: CommunicationUsagePeriod["channel"]
): CommunicationUsagePeriod | null {
  if (!periods) return null
  return periods.find((period) => period.channel === channel) ?? null
}
