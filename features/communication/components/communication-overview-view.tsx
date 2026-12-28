"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  BellIcon,
  CalendarClockIcon,
  CalendarIcon,
  CheckCircle2Icon,
  ChevronRightIcon,
  CircleAlertIcon,
  ClockIcon,
  MailIcon,
  MessageCircleIcon,
  MessageSquareTextIcon,
  PlusIcon,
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
import { cn } from "@/lib/utils"

import { getAnnouncementStatusBadge } from "../announcements.utils"
import type { ExternalCommunicationChannel } from "../channel-settings.types"
import {
  formatOwnershipModelLabel,
  formatProviderName,
} from "../channel-settings.utils"
import type { CommunicationChannel } from "../communication.types"
import {
  COMMUNICATION_PERMISSIONS,
  COMMUNICATION_ROUTES,
  COMMUNICATION_SETTINGS_ROUTES,
  COMMUNICATION_USAGE_ROUTES,
} from "../constants"
import { getCommunicationErrorMessage } from "../errors"
import { useAnnouncementsList } from "../hooks/use-announcements"
import {
  useCommunicationEvents,
  useCommunicationReminders,
} from "../hooks/use-automations"
import {
  useCommunicationEntitlements,
  useCommunicationSettings,
} from "../hooks/use-channel-settings"
import { useCommunicationAccess } from "../hooks/use-communication-access"
import { useCommunicationRequestsList } from "../hooks/use-communication-requests"
import {
  useCommunicationCreditBalance,
  useCommunicationCreditPurchases,
} from "../hooks/use-credits"
import { useDeliveriesList } from "../hooks/use-deliveries"
import { useCommunicationUsage } from "../hooks/use-usage-pricing"
import {
  OVERVIEW_REPORTING_PERIOD_OPTIONS,
  buildOperationalAttentionItems,
  buildOverviewDateRange,
  formatScheduleDateBadge,
  summarizeAutomationCounts,
  type OverviewReportingPeriod,
} from "../overview.utils"
import {
  formatDateTimeInTimezone,
  formatMicroPaiseInr,
  getRequestStatusBadge,
} from "../requests.utils"
import {
  buildRecentMonthOptions,
  computeRemainingAllowance,
  computeUsagePercent,
  findLatestUsagePeriodForChannel,
  formatUsageNumber,
} from "../usage-pricing.utils"

import { AddCreditsDialog } from "./add-credits-dialog"

const EXTERNAL_CHANNELS: readonly ExternalCommunicationChannel[] = [
  "email",
  "whatsapp",
  "sms",
]

const CHANNEL_META: Record<
  CommunicationChannel,
  { label: string; shortLabel: string; icon: LucideIcon }
> = {
  email: { label: "Email", shortLabel: "Email", icon: MailIcon },
  whatsapp: { label: "WhatsApp", shortLabel: "WhatsApp", icon: MessageCircleIcon },
  sms: { label: "SMS", shortLabel: "SMS", icon: MessageSquareTextIcon },
  in_app: { label: "In-app notifications", shortLabel: "In-app", icon: BellIcon },
}

function getPrimaryChannel(
  channels: readonly CommunicationChannel[]
): CommunicationChannel {
  return channels[0] ?? "in_app"
}

export function CommunicationOverviewView() {
  const { instituteId, activeInstitute, membership } = useInstitute()
  const access = useCommunicationAccess(COMMUNICATION_ROUTES.overview)

  const canReadRequests =
    access.authorization.isReady &&
    access.authorization.canAccess({
      anyPermissions: [COMMUNICATION_PERMISSIONS.requestsRead],
    })
  const canSendRequests =
    access.authorization.isReady &&
    access.authorization.canAccess({
      anyPermissions: [COMMUNICATION_PERMISSIONS.requestsSend],
    })
  const canReadDeliveries =
    access.authorization.isReady &&
    access.authorization.canAccess({
      anyPermissions: [COMMUNICATION_PERMISSIONS.deliveriesRead],
    })
  const canReadAnnouncements =
    access.authorization.isReady &&
    access.authorization.canAccess({
      anyPermissions: [COMMUNICATION_PERMISSIONS.announcementsRead],
    })
  const canManageAnnouncements =
    access.authorization.isReady &&
    access.authorization.canAccess({
      anyPermissions: [COMMUNICATION_PERMISSIONS.announcementsManage],
    })
  const canManageSettings =
    access.authorization.isReady &&
    access.authorization.canAccess({
      anyPermissions: [COMMUNICATION_PERMISSIONS.settingsManage],
    })
  const canReadAccounting =
    access.authorization.isReady &&
    access.authorization.canAccess({
      anyPermissions: [COMMUNICATION_PERMISSIONS.accountingRead],
    })
  const canReadCredits =
    access.authorization.isReady &&
    access.authorization.canAccess({
      anyPermissions: [COMMUNICATION_PERMISSIONS.creditsRead],
    })
  const canPurchaseCreditsPermission =
    access.authorization.isReady &&
    access.authorization.canAccess({
      anyPermissions: [COMMUNICATION_PERMISSIONS.creditsPurchase],
    })
  const canAccessSettingsSection =
    access.authorization.isReady &&
    access.authorization.canAccess({
      anyPermissions: COMMUNICATION_ROUTES.settings.anyPermissions,
    })

  const [period, setPeriod] = useState<OverviewReportingPeriod>("30d")
  const [addCreditsOpen, setAddCreditsOpen] = useState(false)

  const settingsQuery = useCommunicationSettings({
    enabled: access.hasPermissionAccess && canManageSettings,
  })
  const timezone =
    settingsQuery.data?.timezone ||
    activeInstitute?.timezone ||
    "Asia/Kolkata"

  const dateRange = useMemo(
    () => buildOverviewDateRange(period, timezone),
    [period, timezone]
  )
  const currentMonthRange = useMemo(
    () => buildRecentMonthOptions(timezone, 1)[0],
    [timezone]
  )

  const deliveryEnabled = access.hasPermissionAccess && canReadDeliveries

  // Exact per-channel delivery totals via lightweight `limit=1` calls.
  // Also sums cleanly across email/whatsapp/sms (the only valid external channels).
  const emailTotalQ = useDeliveriesList(
    { channel: "email", from: dateRange.from, to: dateRange.to, limit: 1, offset: 0 },
    { enabled: deliveryEnabled }
  )
  const emailDeliveredQ = useDeliveriesList(
    { channel: "email", status: "delivered", from: dateRange.from, to: dateRange.to, limit: 1, offset: 0 },
    { enabled: deliveryEnabled }
  )
  const emailFailedQ = useDeliveriesList(
    { channel: "email", status: "failed", from: dateRange.from, to: dateRange.to, limit: 1, offset: 0 },
    { enabled: deliveryEnabled }
  )

  const whatsappTotalQ = useDeliveriesList(
    { channel: "whatsapp", from: dateRange.from, to: dateRange.to, limit: 1, offset: 0 },
    { enabled: deliveryEnabled }
  )
  const whatsappDeliveredQ = useDeliveriesList(
    { channel: "whatsapp", status: "delivered", from: dateRange.from, to: dateRange.to, limit: 1, offset: 0 },
    { enabled: deliveryEnabled }
  )
  const whatsappFailedQ = useDeliveriesList(
    { channel: "whatsapp", status: "failed", from: dateRange.from, to: dateRange.to, limit: 1, offset: 0 },
    { enabled: deliveryEnabled }
  )

  const smsTotalQ = useDeliveriesList(
    { channel: "sms", from: dateRange.from, to: dateRange.to, limit: 1, offset: 0 },
    { enabled: deliveryEnabled }
  )
  const smsDeliveredQ = useDeliveriesList(
    { channel: "sms", status: "delivered", from: dateRange.from, to: dateRange.to, limit: 1, offset: 0 },
    { enabled: deliveryEnabled }
  )
  const smsFailedQ = useDeliveriesList(
    { channel: "sms", status: "failed", from: dateRange.from, to: dateRange.to, limit: 1, offset: 0 },
    { enabled: deliveryEnabled }
  )

  const uncertainCountQuery = useDeliveriesList(
    { status: "uncertain", limit: 1, offset: 0 },
    { enabled: deliveryEnabled }
  )

  const recentRequestsQuery = useCommunicationRequestsList(
    { limit: 5, offset: 0 },
    { enabled: access.hasPermissionAccess && canReadRequests }
  )
  const scheduledRequestsQuery = useCommunicationRequestsList(
    { status: "scheduled", limit: 5, offset: 0 },
    { enabled: access.hasPermissionAccess && canReadRequests }
  )
  const periodRequestsQuery = useCommunicationRequestsList(
    { from: dateRange.from, to: dateRange.to, limit: 1, offset: 0 },
    { enabled: access.hasPermissionAccess && canReadRequests && !canReadDeliveries }
  )
  const recentAnnouncementsQuery = useAnnouncementsList(
    { limit: 3, offset: 0 },
    { enabled: access.hasPermissionAccess && canReadAnnouncements }
  )
  const eventsQuery = useCommunicationEvents({
    enabled: access.hasPermissionAccess && canManageSettings,
  })
  const remindersQuery = useCommunicationReminders({
    enabled: access.hasPermissionAccess && canManageSettings,
  })
  const entitlementsQuery = useCommunicationEntitlements({
    enabled: access.hasPermissionAccess && canReadRequests,
  })
  const usageQuery = useCommunicationUsage(
    currentMonthRange
      ? {
          from: currentMonthRange.from,
          to: currentMonthRange.to,
          limit: 50,
          offset: 0,
        }
      : { limit: 50, offset: 0 },
    { enabled: access.hasPermissionAccess && canReadAccounting }
  )
  const creditBalanceQuery = useCommunicationCreditBalance({
    enabled: access.hasPermissionAccess && canReadAccounting,
  })
  const purchasesQuery = useCommunicationCreditPurchases(
    { limit: 10, offset: 0 },
    { enabled: access.hasPermissionAccess && canReadCredits }
  )

  const channelStats: Record<
    ExternalCommunicationChannel,
    {
      total: number | null
      delivered: number | null
      failed: number | null
      loading: boolean
      error: boolean
    }
  > = {
    email: {
      total: emailTotalQ.data?.total ?? null,
      delivered: emailDeliveredQ.data?.total ?? null,
      failed: emailFailedQ.data?.total ?? null,
      loading: emailTotalQ.isLoading || emailDeliveredQ.isLoading || emailFailedQ.isLoading,
      error: emailTotalQ.isError || emailDeliveredQ.isError || emailFailedQ.isError,
    },
    whatsapp: {
      total: whatsappTotalQ.data?.total ?? null,
      delivered: whatsappDeliveredQ.data?.total ?? null,
      failed: whatsappFailedQ.data?.total ?? null,
      loading: whatsappTotalQ.isLoading || whatsappDeliveredQ.isLoading || whatsappFailedQ.isLoading,
      error: whatsappTotalQ.isError || whatsappDeliveredQ.isError || whatsappFailedQ.isError,
    },
    sms: {
      total: smsTotalQ.data?.total ?? null,
      delivered: smsDeliveredQ.data?.total ?? null,
      failed: smsFailedQ.data?.total ?? null,
      loading: smsTotalQ.isLoading || smsDeliveredQ.isLoading || smsFailedQ.isLoading,
      error: smsTotalQ.isError || smsDeliveredQ.isError || smsFailedQ.isError,
    },
  }

  const deliveriesLoading = EXTERNAL_CHANNELS.some((c) => channelStats[c].loading)
  const deliveriesError = EXTERNAL_CHANNELS.some((c) => channelStats[c].error)
  const totalProcessed =
    !deliveriesLoading && !deliveriesError
      ? EXTERNAL_CHANNELS.reduce((sum, c) => sum + (channelStats[c].total ?? 0), 0)
      : null
  const totalDelivered =
    !deliveriesLoading && !deliveriesError
      ? EXTERNAL_CHANNELS.reduce((sum, c) => sum + (channelStats[c].delivered ?? 0), 0)
      : null
  const totalFailed =
    !deliveriesLoading && !deliveriesError
      ? EXTERNAL_CHANNELS.reduce((sum, c) => sum + (channelStats[c].failed ?? 0), 0)
      : null

  const isAllBranchOrOwner = Boolean(
    membership?.is_owner || membership?.branch_access_type === "all"
  )
  const prepaidEligible =
    entitlementsQuery.data?.prepaid_credits_eligible ?? true
  const canAddCredits =
    canPurchaseCreditsPermission &&
    isAllBranchOrOwner &&
    !access.isSubscriptionRestricted &&
    prepaidEligible

  const isRefreshing =
    emailTotalQ.isFetching ||
    whatsappTotalQ.isFetching ||
    smsTotalQ.isFetching ||
    recentRequestsQuery.isFetching ||
    scheduledRequestsQuery.isFetching

  const refreshAll = () => {
    if (canReadDeliveries) {
      void emailTotalQ.refetch()
      void emailDeliveredQ.refetch()
      void emailFailedQ.refetch()
      void whatsappTotalQ.refetch()
      void whatsappDeliveredQ.refetch()
      void whatsappFailedQ.refetch()
      void smsTotalQ.refetch()
      void smsDeliveredQ.refetch()
      void smsFailedQ.refetch()
      void uncertainCountQuery.refetch()
    }
    if (canReadRequests) {
      void recentRequestsQuery.refetch()
      void scheduledRequestsQuery.refetch()
      void entitlementsQuery.refetch()
      if (!canReadDeliveries) void periodRequestsQuery.refetch()
    }
    if (canReadAnnouncements) void recentAnnouncementsQuery.refetch()
    if (canManageSettings) {
      void settingsQuery.refetch()
      void eventsQuery.refetch()
      void remindersQuery.refetch()
    }
    if (canReadAccounting) {
      void usageQuery.refetch()
      void creditBalanceQuery.refetch()
    }
    if (canReadCredits) void purchasesQuery.refetch()
  }

  const headerNode = (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <PageHeader title="Overview" />
      {access.hasPermissionAccess ? (
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={period}
            onValueChange={(value) => {
              if (value) setPeriod(value as OverviewReportingPeriod)
            }}
          >
            <SelectTrigger
              className="w-[155px]"
              aria-label="Reporting period"
            >
              <CalendarIcon className="mr-1.5 size-3.5 text-muted-foreground" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {OVERVIEW_REPORTING_PERIOD_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            variant="outline"
            size="icon"
            aria-label="Refresh overview"
            onClick={refreshAll}
            disabled={isRefreshing}
          >
            <RefreshCwIcon
              className={cn("size-4", isRefreshing && "animate-spin")}
            />
          </Button>

          {canSendRequests ? (
            <Button nativeButton={false} render={<Link href={COMMUNICATION_ROUTES.messages.href} />}>
              <PlusIcon data-icon="inline-start" />
              Send message
            </Button>
          ) : null}

          {canManageAnnouncements ? (
            <Button nativeButton={false}
              variant="outline"
              render={<Link href={COMMUNICATION_ROUTES.announcements.href} />}
            >
              New announcement
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  )

  if (access.isLoading) {
    return (
      <div className="flex flex-col gap-6">
        {headerNode}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-72 w-full rounded-xl" />
          <Skeleton className="h-72 w-full rounded-xl" />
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
            You do not have permission to access the Communication overview for
            this institute.
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  const automationCounts = summarizeAutomationCounts(
    eventsQuery.data?.events,
    remindersQuery.data?.reminders
  )
  const attentionItems = buildOperationalAttentionItems({
    subscriptionRestricted: access.isSubscriptionRestricted,
    entitlements: entitlementsQuery.data?.channels,
    usagePeriods: usageQuery.data?.periods,
    failedDeliveriesCount: totalFailed,
    uncertainDeliveriesCount: uncertainCountQuery.isSuccess
      ? uncertainCountQuery.data.total
      : null,
    pendingPurchases: purchasesQuery.data?.data,
    canManageSettings,
    canViewDeliveries: canReadDeliveries,
    canViewCredits: canReadCredits || canPurchaseCreditsPermission,
    canViewUsage: canReadAccounting,
  })

  const businessOpsEnabled =
    entitlementsQuery.data?.business_operations_enabled ??
    access.entitlements.businessOperationsEnabled

  return (
    <div className="flex flex-col gap-6">
      {headerNode}

      {/* KPI cards — concise summary using live backend values */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="space-y-2 p-5">
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>{canReadDeliveries ? "Messages processed" : "Requests"}</span>
              <MessageSquareTextIcon className="size-4" />
            </div>
            {canReadDeliveries ? (
              deliveriesLoading ? (
                <Skeleton className="h-9 w-24" />
              ) : deliveriesError ? (
                <p className="text-sm text-destructive">Unavailable</p>
              ) : (
                <p className="text-3xl font-bold tracking-tight tabular-nums">
                  {formatUsageNumber(totalProcessed ?? 0)}
                </p>
              )
            ) : !canReadRequests ? (
              <p className="text-sm text-muted-foreground">Restricted</p>
            ) : periodRequestsQuery.isLoading ? (
              <Skeleton className="h-9 w-24" />
            ) : periodRequestsQuery.isError ? (
              <p className="text-sm text-destructive">Unavailable</p>
            ) : (
              <p className="text-3xl font-bold tracking-tight tabular-nums">
                {formatUsageNumber(periodRequestsQuery.data?.total ?? 0)}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-2 p-5">
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>Delivered</span>
              <CheckCircle2Icon className="size-4" />
            </div>
            {!canReadDeliveries ? (
              <p className="text-sm text-muted-foreground">Restricted</p>
            ) : deliveriesLoading ? (
              <Skeleton className="h-9 w-24" />
            ) : deliveriesError ? (
              <p className="text-sm text-destructive">Unavailable</p>
            ) : (
              <p className="text-3xl font-bold tracking-tight tabular-nums">
                {formatUsageNumber(totalDelivered ?? 0)}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-1.5 p-5">
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>Available credits</span>
              <WalletIcon className="size-4" />
            </div>
            {!canReadAccounting ? (
              <p className="text-sm text-muted-foreground">Restricted</p>
            ) : creditBalanceQuery.isLoading ? (
              <Skeleton className="h-9 w-28" />
            ) : creditBalanceQuery.isError ? (
              <p className="text-sm text-destructive">Unavailable</p>
            ) : (
              <p className="text-3xl font-bold tracking-tight tabular-nums">
                {formatMicroPaiseInr(
                  creditBalanceQuery.data?.available_balance_micro_paise
                ) ?? "Unavailable"}
              </p>
            )}
            {canAddCredits ? (
              <button
                type="button"
                onClick={() => setAddCreditsOpen(true)}
                className="text-xs font-medium text-brand hover:underline"
              >
                Buy credits
              </button>
            ) : canReadCredits ? (
              <Link
                href={COMMUNICATION_USAGE_ROUTES.credits.href}
                className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
              >
                View credits
              </Link>
            ) : null}
          </CardContent>
        </Card>

        <Link
          href={`${COMMUNICATION_ROUTES.messages.href}?status=scheduled`}
          className="group block focus-visible:outline-none"
        >
          <Card className="h-full transition-colors group-hover:border-foreground/30">
            <CardContent className="space-y-2 p-5">
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>Scheduled</span>
                <CalendarClockIcon className="size-4" />
              </div>
              {!canReadRequests ? (
                <p className="text-sm text-muted-foreground">Restricted</p>
              ) : scheduledRequestsQuery.isLoading ? (
                <Skeleton className="h-9 w-24" />
              ) : scheduledRequestsQuery.isError ? (
                <p className="text-sm text-destructive">Unavailable</p>
              ) : (
                <p className="text-3xl font-bold tracking-tight tabular-nums">
                  {formatUsageNumber(scheduledRequestsQuery.data?.total ?? 0)}
                </p>
              )}
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Effective automatic notification status banner */}
      {canManageSettings ? (
        <Card
          className={cn(
            automationCounts.totalConfigured > 0 &&
              automationCounts.enabledCount === 0
              ? "border-border bg-muted/40"
              : "border-emerald-200/70 bg-emerald-50/60 dark:border-emerald-900/60 dark:bg-emerald-950/30"
          )}
        >
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="flex min-w-0 items-start gap-3">
              <CheckCircle2Icon
                className={cn(
                  "mt-0.5 size-5 shrink-0",
                  automationCounts.totalConfigured > 0 &&
                    automationCounts.enabledCount === 0
                    ? "text-muted-foreground"
                    : "text-emerald-600 dark:text-emerald-400"
                )}
              />
              <div className="min-w-0 space-y-0.5">
                {eventsQuery.isLoading || remindersQuery.isLoading ? (
                  <>
                    <Skeleton className="h-4 w-52" />
                    <Skeleton className="h-3.5 w-72 max-w-full" />
                  </>
                ) : eventsQuery.isError || remindersQuery.isError ? (
                  <p className="text-sm font-medium text-destructive">
                    Unable to load automatic notification status.
                  </p>
                ) : automationCounts.totalConfigured === 0 ? (
                  <>
                    <p className="text-sm font-semibold text-foreground">
                      Using default automatic notification rules
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {businessOpsEnabled
                        ? "Built-in in-app notifications remain operational without extra setup."
                        : "Subscription inactive for outbound communication."}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-semibold text-foreground">
                      {automationCounts.enabledCount > 0
                        ? `${automationCounts.enabledCount} automatic notification ${automationCounts.enabledCount === 1 ? "rule" : "rules"} enabled`
                        : "Configured automatic notification rules are paused"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {automationCounts.disabledCount} disabled
                      {businessOpsEnabled
                        ? " · Built-in in-app notifications remain operational."
                        : " · Subscription inactive for outbound communication."}
                    </p>
                  </>
                )}
              </div>
            </div>
            <Button nativeButton={false}
              variant="outline"
              size="sm"
              render={<Link href={COMMUNICATION_SETTINGS_ROUTES.automation.href} />}
            >
              View settings
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {/* Secondary primary actions (non-duplicated) */}
      {canReadDeliveries || canAccessSettingsSection ? (
        <div className="flex flex-wrap items-center gap-2">
          {canReadDeliveries ? (
            <Button nativeButton={false}
              variant="outline"
              size="sm"
              render={<Link href={COMMUNICATION_ROUTES.history.href} />}
            >
              View history
              <ArrowRightIcon data-icon="inline-end" />
            </Button>
          ) : null}
          {canAccessSettingsSection ? (
            <Button nativeButton={false}
              variant="outline"
              size="sm"
              render={<Link href={COMMUNICATION_ROUTES.settings.href} />}
            >
              Communication settings
              <ArrowRightIcon data-icon="inline-end" />
            </Button>
          ) : null}
        </div>
      ) : null}

      {/* Delivery summary (real backend channel totals; no decorative charts) */}
      {canReadDeliveries ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-3">
            <CardTitle className="text-base">Delivery summary</CardTitle>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              {totalFailed !== null && totalFailed > 0 ? (
                <Link
                  href={COMMUNICATION_ROUTES.history.href}
                  className="font-medium text-destructive hover:underline"
                >
                  {formatUsageNumber(totalFailed)} failed
                </Link>
              ) : null}
              <span>{dateRange.label}</span>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {EXTERNAL_CHANNELS.map((channel) => {
              const Icon = CHANNEL_META[channel].icon
              const stats = channelStats[channel]
              const total = stats.total ?? 0
              const delivered = stats.delivered ?? 0
              const failed = stats.failed ?? 0
              const deliveredPct = total > 0 ? (delivered / total) * 100 : 0
              const failedPct = total > 0 ? (failed / total) * 100 : 0

              return (
                <div key={channel} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="inline-flex items-center gap-2 font-medium">
                      <Icon className="size-4 text-muted-foreground" />
                      {CHANNEL_META[channel].shortLabel}
                    </span>
                    <span className="tabular-nums text-muted-foreground">
                      {stats.loading
                        ? "…"
                        : stats.error
                          ? "Unavailable"
                          : `${formatUsageNumber(total)} processed`}
                    </span>
                  </div>

                  <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-500/30 dark:bg-slate-600/40">
                    {!stats.loading && !stats.error && total > 0 ? (
                      <>
                        <div
                          className="h-full bg-emerald-500"
                          style={{ width: `${deliveredPct}%` }}
                        />
                        <div
                          className="h-full bg-red-500"
                          style={{ width: `${failedPct}%` }}
                        />
                      </>
                    ) : null}
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                    <span>
                      {stats.loading || stats.error
                        ? "—"
                        : `${formatUsageNumber(delivered)} delivered`}
                    </span>
                    <span>
                      {stats.loading || stats.error
                        ? "—"
                        : `${formatUsageNumber(failed)} failed`}
                    </span>
                  </div>
                </div>
              )
            })}

            <div className="space-y-1 border-t pt-3">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="inline-flex items-center gap-2 font-medium">
                  <BellIcon className="size-4 text-muted-foreground" />
                  In-app
                </span>
                <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  {businessOpsEnabled ? "Built-in & operational" : "Restricted"}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Internal in-app delivery counts are not tracked in external delivery history.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Recent communication & Upcoming communication (Screenshots 1 & 2) */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-3">
            <CardTitle className="text-base">Recent communication</CardTitle>
            {canReadRequests ? (
              <Link
                href={COMMUNICATION_ROUTES.messages.href}
                className="text-xs text-muted-foreground transition-colors hover:text-foreground"
              >
                View all
              </Link>
            ) : null}
          </CardHeader>
          <CardContent className="pt-0">
            {!canReadRequests ? (
              <p className="text-sm text-muted-foreground">
                Requires <code>communication.requests.read</code> permission.
              </p>
            ) : recentRequestsQuery.isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : recentRequestsQuery.isError ? (
              <Alert variant="destructive">
                <CircleAlertIcon />
                <AlertTitle>Unable to load recent communication</AlertTitle>
                <AlertDescription>
                  {getCommunicationErrorMessage(recentRequestsQuery.error)}
                </AlertDescription>
              </Alert>
            ) : (recentRequestsQuery.data?.requests.length ?? 0) === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No communication requests submitted yet.
              </p>
            ) : (
              <div className="divide-y">
                {recentRequestsQuery.data!.requests.map((req) => {
                  const channel = getPrimaryChannel(req.channels)
                  const Icon = CHANNEL_META[channel].icon
                  const statusBadge = getRequestStatusBadge(req.status)
                  const isSuccess =
                    req.status === "completed" || req.status === "published"
                  const isFailed = req.status === "failed"
                  return (
                    <Link
                      key={req.id}
                      href={COMMUNICATION_ROUTES.messages.href}
                      className="flex items-center justify-between gap-3 py-3.5 text-sm transition-colors hover:opacity-80"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <Icon className="size-4 shrink-0 text-muted-foreground" />
                        <div className="min-w-0">
                          <p className="truncate font-medium">
                            {req.title || req.subject || "Untitled message"}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {CHANNEL_META[channel].shortLabel} ·{" "}
                            {formatUsageNumber(req.recipient_count)} recipients
                            ·{" "}
                            {formatDateTimeInTimezone(
                              req.submitted_at ?? req.created_at,
                              timezone
                            )}
                          </p>
                        </div>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 text-xs font-medium",
                          isSuccess
                            ? "text-emerald-600 dark:text-emerald-400"
                            : isFailed
                              ? "text-destructive"
                              : "text-muted-foreground"
                        )}
                      >
                        {statusBadge.label}
                      </span>
                    </Link>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-3">
            <CardTitle className="text-base">Upcoming communication</CardTitle>
            {canReadRequests ? (
              <Link
                href={`${COMMUNICATION_ROUTES.messages.href}?status=scheduled`}
                className="text-xs text-muted-foreground transition-colors hover:text-foreground"
              >
                View scheduled
              </Link>
            ) : null}
          </CardHeader>
          <CardContent className="pt-0">
            {!canReadRequests ? (
              <p className="text-sm text-muted-foreground">
                Requires <code>communication.requests.read</code> permission.
              </p>
            ) : scheduledRequestsQuery.isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : scheduledRequestsQuery.isError ? (
              <Alert variant="destructive">
                <CircleAlertIcon />
                <AlertTitle>Unable to load scheduled communication</AlertTitle>
                <AlertDescription>
                  {getCommunicationErrorMessage(scheduledRequestsQuery.error)}
                </AlertDescription>
              </Alert>
            ) : (scheduledRequestsQuery.data?.requests.length ?? 0) === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No upcoming scheduled communication.
              </p>
            ) : (
              <div className="divide-y">
                {scheduledRequestsQuery.data!.requests.map((req) => {
                  const channel = getPrimaryChannel(req.channels)
                  const badge = formatScheduleDateBadge(
                    req.scheduled_at,
                    timezone
                  )
                  return (
                    <Link
                      key={req.id}
                      href={COMMUNICATION_ROUTES.messages.href}
                      className="flex items-center justify-between gap-3 py-3.5 text-sm transition-colors hover:opacity-80"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <div className="flex size-12 shrink-0 flex-col items-center justify-center rounded-lg border bg-muted/40 leading-tight">
                          <span className="text-sm font-semibold tabular-nums">
                            {badge.day}
                          </span>
                          <span className="text-[10px] font-medium text-muted-foreground">
                            {badge.month}
                          </span>
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <p className="truncate font-medium">
                            {req.title || req.subject || "Scheduled message"}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {CHANNEL_META[channel].shortLabel} ·{" "}
                            {formatUsageNumber(req.recipient_count)} recipients
                          </p>
                          <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                            <ClockIcon className="size-3" />
                            {badge.time} · {timezone}
                          </p>
                        </div>
                      </div>
                      <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
                    </Link>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Communication channels & Usage allowances (compact 2-column layout, no duplicate credit balance card) */}
      <div
        className={cn(
          "grid gap-4",
          canReadAccounting && "lg:grid-cols-2"
        )}
      >
        <Card className="h-full">
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-3">
          <CardTitle className="text-base">Communication channels</CardTitle>
          {canManageSettings ? (
            <Link
              href={COMMUNICATION_SETTINGS_ROUTES.channels.href}
              className="text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              Manage settings
            </Link>
          ) : null}
        </CardHeader>
        <CardContent className="space-y-5 pt-0">
          <div className="divide-y text-sm">
            <div className="flex items-center justify-between gap-3 py-3">
              <div className="flex items-center gap-3">
                <BellIcon className="size-4 text-muted-foreground" />
                <div>
                  <p className="font-medium">In-app notifications</p>
                  <p className="text-xs text-muted-foreground">Built-in</p>
                </div>
              </div>
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 text-xs font-medium",
                  businessOpsEnabled
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-destructive"
                )}
              >
                <CheckCircle2Icon className="size-3.5" />
                {businessOpsEnabled ? "Ready" : "Restricted"}
              </span>
            </div>

            {!canReadRequests ? (
              <p className="py-3 text-xs text-muted-foreground">
                External channel readiness requires{" "}
                <code>communication.requests.read</code>.
              </p>
            ) : entitlementsQuery.isLoading ? (
              <div className="space-y-2 py-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : entitlementsQuery.isError ? (
              <p className="py-3 text-xs text-destructive">
                Unable to load channel readiness.
              </p>
            ) : (
              EXTERNAL_CHANNELS.map((channel) => {
                const entry = entitlementsQuery.data?.channels.find(
                  (c) => c.channel === channel
                )
                const Icon = CHANNEL_META[channel].icon
                const statusLabel = !entry?.enabled
                  ? "Not included"
                  : entry.provider_account.available
                    ? "Ready"
                    : entry.provider_account.simulated_available
                      ? "Simulation"
                      : entry.provider_account.reason === "CHANNEL_DISABLED"
                        ? "Disabled"
                        : "Not configured"
                const isReady = statusLabel === "Ready"
                return (
                  <div
                    key={channel}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Icon className="size-4 shrink-0 text-muted-foreground" />
                      <div className="min-w-0">
                        <p className="font-medium">
                          {CHANNEL_META[channel].label}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {entry?.provider_account.provider
                            ? `${formatProviderName(entry.provider_account.provider)} · ${formatOwnershipModelLabel(entry.provider_account.ownership_model)}`
                            : "No provider selected"}
                        </p>
                      </div>
                    </div>
                    <span
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1.5 text-xs font-medium",
                        isReady
                          ? "text-emerald-600 dark:text-emerald-400"
                          : statusLabel === "Simulation" ||
                              statusLabel === "Not configured"
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-muted-foreground"
                      )}
                    >
                      {isReady ? (
                        <CheckCircle2Icon className="size-3.5" />
                      ) : statusLabel === "Not configured" ||
                        statusLabel === "Simulation" ? (
                        <CircleAlertIcon className="size-3.5" />
                      ) : null}
                      {statusLabel}
                    </span>
                  </div>
                )
              })
            )}
          </div>

          {attentionItems.length > 0 ? (
            <div className="space-y-3 border-t pt-4">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <AlertTriangleIcon className="size-4 text-amber-600 dark:text-amber-400" />
                Requires attention
              </p>
              <div className="space-y-2.5">
                {attentionItems.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="flex items-center justify-between gap-3 rounded-lg border p-4 text-sm transition-colors hover:bg-muted/40"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <CircleAlertIcon
                        className={cn(
                          "mt-0.5 size-4 shrink-0",
                          item.severity === "danger"
                            ? "text-destructive"
                            : "text-amber-600 dark:text-amber-400"
                        )}
                      />
                      <div className="min-w-0 space-y-0.5">
                        <p className="font-medium">{item.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {item.description}
                        </p>
                        <p className="pt-0.5 text-xs font-medium text-foreground">
                          {item.actionLabel}
                        </p>
                      </div>
                    </div>
                    <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
                  </Link>
                ))}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Monthly allowances card (avoids duplicating Available credits KPI) */}
      {canReadAccounting ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-3">
            <CardTitle className="text-base">Monthly allowances</CardTitle>
            <Link
              href={COMMUNICATION_USAGE_ROUTES.usage.href}
              className="text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              View usage &amp; credits
            </Link>
          </CardHeader>
          <CardContent className="space-y-4 pt-0">
            <p className="text-xs text-muted-foreground tabular-nums">
              Reserved balance:{" "}
              {creditBalanceQuery.isSuccess
                ? formatMicroPaiseInr(
                    creditBalanceQuery.data.reserved_balance_micro_paise
                  ) ?? "—"
                : "—"}
            </p>
            <div className="space-y-4">
              {EXTERNAL_CHANNELS.map((channel) => {
                const entitlement = entitlementsQuery.data?.channels.find(
                  (c) => c.channel === channel
                )
                const periodRow = findLatestUsagePeriodForChannel(
                  usageQuery.data?.periods,
                  channel
                )
                const limit =
                  periodRow?.included_allowance_limit ??
                  (entitlement?.included_monthly_allowance.configured
                    ? entitlement.included_monthly_allowance.limit
                    : null)
                const used =
                  (periodRow?.consumed_units ?? 0) +
                  (periodRow?.reserved_units ?? 0)
                const pct =
                  limit !== null && limit > 0
                    ? computeUsagePercent(used, limit) ?? 0
                    : 0
                const remaining = computeRemainingAllowance(used, limit)

                return (
                  <div key={channel} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="font-medium">
                        {CHANNEL_META[channel].shortLabel}
                      </span>
                      <span className="tabular-nums text-muted-foreground">
                        {usageQuery.isLoading
                          ? "…"
                          : usageQuery.isError
                            ? "Unavailable"
                            : limit === null
                              ? "Unlimited"
                              : `${formatUsageNumber(used)} / ${formatUsageNumber(limit)} units`}
                      </span>
                    </div>
                    {!usageQuery.isError && limit !== null && limit > 0 ? (
                      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-slate-400 transition-all dark:bg-slate-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    ) : null}
                    {remaining !== null && limit !== null && limit > 0 ? (
                      <p className="text-xs text-muted-foreground">
                        {formatUsageNumber(remaining)} units remaining
                      </p>
                    ) : null}
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>
      ) : null}
      </div>

      {/* Recent announcements + compact quick actions */}
      {canReadAnnouncements ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-3">
            <CardTitle className="text-base">Recent announcements</CardTitle>
            <Link
              href={COMMUNICATION_ROUTES.announcements.href}
              className="text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              View all
            </Link>
          </CardHeader>
          <CardContent className="pt-0">
            {recentAnnouncementsQuery.isLoading ? (
              <Skeleton className="h-16 w-full" />
            ) : recentAnnouncementsQuery.isError ? (
              <p className="text-xs text-destructive">
                Unable to load announcements.
              </p>
            ) : (recentAnnouncementsQuery.data?.announcements.length ?? 0) ===
              0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">
                No announcements created yet.
              </p>
            ) : (
              <div className="divide-y">
                {recentAnnouncementsQuery.data!.announcements.map((item) => {
                  const badge = getAnnouncementStatusBadge(item.status)
                  return (
                    <Link
                      key={item.id}
                      href={COMMUNICATION_ROUTES.announcements.href}
                      className="flex items-center justify-between gap-3 py-3 text-sm transition-colors hover:opacity-80"
                    >
                      <span className="truncate font-medium">{item.title}</span>
                      <Badge variant={badge.variant} className="shrink-0">
                        {badge.label}
                      </Badge>
                    </Link>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* Reuse centralized COM-FE-19 AddCreditsDialog */}
      <AddCreditsDialog
        key={addCreditsOpen ? `${instituteId ?? "none"}-overview-credits` : "closed"}
        open={addCreditsOpen}
        onOpenChange={setAddCreditsOpen}
        availableBalanceMicroPaise={
          creditBalanceQuery.data?.available_balance_micro_paise
        }
        canReadBalance={canReadAccounting}
      />
    </div>
  )
}
