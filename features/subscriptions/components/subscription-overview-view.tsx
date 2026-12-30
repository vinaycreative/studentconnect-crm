"use client"

import { useMemo, useState } from "react"
import {
  CheckCircle2Icon,
  CircleAlertIcon,
  CreditCardIcon,
  EyeIcon,
  HistoryIcon,
  LayersIcon,
  LockIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
  SparklesIcon,
  XCircleIcon,
} from "lucide-react"

import { PageHeader } from "@/components/shared/page-header"
import { SectionCard } from "@/components/shared/section-card"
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  useAuthorization,
  useInstitute,
  useInstituteEntitlements,
  useOnboardingStatus,
} from "@/features/institutes"

import {
  getSubscriptionErrorMessage,
  isOwnerRequiredError,
  isSubscriptionUsagePermissionError,
} from "../errors"
import { useCurrentSubscription } from "../hooks/use-current-subscription"
import {
  INSTITUTE_USAGE_READ_PERMISSIONS,
  useInstituteUsage,
} from "../hooks/use-institute-usage"
import { usePublicPlan, usePublicPlans } from "../hooks/use-public-plans"
import { useSubscriptionEntitlements } from "../hooks/use-subscription-entitlements"
import { useSubscriptionHistory } from "../hooks/use-subscription-history"
import { useSubscriptionUsage } from "../hooks/use-subscription-usage"
import {
  formatRemainingTrialDays,
  formatStorageBytes,
  formatSubscriptionAccessModeLabel,
  formatTrialExpiryDate,
  formatUsageMetricProgressPercent,
  formatUsageMetricSummary,
  getEntitlementCategory,
  selectIsQuotaExhausted,
  selectSubscriptionStatusViewModel,
} from "../selectors"
import type {
  EffectiveEntitlement,
  PublicPlanEntitlement,
  PublicPlansQuery,
  ResourceUsageMetric,
  Subscription,
  SubscriptionStatus,
} from "../types"

type SettingsViewTab = "overview" | "plans" | "history"

const CATEGORY_ORDER = [
  "Institute and people",
  "Student management",
  "Academic operations",
  "Website",
  "Communication",
  "File storage",
  "Other",
] as const

const KEY_PLAN_COMPARISON_KEYS = [
  "students.limit",
  "branches.limit",
  "employees.limit",
  "storage.bytes.limit",
  "communication.email.monthly_allowance",
] as const

const HISTORY_PAGE_LIMIT = 10

const SUBSCRIPTION_STATUS_OPTIONS: ReadonlyArray<{
  value: "all" | SubscriptionStatus
  label: string
}> = [
  { value: "all", label: "All statuses" },
  { value: "trial", label: "Trial" },
  { value: "active", label: "Active" },
  { value: "past_due", label: "Past due" },
  { value: "scheduled", label: "Scheduled" },
  { value: "expired", label: "Expired" },
  { value: "cancelled", label: "Cancelled" },
  { value: "superseded", label: "Superseded" },
]

function formatDateTime(value: string | null | undefined): string {
  if (!value) {
    return "—"
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }
  return date.toLocaleDateString(undefined, { dateStyle: "medium" })
}

function formatMoney(price: string, currency: string): string {
  const numeric = Number(price)
  if (!Number.isFinite(numeric)) {
    return `${currency} ${price}`
  }
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
    }).format(numeric)
  } catch {
    return `${currency} ${price}`
  }
}

function StatusToneBadge({
  status,
}: {
  status: string | null | undefined
}) {
  if (!status) {
    return <Badge variant="outline">Unknown</Badge>
  }
  if (status === "active" || status === "trial") {
    return (
      <Badge className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
        {status}
      </Badge>
    )
  }
  if (status === "past_due" || status === "scheduled") {
    return (
      <Badge className="bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
        {status}
      </Badge>
    )
  }
  if (status === "expired" || status === "cancelled") {
    return (
      <Badge className="bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300">
        {status}
      </Badge>
    )
  }
  return <Badge variant="secondary">{status}</Badge>
}

function formatEntitlementLimit(entitlement: EffectiveEntitlement): string {
  if (!entitlement.is_enabled) {
    return "Disabled"
  }
  if (entitlement.feature_type === "boolean") {
    return "Included"
  }
  if (entitlement.feature_key === "storage.bytes.limit" && entitlement.limit_value !== null) {
    return formatStorageBytes(entitlement.limit_value)
  }
  if (entitlement.unlimited) {
    return "Unlimited"
  }
  if (entitlement.limit_value !== null) {
    return entitlement.unit
      ? `${entitlement.limit_value} ${entitlement.unit}`
      : `${entitlement.limit_value}`
  }
  return "Plan managed"
}

function formatPlanEntitlementValue(item: PublicPlanEntitlement): string {
  if (!item.is_enabled) {
    return "Disabled"
  }
  if (item.feature_type !== "limit") {
    return "Included"
  }
  if (item.limit_value === null) {
    return "Unlimited"
  }
  if (item.feature_key === "storage.bytes.limit") {
    return formatStorageBytes(item.limit_value)
  }
  if (item.feature_key === "communication.email.trial_allowance") {
    return `${item.limit_value} / trial`
  }
  if (item.feature_key === "communication.email.monthly_allowance") {
    return `${item.limit_value} / month`
  }
  if (
    item.limit_value === 0 &&
    (item.feature_key === "communication.sms.monthly_allowance" ||
      item.feature_key === "communication.whatsapp.monthly_allowance")
  ) {
    return "0 included (channel enabled)"
  }
  return `${item.limit_value} ${item.unit ?? ""}`.trim()
}

function formatUsageDisplay(metric: ResourceUsageMetric): {
  primary: string
  secondary: string
} {
  const isStorage = metric.feature_key === "storage.bytes.limit"
  const fmt = (n: number) => (isStorage ? formatStorageBytes(n) : String(n))

  if (!metric.is_enabled) {
    return { primary: "Disabled", secondary: "Not included in current plan" }
  }
  if (metric.unlimited) {
    return {
      primary: metric.used !== null ? `${fmt(metric.used)} used` : "Unlimited",
      secondary: "Unlimited",
    }
  }
  if (!metric.tracked || metric.used === null) {
    return {
      primary: metric.limit_value !== null ? `Limit: ${fmt(metric.limit_value)}` : "Limit unavailable",
      secondary: "Usage not tracked",
    }
  }
  if (metric.limit_value === null) {
    return { primary: `${fmt(metric.used)} used`, secondary: "Plan managed" }
  }
  const overBy = metric.used - metric.limit_value
  if (overBy > 0) {
    return {
      primary: `${fmt(metric.used)} / ${fmt(metric.limit_value)}`,
      secondary: `${fmt(overBy)} above limit`,
    }
  }
  if (metric.remaining !== null && metric.remaining <= 0) {
    return {
      primary: `${fmt(metric.used)} / ${fmt(metric.limit_value)}`,
      secondary: "Limit reached",
    }
  }
  return {
    primary: `${fmt(metric.used)} / ${fmt(metric.limit_value)}`,
    secondary:
      metric.remaining !== null
        ? `${fmt(metric.remaining)} available`
        : "Remaining count unavailable",
  }
}

function UsageStatusBadge({ metric }: { metric: ResourceUsageMetric }) {
  if (!metric.is_enabled) {
    return <Badge variant="outline">Disabled</Badge>
  }
  if (metric.unlimited) {
    return (
      <Badge className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
        Unlimited
      </Badge>
    )
  }
  if (
    metric.tracked &&
    metric.used !== null &&
    metric.limit_value !== null &&
    metric.used > metric.limit_value
  ) {
    return (
      <Badge className="bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300">
        Over quota
      </Badge>
    )
  }
  if (selectIsQuotaExhausted(metric)) {
    return (
      <Badge className="bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300">
        Limit reached
      </Badge>
    )
  }
  if (!metric.tracked || metric.used === null) {
    return <Badge variant="secondary">Untracked</Badge>
  }
  return (
    <Badge className="bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300">
      Available
    </Badge>
  )
}

function SubscriptionSummaryRow({
  subscription,
}: {
  subscription: Subscription
}) {
  const isTrial = subscription.is_trial || subscription.subscription_type === "trial"
  const remainingLabel = formatRemainingTrialDays(subscription.remaining_days, {
    isActive:
      subscription.effective_status === "active" ||
      subscription.effective_status === "trial",
  })

  return (
    <div className="grid gap-3 rounded-xl border bg-muted/20 p-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
      <div>
        <p className="text-xs text-muted-foreground">Plan &amp; classification</p>
        <p className="font-medium">
          {subscription.plan?.name ?? "Plan"}{" "}
          <span className="font-mono text-xs text-muted-foreground">
            ({subscription.subscription_code})
          </span>
        </p>
        <Badge variant="outline" className="mt-1">
          {isTrial ? "Free trial" : "Paid"}
        </Badge>
      </div>
      <div>
        <p className="text-xs text-muted-foreground">Stored / effective status</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
          <StatusToneBadge status={subscription.status} />
          <StatusToneBadge status={subscription.effective_status} />
        </div>
      </div>
      <div>
        <p className="text-xs text-muted-foreground">
          {isTrial ? "Trial term" : "Agreed price & interval"}
        </p>
        <p className="font-medium tabular-nums">
          {isTrial
            ? remainingLabel ?? "Free trial"
            : `${formatMoney(subscription.agreed_price, subscription.currency)} · ${subscription.billing_interval === "annual" ? "yearly" : subscription.billing_interval}`}
        </p>
      </div>
      <div>
        <p className="text-xs text-muted-foreground">Period</p>
        <p className="tabular-nums">
          {formatDateTime(subscription.starts_at)} –{" "}
          {formatDateTime(subscription.ends_at)}
        </p>
      </div>
      {subscription.trial_ends_at ? (
        <div>
          <p className="text-xs text-muted-foreground">Trial ends</p>
          <p className="tabular-nums">
            {formatDateTime(subscription.trial_ends_at)}
          </p>
        </div>
      ) : null}
      {subscription.grace_ends_at ? (
        <div>
          <p className="text-xs text-muted-foreground">Grace ends</p>
          <p className="tabular-nums">
            {formatDateTime(subscription.grace_ends_at)}
          </p>
        </div>
      ) : null}
      {subscription.cancelled_at ? (
        <div>
          <p className="text-xs text-muted-foreground">Cancelled at</p>
          <p className="tabular-nums">
            {formatDateTime(subscription.cancelled_at)}
          </p>
        </div>
      ) : null}
      <div>
        <p className="text-xs text-muted-foreground">Auto-renew</p>
        <p>{subscription.auto_renew ? "Enabled" : "Off"}</p>
      </div>
      {subscription.cancellation_reason ? (
        <div className="sm:col-span-2 lg:col-span-4">
          <p className="text-xs text-muted-foreground">Cancellation reason</p>
          <p className="text-xs text-muted-foreground">
            {subscription.cancellation_reason}
          </p>
        </div>
      ) : null}
    </div>
  )
}

function PlanDetailDialog({
  planCode,
  filters,
  open,
  onOpenChange,
}: {
  planCode: string | null
  filters: PublicPlansQuery
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const planQuery = usePublicPlan(planCode, filters, {
    enabled: open && Boolean(planCode),
  })
  const plan = planQuery.data?.plan

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {plan ? `${plan.name} (${plan.code})` : "Plan details"}
          </DialogTitle>
          <DialogDescription>
            Published plan catalog specification. Offered entitlements apply to
            new subscriptions on the selected version and do not alter active
            overrides.
          </DialogDescription>
        </DialogHeader>

        {planQuery.isPending ? (
          <div className="space-y-3 py-2">
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-32 w-full rounded-xl" />
          </div>
        ) : planQuery.isError ? (
          <Alert variant="destructive">
            <CircleAlertIcon />
            <AlertDescription className="flex items-center justify-between gap-3">
              <span>
                {getSubscriptionErrorMessage(
                  planQuery.error,
                  "Couldn't load plan details."
                )}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void planQuery.refetch()}
              >
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        ) : plan ? (
          <div className="space-y-4">
            {plan.description ? (
              <p className="text-sm text-muted-foreground">{plan.description}</p>
            ) : null}

            {plan.versions.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No published versions match the current filters.
              </p>
            ) : (
              plan.versions.map((version) => (
                <div
                  key={version.id}
                  className="space-y-3 rounded-xl border bg-card p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-semibold tabular-nums">
                        {formatMoney(version.price, version.currency)}
                      </span>
                      <Badge variant="secondary">
                        {version.billing_interval === "annual"
                          ? "Yearly"
                          : version.billing_interval}
                      </Badge>
                      <Badge variant="outline">
                        {version.plan_type === "trial" ? "Trial" : "Commercial"}
                      </Badge>
                      <Badge variant="outline">
                        {version.price_includes_gst ? "Incl. GST" : "Excl. GST"}
                      </Badge>
                      <Badge variant="outline">
                        v{version.version_number}
                      </Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {version.trial_days > 0
                        ? `Catalog trial: ${version.trial_days} days (first-time eligible accounts)`
                        : "Annual commercial offer"}
                    </div>
                  </div>

                  <p className="text-xs text-muted-foreground">
                    Effective from {formatDateTime(version.effective_from)}
                  </p>

                  <Separator />

                  <div className="space-y-4">
                    {CATEGORY_ORDER.map((category) => {
                      const items = version.entitlements.filter(
                        (item) => getEntitlementCategory(item.feature_key) === category
                      )
                      if (items.length === 0) {
                        return null
                      }
                      return (
                        <div key={category} className="space-y-2">
                          <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                            {category}
                          </p>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {items.map((item) => (
                              <div
                                key={item.feature_key}
                                className="flex items-center justify-between gap-2 rounded-lg border bg-muted/20 px-3 py-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <p className="truncate font-medium">
                                    {item.feature_name}
                                  </p>
                                  <p className="truncate font-mono text-[11px] text-muted-foreground">
                                    {item.feature_key} · {item.entitlement_scope}
                                  </p>
                                </div>
                                <Badge
                                  variant={item.is_enabled ? "secondary" : "outline"}
                                  className="shrink-0 tabular-nums"
                                >
                                  {formatPlanEntitlementValue(item)}
                                </Badge>
                              </div>
                            ))}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

export function SubscriptionOverviewView() {
  const { activeInstitute, instituteId } = useInstitute()
  const { isOwner, isReady: isAuthReady, hasAnyPermission } = useAuthorization()
  const ownerFlag = isAuthReady && isOwner()
  const canReadInstituteUsage =
    isAuthReady && hasAnyPermission(INSTITUTE_USAGE_READ_PERMISSIONS)

  const {
    snapshot,
    entitlements: instituteEntitlements,
    usage: snapshotUsage,
    subscription: instituteSubscription,
    subscriptionStatus: instituteSubscriptionStatus,
    accessMode: instituteAccessMode,
    isEffective,
    businessOperationsEnabled,
    isLoading: isSnapshotLoading,
    isError: isSnapshotError,
    error: snapshotError,
    refetch: refetchSnapshot,
  } = useInstituteEntitlements()

  const [activeTab, setActiveTab] = useState<SettingsViewTab>("overview")

  const instituteUsageQuery = useInstituteUsage({
    enabled: canReadInstituteUsage,
  })

  // Owner-only queries (strictly skipped for non-owners to avoid OWNER_REQUIRED or personal data leakage)
  const currentSubscriptionQuery = useCurrentSubscription({
    enabled: ownerFlag,
  })
  const ownerEntitlementsQuery = useSubscriptionEntitlements({
    enabled: ownerFlag,
  })
  const ownerUsageQuery = useSubscriptionUsage({ enabled: ownerFlag })
  const onboardingStatusQuery = useOnboardingStatus({ enabled: ownerFlag })

  const [historyStatusFilter, setHistoryStatusFilter] = useState<
    "all" | SubscriptionStatus
  >("all")
  const [historyOffset, setHistoryOffset] = useState(0)
  const historyFilters = useMemo(
    () => ({
      ...(historyStatusFilter === "all"
        ? {}
        : { status: historyStatusFilter }),
      limit: HISTORY_PAGE_LIMIT,
      offset: historyOffset,
    }),
    [historyOffset, historyStatusFilter]
  )
  const historyQuery = useSubscriptionHistory(historyFilters, {
    enabled: ownerFlag,
  })

  // Public commercial plan catalog (yearly published plans only)
  const [planCurrencyInput, setPlanCurrencyInput] = useState("")
  const normalizedCurrency = planCurrencyInput.trim().toUpperCase()
  const isCurrencyFilterValid =
    normalizedCurrency.length === 0 || /^[A-Z]{3}$/.test(normalizedCurrency)

  const publicPlansFilters = useMemo<PublicPlansQuery>(() => {
    const query: PublicPlansQuery = { billing_interval: "annual" }
    if (normalizedCurrency.length === 3 && isCurrencyFilterValid) {
      query.currency = normalizedCurrency
    }
    return query
  }, [isCurrencyFilterValid, normalizedCurrency])

  const publicPlansQuery = usePublicPlans(publicPlansFilters)
  const [selectedPlanCode, setSelectedPlanCode] = useState<string | null>(null)

  const ownerOverview = currentSubscriptionQuery.data ?? null
  const ownerViewModel = selectSubscriptionStatusViewModel(ownerOverview)
  const instituteUsageMetrics =
    instituteUsageQuery.data?.limits ?? snapshotUsage

  async function handleRefreshAll() {
    const tasks: Array<Promise<unknown>> = [
      refetchSnapshot(),
      publicPlansQuery.refetch(),
    ]
    if (canReadInstituteUsage) {
      tasks.push(instituteUsageQuery.refetch())
    }
    if (ownerFlag) {
      tasks.push(
        currentSubscriptionQuery.refetch(),
        ownerEntitlementsQuery.refetch(),
        ownerUsageQuery.refetch(),
        historyQuery.refetch(),
        onboardingStatusQuery.refetch()
      )
    }
    await Promise.allSettled(tasks)
  }

  const allPlans = useMemo(
    () =>
      [...(publicPlansQuery.data?.plans ?? [])].sort(
        (a, b) => a.sort_order - b.sort_order
      ),
    [publicPlansQuery.data?.plans]
  )

  const commercialPlans = useMemo(
    () =>
      allPlans.filter((plan) =>
        plan.versions.some(
          (v) => v.plan_type === "paid" && v.billing_interval === "annual"
        )
      ),
    [allPlans]
  )

  const currentPlanCode =
    ownerOverview?.current_subscription?.plan?.code ??
    instituteSubscription?.plan.code ??
    null

  const communicationAllowances = useMemo(() => {
    const keys = [
      "communication.email.trial_allowance",
      "communication.email.monthly_allowance",
      "communication.sms.monthly_allowance",
      "communication.whatsapp.monthly_allowance",
    ]
    return instituteEntitlements.filter(
      (item) => keys.includes(item.feature_key) && item.is_enabled
    )
  }, [instituteEntitlements])

  const historyItems = historyQuery.data?.data.subscriptions ?? []
  const historyPagination = historyQuery.data?.pagination ?? {
    total: 0,
    limit: HISTORY_PAGE_LIMIT,
    offset: historyOffset,
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subscription & plans"
        description="Read-only view of institute effective entitlements, resource usage, owner subscription details, and published plans."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void handleRefreshAll()}
          >
            <RefreshCwIcon />
            Refresh
          </Button>
        }
      />

      <div
        role="tablist"
        aria-label="Subscription sections"
        className="flex flex-wrap gap-2 border-b pb-3"
      >
        <Button
          role="tab"
          aria-selected={activeTab === "overview"}
          variant={activeTab === "overview" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveTab("overview")}
        >
          Overview
        </Button>
        <Button
          role="tab"
          aria-selected={activeTab === "plans"}
          variant={activeTab === "plans" ? "default" : "outline"}
          size="sm"
          onClick={() => setActiveTab("plans")}
        >
          Plans &amp; features
        </Button>
        {ownerFlag ? (
          <Button
            role="tab"
            aria-selected={activeTab === "history"}
            variant={activeTab === "history" ? "default" : "outline"}
            size="sm"
            onClick={() => setActiveTab("history")}
          >
            History
          </Button>
        ) : null}
      </div>

      {activeTab === "overview" ? (
      <>
      {/* 1. Institute Operational Access & Effective Entitlements */}
      <SectionCard
        title="Institute operational status & effective entitlements"
        description={
          activeInstitute
            ? `Resolved from ${activeInstitute.name}'s effective institute snapshot.`
            : "Resolved from the active institute's effective entitlement snapshot."
        }
      >
        {isSnapshotLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-44 w-full rounded-xl" />
          </div>
        ) : isSnapshotError ? (
          <Alert variant="destructive">
            <CircleAlertIcon />
            <AlertDescription className="flex items-center justify-between gap-3">
              <span>
                {getSubscriptionErrorMessage(
                  snapshotError,
                  "Couldn't load institute entitlements."
                )}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void refetchSnapshot()}
              >
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-3 rounded-xl border bg-muted/20 p-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="text-xs text-muted-foreground">
                  Business operations
                </p>
                <div className="mt-1 flex items-center gap-1.5 font-medium">
                  {businessOperationsEnabled ? (
                    <>
                      <CheckCircle2Icon className="size-4 text-emerald-600 dark:text-emerald-400" />
                      <span>Enabled</span>
                    </>
                  ) : (
                    <>
                      <XCircleIcon className="size-4 text-destructive" />
                      <span>Restricted</span>
                    </>
                  )}
                </div>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">
                  Subscription access state
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <StatusToneBadge status={instituteSubscriptionStatus} />
                  <Badge variant={isEffective ? "secondary" : "outline"}>
                    {formatSubscriptionAccessModeLabel(instituteAccessMode)}
                  </Badge>
                </div>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">
                  Institute plan summary
                </p>
                <p className="mt-1 font-medium">
                  {instituteSubscription
                    ? `${instituteSubscription.plan.name} (${instituteSubscription.billing_interval === "annual" ? "yearly" : instituteSubscription.billing_interval})`
                    : "No active institute subscription"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Period</p>
                <p className="mt-1 tabular-nums">
                  {instituteSubscription
                    ? `${formatDateTime(instituteSubscription.starts_at)} – ${formatDateTime(instituteSubscription.ends_at)}`
                    : "—"}
                </p>
              </div>
            </div>

            {!businessOperationsEnabled ? (
              <Alert>
                <CircleAlertIcon />
                <AlertDescription>
                  {instituteAccessMode === "read_only"
                    ? "Your subscription has expired. You can continue viewing your existing records, but business operations are restricted."
                    : "Business mutations are currently paused because this institute does not have active operational subscription access. Permitted read operations remain available."}
                </AlertDescription>
              </Alert>
            ) : null}

            {instituteEntitlements.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No effective entitlements were returned for this institute.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead>Feature</TableHead>
                      <TableHead>Scope</TableHead>
                      <TableHead>Availability</TableHead>
                      <TableHead>Allowance</TableHead>
                      <TableHead>Source</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {instituteEntitlements.map((item) => (
                      <TableRow key={item.feature_id}>
                        <TableCell>
                          <div className="font-medium">{item.feature_name}</div>
                          <div className="font-mono text-xs text-muted-foreground">
                            {item.feature_key}
                          </div>
                        </TableCell>
                        <TableCell className="capitalize">
                          {item.entitlement_scope}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={item.is_enabled ? "secondary" : "outline"}
                          >
                            {item.is_enabled ? "Enabled" : "Disabled"}
                          </Badge>
                        </TableCell>
                        <TableCell className="tabular-nums">
                          {formatEntitlementLimit(item)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {item.source}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        )}
      </SectionCard>

      {/* 2. Institute Resource Usage */}
      <SectionCard
        title="Institute resource usage"
        description="Per-institute resource limits and current consumption (separate from branch filters)."
      >
        {!canReadInstituteUsage ? (
          <Alert>
            <LockIcon />
            <AlertDescription>
              Detailed institute usage metrics require usage-read permission (such
              as <code>institute.read</code>, <code>branches.manage</code>,{" "}
              <code>members.manage</code>, <code>employees.manage</code>, or{" "}
              <code>roles.manage</code>). Usage information is withheld rather
              than treated as zero.
            </AlertDescription>
          </Alert>
        ) : instituteUsageQuery.isPending && !snapshot ? (
          <Skeleton className="h-32 w-full rounded-xl" />
        ) : instituteUsageQuery.isError ? (
          <Alert
            variant={
              isSubscriptionUsagePermissionError(instituteUsageQuery.error)
                ? "default"
                : "destructive"
            }
          >
            <CircleAlertIcon />
            <AlertDescription className="flex items-center justify-between gap-3">
              <span>
                {getSubscriptionErrorMessage(
                  instituteUsageQuery.error,
                  "Couldn't load institute resource usage."
                )}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void instituteUsageQuery.refetch()}
              >
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        ) : instituteUsageMetrics.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Usage metrics are unavailable for this institute snapshot (not zero
            usage).
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {instituteUsageMetrics.map((metric) => {
              const display = formatUsageDisplay(metric)
              const progressPercent = formatUsageMetricProgressPercent(metric)
              return (
                <Card key={metric.feature_key} size="sm">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-sm">
                        {metric.feature_name}
                      </CardTitle>
                      <UsageStatusBadge metric={metric} />
                    </div>
                    <CardDescription className="font-mono text-[11px]">
                      {metric.feature_key}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <p className="font-semibold tabular-nums">
                      {display.primary}
                    </p>
                    {progressPercent !== null ? (
                      <div
                        role="progressbar"
                        aria-label={`${metric.feature_name} usage`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={progressPercent}
                        className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
                      >
                        <div
                          className="h-full rounded-full bg-primary transition-[width] duration-300"
                          style={{ width: `${progressPercent}%` }}
                        />
                      </div>
                    ) : null}
                    <p className="text-xs text-muted-foreground tabular-nums">
                      {display.secondary}
                    </p>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </SectionCard>

      {/* 2b. Included Communication Allowances */}
      <SectionCard
        title="Included communication allowances"
        description="Managed-provider included allowances for this institute. Zero included SMS or WhatsApp units does not disable the channel. Prepaid credits are managed separately."
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {communicationAllowances.map((item) => {
            const periodLabel =
              item.feature_key === "communication.email.trial_allowance"
                ? "per trial (no monthly reset)"
                : "per calendar month"
            return (
              <Card key={item.feature_key} size="sm">
                <CardHeader className="pb-1">
                  <CardTitle className="text-sm">{item.feature_name}</CardTitle>
                  <CardDescription className="text-xs">{periodLabel}</CardDescription>
                </CardHeader>
                <CardContent className="text-sm font-semibold tabular-nums">
                  {item.limit_value !== null
                    ? `${item.limit_value} ${item.unit ?? ""}`.trim()
                    : "Unlimited"}
                </CardContent>
              </Card>
            )
          })}
          <Card size="sm">
            <CardHeader className="pb-1">
              <CardTitle className="text-sm">In-app notifications</CardTitle>
              <CardDescription className="text-xs">No allowance consumed</CardDescription>
            </CardHeader>
            <CardContent className="text-sm font-semibold">Unlimited</CardContent>
          </Card>
        </div>
      </SectionCard>

      {/* 3. Owner-Only Subscription Overview, Owner Usage & Subscription History */}
      {!ownerFlag ? (
        <Alert>
          <LockIcon />
          <AlertTitle>Owner-only subscription &amp; billing records</AlertTitle>
          <AlertDescription>
            Subscription history, billing details, overrides, and account-wide
            owner quotas are restricted to the institute&apos;s primary owner.
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <SectionCard
            title="Owner subscription overview"
            description="Account-level subscription state, trial details, overrides, and upcoming periods."
          >
            {currentSubscriptionQuery.isPending ? (
              <Skeleton className="h-36 w-full rounded-xl" />
            ) : currentSubscriptionQuery.isError ? (
              <Alert
                variant={
                  isOwnerRequiredError(currentSubscriptionQuery.error)
                    ? "default"
                    : "destructive"
                }
              >
                <CircleAlertIcon />
                <AlertDescription className="flex items-center justify-between gap-3">
                  <span>
                    {getSubscriptionErrorMessage(
                      currentSubscriptionQuery.error,
                      "Couldn't load owner subscription overview."
                    )}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void currentSubscriptionQuery.refetch()}
                  >
                    Retry
                  </Button>
                </AlertDescription>
              </Alert>
            ) : ownerOverview ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <CreditCardIcon className="size-4 text-muted-foreground" />
                    <span className="text-sm font-medium">
                      Account subscription status:
                    </span>
                    <StatusToneBadge status={ownerOverview.subscription_status} />
                    {ownerViewModel?.isActiveTrial ? (
                      <Badge className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                        <SparklesIcon className="mr-1 size-3" />
                        {formatRemainingTrialDays(
                          ownerViewModel.remainingTrialDays
                        ) ?? "Active trial"}
                        {ownerViewModel.trialExpiryDate
                          ? ` · Ends ${formatTrialExpiryDate(ownerViewModel.trialExpiryDate, "medium")}`
                          : ""}
                      </Badge>
                    ) : null}
                  </div>
                  {ownerEntitlementsQuery.data ? (
                    <span className="text-xs text-muted-foreground">
                      {
                        ownerEntitlementsQuery.data.entitlements.filter(
                          (item) => item.is_enabled
                        ).length
                      }{" "}
                      owner-resolved features enabled
                    </span>
                  ) : null}
                </div>

                {ownerOverview.current_subscription ? (
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                      Current subscription
                    </p>
                    <SubscriptionSummaryRow
                      subscription={ownerOverview.current_subscription}
                    />
                  </div>
                ) : ownerOverview.latest_subscription ? (
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                      Latest subscription (inactive / historical)
                    </p>
                    <SubscriptionSummaryRow
                      subscription={ownerOverview.latest_subscription}
                    />
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No active or historical subscription record on this owner
                    account.
                  </p>
                )}

                {ownerOverview.upcoming_subscriptions.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                      Upcoming subscriptions
                    </p>
                    <div className="space-y-2">
                      {ownerOverview.upcoming_subscriptions.map((sub) => (
                        <SubscriptionSummaryRow key={sub.id} subscription={sub} />
                      ))}
                    </div>
                  </div>
                ) : null}

                {ownerOverview.overrides.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                      Active overrides
                    </p>
                    <div className="overflow-x-auto rounded-lg border">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-muted/50">
                            <TableHead>Feature</TableHead>
                            <TableHead>State</TableHead>
                            <TableHead>Limit</TableHead>
                            <TableHead>Reason</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {ownerOverview.overrides.map((ov) => (
                            <TableRow key={`${ov.subscription_id}-${ov.feature_id}`}>
                              <TableCell className="font-medium">
                                {ov.feature_name ?? ov.feature_key ?? ov.feature_id}
                              </TableCell>
                              <TableCell>
                                <Badge
                                  variant={ov.is_enabled ? "secondary" : "outline"}
                                >
                                  {ov.is_enabled ? "Enabled" : "Disabled"}
                                </Badge>
                              </TableCell>
                              <TableCell className="tabular-nums">
                                {ov.limit_value !== null ? ov.limit_value : "—"}
                              </TableCell>
                              <TableCell className="text-xs text-muted-foreground">
                                {ov.reason}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </SectionCard>

          <SectionCard
            title="Owner account limits & institute usage breakdown"
            description="Account-level quotas (such as additional institute eligibility) and usage across owned institutes."
          >
            {ownerUsageQuery.isPending ? (
              <Skeleton className="h-36 w-full rounded-xl" />
            ) : ownerUsageQuery.isError ? (
              <Alert variant="destructive">
                <CircleAlertIcon />
                <AlertDescription>
                  {getSubscriptionErrorMessage(
                    ownerUsageQuery.error,
                    "Couldn't load owner usage report."
                  )}
                </AlertDescription>
              </Alert>
            ) : ownerUsageQuery.data ? (
              <div className="space-y-5">
                {onboardingStatusQuery.data ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/20 px-4 py-3 text-sm">
                    <span className="flex items-center gap-2 font-medium">
                      <ShieldCheckIcon className="size-4 text-muted-foreground" />
                      Additional institute creation eligibility
                    </span>
                    <Badge
                      variant={
                        onboardingStatusQuery.data.can_create_additional_institute
                          ? "secondary"
                          : "outline"
                      }
                    >
                      {onboardingStatusQuery.data.can_create_additional_institute
                        ? "Eligible"
                        : "Restricted"}
                    </Badge>
                  </div>
                ) : null}

                {ownerUsageQuery.data.owner_limits.length > 0 ? (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {ownerUsageQuery.data.owner_limits.map((metric) => (
                      <Card key={metric.feature_key} size="sm">
                        <CardHeader className="pb-2">
                          <div className="flex items-center justify-between gap-2">
                            <CardTitle className="text-sm">
                              {metric.feature_name}
                            </CardTitle>
                            <UsageStatusBadge metric={metric} />
                          </div>
                          <CardDescription className="font-mono text-[11px]">
                            {metric.feature_key}
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-1 text-sm">
                          <p className="font-semibold tabular-nums">
                            {formatUsageMetricSummary(metric)}
                          </p>
                          <p className="text-xs text-muted-foreground tabular-nums">
                            {metric.unlimited
                              ? "No numeric quota cap"
                              : metric.remaining !== null
                                ? `${metric.remaining} remaining`
                                : "Remaining count unavailable"}
                          </p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : null}

                {ownerUsageQuery.data.institutes.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                      Per-institute limits
                    </p>
                    <div className="overflow-x-auto rounded-lg border">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-muted/50">
                            <TableHead>Institute</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Resource limits</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {ownerUsageQuery.data.institutes.map((inst) => (
                            <TableRow
                              key={inst.institute_id}
                              className={
                                inst.institute_id === instituteId
                                  ? "bg-accent/30"
                                  : undefined
                              }
                            >
                              <TableCell>
                                <div className="font-medium">
                                  {inst.name}
                                  {inst.institute_id === instituteId ? (
                                    <Badge variant="outline" className="ml-2">
                                      Active
                                    </Badge>
                                  ) : null}
                                </div>
                                <div className="font-mono text-xs text-muted-foreground">
                                  {inst.code}
                                </div>
                              </TableCell>
                              <TableCell>
                                <StatusToneBadge status={inst.status} />
                              </TableCell>
                              <TableCell>
                                <div className="flex flex-wrap gap-1.5">
                                  {inst.limits.map((limit) => (
                                    <Badge
                                      key={limit.feature_key}
                                      variant="secondary"
                                      className="tabular-nums"
                                    >
                                      {limit.feature_name}:{" "}
                                      {formatUsageMetricSummary(limit)}
                                    </Badge>
                                  ))}
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </SectionCard>
        </>
      )}
      </>
      ) : null}

      {activeTab === "history" && ownerFlag ? (
          <SectionCard
            title="Subscription history"
            description="Historical and current subscription periods for this owner account."
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <HistoryIcon className="size-4 text-muted-foreground" />
                <Select
                  value={historyStatusFilter}
                  onValueChange={(value) => {
                    setHistoryStatusFilter(
                      (value ?? "all") as "all" | SubscriptionStatus
                    )
                    setHistoryOffset(0)
                  }}
                >
                  <SelectTrigger className="w-48">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SUBSCRIPTION_STATUS_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <span className="text-xs text-muted-foreground tabular-nums">
                {historyPagination.total} record
                {historyPagination.total === 1 ? "" : "s"}
              </span>
            </div>

            {historyQuery.isPending ? (
              <Skeleton className="h-40 w-full rounded-xl" />
            ) : historyQuery.isError ? (
              <Alert variant="destructive">
                <CircleAlertIcon />
                <AlertDescription>
                  {getSubscriptionErrorMessage(
                    historyQuery.error,
                    "Couldn't load subscription history."
                  )}
                </AlertDescription>
              </Alert>
            ) : historyItems.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                No subscription history records match the selected filter.
              </p>
            ) : (
              <>
                <div className="overflow-x-auto rounded-lg border">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50">
                        <TableHead>Code & plan</TableHead>
                        <TableHead>Stored status</TableHead>
                        <TableHead>Effective status</TableHead>
                        <TableHead>Price</TableHead>
                        <TableHead>Starts</TableHead>
                        <TableHead>Ends</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {historyItems.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell>
                            <div className="font-medium">
                              {item.plan?.name ?? "Plan"}
                            </div>
                            <div className="font-mono text-xs text-muted-foreground">
                              {item.subscription_code}
                            </div>
                          </TableCell>
                          <TableCell>
                            <StatusToneBadge status={item.status} />
                          </TableCell>
                          <TableCell>
                            <StatusToneBadge status={item.effective_status} />
                          </TableCell>
                          <TableCell className="tabular-nums">
                            {formatMoney(item.agreed_price, item.currency)} ·{" "}
                            {item.billing_interval}
                          </TableCell>
                          <TableCell className="tabular-nums">
                            {formatDateTime(item.starts_at)}
                          </TableCell>
                          <TableCell className="tabular-nums">
                            {formatDateTime(item.ends_at)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                  <span className="tabular-nums">
                    Showing {historyPagination.offset + 1}–
                    {Math.min(
                      historyPagination.offset + historyItems.length,
                      historyPagination.total
                    )}{" "}
                    of {historyPagination.total}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={historyOffset === 0}
                      onClick={() =>
                        setHistoryOffset((prev) =>
                          Math.max(0, prev - HISTORY_PAGE_LIMIT)
                        )
                      }
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={
                        historyOffset + HISTORY_PAGE_LIMIT >=
                        historyPagination.total
                      }
                      onClick={() =>
                        setHistoryOffset((prev) => prev + HISTORY_PAGE_LIMIT)
                      }
                    >
                      Next
                    </Button>
                  </div>
                </div>
              </>
            )}
          </SectionCard>
      ) : null}

      {activeTab === "plans" ? (
      /* 4. Published Commercial Plans Catalog */
      <SectionCard
        title="Published commercial plans"
        description="Read-only catalog of yearly commercial plans, GST wording, and offered entitlements. The independent free trial is activated via account onboarding and is not listed as a purchasable plan. Plan changes are managed outside the CRM."
      >
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Input
            value={planCurrencyInput}
            onChange={(event) => setPlanCurrencyInput(event.target.value)}
            maxLength={3}
            placeholder="Currency (e.g. INR)"
            className="w-40 font-mono uppercase"
            aria-invalid={!isCurrencyFilterValid}
          />
          {!isCurrencyFilterValid ? (
            <span className="text-xs text-destructive">
              Enter a 3-letter currency code (e.g. INR).
            </span>
          ) : null}
        </div>

        {publicPlansQuery.isPending ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-44 w-full rounded-xl" />
            <Skeleton className="h-44 w-full rounded-xl" />
          </div>
        ) : publicPlansQuery.isError ? (
          <Alert variant="destructive">
            <CircleAlertIcon />
            <AlertDescription className="flex items-center justify-between gap-3">
              <span>
                {getSubscriptionErrorMessage(
                  publicPlansQuery.error,
                  "Couldn't load published plans."
                )}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void publicPlansQuery.refetch()}
              >
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        ) : commercialPlans.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No published commercial plans match the selected filter.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {commercialPlans.map((plan) => {
              const annualVersion = plan.versions.find(
                (v) => v.plan_type === "paid" && v.billing_interval === "annual"
              )
              const isCurrent = currentPlanCode === plan.code
              const highlights = (annualVersion?.entitlements ?? []).filter((e) =>
                (KEY_PLAN_COMPARISON_KEYS as readonly string[]).includes(e.feature_key)
              )

              return (
                <Card key={plan.id} className="flex flex-col justify-between">
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="flex items-center gap-2 text-base">
                        <LayersIcon className="size-4 text-muted-foreground" />
                        {plan.name}
                      </CardTitle>
                      <div className="flex items-center gap-1.5">
                        {isCurrent ? (
                          <Badge variant="secondary">Current plan</Badge>
                        ) : null}
                        <Badge variant="outline" className="font-mono text-[11px]">
                          {plan.code}
                        </Badge>
                      </div>
                    </div>
                    {plan.description ? (
                      <CardDescription>{plan.description}</CardDescription>
                    ) : null}
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {annualVersion ? (
                      <div className="rounded-lg border bg-muted/20 p-3 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-lg font-semibold tabular-nums">
                            {formatMoney(annualVersion.price, annualVersion.currency)}
                          </span>
                          <Badge variant="secondary">Yearly</Badge>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {annualVersion.price_includes_gst
                            ? "Includes GST"
                            : "Exclusive of GST"}{" "}
                          · v{annualVersion.version_number}
                        </p>
                      </div>
                    ) : null}

                    {highlights.length > 0 ? (
                      <ul className="space-y-1.5 text-xs">
                        {highlights.map((item) => (
                          <li
                            key={item.feature_key}
                            className="flex items-center justify-between gap-2"
                          >
                            <span className="text-muted-foreground">
                              {item.feature_name}
                            </span>
                            <span className="font-medium tabular-nums">
                              {formatPlanEntitlementValue(item)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : null}

                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() => setSelectedPlanCode(plan.code)}
                    >
                      <EyeIcon />
                      View plan details
                    </Button>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </SectionCard>
      ) : null}

      <PlanDetailDialog
        planCode={selectedPlanCode}
        filters={publicPlansFilters}
        open={Boolean(selectedPlanCode)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedPlanCode(null)
          }
        }}
      />
    </div>
  )
}
