"use client"

import { useState } from "react"
import Link from "next/link"
import {
  ArrowDownLeftIcon,
  ArrowLeftIcon,
  ArrowUpRightIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  ClockIcon,
  ExternalLinkIcon,
  InfoIcon,
  LockIcon,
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
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { useInstitute } from "@/features/institutes"
import { cn } from "@/lib/utils"

import {
  COMMUNICATION_PERMISSIONS,
  COMMUNICATION_ROUTES,
  COMMUNICATION_USAGE_ROUTES,
} from "../constants"
import { creditLedgerTransactionTypeSchema } from "../credits.schema"
import type {
  CreditLedgerEntry,
  CreditLedgerTransactionType,
  CreditPurchaseRecord,
} from "../credits.types"
import {
  CREDIT_TRANSACTION_TYPE_DESCRIPTIONS,
  CREDIT_TRANSACTION_TYPE_LABELS,
  formatSignedMicroPaiseDelta,
  getCreditTransactionTypeLabel,
  getFundingStatusMeta,
  getLedgerEntryDirection,
  getPaymentStatusMeta,
  getPurchaseStatusMeta,
  isZeroMicroPaise,
} from "../credits.utils"
import { getCommunicationErrorMessage } from "../errors"
import { useCommunicationSettings } from "../hooks/use-channel-settings"
import { useCommunicationAccess } from "../hooks/use-communication-access"
import {
  useCommunicationCreditBalance,
  useCommunicationCreditLedger,
  useCommunicationCreditPurchases,
} from "../hooks/use-credits"
import {
  formatDateTimeInTimezone,
  formatMicroPaiseInr,
  zonedDateTimeToIso,
} from "../requests.utils"

import { CommunicationUsageSubNav } from "./communication-usage-sub-nav"

const PAGE_LIMIT = 25

const LEDGER_TYPES = creditLedgerTransactionTypeSchema.options

const TONE_BADGE_CLASSES = {
  success:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950 dark:text-emerald-300",
  warning:
    "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/60 dark:bg-amber-950 dark:text-amber-300",
  danger:
    "border-red-200 bg-red-50 text-red-700 dark:border-red-800/60 dark:bg-red-950 dark:text-red-300",
  neutral: "border-border bg-muted text-muted-foreground",
} as const

function DirectionIcon({
  kind,
}: {
  kind: "added" | "deducted" | "held" | "released" | "neutral"
}) {
  switch (kind) {
    case "added":
      return (
        <ArrowDownLeftIcon className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
      )
    case "deducted":
      return (
        <ArrowUpRightIcon className="size-4 shrink-0 text-red-600 dark:text-red-400" />
      )
    case "held":
      return (
        <LockIcon className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
      )
    case "released":
      return <UnlockIcon className="size-4 shrink-0 text-muted-foreground" />
    case "neutral":
    default:
      return <ReceiptIcon className="size-4 shrink-0 text-muted-foreground" />
  }
}

export function CreditsTransactionsView() {
  const { activeInstitute } = useInstitute()
  const access = useCommunicationAccess(COMMUNICATION_USAGE_ROUTES.transactions)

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
  const canManageSettings =
    access.authorization.isReady &&
    access.authorization.canAccess({
      anyPermissions: [COMMUNICATION_PERMISSIONS.settingsManage],
    })

  const settingsQuery = useCommunicationSettings({
    enabled: access.hasPermissionAccess && canManageSettings,
  })
  const timezone =
    settingsQuery.data?.timezone ||
    activeInstitute?.timezone ||
    "Asia/Kolkata"

  const [selectedTab, setSelectedTab] = useState<"ledger" | "purchases">(
    "ledger"
  )
  const activeTab =
    selectedTab === "ledger" && !canReadAccounting && canReadCredits
      ? "purchases"
      : selectedTab === "purchases" && !canReadCredits && canReadAccounting
        ? "ledger"
        : selectedTab

  // Ledger filter + pagination state
  const [typeFilter, setTypeFilter] = useState<
    "all" | CreditLedgerTransactionType
  >("all")
  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")
  const [ledgerOffset, setLedgerOffset] = useState(0)

  // Purchases pagination state
  const [purchasesOffset, setPurchasesOffset] = useState(0)

  // Detail sheet state
  const [selectedEntry, setSelectedEntry] = useState<CreditLedgerEntry | null>(
    null
  )
  const [selectedPurchase, setSelectedPurchase] =
    useState<CreditPurchaseRecord | null>(null)

  const fromIso = fromDate
    ? (zonedDateTimeToIso(fromDate, "00:00", timezone) ?? undefined)
    : undefined
  const toIso = toDate
    ? (zonedDateTimeToIso(toDate, "23:59", timezone) ?? undefined)
    : undefined

  const balanceQuery = useCommunicationCreditBalance({
    enabled: access.hasPermissionAccess && canReadAccounting,
  })

  const ledgerQuery = useCommunicationCreditLedger(
    {
      type: typeFilter === "all" ? undefined : typeFilter,
      from: fromIso,
      to: toIso,
      limit: PAGE_LIMIT,
      offset: ledgerOffset,
    },
    { enabled: access.hasPermissionAccess && canReadAccounting }
  )

  const purchasesQuery = useCommunicationCreditPurchases(
    { limit: PAGE_LIMIT, offset: purchasesOffset },
    {
      enabled:
        access.hasPermissionAccess &&
        canReadCredits &&
        activeTab === "purchases",
    }
  )

  const isFetchingAny =
    balanceQuery.isFetching ||
    ledgerQuery.isFetching ||
    purchasesQuery.isFetching

  const refreshAll = () => {
    if (canReadAccounting) {
      void balanceQuery.refetch()
      void ledgerQuery.refetch()
    }
    if (canReadCredits && activeTab === "purchases") {
      void purchasesQuery.refetch()
    }
  }

  const hasFilters = typeFilter !== "all" || Boolean(fromDate) || Boolean(toDate)
  const clearFilters = () => {
    setTypeFilter("all")
    setFromDate("")
    setToDate("")
    setLedgerOffset(0)
  }

  const navNode = (
    <CommunicationUsageSubNav
      active="transactions"
      canViewUsage={canReadAccounting || canReadRequests}
      canViewPricing={canReadRequests}
      canViewCredits={canReadAccounting || canReadCredits}
    />
  )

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
        description="View prepaid communication credit balances, holds, and immutable transaction history."
      />
      {navNode}
    </div>
  )

  if (access.isLoading) {
    return (
      <div className="flex flex-col gap-6">
        {headerNode}
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-28 w-full rounded-xl" />
        </div>
        <Skeleton className="h-72 w-full rounded-xl" />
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
            <code>communication.credits.read</code> permission to view
            communication credits and transactions.
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  const balance = balanceQuery.data
  const availableFormatted = balance
    ? formatMicroPaiseInr(balance.available_balance_micro_paise)
    : null
  const reservedFormatted = balance
    ? formatMicroPaiseInr(balance.reserved_balance_micro_paise)
    : null
  const outstandingFormatted = balance
    ? formatMicroPaiseInr(balance.outstanding_reservation_micro_paise)
    : null
  const showReservationMismatch =
    balance &&
    balance.reserved_balance_micro_paise !==
      balance.outstanding_reservation_micro_paise

  const ledgerEntries = ledgerQuery.data?.entries ?? []
  const ledgerPagination = ledgerQuery.data?.pagination
  const ledgerTotal = ledgerPagination?.total ?? 0
  const ledgerEnd = Math.min(ledgerOffset + ledgerEntries.length, ledgerTotal)

  const purchases = purchasesQuery.data?.data ?? []

  return (
    <div className="flex flex-col gap-6">
      {headerNode}

      {/* Credit balance overview */}
      {canReadAccounting ? (
        <section className="space-y-3" aria-labelledby="credit-balance-heading">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="credit-balance-heading"
              className="text-base font-semibold tracking-tight"
            >
              Prepaid credit balance
            </h2>
            {balance?.checked_at ? (
              <span className="text-xs text-muted-foreground">
                Checked {formatDateTimeInTimezone(balance.checked_at, timezone)}
              </span>
            ) : null}
          </div>

          {balanceQuery.isError ? (
            <Alert variant="destructive">
              <CircleAlertIcon />
              <AlertTitle>Unable to load credit balance</AlertTitle>
              <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                <span>
                  {getCommunicationErrorMessage(balanceQuery.error)} Balance is
                  unavailable and is not shown as zero.
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void balanceQuery.refetch()}
                >
                  Retry
                </Button>
              </AlertDescription>
            </Alert>
          ) : (
            <div className="grid gap-4 md:grid-cols-3">
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription className="flex items-center gap-1.5">
                    <WalletIcon className="size-3.5" />
                    Available balance
                  </CardDescription>
                  {balanceQuery.isLoading ? (
                    <Skeleton className="h-8 w-28" />
                  ) : (
                    <CardTitle className="text-2xl tabular-nums">
                      {availableFormatted ?? "Unavailable"}
                    </CardTitle>
                  )}
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  {balance &&
                  isZeroMicroPaise(balance.available_balance_micro_paise)
                    ? "Zero prepaid balance. Monthly allowances or institute-owned providers may still apply."
                    : "Derived from immutable INR ledger entries."}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription className="flex items-center gap-1.5">
                    <LockIcon className="size-3.5" />
                    Reserved balance
                  </CardDescription>
                  {balanceQuery.isLoading ? (
                    <Skeleton className="h-8 w-28" />
                  ) : (
                    <CardTitle className="text-2xl tabular-nums">
                      {reservedFormatted ?? "Unavailable"}
                    </CardTitle>
                  )}
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  Held for pending or unresolved communication and not available
                  for new sends.
                  {showReservationMismatch && outstandingFormatted ? (
                    <span className="mt-1 block text-amber-600 dark:text-amber-400">
                      Outstanding holds: {outstandingFormatted}
                    </span>
                  ) : null}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription className="flex items-center gap-1.5">
                    {balance?.accounting_consistent ? (
                      <CheckCircle2Icon className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <ClockIcon className="size-3.5 text-amber-600 dark:text-amber-400" />
                    )}
                    Accounting status
                  </CardDescription>
                  {balanceQuery.isLoading ? (
                    <Skeleton className="h-8 w-28" />
                  ) : (
                    <CardTitle className="text-xl">
                      {balance?.accounting_consistent
                        ? "Consistent"
                        : "Needs review"}
                    </CardTitle>
                  )}
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  Currency: {balance?.currency ?? "INR"}. Balance alone does not
                  grant sending permission without an active subscription and
                  configured channel.
                </CardContent>
              </Card>
            </div>
          )}

          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <InfoIcon className="mt-0.5 size-3.5 shrink-0" />
            <span>
              Prepaid credits are separate from included monthly allowances
              (used first). 1 INR equals 100,000,000 micro-paise in backend
              accounting.
            </span>
          </p>
        </section>
      ) : null}

      {/* Ledger vs Read-only Purchases tabs */}
      <Card>
        <CardHeader className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <CardTitle>
                {activeTab === "ledger"
                  ? "Transaction history"
                  : "Credit purchases"}
              </CardTitle>
              <CardDescription>
                {activeTab === "ledger"
                  ? "Immutable backend ledger entries covering funding, holds, settlements, releases, and adjustments."
                  : "Read-only history of credit purchase orders and funding outcomes."}
              </CardDescription>
            </div>

            {canReadAccounting && canReadCredits ? (
              <div
                role="tablist"
                aria-label="Credit history views"
                className="inline-flex rounded-lg border bg-muted/40 p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "ledger"}
                  onClick={() => setSelectedTab("ledger")}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                    activeTab === "ledger"
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  Ledger
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "purchases"}
                  onClick={() => setSelectedTab("purchases")}
                  className={cn(
                    "rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
                    activeTab === "purchases"
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  Purchases
                </button>
              </div>
            ) : null}
          </div>

          {activeTab === "ledger" && canReadAccounting ? (
            <div className="flex flex-wrap items-end gap-3 border-t pt-4">
              <div className="min-w-[190px] space-y-1">
                <label
                  htmlFor="ledger-type-filter"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Transaction type
                </label>
                <Select
                  value={typeFilter}
                  onValueChange={(value) => {
                    if (value) {
                      setTypeFilter(
                        value as "all" | CreditLedgerTransactionType
                      )
                      setLedgerOffset(0)
                    }
                  }}
                >
                  <SelectTrigger id="ledger-type-filter" className="w-full">
                    <SelectValue placeholder="All types" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All types</SelectItem>
                    {LEDGER_TYPES.map((type) => (
                      <SelectItem key={type} value={type}>
                        {CREDIT_TRANSACTION_TYPE_LABELS[type]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="ledger-from-date"
                  className="text-xs font-medium text-muted-foreground"
                >
                  From
                </label>
                <Input
                  id="ledger-from-date"
                  type="date"
                  value={fromDate}
                  onChange={(e) => {
                    setFromDate(e.target.value)
                    setLedgerOffset(0)
                  }}
                  className="w-[160px]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="ledger-to-date"
                  className="text-xs font-medium text-muted-foreground"
                >
                  To
                </label>
                <Input
                  id="ledger-to-date"
                  type="date"
                  value={toDate}
                  onChange={(e) => {
                    setToDate(e.target.value)
                    setLedgerOffset(0)
                  }}
                  className="w-[160px]"
                />
              </div>

              {hasFilters ? (
                <Button variant="ghost" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              ) : null}
            </div>
          ) : null}
        </CardHeader>

        <CardContent className="space-y-4">
          {activeTab === "ledger" ? (
            ledgerQuery.isError ? (
              <Alert variant="destructive">
                <CircleAlertIcon />
                <AlertTitle>Unable to load transactions</AlertTitle>
                <AlertDescription>
                  {getCommunicationErrorMessage(ledgerQuery.error)}
                </AlertDescription>
              </Alert>
            ) : ledgerQuery.isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : ledgerEntries.length === 0 ? (
              <div className="rounded-lg border border-dashed p-8 text-center">
                <ReceiptIcon className="mx-auto size-6 text-muted-foreground" />
                <p className="mt-2 text-sm font-medium">
                  {hasFilters
                    ? "No matching transactions"
                    : "No transactions recorded yet"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {hasFilters
                    ? "Try clearing or widening your type or date filters."
                    : "Verified credit purchases, holds, charges, releases, and adjustments will appear here."}
                </p>
              </div>
            ) : (
              <>
                <div className="divide-y rounded-lg border">
                  {ledgerEntries.map((entry) => {
                    const direction = getLedgerEntryDirection(entry)
                    const amountFormatted =
                      formatMicroPaiseInr(entry.amount_micro_paise) ?? "—"
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => setSelectedEntry(entry)}
                        className="flex w-full items-center justify-between gap-4 p-4 text-left transition-colors hover:bg-muted/40"
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          <div className="mt-0.5 rounded-full border bg-background p-1.5">
                            <DirectionIcon kind={direction.kind} />
                          </div>
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-medium">
                                {getCreditTransactionTypeLabel(
                                  entry.transaction_type
                                )}
                              </span>
                              <Badge
                                variant="outline"
                                className={cn(
                                  "text-[11px] font-normal",
                                  TONE_BADGE_CLASSES[direction.tone]
                                )}
                              >
                                {direction.label}
                              </Badge>
                            </div>
                            <p className="truncate text-xs text-muted-foreground">
                              {entry.reason ||
                                entry.evidence_reference ||
                                CREDIT_TRANSACTION_TYPE_DESCRIPTIONS[
                                  entry.transaction_type
                                ]}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {formatDateTimeInTimezone(
                                entry.created_at,
                                timezone
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2 text-right">
                          <div>
                            <p
                              className={cn(
                                "text-sm font-semibold tabular-nums",
                                direction.kind === "added"
                                  ? "text-emerald-700 dark:text-emerald-400"
                                  : direction.kind === "deducted"
                                    ? "text-red-700 dark:text-red-400"
                                    : "text-foreground"
                              )}
                            >
                              {direction.sign}
                              {amountFormatted}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {entry.currency}
                            </p>
                          </div>
                          <ChevronRightIcon className="size-4 text-muted-foreground" />
                        </div>
                      </button>
                    )
                  })}
                </div>

                {/* Pagination */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs text-muted-foreground">
                  <span>
                    Showing {ledgerOffset + 1}–{ledgerEnd} of {ledgerTotal}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={ledgerOffset === 0 || ledgerQuery.isFetching}
                      onClick={() =>
                        setLedgerOffset(Math.max(0, ledgerOffset - PAGE_LIMIT))
                      }
                    >
                      <ChevronLeftIcon data-icon="inline-start" />
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={
                        ledgerOffset + PAGE_LIMIT >= ledgerTotal ||
                        ledgerQuery.isFetching
                      }
                      onClick={() => setLedgerOffset(ledgerOffset + PAGE_LIMIT)}
                    >
                      Next
                      <ChevronRightIcon data-icon="inline-end" />
                    </Button>
                  </div>
                </div>
              </>
            )
          ) : (
            /* Read-only existing purchases tab */
            <div className="space-y-4">
              <Alert>
                <InfoIcon />
                <AlertTitle>Manage credit purchases</AlertTitle>
                <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                  <span>
                    A captured payment does not add balance until backend
                    funding completes. To add credits or reconcile a pending
                    purchase, open the Credits workspace.
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    render={
                      <Link href={COMMUNICATION_USAGE_ROUTES.credits.href} />
                    }
                  >
                    Open Credits
                  </Button>
                </AlertDescription>
              </Alert>

              {purchasesQuery.isError ? (
                <Alert variant="destructive">
                  <CircleAlertIcon />
                  <AlertTitle>Unable to load credit purchases</AlertTitle>
                  <AlertDescription>
                    {getCommunicationErrorMessage(purchasesQuery.error)}
                  </AlertDescription>
                </Alert>
              ) : purchasesQuery.isLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-16 w-full" />
                  <Skeleton className="h-16 w-full" />
                </div>
              ) : purchases.length === 0 ? (
                <div className="rounded-lg border border-dashed p-8 text-center">
                  <WalletIcon className="mx-auto size-6 text-muted-foreground" />
                  <p className="mt-2 text-sm font-medium">
                    No credit purchases yet
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Existing prepaid credit purchase orders will appear here.
                  </p>
                </div>
              ) : (
                <>
                  <div className="divide-y rounded-lg border">
                    {purchases.map((purchase) => {
                      const purchaseMeta = getPurchaseStatusMeta(
                        purchase.purchase_status
                      )
                      const paymentMeta = getPaymentStatusMeta(
                        purchase.payment_status
                      )
                      const fundingMeta = getFundingStatusMeta(
                        purchase.funding_status
                      )
                      return (
                        <button
                          key={purchase.id}
                          type="button"
                          onClick={() => setSelectedPurchase(purchase)}
                          className="flex w-full items-center justify-between gap-4 p-4 text-left transition-colors hover:bg-muted/40"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-sm font-medium">
                                {purchase.purchase_reference}
                              </span>
                              <Badge
                                variant="outline"
                                className={cn(
                                  "text-[11px]",
                                  TONE_BADGE_CLASSES[fundingMeta.tone]
                                )}
                              >
                                {fundingMeta.label}
                              </Badge>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                              <span>Order: {purchaseMeta.label}</span>
                              <span>·</span>
                              <span>Payment: {paymentMeta.label}</span>
                              <span>·</span>
                              <span>
                                {formatDateTimeInTimezone(
                                  purchase.created_at,
                                  timezone
                                )}
                              </span>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2 text-right">
                            <div>
                              <p className="text-sm font-semibold tabular-nums">
                                {formatMicroPaiseInr(
                                  purchase.requested_credit_micro_paise
                                ) ?? "—"}
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                Payable:{" "}
                                {formatMicroPaiseInr(
                                  purchase.payable_micro_paise
                                ) ?? "—"}
                              </p>
                            </div>
                            <ChevronRightIcon className="size-4 text-muted-foreground" />
                          </div>
                        </button>
                      )
                    })}
                  </div>

                  <div className="flex items-center justify-end gap-1.5 pt-1">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={
                        purchasesOffset === 0 || purchasesQuery.isFetching
                      }
                      onClick={() =>
                        setPurchasesOffset(
                          Math.max(0, purchasesOffset - PAGE_LIMIT)
                        )
                      }
                    >
                      <ChevronLeftIcon data-icon="inline-start" />
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={
                        purchases.length < PAGE_LIMIT ||
                        purchasesQuery.isFetching
                      }
                      onClick={() =>
                        setPurchasesOffset(purchasesOffset + PAGE_LIMIT)
                      }
                    >
                      Next
                      <ChevronRightIcon data-icon="inline-end" />
                    </Button>
                  </div>
                </>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Ledger transaction detail sheet */}
      <Sheet
        open={selectedEntry !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedEntry(null)
        }}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {selectedEntry ? (
            <>
              <SheetHeader>
                <SheetTitle>
                  {getCreditTransactionTypeLabel(
                    selectedEntry.transaction_type
                  )}
                </SheetTitle>
                <SheetDescription>
                  {
                    CREDIT_TRANSACTION_TYPE_DESCRIPTIONS[
                      selectedEntry.transaction_type
                    ]
                  }
                </SheetDescription>
              </SheetHeader>

              <div className="mt-6 space-y-6 px-4 pb-6 text-sm">
                <section className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Financial details
                  </h3>
                  <div className="divide-y rounded-lg border">
                    <div className="flex items-center justify-between gap-3 p-3">
                      <span className="text-muted-foreground">Direction</span>
                      <Badge
                        variant="outline"
                        className={cn(
                          TONE_BADGE_CLASSES[
                            getLedgerEntryDirection(selectedEntry).tone
                          ]
                        )}
                      >
                        {getLedgerEntryDirection(selectedEntry).label}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between gap-3 p-3">
                      <span className="text-muted-foreground">Amount</span>
                      <span className="font-semibold tabular-nums">
                        {formatMicroPaiseInr(selectedEntry.amount_micro_paise) ??
                          "—"}{" "}
                        {selectedEntry.currency}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 p-3">
                      <span className="text-muted-foreground">
                        Available balance delta
                      </span>
                      <span className="font-medium tabular-nums">
                        {formatSignedMicroPaiseDelta(
                          selectedEntry.available_balance_delta_micro_paise
                        )}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 p-3">
                      <span className="text-muted-foreground">
                        Reserved balance delta
                      </span>
                      <span className="font-medium tabular-nums">
                        {formatSignedMicroPaiseDelta(
                          selectedEntry.reserved_balance_delta_micro_paise
                        )}
                      </span>
                    </div>
                  </div>
                </section>

                <section className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Transaction information
                  </h3>
                  <div className="divide-y rounded-lg border">
                    <div className="space-y-0.5 p-3">
                      <span className="text-xs text-muted-foreground">
                        Transaction ID
                      </span>
                      <p className="break-all font-mono text-xs">
                        {selectedEntry.id}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-3 p-3">
                      <span className="text-muted-foreground">Recorded</span>
                      <span>
                        {formatDateTimeInTimezone(
                          selectedEntry.created_at,
                          timezone
                        )}
                      </span>
                    </div>
                    {selectedEntry.reason ? (
                      <div className="space-y-0.5 p-3">
                        <span className="text-xs text-muted-foreground">
                          Reason
                        </span>
                        <p>{selectedEntry.reason}</p>
                      </div>
                    ) : null}
                    {selectedEntry.evidence_reference ? (
                      <div className="space-y-0.5 p-3">
                        <span className="text-xs text-muted-foreground">
                          Evidence reference
                        </span>
                        <p className="break-all font-mono text-xs">
                          {selectedEntry.evidence_reference}
                        </p>
                      </div>
                    ) : null}
                  </div>
                </section>

                {selectedEntry.request_id ||
                selectedEntry.delivery_id ||
                selectedEntry.reservation_id ||
                selectedEntry.related_entry_id ? (
                  <section className="space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Associated references
                    </h3>
                    <div className="divide-y rounded-lg border">
                      {selectedEntry.request_id ? (
                        <div className="flex items-center justify-between gap-3 p-3">
                          <div className="min-w-0">
                            <span className="text-xs text-muted-foreground">
                              Communication request
                            </span>
                            <p className="truncate font-mono text-xs">
                              {selectedEntry.request_id}
                            </p>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            render={
                              <Link
                                href={`${COMMUNICATION_ROUTES.deliveries.href}?request_id=${selectedEntry.request_id}`}
                              />
                            }
                          >
                            View deliveries
                            <ExternalLinkIcon data-icon="inline-end" />
                          </Button>
                        </div>
                      ) : null}
                      {selectedEntry.delivery_id ? (
                        <div className="space-y-0.5 p-3">
                          <span className="text-xs text-muted-foreground">
                            Delivery ID
                          </span>
                          <p className="break-all font-mono text-xs">
                            {selectedEntry.delivery_id}
                          </p>
                        </div>
                      ) : null}
                      {selectedEntry.reservation_id ? (
                        <div className="space-y-0.5 p-3">
                          <span className="text-xs text-muted-foreground">
                            Reservation ID
                          </span>
                          <p className="break-all font-mono text-xs">
                            {selectedEntry.reservation_id}
                          </p>
                        </div>
                      ) : null}
                      {selectedEntry.related_entry_id ? (
                        <div className="space-y-0.5 p-3">
                          <span className="text-xs text-muted-foreground">
                            Related ledger entry
                          </span>
                          <p className="break-all font-mono text-xs">
                            {selectedEntry.related_entry_id}
                          </p>
                        </div>
                      ) : null}
                    </div>
                  </section>
                ) : null}

                <p className="text-xs text-muted-foreground">
                  Ledger entries are immutable. Manual credit adjustments,
                  refunds, and balance edits are not permitted in the CRM.
                </p>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      {/* Read-only purchase detail sheet */}
      <Sheet
        open={selectedPurchase !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedPurchase(null)
        }}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {selectedPurchase ? (
            <>
              <SheetHeader>
                <SheetTitle className="font-mono text-base">
                  {selectedPurchase.purchase_reference}
                </SheetTitle>
                <SheetDescription>
                  Read-only credit purchase record ({selectedPurchase.gateway_environment} environment).
                </SheetDescription>
              </SheetHeader>

              <div className="mt-6 space-y-6 px-4 pb-6 text-sm">
                <div className="divide-y rounded-lg border">
                  <div className="flex items-center justify-between gap-3 p-3">
                    <span className="text-muted-foreground">
                      Purchase status
                    </span>
                    <Badge
                      variant="outline"
                      className={cn(
                        TONE_BADGE_CLASSES[
                          getPurchaseStatusMeta(
                            selectedPurchase.purchase_status
                          ).tone
                        ]
                      )}
                    >
                      {
                        getPurchaseStatusMeta(selectedPurchase.purchase_status)
                          .label
                      }
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between gap-3 p-3">
                    <span className="text-muted-foreground">Payment status</span>
                    <Badge
                      variant="outline"
                      className={cn(
                        TONE_BADGE_CLASSES[
                          getPaymentStatusMeta(selectedPurchase.payment_status)
                            .tone
                        ]
                      )}
                    >
                      {
                        getPaymentStatusMeta(selectedPurchase.payment_status)
                          .label
                      }
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between gap-3 p-3">
                    <span className="text-muted-foreground">Credit status</span>
                    <Badge
                      variant="outline"
                      className={cn(
                        TONE_BADGE_CLASSES[
                          getFundingStatusMeta(selectedPurchase.funding_status)
                            .tone
                        ]
                      )}
                    >
                      {
                        getFundingStatusMeta(selectedPurchase.funding_status)
                          .label
                      }
                    </Badge>
                  </div>
                </div>

                <div className="divide-y rounded-lg border">
                  <div className="flex items-center justify-between gap-3 p-3">
                    <span className="text-muted-foreground">
                      Credits requested
                    </span>
                    <span className="font-semibold tabular-nums">
                      {formatMicroPaiseInr(
                        selectedPurchase.requested_credit_micro_paise
                      ) ?? "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 p-3">
                    <span className="text-muted-foreground">Tax</span>
                    <span className="tabular-nums">
                      {formatMicroPaiseInr(selectedPurchase.tax_micro_paise) ??
                        "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 p-3">
                    <span className="text-muted-foreground">Fee</span>
                    <span className="tabular-nums">
                      {formatMicroPaiseInr(selectedPurchase.fee_micro_paise) ??
                        "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 p-3">
                    <span className="font-medium">Total payable</span>
                    <span className="font-semibold tabular-nums">
                      {formatMicroPaiseInr(
                        selectedPurchase.payable_micro_paise
                      ) ?? "—"}{" "}
                      {selectedPurchase.currency}
                    </span>
                  </div>
                </div>

                <div className="divide-y rounded-lg border">
                  <div className="flex items-center justify-between gap-3 p-3">
                    <span className="text-muted-foreground">Created</span>
                    <span>
                      {formatDateTimeInTimezone(
                        selectedPurchase.created_at,
                        timezone
                      )}
                    </span>
                  </div>
                  {selectedPurchase.credit_funded_at ? (
                    <div className="flex items-center justify-between gap-3 p-3">
                      <span className="text-muted-foreground">Credited</span>
                      <span>
                        {formatDateTimeInTimezone(
                          selectedPurchase.credit_funded_at,
                          timezone
                        )}
                      </span>
                    </div>
                  ) : null}
                  {selectedPurchase.gateway_order_id ? (
                    <div className="space-y-0.5 p-3">
                      <span className="text-xs text-muted-foreground">
                        Payment order ID
                      </span>
                      <p className="break-all font-mono text-xs">
                        {selectedPurchase.gateway_order_id}
                      </p>
                    </div>
                  ) : null}
                  {selectedPurchase.gateway_payment_id ? (
                    <div className="space-y-0.5 p-3">
                      <span className="text-xs text-muted-foreground">
                        Payment reference
                      </span>
                      <p className="break-all font-mono text-xs">
                        {selectedPurchase.gateway_payment_id}
                      </p>
                    </div>
                  ) : null}
                </div>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  )
}
