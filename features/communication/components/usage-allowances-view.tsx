"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import {
  ArrowRightIcon,
  BellIcon,
  CalendarIcon,
  CheckCircle2Icon,
  CircleAlertIcon,
  InfoIcon,
  MailIcon,
  MessageCircleIcon,
  MessageSquareTextIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
  WalletIcon,
  type LucideIcon,
} from "lucide-react"

import { PageHeader } from "@/components/shared/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { useInstitute } from "@/features/institutes"
import { useInstituteEntitlementSnapshot } from "@/features/subscriptions"
import { cn } from "@/lib/utils"

import type {
  CommunicationChannelEntitlement,
  ExternalCommunicationChannel,
} from "../channel-settings.types"
import {
  describeExternalChannelAvailability,
  formatProviderReason,
} from "../channel-settings.utils"
import type { CommunicationChannel } from "../communication.types"
import {
  COMMUNICATION_PERMISSIONS,
  COMMUNICATION_SETTINGS_ROUTES,
  COMMUNICATION_USAGE_ROUTES,
} from "../constants"
import { getCommunicationErrorMessage } from "../errors"
import {
  useCommunicationEntitlements,
  useCommunicationSettings,
} from "../hooks/use-channel-settings"
import { useCommunicationAccess } from "../hooks/use-communication-access"
import { useCommunicationCreditBalance } from "../hooks/use-credits"
import { useCommunicationUsage } from "../hooks/use-usage-pricing"
import { formatMicroPaiseInr } from "../requests.utils"
import type { CommunicationUsagePeriod } from "../usage-pricing.types"
import {
  buildRecentMonthOptions,
  computeAdditionalUnits,
  computeRemainingAllowance,
  computeUsagePercent,
  findLatestUsagePeriodForChannel,
  formatSubscriptionStatusLabel,
  formatUsageNumber,
  formatUsagePeriodBounds,
} from "../usage-pricing.utils"

const EXTERNAL_CHANNELS: readonly ExternalCommunicationChannel[] = [
  "email",
  "sms",
  "whatsapp",
]

const CHANNEL_META: Record<
  CommunicationChannel,
  { label: string; shortLabel: string; icon: LucideIcon }
> = {
  email: { label: "Email", shortLabel: "Email", icon: MailIcon },
  sms: { label: "SMS", shortLabel: "SMS", icon: MessageSquareTextIcon },
  whatsapp: {
    label: "WhatsApp",
    shortLabel: "WhatsApp",
    icon: MessageCircleIcon,
  },
  in_app: {
    label: "In-app notifications",
    shortLabel: "In-app",
    icon: BellIcon,
  },
}

const TONE_TEXT_CLASSES = {
  success: "text-emerald-600 dark:text-emerald-400",
  warning: "text-amber-600 dark:text-amber-400",
  danger: "text-red-600 dark:text-red-400",
  neutral: "text-muted-foreground",
} as const

function AllowanceProgressBar({
  percent,
  label,
}: {
  percent: number | null
  label: string
}) {
  const value = percent ?? 0
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
      className="h-2 w-full overflow-hidden rounded-full bg-muted"
    >
      <div
        className={cn(
          "h-full rounded-full transition-all duration-300",
          value >= 90
            ? "bg-red-500 dark:bg-red-400"
            : value >= 75
              ? "bg-amber-500 dark:bg-amber-400"
              : "bg-slate-400 dark:bg-slate-500"
        )}
        style={{ width: `${value}%` }}
      />
    </div>
  )
}

import { CommunicationUsageSubNav } from "./communication-usage-sub-nav"

export function UsageAllowancesView() {
  const { activeInstitute } = useInstitute()
  const access = useCommunicationAccess(COMMUNICATION_USAGE_ROUTES.usage)

  const canReadAccounting =
    access.authorization.isReady &&
    access.authorization.canAccess({
      anyPermissions: [COMMUNICATION_PERMISSIONS.accountingRead],
    })
  const canReadRequests =
    access.authorization.isReady &&
    access.authorization.canAccess({
      anyPermissions: [COMMUNICATION_PERMISSIONS.requestsRead],
    })
  const canReadCredits =
    access.authorization.isReady &&
    access.authorization.canAccess({
      anyPermissions: [COMMUNICATION_PERMISSIONS.creditsRead],
    })
  const canManageSettings =
    access.authorization.isReady &&
    access.authorization.canAccess({
      anyPermissions: [COMMUNICATION_PERMISSIONS.settingsManage],
    })

  const creditBalanceQuery = useCommunicationCreditBalance({
    enabled: access.hasPermissionAccess && canReadAccounting,
  })

  const entitlementsSnapshotQuery = useInstituteEntitlementSnapshot({
    enabled: access.hasPermissionAccess,
  })
  const communicationEntitlementsQuery = useCommunicationEntitlements({
    enabled: access.hasPermissionAccess && canReadRequests,
  })
  const settingsQuery = useCommunicationSettings({
    enabled: access.hasPermissionAccess && canManageSettings,
  })

  const timezone =
    settingsQuery.data?.timezone ||
    activeInstitute?.timezone ||
    "Asia/Kolkata"

  const monthOptions = useMemo(
    () => buildRecentMonthOptions(timezone, 6),
    [timezone]
  )
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>("")
  const currentMonthOption = monthOptions[0]
  const activeMonthOption =
    monthOptions.find((option) => option.key === selectedMonthKey) ??
    currentMonthOption

  const currentUsageQuery = useCommunicationUsage(
    currentMonthOption
      ? {
          from: currentMonthOption.from,
          to: currentMonthOption.to,
          limit: 50,
          offset: 0,
        }
      : { limit: 50, offset: 0 },
    { enabled: access.hasPermissionAccess && canReadAccounting }
  )

  const isViewingCurrentMonth =
    !selectedMonthKey || selectedMonthKey === currentMonthOption?.key

  const selectedUsageQuery = useCommunicationUsage(
    activeMonthOption
      ? {
          from: activeMonthOption.from,
          to: activeMonthOption.to,
          limit: 50,
          offset: 0,
        }
      : { limit: 50, offset: 0 },
    {
      enabled:
        access.hasPermissionAccess &&
        canReadAccounting &&
        !isViewingCurrentMonth,
    }
  )

  const breakdownUsageQuery = isViewingCurrentMonth
    ? currentUsageQuery
    : selectedUsageQuery

  const headerNode = (
    <div className="flex flex-col gap-3">
      <PageHeader
        title="Usage & Credits"
        description="Manage communication usage, allowances and pricing."
      />
      <CommunicationUsageSubNav
        active="usage"
        canViewUsage
        canViewPricing={canReadRequests}
        canViewCredits={canReadAccounting || canReadCredits}
      />
    </div>
  )

  if (access.isLoading) {
    return (
      <div className="flex flex-col gap-6">
        {headerNode}
        <Skeleton className="h-36 w-full rounded-xl" />
        <div className="grid gap-3">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      </div>
    )
  }

  if (access.isError) {
    return (
      <div className="flex flex-col gap-6">
        {headerNode}
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>Unable to verify access</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>{getCommunicationErrorMessage(access.error)}</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void access.refetchAuthorization()}
            >
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  if (!access.hasPermissionAccess) {
    return (
      <div className="flex flex-col gap-6">
        {headerNode}
        <Alert>
          <ShieldAlertIcon />
          <AlertTitle>Access restricted</AlertTitle>
          <AlertDescription>
            You need <code>communication.accounting.read</code> or{" "}
            <code>communication.requests.read</code> permission to view
            communication usage and allowances.
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  const snapshot = entitlementsSnapshotQuery.data
  const planName = snapshot?.subscription?.plan?.name ?? "Current plan"
  const lifecycleStatus =
    snapshot?.subscription?.status ??
    communicationEntitlementsQuery.data?.subscription_status ??
    snapshot?.subscription_status ??
    null
  const statusMeta = formatSubscriptionStatusLabel(lifecycleStatus)

  const sampleCurrentPeriod = currentUsageQuery.data?.periods?.[0]
  const displayPeriodBounds = sampleCurrentPeriod
    ? formatUsagePeriodBounds(
        sampleCurrentPeriod.period_start,
        sampleCurrentPeriod.period_end,
        sampleCurrentPeriod.timezone_snapshot || timezone
      )
    : currentMonthOption
      ? {
          rangeLabel: currentMonthOption.rangeLabel,
          nextResetLabel: currentMonthOption.nextResetLabel,
        }
      : { rangeLabel: "—", nextResetLabel: "—" }

  const activeTimezone = sampleCurrentPeriod?.timezone_snapshot || timezone
  const businessOpsEnabled =
    communicationEntitlementsQuery.data?.business_operations_enabled ??
    snapshot?.business_operations_enabled ??
    access.entitlements.businessOperationsEnabled

  const entitlementByChannel = new Map<
    ExternalCommunicationChannel,
    CommunicationChannelEntitlement
  >()
  for (const entry of communicationEntitlementsQuery.data?.channels ?? []) {
    entitlementByChannel.set(entry.channel, entry)
  }

  const isAnyLoading =
    entitlementsSnapshotQuery.isLoading ||
    (canReadRequests && communicationEntitlementsQuery.isLoading) ||
    (canReadAccounting && currentUsageQuery.isLoading)

  const refreshAll = () => {
    void entitlementsSnapshotQuery.refetch()
    if (canReadRequests) void communicationEntitlementsQuery.refetch()
    if (canReadAccounting) {
      void currentUsageQuery.refetch()
      if (!isViewingCurrentMonth) void selectedUsageQuery.refetch()
    }
    if (canManageSettings) void settingsQuery.refetch()
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <PageHeader
          title="Usage & Credits"
          description="Manage communication usage, allowances and pricing."
          actions={
            <Button
              variant="outline"
              size="sm"
              onClick={refreshAll}
              disabled={
                currentUsageQuery.isFetching ||
                communicationEntitlementsQuery.isFetching
              }
            >
              <RefreshCwIcon
                data-icon="inline-start"
                className={cn(
                  (currentUsageQuery.isFetching ||
                    communicationEntitlementsQuery.isFetching) &&
                    "animate-spin"
                )}
              />
              Refresh
            </Button>
          }
        />
        <CommunicationUsageSubNav
        active="usage"
        canViewUsage
        canViewPricing={canReadRequests}
        canViewCredits={canReadAccounting || canReadCredits}
      />
      </div>

      {access.isSubscriptionRestricted ? (
        <Alert variant="destructive">
          <ShieldAlertIcon />
          <AlertTitle>Subscription inactive</AlertTitle>
          <AlertDescription>
            Outbound communication is currently paused because the institute
            subscription is not active. Review your plan in{" "}
            <Link href="/settings/subscription" className="underline">
              Subscription settings
            </Link>
            .
          </AlertDescription>
        </Alert>
      ) : null}

      {communicationEntitlementsQuery.isError ? (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>Unable to load communication entitlements</AlertTitle>
          <AlertDescription>
            {getCommunicationErrorMessage(communicationEntitlementsQuery.error)}
          </AlertDescription>
        </Alert>
      ) : null}

      {currentUsageQuery.isError ? (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>Unable to load monthly usage counters</AlertTitle>
          <AlertDescription>
            {getCommunicationErrorMessage(currentUsageQuery.error)}
          </AlertDescription>
        </Alert>
      ) : null}

      {/* Current subscription & period card */}
      <Card>
        <CardContent className="divide-y p-0">
          <div className="flex items-start justify-between gap-4 p-5">
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">
                Current subscription
              </p>
              {entitlementsSnapshotQuery.isLoading ? (
                <Skeleton className="h-6 w-40" />
              ) : (
                <p className="text-lg font-semibold tracking-tight">
                  {planName}
                </p>
              )}
            </div>
            <span
              className={cn(
                "text-sm font-medium",
                TONE_TEXT_CLASSES[statusMeta.tone]
              )}
            >
              {statusMeta.label}
            </span>
          </div>

          <div className="space-y-1.5 p-5">
            <p className="text-xs font-medium text-muted-foreground">
              Current allowance period
            </p>
            <p className="text-base font-semibold tracking-tight">
              {displayPeriodBounds.rangeLabel}
            </p>
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <CalendarIcon className="size-3.5 shrink-0" />
              <span>
                Next reset: {displayPeriodBounds.nextResetLabel} ({activeTimezone})
              </span>
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Prepaid credit balance summary (separate from monthly allowances) */}
      {canReadAccounting ? (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div className="space-y-1">
              <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <WalletIcon className="size-3.5" />
                Prepaid communication credits
              </p>
              {creditBalanceQuery.isLoading ? (
                <Skeleton className="h-7 w-32" />
              ) : creditBalanceQuery.isError ? (
                <p className="text-sm text-destructive">
                  Balance unavailable
                </p>
              ) : (
                <div className="flex flex-wrap items-baseline gap-3">
                  <p className="text-xl font-semibold tracking-tight tabular-nums">
                    {formatMicroPaiseInr(
                      creditBalanceQuery.data?.available_balance_micro_paise
                    ) ?? "Unavailable"}
                  </p>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    Reserved:{" "}
                    {formatMicroPaiseInr(
                      creditBalanceQuery.data?.reserved_balance_micro_paise
                    ) ?? "—"}
                  </span>
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                Monthly allowances are consumed first before prepaid credits.
                In-app notifications do not consume allowances or communication
                credits.
              </p>
            </div>
            <Button nativeButton={false}
              variant="outline"
              size="sm"
              render={
                <Link href={COMMUNICATION_USAGE_ROUTES.transactions.href} />
              }
            >
              View transactions
              <ArrowRightIcon data-icon="inline-end" />
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {/* Included communication allowances */}
      <section className="space-y-3" aria-labelledby="monthly-allowances-heading">
        <div>
          <h2
            id="monthly-allowances-heading"
            className="text-base font-semibold tracking-tight"
          >
            Included communication allowances
          </h2>
          {!canReadAccounting ? (
            <p className="mt-0.5 text-xs text-muted-foreground">
              Usage counters require <code>communication.accounting.read</code>.
              Only plan allowance limits are displayed below.
            </p>
          ) : null}
        </div>

        <div className="grid gap-3">
          {EXTERNAL_CHANNELS.map((channel) => {
            const meta = CHANNEL_META[channel]
            const Icon = meta.icon
            const entitlement = entitlementByChannel.get(channel)
            const period: CommunicationUsagePeriod | null =
              findLatestUsagePeriodForChannel(
                currentUsageQuery.data?.periods,
                channel
              )

            const isTrialEmailAllowance =
              channel === "email" &&
              Boolean(
                entitlementsSnapshotQuery.data?.entitlements.some(
                  (item) =>
                    item.feature_key === "communication.email.trial_allowance" &&
                    item.is_enabled
                )
              )
            const unitLabel =
              channel === "email"
                ? "email recipients"
                : channel === "sms"
                  ? "SMS segments"
                  : "WhatsApp messages"
            const periodLabel = isTrialEmailAllowance
              ? "Entire trial period"
              : "Monthly allowance"
            const configured =
              entitlement?.included_monthly_allowance.configured ??
              Boolean(period && period.included_allowance_limit !== null)
            const rawLimit =
              period !== null
                ? period.included_allowance_limit
                : entitlement
                  ? configured
                    ? entitlement.included_monthly_allowance.limit
                    : 0
                  : null

            const isUnlimited =
              rawLimit === null &&
              (entitlement?.included_monthly_allowance.unlimited === true ||
                Boolean(period && period.included_allowance_limit === null))
            const isNotIncluded = rawLimit === 0

            const consumed = period?.consumed_units ?? 0
            const reserved = period?.reserved_units ?? 0
            const committed = consumed + reserved
            const percent =
              canReadAccounting && !isUnlimited && !isNotIncluded
                ? computeUsagePercent(committed, rawLimit)
                : null
            const remaining =
              canReadAccounting && !isUnlimited && !isNotIncluded
                ? computeRemainingAllowance(committed, rawLimit)
                : null

            return (
              <Card key={channel}>
                <CardContent className="space-y-3 p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <Icon className="size-4 text-muted-foreground" />
                      <span>{meta.label}</span>
                    </div>
                    {isAnyLoading ? (
                      <Skeleton className="h-4 w-16" />
                    ) : isUnlimited ? (
                      <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        Unlimited
                      </span>
                    ) : isNotIncluded ? (
                      <span className="text-xs font-medium text-muted-foreground">
                        Not included
                      </span>
                    ) : percent !== null ? (
                      <span className="text-xs font-medium text-muted-foreground">
                        {percent}% used
                      </span>
                    ) : null}
                  </div>

                  {isAnyLoading ? (
                    <Skeleton className="h-7 w-44" />
                  ) : isUnlimited ? (
                    <div className="space-y-1">
                      <p className="text-xl font-semibold tracking-tight">
                        Unlimited
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {canReadAccounting
                          ? `${formatUsageNumber(consumed)} units used this period${reserved > 0 ? ` · ${formatUsageNumber(reserved)} reserved` : ""}`
                          : "Included in current subscription"}
                      </p>
                    </div>
                  ) : isNotIncluded ? (
                    <div className="space-y-1">
                      <p className="text-xl font-semibold tracking-tight">
                        0 {unitLabel}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        No included managed allowance for {meta.label} on this
                        plan. The channel remains enabled and can use an
                        institute-owned provider or eligible prepaid credits.
                      </p>
                    </div>
                  ) : (
                    <>
                      <p className="text-xl font-semibold tracking-tight tabular-nums">
                        {canReadAccounting ? (
                          <>
                            {formatUsageNumber(committed)}{" "}
                            <span className="text-sm font-normal text-muted-foreground">
                              /{" "}
                              {rawLimit !== null
                                ? `${formatUsageNumber(rawLimit)} ${unitLabel}`
                                : "—"}
                            </span>
                          </>
                        ) : rawLimit !== null ? (
                          <>
                            {formatUsageNumber(rawLimit)}{" "}
                            <span className="text-sm font-normal text-muted-foreground">
                              {unitLabel}{isTrialEmailAllowance ? " / trial" : " / month"}
                            </span>
                          </>
                        ) : (
                          "—"
                        )}
                      </p>

                      {canReadAccounting && rawLimit !== null ? (
                        <AllowanceProgressBar
                          percent={percent}
                          label={`${meta.label} ${periodLabel.toLowerCase()} usage`}
                        />
                      ) : null}

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span>
                          {canReadAccounting && remaining !== null
                            ? `${formatUsageNumber(remaining)} ${unitLabel} remaining${reserved > 0 ? ` (${formatUsageNumber(reserved)} reserved)` : ""}`
                            : "Usage counters unavailable"}
                        </span>
                        <span>{periodLabel}</span>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            )
          })}

          {/* In-app notifications */}
          <Card>
            <CardContent className="space-y-1.5 p-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <BellIcon className="size-4 text-muted-foreground" />
                  <span>In-app notifications</span>
                </div>
                <span
                  className={cn(
                    "text-xs font-medium",
                    businessOpsEnabled
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-red-600 dark:text-red-400"
                  )}
                >
                  {businessOpsEnabled ? "Included" : "Restricted"}
                </span>
              </div>
              <p className="text-xl font-semibold tracking-tight">Unlimited</p>
              <p className="text-xs text-muted-foreground">
                {businessOpsEnabled
                  ? "Included in current subscription"
                  : "Requires an active subscription"}
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Communication entitlements (strictly separated from configuration) */}
      {canReadRequests ? (
        <Card>
          <CardHeader>
            <CardTitle>Communication entitlements</CardTitle>
            <CardDescription>
              Communication functionality available under your current
              subscription.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {EXTERNAL_CHANNELS.map((channel) => {
              const meta = CHANNEL_META[channel]
              const Icon = meta.icon
              const entitlement = entitlementByChannel.get(channel)
              const isIncluded = Boolean(entitlement?.enabled && businessOpsEnabled)
              const instituteEnabled = settingsQuery.data
                ? settingsQuery.data.channels[channel]
                : true
              const configStatus = describeExternalChannelAvailability(
                instituteEnabled,
                entitlement
              )

              return (
                <div
                  key={channel}
                  className="rounded-lg border bg-card/40 p-4"
                >
                  <div className="flex items-center justify-between gap-3 border-b pb-3">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <Icon className="size-4 text-muted-foreground" />
                      <span>{meta.label}</span>
                    </div>
                    <Badge
                      variant={isIncluded ? "outline" : "secondary"}
                      className={cn(
                        isIncluded
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950 dark:text-emerald-300"
                          : "text-muted-foreground"
                      )}
                    >
                      {communicationEntitlementsQuery.isLoading
                        ? "Loading…"
                        : isIncluded
                          ? "Included"
                          : "Not included"}
                    </Badge>
                  </div>

                  <div className="space-y-2 pt-3 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-muted-foreground">
                        Subscription entitlement
                      </span>
                      <span
                        className={cn(
                          "flex items-center gap-1.5 font-medium",
                          isIncluded
                            ? "text-foreground"
                            : "text-amber-600 dark:text-amber-400"
                        )}
                      >
                        {isIncluded ? (
                          <CheckCircle2Icon className="size-4 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <CircleAlertIcon className="size-4 text-amber-600 dark:text-amber-400" />
                        )}
                        {isIncluded ? "Available" : "Restricted"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-muted-foreground">
                        Channel configuration
                      </span>
                      <span
                        className={cn(
                          "font-medium",
                          configStatus.tone === "success"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : configStatus.tone === "warning"
                              ? "text-amber-600 dark:text-amber-400"
                              : configStatus.tone === "danger"
                                ? "text-red-600 dark:text-red-400"
                                : "text-muted-foreground"
                        )}
                      >
                        {entitlement?.provider_account.available
                          ? "Ready"
                          : entitlement?.provider_account.simulated_available
                            ? "Simulation mode"
                            : entitlement?.provider_account.reason ===
                                "CHANNEL_DISABLED"
                              ? "Disabled"
                              : "Setup required"}
                      </span>
                    </div>

                    {entitlement &&
                    !entitlement.provider_account.available &&
                    entitlement.provider_account.reason !== "CHANNEL_DISABLED" ? (
                      <p className="text-xs text-muted-foreground">
                        {formatProviderReason(
                          entitlement.provider_account.reason
                        )}
                      </p>
                    ) : null}
                  </div>
                </div>
              )
            })}

            {/* In-app row */}
            <div className="rounded-lg border bg-card/40 p-4">
              <div className="flex items-center justify-between gap-3 border-b pb-3">
                <div className="flex items-center gap-2 text-sm font-medium">
                  <BellIcon className="size-4 text-muted-foreground" />
                  <span>In-app notifications</span>
                </div>
                <Badge
                  variant="outline"
                  className={cn(
                    businessOpsEnabled
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950 dark:text-emerald-300"
                      : "text-muted-foreground"
                  )}
                >
                  {businessOpsEnabled ? "Included" : "Restricted"}
                </Badge>
              </div>
              <div className="space-y-2 pt-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">
                    Subscription entitlement
                  </span>
                  <span className="flex items-center gap-1.5 font-medium">
                    {businessOpsEnabled ? (
                      <CheckCircle2Icon className="size-4 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <CircleAlertIcon className="size-4 text-amber-600 dark:text-amber-400" />
                    )}
                    {businessOpsEnabled ? "Available" : "Restricted"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">
                    Channel configuration
                  </span>
                  <span className="font-medium text-emerald-600 dark:text-emerald-400">
                    Ready
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className="flex items-start gap-2 text-xs text-muted-foreground">
                <InfoIcon className="mt-0.5 size-3.5 shrink-0" />
                <span>
                  A channel can be included in your subscription but still
                  require provider or sender identity configuration before use.
                </span>
              </p>
              {canManageSettings ? (
                <Button nativeButton={false}
                  variant="link"
                  size="sm"
                  className="h-auto p-0"
                  render={
                    <Link href={COMMUNICATION_SETTINGS_ROUTES.channels.href} />
                  }
                >
                  Manage channel settings
                </Button>
              ) : null}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Communication usage breakdown */}
      {canReadAccounting ? (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
            <div className="space-y-1">
              <CardTitle>Communication usage</CardTitle>
              <CardDescription>
                Usage by channel during the selected period.
              </CardDescription>
            </div>
            {monthOptions.length > 0 ? (
              <Select
                value={activeMonthOption?.key ?? ""}
                onValueChange={(value) => {
                  if (value) setSelectedMonthKey(value)
                }}
              >
                <SelectTrigger className="w-[180px]" aria-label="Select usage period">
                  <SelectValue placeholder="Select month" />
                </SelectTrigger>
                <SelectContent>
                  {monthOptions.map((option) => (
                    <SelectItem key={option.key} value={option.key}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}
          </CardHeader>
          <CardContent className="space-y-5">
            {breakdownUsageQuery.isError ? (
              <Alert variant="destructive">
                <CircleAlertIcon />
                <AlertTitle>Unable to load selected period</AlertTitle>
                <AlertDescription>
                  {getCommunicationErrorMessage(breakdownUsageQuery.error)}
                </AlertDescription>
              </Alert>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-xs font-medium text-muted-foreground">
                        <th className="py-2.5 pr-4">Channel</th>
                        <th className="px-4 py-2.5 text-right">Used units</th>
                        <th className="px-4 py-2.5 text-right">Allowance</th>
                        <th className="py-2.5 pl-4 text-right">Additional</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {EXTERNAL_CHANNELS.map((channel) => {
                        const period = findLatestUsagePeriodForChannel(
                          breakdownUsageQuery.data?.periods,
                          channel
                        )
                        const consumed = period?.consumed_units ?? 0
                        const reserved = period?.reserved_units ?? 0
                        const used = consumed + reserved
                        const limit = period?.included_allowance_limit
                        const allowanceUsed =
                          period && limit !== null && limit !== undefined
                            ? Math.min(used, limit)
                            : null
                        const additional =
                          period && limit !== null && limit !== undefined
                            ? computeAdditionalUnits(used, limit)
                            : null

                        return (
                          <tr key={channel}>
                            <td className="py-3 pr-4 font-medium">
                              {CHANNEL_META[channel].shortLabel}
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums">
                              {breakdownUsageQuery.isLoading ? (
                                <Skeleton className="ml-auto h-4 w-12" />
                              ) : period ? (
                                <>
                                  {formatUsageNumber(used)}
                                  {reserved > 0 ? (
                                    <span className="ml-1 text-xs text-muted-foreground">
                                      ({formatUsageNumber(reserved)} res.)
                                    </span>
                                  ) : null}
                                </>
                              ) : (
                                "0"
                              )}
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">
                              {breakdownUsageQuery.isLoading ? (
                                <Skeleton className="ml-auto h-4 w-12" />
                              ) : !period ? (
                                "—"
                              ) : limit === null ? (
                                "Unlimited"
                              ) : (
                                formatUsageNumber(allowanceUsed ?? 0)
                              )}
                            </td>
                            <td className="py-3 pl-4 text-right tabular-nums">
                              {breakdownUsageQuery.isLoading ? (
                                <Skeleton className="ml-auto h-4 w-10" />
                              ) : additional === null ? (
                                "—"
                              ) : (
                                formatUsageNumber(additional)
                              )}
                            </td>
                          </tr>
                        )
                      })}
                      <tr>
                        <td className="py-3 pr-4 font-medium">In-app</td>
                        <td className="px-4 py-3 text-right text-muted-foreground">
                          —
                        </td>
                        <td className="px-4 py-3 text-right text-muted-foreground">
                          {businessOpsEnabled ? "Included" : "—"}
                        </td>
                        <td className="py-3 pl-4 text-right text-muted-foreground">
                          —
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {!breakdownUsageQuery.isLoading &&
                (breakdownUsageQuery.data?.periods.length ?? 0) === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No usage records exist yet for{" "}
                    {activeMonthOption?.label ?? "this period"}.
                  </p>
                ) : null}

                <div className="space-y-3 border-t pt-4">
                  <p className="text-sm font-semibold tracking-tight">
                    Monthly allowance consumption
                  </p>
                  <div className="space-y-3">
                    {EXTERNAL_CHANNELS.map((channel) => {
                      const period = findLatestUsagePeriodForChannel(
                        breakdownUsageQuery.data?.periods,
                        channel
                      )
                      const limit = period?.included_allowance_limit
                      const used =
                        (period?.consumed_units ?? 0) +
                        (period?.reserved_units ?? 0)
                      const percent =
                        period && limit !== null && limit !== undefined
                          ? computeUsagePercent(used, limit)
                          : 0

                      return (
                        <div key={channel} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-3 text-sm">
                            <span>{CHANNEL_META[channel].shortLabel}</span>
                            <span className="tabular-nums text-muted-foreground">
                              {period
                                ? limit === null || limit === undefined
                                  ? `${formatUsageNumber(used)} / Unlimited`
                                  : `${formatUsageNumber(used)} / ${formatUsageNumber(limit)} units`
                                : "0 units"}
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="flex-1">
                              <AllowanceProgressBar
                                percent={limit === null ? 0 : percent}
                                label={`${CHANNEL_META[channel].shortLabel} consumption`}
                              />
                            </div>
                            <span className="w-10 text-right text-xs tabular-nums text-muted-foreground">
                              {limit === null ? "—" : `${percent ?? 0}%`}
                            </span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <p className="text-xs text-muted-foreground">
                  Each channel is measured using its applicable billing unit.
                  Different communication units should not be combined into an
                  authoritative total.
                </p>
              </>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
