"use client"

import { useState } from "react"
import Link from "next/link"
import {
  ArrowDownLeftIcon,
  ArrowLeftIcon,
  ArrowUpRightIcon,
  CircleAlertIcon,
  ClockIcon,
  LockIcon,
  PlusIcon,
  ReceiptIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
  UnlockIcon,
  WalletIcon,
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
import { Skeleton } from "@/components/ui/skeleton"
import { useInstitute } from "@/features/institutes"
import { cn } from "@/lib/utils"

import {
  COMMUNICATION_PERMISSIONS,
  COMMUNICATION_USAGE_ROUTES,
} from "../constants"
import type { CreditPurchaseRecord } from "../credits.types"
import {
  getCreditTransactionTypeLabel,
  getLedgerEntryDirection,
  getPurchaseStatusMeta,
  isPurchaseTerminal,
} from "../credits.utils"
import { getCommunicationErrorMessage } from "../errors"
import {
  useCommunicationEntitlements,
  useCommunicationSettings,
} from "../hooks/use-channel-settings"
import { useCommunicationAccess } from "../hooks/use-communication-access"
import {
  useCommunicationCreditBalance,
  useCommunicationCreditLedger,
  useCommunicationCreditPurchases,
} from "../hooks/use-credits"
import {
  formatDateTimeInTimezone,
  formatMicroPaiseInr,
} from "../requests.utils"

import { AddCreditsDialog } from "./add-credits-dialog"
import { CommunicationUsageSubNav } from "./communication-usage-sub-nav"

function RecentDirectionIcon({
  kind,
}: {
  kind: "added" | "deducted" | "held" | "released" | "neutral"
}) {
  switch (kind) {
    case "added":
      return (
        <ArrowDownLeftIcon className="size-4 text-emerald-600 dark:text-emerald-400" />
      )
    case "deducted":
      return (
        <ArrowUpRightIcon className="size-4 text-red-600 dark:text-red-400" />
      )
    case "held":
      return (
        <LockIcon className="size-4 text-amber-600 dark:text-amber-400" />
      )
    case "released":
      return <UnlockIcon className="size-4 text-muted-foreground" />
    default:
      return <ReceiptIcon className="size-4 text-muted-foreground" />
  }
}

export function CreditsOverviewView() {
  const { instituteId, activeInstitute, membership } = useInstitute()
  const access = useCommunicationAccess(COMMUNICATION_USAGE_ROUTES.credits)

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
  const canReadRequests =
    access.authorization.isReady &&
    access.authorization.canAccess({
      anyPermissions: [COMMUNICATION_PERMISSIONS.requestsRead],
    })
  const hasPurchasePermission =
    access.authorization.isReady &&
    access.authorization.canAccess({
      anyPermissions: [COMMUNICATION_PERMISSIONS.creditsPurchase],
    })
  const canManageSettings =
    access.authorization.isReady &&
    access.authorization.canAccess({
      anyPermissions: [COMMUNICATION_PERMISSIONS.settingsManage],
    })

  const isAllBranchOrOwner = Boolean(
    membership?.is_owner || membership?.branch_access_type === "all"
  )

  const settingsQuery = useCommunicationSettings({
    enabled: access.hasPermissionAccess && canManageSettings,
  })
  const entitlementsQuery = useCommunicationEntitlements({
    enabled: access.hasPermissionAccess && canReadRequests,
  })
  const balanceQuery = useCommunicationCreditBalance({
    enabled: access.hasPermissionAccess && canReadAccounting,
  })
  const recentLedgerQuery = useCommunicationCreditLedger(
    { limit: 5, offset: 0 },
    { enabled: access.hasPermissionAccess && canReadAccounting }
  )
  const purchasesQuery = useCommunicationCreditPurchases(
    { limit: 10, offset: 0 },
    { enabled: access.hasPermissionAccess && canReadCredits }
  )

  const [dialogOpen, setDialogOpen] = useState(false)
  const [resumeTarget, setResumeTarget] =
    useState<CreditPurchaseRecord | null>(null)

  const timezone =
    settingsQuery.data?.timezone ||
    activeInstitute?.timezone ||
    "Asia/Kolkata"

  const prepaidEligible =
    entitlementsQuery.data?.prepaid_credits_eligible ?? true
  const canInitiatePurchase =
    hasPurchasePermission &&
    isAllBranchOrOwner &&
    !access.isSubscriptionRestricted &&
    prepaidEligible

  const isFetchingAny =
    balanceQuery.isFetching ||
    recentLedgerQuery.isFetching ||
    purchasesQuery.isFetching

  const refreshAll = () => {
    if (canReadAccounting) {
      void balanceQuery.refetch()
      void recentLedgerQuery.refetch()
    }
    if (canReadCredits) {
      void purchasesQuery.refetch()
    }
  }

  const headerNode = (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <Button
          variant="ghost"
          size="sm"
          render={<Link href="/settings" />}
          className="-ml-2 text-muted-foreground"
        >
          <ArrowLeftIcon data-icon="inline-start" />
          Back to Settings
        </Button>
        {access.hasPermissionAccess ? (
          <Button
            variant="outline"
            size="sm"
            onClick={refreshAll}
            disabled={isFetchingAny}
          >
            <RefreshCwIcon
              data-icon="inline-start"
              className={cn(isFetchingAny && "animate-spin")}
            />
            Refresh
          </Button>
        ) : null}
      </div>
      <PageHeader
        title="Communication Usage & Credits"
        description="Manage prepaid communication credits and review recent activity."
      />
      <CommunicationUsageSubNav
        active="credits"
        canViewUsage={canReadAccounting || canReadRequests}
        canViewPricing={canReadRequests}
        canViewCredits
        canViewTransactions={canReadAccounting || canReadCredits}
      />
    </div>
  )

  if (access.isLoading) {
    return (
      <div className="flex flex-col gap-6">
        {headerNode}
        <Skeleton className="h-44 w-full rounded-xl" />
        <Skeleton className="h-56 w-full rounded-xl" />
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
            You need <code>communication.accounting.read</code>,{" "}
            <code>communication.credits.read</code>, or{" "}
            <code>communication.credits.purchase</code> permission to access
            communication credits.
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  const balance = balanceQuery.data
  const availableLabel = balance
    ? formatMicroPaiseInr(balance.available_balance_micro_paise)
    : null
  const reservedLabel = balance
    ? formatMicroPaiseInr(balance.reserved_balance_micro_paise)
    : null

  const pendingPurchases = (purchasesQuery.data?.data ?? []).filter(
    (purchase) =>
      !isPurchaseTerminal(purchase) ||
      purchase.purchase_status === "financial_exception"
  )

  const recentEntries = recentLedgerQuery.data?.entries ?? []

  return (
    <div className="flex flex-col gap-6">
      {headerNode}

      {/* Hero balance card matching UI reference */}
      <Card>
        <CardContent className="divide-y p-0">
          <div className="space-y-4 p-6">
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <WalletIcon className="size-4" />
              Available communication balance
            </p>

            {canReadAccounting ? (
              balanceQuery.isLoading ? (
                <Skeleton className="h-10 w-48" />
              ) : balanceQuery.isError ? (
                <p className="text-base font-medium text-destructive">
                  Balance unavailable (not shown as zero)
                </p>
              ) : (
                <p className="text-4xl font-bold tracking-tight tabular-nums">
                  {availableLabel ?? "Unavailable"}
                </p>
              )
            ) : (
              <p className="text-sm text-muted-foreground">
                Requires <code>communication.accounting.read</code> to display
                current balance.
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-muted-foreground tabular-nums">
                {canReadAccounting && reservedLabel
                  ? `Reserved balance: ${reservedLabel}`
                  : canReadAccounting
                    ? "Reserved balance: unavailable"
                    : ""}
              </p>

              <Button
                disabled={!canInitiatePurchase}
                onClick={() => {
                  setResumeTarget(null)
                  setDialogOpen(true)
                }}
              >
                <PlusIcon data-icon="inline-start" />
                Add credits
              </Button>
            </div>

            {!canInitiatePurchase ? (
              <p className="text-xs text-muted-foreground">
                {!hasPurchasePermission
                  ? "Requires communication.credits.purchase permission to add credits."
                  : !isAllBranchOrOwner
                    ? "Owner or institute-wide (all-branch) access is required to purchase credits."
                    : access.isSubscriptionRestricted
                      ? "An active subscription is required to purchase communication credits."
                      : "Your current plan does not include prepaid communication credits."}
              </p>
            ) : null}
          </div>

          <div className="px-6 py-4 text-sm text-muted-foreground">
            Use prepaid credits for applicable communication charges beyond
            your included allowances.
          </div>
        </CardContent>
      </Card>

      {/* Interrupted / pending purchase recovery banner */}
      {pendingPurchases.length > 0 ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <ClockIcon className="size-4 text-amber-600 dark:text-amber-400" />
              Pending or unresolved purchases
            </CardTitle>
            <CardDescription>
              Check status or reconcile an existing purchase before paying
              again.
            </CardDescription>
          </CardHeader>
          <CardContent className="divide-y pt-0">
            {pendingPurchases.map((purchase) => (
              <div
                key={purchase.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-medium">
                      {purchase.purchase_reference}
                    </span>
                    <Badge variant="outline">
                      {getPurchaseStatusMeta(purchase.purchase_status).label}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Requested{" "}
                    {formatMicroPaiseInr(
                      purchase.requested_credit_micro_paise
                    ) ?? "—"}{" "}
                    ·{" "}
                    {formatDateTimeInTimezone(purchase.created_at, timezone)}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setResumeTarget(purchase)
                    setDialogOpen(true)
                  }}
                >
                  Check status
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* Recent transactions list matching UI reference */}
      {canReadAccounting ? (
        <section className="space-y-3" aria-labelledby="recent-txns-heading">
          <div className="flex items-center justify-between gap-3">
            <h2
              id="recent-txns-heading"
              className="text-base font-semibold tracking-tight"
            >
              Recent transactions
            </h2>
            <Link
              href={COMMUNICATION_USAGE_ROUTES.transactions.href}
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              View all
            </Link>
          </div>

          {recentLedgerQuery.isError ? (
            <Alert variant="destructive">
              <CircleAlertIcon />
              <AlertTitle>Unable to load recent transactions</AlertTitle>
              <AlertDescription>
                {getCommunicationErrorMessage(recentLedgerQuery.error)}
              </AlertDescription>
            </Alert>
          ) : recentLedgerQuery.isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-16 w-full rounded-lg" />
              <Skeleton className="h-16 w-full rounded-lg" />
            </div>
          ) : recentEntries.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-sm text-muted-foreground">
                No communication credit transactions recorded yet.
              </CardContent>
            </Card>
          ) : (
            <div className="divide-y rounded-xl border bg-card">
              {recentEntries.map((entry) => {
                const direction = getLedgerEntryDirection(entry)
                const formattedAmount =
                  formatMicroPaiseInr(entry.amount_micro_paise) ?? "—"
                return (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-4 p-4"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <RecentDirectionIcon kind={direction.kind} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {getCreditTransactionTypeLabel(entry.transaction_type)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDateTimeInTimezone(entry.created_at, timezone)}
                        </p>
                      </div>
                    </div>
                    <p
                      className={cn(
                        "shrink-0 text-sm font-medium tabular-nums",
                        direction.kind === "added"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : direction.kind === "deducted"
                            ? "text-red-600 dark:text-red-400"
                            : "text-foreground"
                      )}
                    >
                      {direction.kind === "held"
                        ? `${formattedAmount} reserved`
                        : direction.kind === "released"
                          ? `${formattedAmount} released`
                          : `${direction.sign}${formattedAmount}`}
                    </p>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      ) : null}

      <AddCreditsDialog
        key={dialogOpen ? `${instituteId ?? "none"}-${resumeTarget?.id ?? "new"}` : "closed"}
        open={dialogOpen}
        onOpenChange={(next) => {
          setDialogOpen(next)
          if (!next) setResumeTarget(null)
        }}
        availableBalanceMicroPaise={balance?.available_balance_micro_paise}
        canReadBalance={canReadAccounting}
        resumePurchase={resumeTarget}
      />
    </div>
  )
}
