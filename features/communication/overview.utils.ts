import type { CommunicationChannelEntitlement } from "./channel-settings.types"
import { formatProviderName } from "./channel-settings.utils"
import type { CreditPurchaseRecord } from "./credits.types"
import { isPurchaseTerminal } from "./credits.utils"
import { zonedDateTimeToIso } from "./requests.utils"
import type { CommunicationUsagePeriod } from "./usage-pricing.types"
import {
  buildRecentMonthOptions,
  computeRemainingAllowance,
  findLatestUsagePeriodForChannel,
} from "./usage-pricing.utils"

export type OverviewReportingPeriod = "7d" | "30d" | "month"

export const OVERVIEW_REPORTING_PERIOD_OPTIONS: readonly {
  value: OverviewReportingPeriod
  label: string
}[] = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "month", label: "This month" },
]

function getLocalDateStr(date: Date, timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(date)
    const map: Record<string, string> = {}
    for (const part of parts) {
      if (part.type !== "literal") map[part.type] = part.value
    }
    return `${map.year}-${map.month}-${map.day}`
  } catch {
    return date.toISOString().slice(0, 10)
  }
}

function addDaysToDateStr(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split("-").map(Number)
  const utc = new Date(Date.UTC(y!, m! - 1, d! + deltaDays))
  return `${utc.getUTCFullYear()}-${String(utc.getUTCMonth() + 1).padStart(2, "0")}-${String(utc.getUTCDate()).padStart(2, "0")}`
}

/**
 * Computes exact institute-timezone ISO boundaries for supported overview
 * activity/delivery filters (`from` inclusive, `to` exclusive).
 */
export function buildOverviewDateRange(
  period: OverviewReportingPeriod,
  timeZone: string,
  now: Date = new Date()
): { from: string; to: string; label: string } {
  const safeTimezone = timeZone || "Asia/Kolkata"
  if (period === "month") {
    const current = buildRecentMonthOptions(safeTimezone, 1, now)[0]!
    return {
      from: current.from,
      to: current.to,
      label: "This month",
    }
  }

  const days = period === "7d" ? 7 : 30
  const todayStr = getLocalDateStr(now, safeTimezone)
  const startDateStr = addDaysToDateStr(todayStr, -(days - 1))
  const tomorrowStr = addDaysToDateStr(todayStr, 1)

  const from =
    zonedDateTimeToIso(startDateStr, "00:00", safeTimezone) ??
    new Date(now.getTime() - days * 86_400_000).toISOString()
  const to =
    zonedDateTimeToIso(tomorrowStr, "00:00", safeTimezone) ?? now.toISOString()

  return {
    from,
    to,
    label: period === "7d" ? "Last 7 days" : "Last 30 days",
  }
}

export function summarizeAutomationCounts(
  events: Readonly<Record<string, { enabled?: boolean }>> | undefined,
  reminders: Readonly<Record<string, { enabled?: boolean } | undefined>> | undefined
): { enabledCount: number; disabledCount: number; totalConfigured: number } {
  let enabledCount = 0
  let disabledCount = 0

  if (events) {
    for (const rule of Object.values(events)) {
      if (rule?.enabled) {
        enabledCount += 1
      } else {
        disabledCount += 1
      }
    }
  }

  if (reminders) {
    for (const rule of Object.values(reminders)) {
      if (!rule) continue
      if (rule.enabled) {
        enabledCount += 1
      } else {
        disabledCount += 1
      }
    }
  }

  return {
    enabledCount,
    disabledCount,
    totalConfigured: enabledCount + disabledCount,
  }
}

export function formatScheduleDateBadge(
  iso: string | null | undefined,
  timeZone: string
): { day: string; month: string; time: string } {
  if (!iso) {
    return { day: "—", month: "", time: "—" }
  }
  const parsed = new Date(iso)
  if (Number.isNaN(parsed.getTime())) {
    return { day: "—", month: "", time: "—" }
  }
  try {
    const day = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      day: "2-digit",
    }).format(parsed)
    const month = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      month: "short",
    })
      .format(parsed)
      .toUpperCase()
    const time = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).format(parsed)
    return { day, month, time }
  } catch {
    return { day: "—", month: "", time: "—" }
  }
}

export type OverviewAttentionItem = {
  id: string
  title: string
  description: string
  href: string
  actionLabel: string
  severity: "warning" | "danger"
}

/**
 * Derives deduplicated operational attention items strictly from real loaded
 * backend state. Never invents health scores or speculative thresholds.
 */
export function buildOperationalAttentionItems(input: {
  subscriptionRestricted: boolean
  entitlements: readonly CommunicationChannelEntitlement[] | undefined
  usagePeriods: readonly CommunicationUsagePeriod[] | undefined
  failedDeliveriesCount: number | null
  uncertainDeliveriesCount: number | null
  pendingPurchases: readonly CreditPurchaseRecord[] | undefined
  canManageSettings: boolean
  canViewDeliveries: boolean
  canViewCredits: boolean
  canViewUsage: boolean
}): OverviewAttentionItem[] {
  const items: OverviewAttentionItem[] = []

  if (input.subscriptionRestricted) {
    items.push({
      id: "subscription-inactive",
      title: "Subscription inactive",
      description:
        "Outbound communication is paused because the institute subscription is not active.",
      href: "/settings/subscription",
      actionLabel: "Review subscription",
      severity: "danger",
    })
  }

  for (const entry of input.entitlements ?? []) {
    if (
      entry.enabled &&
      !entry.provider_account.available &&
      !entry.provider_account.simulated_available &&
      entry.provider_account.reason !== "CHANNEL_DISABLED"
    ) {
      const label =
        entry.channel === "sms"
          ? "SMS"
          : entry.channel === "whatsapp"
            ? "WhatsApp"
            : "Email"
      items.push({
        id: `channel-setup-${entry.channel}`,
        title: `${label} configuration incomplete`,
        description: entry.provider_account.provider
          ? `${formatProviderName(entry.provider_account.provider)} requires setup or verification before sending.`
          : "Select a provider and sender identity to enable delivery.",
        href: "/settings/communication/channels",
        actionLabel: `Manage ${label} settings`,
        severity: "warning",
      })
    }

    if (entry.enabled && input.canViewUsage && input.usagePeriods) {
      const period = findLatestUsagePeriodForChannel(
        input.usagePeriods,
        entry.channel
      )
      const limit =
        period?.included_allowance_limit ??
        (entry.included_monthly_allowance.configured
          ? entry.included_monthly_allowance.limit
          : null)
      if (period && limit !== null && limit > 0) {
        const remaining = computeRemainingAllowance(
          period.consumed_units + period.reserved_units,
          limit
        )
        if (remaining === 0) {
          const label =
            entry.channel === "sms"
              ? "SMS"
              : entry.channel === "whatsapp"
                ? "WhatsApp"
                : "Email"
          items.push({
            id: `allowance-exhausted-${entry.channel}`,
            title: `${label} monthly allowance exhausted`,
            description:
              "Included monthly units for this channel have been used. Additional sends depend on prepaid credits or next month's reset.",
            href: "/settings/communication/usage",
            actionLabel: "View usage & allowances",
            severity: "warning",
          })
        }
      }
    }
  }

  if (
    input.canViewDeliveries &&
    input.uncertainDeliveriesCount !== null &&
    input.uncertainDeliveriesCount > 0
  ) {
    items.push({
      id: "uncertain-deliveries",
      title: `${input.uncertainDeliveriesCount} ${input.uncertainDeliveriesCount === 1 ? "delivery has" : "deliveries have"} an unknown outcome`,
      description:
        "Review and reconcile these records before retrying to avoid duplicates.",
      href: "/communication/deliveries",
      actionLabel: "View delivery history",
      severity: "warning",
    })
  }

  if (
    input.canViewDeliveries &&
    input.failedDeliveriesCount !== null &&
    input.failedDeliveriesCount > 0
  ) {
    items.push({
      id: "failed-deliveries",
      title: `${input.failedDeliveriesCount} failed ${input.failedDeliveriesCount === 1 ? "delivery" : "deliveries"} in selected period`,
      description: "Inspect failure reasons or retry eligible messages.",
      href: "/communication/deliveries",
      actionLabel: "View delivery history",
      severity: "danger",
    })
  }

  if (input.canViewCredits && input.pendingPurchases) {
    const unresolved = input.pendingPurchases.filter(
      (purchase) =>
        !isPurchaseTerminal(purchase) ||
        purchase.purchase_status === "financial_exception"
    )
    if (unresolved.length > 0) {
      items.push({
        id: "unresolved-credit-purchases",
        title: `${unresolved.length} pending or unresolved credit ${unresolved.length === 1 ? "purchase" : "purchases"}`,
        description:
          "Check status or reconcile existing orders before initiating a new payment.",
        href: "/settings/communication/credits",
        actionLabel: "Check credits",
        severity: "warning",
      })
    }
  }

  // Only show channel setup links cleanly when settings access is available; keep alert informative otherwise.
  return input.canManageSettings
    ? items
    : items.map((item) =>
        item.href.startsWith("/settings/communication/channels")
          ? { ...item, actionLabel: "View settings" }
          : item
      )
}
