"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import {
  CheckCircle2Icon,
  CircleAlertIcon,
  ClockIcon,
  Loader2Icon,
  LockIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useAuth } from "@/features/auth"
import { useInstitute } from "@/features/institutes"
import { openRazorpayCheckout } from "@/lib/razorpay-checkout"

import { COMMUNICATION_USAGE_ROUTES } from "../constants"
import type {
  CreditPurchaseCheckoutOrder,
  CreditPurchaseRecord,
} from "../credits.types"
import {
  canReconcilePurchase,
  formatPaiseInr,
  generatePurchaseIdempotencyKey,
  getCreditPurchaseErrorMessage,
  getFundingStatusMeta,
  getPaymentStatusMeta,
  getPurchaseStatusMeta,
  isCheckoutOrderResponse,
  isPurchaseTerminal,
  parseInrInputToMicroPaise,
} from "../credits.utils"
import { getCommunicationErrorMessage } from "../errors"
import {
  useCommunicationCreditBalance,
  useCommunicationCreditPurchaseDetail,
  useCreateCommunicationCreditPurchase,
  useReconcileCommunicationCreditPurchase,
  useVerifyCommunicationCreditPurchase,
} from "../hooks/use-credits"
import { formatMicroPaiseInr } from "../requests.utils"

type FlowStep =
  | "amount"
  | "order_ready"
  | "checkout_open"
  | "verifying"
  | "pending"
  | "failed"
  | "success"

const POLL_INTERVAL_MS = 5_000

export function AddCreditsDialog({
  open,
  onOpenChange,
  availableBalanceMicroPaise,
  canReadBalance,
  resumePurchase,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  availableBalanceMicroPaise: string | null | undefined
  canReadBalance: boolean
  /** Optional interrupted purchase to inspect/reconcile immediately when opening. */
  resumePurchase?: CreditPurchaseRecord | null
}) {
  const { account } = useAuth()
  const { instituteId, activeInstitute } = useInstitute()
  const originInstituteIdRef = useRef<string | null>(instituteId)
  const idempotencyKeyRef = useRef<string>(generatePurchaseIdempotencyKey())
  const lastAmountRef = useRef<string>("")

  const initialStep: FlowStep = resumePurchase
    ? resumePurchase.funding_status === "funded"
      ? "success"
      : "pending"
    : "amount"

  const [step, setStep] = useState<FlowStep>(initialStep)
  const [amountInput, setAmountInput] = useState("")
  const [amountError, setAmountError] = useState<string | null>(null)
  const [flowError, setFlowError] = useState<string | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(() =>
    resumePurchase
      ? resumePurchase.purchase_status === "reconciliation_required"
        ? "This purchase requires reconciliation before retrying payment."
        : "Checking the latest status of your existing purchase."
      : null
  )
  const [activeOrder, setActiveOrder] =
    useState<CreditPurchaseCheckoutOrder | null>(null)
  const [activePurchaseId, setActivePurchaseId] = useState<string | null>(
    resumePurchase?.id ?? null
  )
  const [completedPurchase, setCompletedPurchase] =
    useState<CreditPurchaseRecord | null>(() =>
      resumePurchase?.funding_status === "funded" ? resumePurchase : null
    )
  const [pollingEnabled, setPollingEnabled] = useState(
    Boolean(resumePurchase && resumePurchase.funding_status !== "funded")
  )

  const createMutation = useCreateCommunicationCreditPurchase()
  const verifyMutation = useVerifyCommunicationCreditPurchase()
  const reconcileMutation = useReconcileCommunicationCreditPurchase()

  const purchaseDetailQuery = useCommunicationCreditPurchaseDetail(
    activePurchaseId,
    {
      enabled: open && Boolean(activePurchaseId),
      refetchInterval:
        open && Boolean(activePurchaseId) && step === "pending" && pollingEnabled
          ? POLL_INTERVAL_MS
          : false,
    }
  )

  // Derive authoritative terminal transitions from polled backend state during render.
  const polledDetail = purchaseDetailQuery.data ?? null
  const isFundedFromPoll =
    step === "pending" && polledDetail?.funding_status === "funded"
  const isFailedFromPoll =
    step === "pending" && polledDetail?.purchase_status === "failed"

  const effectiveStep: FlowStep = isFundedFromPoll
    ? "success"
    : isFailedFromPoll
      ? "failed"
      : step
  const effectiveCompletedPurchase: CreditPurchaseRecord | null =
    isFundedFromPoll ? polledDetail : completedPurchase

  const freshBalanceQuery = useCommunicationCreditBalance({
    enabled: open && canReadBalance && effectiveStep === "success",
  })

  const parsedAmount = parseInrInputToMicroPaise(amountInput)
  const currentBalanceLabel =
    availableBalanceMicroPaise !== null &&
    availableBalanceMicroPaise !== undefined
      ? formatMicroPaiseInr(availableBalanceMicroPaise) ?? "Unavailable"
      : "Unavailable"

  const handleAmountChange = (value: string) => {
    setAmountInput(value)
    setAmountError(null)
    setFlowError(null)
    if (value.trim() !== lastAmountRef.current) {
      idempotencyKeyRef.current = generatePurchaseIdempotencyKey()
    }
  }

  const handleCreateOrder = async () => {
    setAmountError(null)
    setFlowError(null)

    const parsed = parseInrInputToMicroPaise(amountInput)
    if (!parsed.ok) {
      setAmountError(parsed.error)
      return
    }

    lastAmountRef.current = amountInput.trim()
    originInstituteIdRef.current = instituteId

    try {
      const result = await createMutation.mutateAsync({
        payload: { credit_amount_micro_paise: parsed.microPaise },
        idempotencyKey: idempotencyKeyRef.current,
      })

      if (originInstituteIdRef.current !== instituteId) {
        return
      }

      setActivePurchaseId(result.id)
      if (isCheckoutOrderResponse(result)) {
        setActiveOrder(result)
        setPollingEnabled(false)
        setStep("order_ready")
      } else {
        setActiveOrder(null)
        setStatusMessage(
          result.purchase_status === "reconciliation_required"
            ? "Order creation outcome is uncertain. Check or reconcile this purchase — do not create a duplicate order."
            : "Your payment order is still being prepared. Check status in a moment."
        )
        setPollingEnabled(true)
        setStep("pending")
      }
    } catch (error) {
      if (originInstituteIdRef.current !== instituteId) return
      const errCode =
        error && typeof error === "object" && "code" in error
          ? String((error as { code?: unknown }).code)
          : ""
      if (errCode === "PURCHASE_RECONCILIATION_REQUIRED") {
        setStatusMessage(
          "Order creation outcome is uncertain. Refresh your purchase history before trying again."
        )
        setPollingEnabled(false)
        setStep("pending")
        return
      }
      setFlowError(
        getCreditPurchaseErrorMessage(
          error,
          getCommunicationErrorMessage(error)
        )
      )
    }
  }

  const handleOpenCheckout = async () => {
    if (!activeOrder) return
    setFlowError(null)
    setStatusMessage(null)
    originInstituteIdRef.current = instituteId
    setStep("checkout_open")

    try {
      await openRazorpayCheckout(
        {
          key: activeOrder.razorpay_key_id,
          order_id: activeOrder.razorpay_order_id,
          amount: activeOrder.amount,
          currency: activeOrder.currency,
          name: activeInstitute?.name || "StudentConnect",
          description: `Communication credits (${activeOrder.purchase_reference})`,
          prefill: {
            email: account?.email ?? undefined,
          },
          theme: {
            color: "#2563eb",
          },
          modal: {
            ondismiss: () => {
              if (originInstituteIdRef.current !== instituteId) return
              setStatusMessage(
                "Checkout was closed before confirmation. Closing Checkout does not cancel or fail your purchase — checking latest status."
              )
              setPollingEnabled(true)
              setStep("pending")
              void purchaseDetailQuery.refetch()
            },
          },
          handler: (response) => {
            if (originInstituteIdRef.current !== instituteId) return
            void handleVerifyPayment(activeOrder.id, response)
          },
        },
        {
          onPaymentFailed: (failure) => {
            if (originInstituteIdRef.current !== instituteId) return
            const desc = failure?.error?.description
            setFlowError(
              desc
                ? `Payment failed: ${desc}. No credits have been allocated.`
                : "Payment failed or was declined. No credits have been allocated."
            )
            setPollingEnabled(false)
            setStep("failed")
            void purchaseDetailQuery.refetch()
          },
        }
      )
    } catch (error) {
      if (originInstituteIdRef.current !== instituteId) return
      setFlowError(
        error instanceof Error
          ? error.message
          : "Unable to initialize Razorpay Checkout."
      )
      setStep("order_ready")
    }
  }

  const handleVerifyPayment = async (
    purchaseId: string,
    response: { razorpay_payment_id: string; razorpay_signature: string }
  ) => {
    setStep("verifying")
    setFlowError(null)
    setStatusMessage(null)

    try {
      const result = await verifyMutation.mutateAsync({
        purchaseId,
        payload: {
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature,
        },
      })

      if (originInstituteIdRef.current !== instituteId) return

      if (
        result.funding_status === "funded" &&
        "purchase_reference" in result &&
        result.purchase_reference
      ) {
        setCompletedPurchase(result as CreditPurchaseRecord)
        setPollingEnabled(false)
        setStep("success")
        return
      }

      if (result.funding_status === "funded") {
        const refreshed = await purchaseDetailQuery.refetch()
        if (refreshed.data && refreshed.data.funding_status === "funded") {
          setCompletedPurchase(refreshed.data)
          setPollingEnabled(false)
          setStep("success")
          return
        }
      }

      setStatusMessage(
        "Payment was received, but credit allocation is still pending confirmation. Check status or reconcile below — do not pay again."
      )
      setPollingEnabled(true)
      setStep("pending")
    } catch (error) {
      if (originInstituteIdRef.current !== instituteId) return
      setFlowError(
        getCreditPurchaseErrorMessage(
          error,
          getCommunicationErrorMessage(error)
        )
      )
      setStatusMessage(
        "We could not confirm the payment immediately. Do not pay again — refresh status or reconcile your purchase."
      )
      setPollingEnabled(false)
      setStep("pending")
    }
  }

  const handleReconcile = async () => {
    if (!activePurchaseId) return
    setFlowError(null)
    originInstituteIdRef.current = instituteId

    try {
      const result = await reconcileMutation.mutateAsync(activePurchaseId)
      if (originInstituteIdRef.current !== instituteId) return

      if (result.funding_status === "funded") {
        const refreshed = await purchaseDetailQuery.refetch()
        if (refreshed.data && refreshed.data.funding_status === "funded") {
          setCompletedPurchase(refreshed.data)
          setPollingEnabled(false)
          setStep("success")
          return
        }
      }

      if (result.purchase_status === "financial_exception") {
        setPollingEnabled(false)
        setStatusMessage(
          "Maximum reconciliation attempts reached. This purchase is now under financial review. Do not pay again."
        )
        return
      }

      setStatusMessage(
        result.purchase_status === "pending"
          ? "Payment is authorized but not yet captured. Credits are allocated only once Razorpay confirms capture."
          : "No captured payment was found yet. You can refresh status shortly or contact support."
      )
    } catch (error) {
      if (originInstituteIdRef.current !== instituteId) return
      setFlowError(
        getCreditPurchaseErrorMessage(
          error,
          getCommunicationErrorMessage(error)
        )
      )
    }
  }

  const currentDetail = polledDetail ?? resumePurchase ?? null
  const canTryReconcile = currentDetail
    ? canReconcilePurchase(currentDetail)
    : Boolean(activePurchaseId)
  const isBusy =
    createMutation.isPending ||
    verifyMutation.isPending ||
    reconcileMutation.isPending

  const updatedBalanceLabel = canReadBalance
    ? freshBalanceQuery.isFetching
      ? "Refreshing…"
      : formatMicroPaiseInr(
          freshBalanceQuery.data?.available_balance_micro_paise
        ) ?? "Unavailable"
    : "Unavailable"

  const effectiveStatusMessage =
    currentDetail?.purchase_status === "financial_exception"
      ? "This purchase has been moved to financial review. Do not pay again — contact support with your purchase reference."
      : statusMessage

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (
          !nextOpen &&
          (effectiveStep === "verifying" || effectiveStep === "checkout_open")
        ) {
          setPollingEnabled(false)
          setStep("pending")
        }
        onOpenChange(nextOpen)
      }}
    >
      <DialogContent className="sm:max-w-lg">
        {effectiveStep === "success" && effectiveCompletedPurchase ? (
          <div className="space-y-5 py-2 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
              <CheckCircle2Icon className="size-6" />
            </div>

            <div className="space-y-1">
              <DialogTitle className="text-xl">
                Credits added successfully
              </DialogTitle>
              <DialogDescription>
                Communication credits allocated
              </DialogDescription>
              <p className="pt-1 text-3xl font-bold tracking-tight text-emerald-600 tabular-nums dark:text-emerald-400">
                +
                {formatMicroPaiseInr(
                  effectiveCompletedPurchase.requested_credit_micro_paise
                ) ?? "—"}
              </p>
            </div>

            {canReadBalance ? (
              <div className="rounded-lg border bg-muted/30 p-4 text-left">
                <p className="text-xs font-medium text-muted-foreground">
                  Updated available balance
                </p>
                <p className="mt-0.5 text-2xl font-semibold tracking-tight tabular-nums">
                  {updatedBalanceLabel}
                </p>
              </div>
            ) : null}

            <div className="divide-y rounded-lg border text-left text-sm">
              <div className="flex items-center justify-between gap-3 p-3">
                <span className="text-muted-foreground">Purchase reference</span>
                <span className="font-mono font-medium">
                  {effectiveCompletedPurchase.purchase_reference}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 p-3">
                <span className="text-muted-foreground">Payment provider</span>
                <span>Razorpay</span>
              </div>
              <div className="flex items-center justify-between gap-3 p-3">
                <span className="text-muted-foreground">Payment amount</span>
                <span className="tabular-nums">
                  {formatMicroPaiseInr(
                    effectiveCompletedPurchase.payable_micro_paise
                  ) ?? "—"}{" "}
                  {effectiveCompletedPurchase.currency}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 p-3">
                <span className="text-muted-foreground">Payment status</span>
                <span className="font-medium text-emerald-600 dark:text-emerald-400">
                  {
                    getPaymentStatusMeta(
                      effectiveCompletedPurchase.payment_status
                    ).label
                  }
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 p-3">
                <span className="text-muted-foreground">Credit allocation</span>
                <span className="font-medium text-emerald-600 dark:text-emerald-400">
                  {
                    getFundingStatusMeta(
                      effectiveCompletedPurchase.funding_status
                    ).label
                  }
                </span>
              </div>
              {effectiveCompletedPurchase.gateway_payment_id ? (
                <div className="flex items-center justify-between gap-3 p-3">
                  <span className="text-muted-foreground">Payment ID</span>
                  <span className="truncate font-mono text-xs">
                    {effectiveCompletedPurchase.gateway_payment_id}
                  </span>
                </div>
              ) : null}
            </div>

            <div className="flex flex-col gap-2">
              <Button onClick={() => onOpenChange(false)} className="w-full">
                Back to communication credits
              </Button>
              <Button nativeButton={false}
                variant="outline"
                className="w-full"
                render={
                  <Link href={COMMUNICATION_USAGE_ROUTES.transactions.href} />
                }
                onClick={() => onOpenChange(false)}
              >
                View transactions
              </Button>
            </div>
          </div>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Add communication credits</DialogTitle>
              <DialogDescription>
                Purchase additional credits for your institute&apos;s
                communication.
              </DialogDescription>
            </DialogHeader>

            {effectiveStep === "amount" ? (
              <div className="space-y-5">
                {canReadBalance ? (
                  <div className="rounded-lg border bg-muted/30 p-3.5">
                    <p className="text-xs font-medium text-muted-foreground">
                      Current available balance
                    </p>
                    <p className="mt-0.5 text-lg font-semibold tabular-nums">
                      {currentBalanceLabel}
                    </p>
                  </div>
                ) : null}

                <div className="space-y-2">
                  <label
                    htmlFor="credit-purchase-amount"
                    className="text-sm font-medium"
                  >
                    Enter purchase amount (INR)
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">
                      ₹
                    </span>
                    <Input
                      id="credit-purchase-amount"
                      type="text"
                      inputMode="decimal"
                      placeholder="e.g. 500 or 1000.00"
                      value={amountInput}
                      onChange={(e) => handleAmountChange(e.target.value)}
                      disabled={isBusy}
                      className="pl-7 tabular-nums"
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Enter an exact INR amount (up to 2 decimal places). Minimum
                    and maximum limits are enforced by the backend policy.
                  </p>
                  {amountError ? (
                    <p className="text-xs font-medium text-destructive">
                      {amountError}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-2.5 border-t pt-4 text-sm">
                  <p className="font-semibold">Purchase summary</p>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">
                      Credits requested
                    </span>
                    <span className="tabular-nums">
                      {parsedAmount.ok
                        ? formatMicroPaiseInr(parsedAmount.microPaise)
                        : "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">Payment method</span>
                    <span>Razorpay</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t pt-2.5">
                    <span className="text-muted-foreground">
                      Tax &amp; final payable
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Calculated on order creation
                    </span>
                  </div>
                </div>

                {flowError ? (
                  <Alert variant="destructive">
                    <CircleAlertIcon />
                    <AlertTitle>Unable to create order</AlertTitle>
                    <AlertDescription>{flowError}</AlertDescription>
                  </Alert>
                ) : null}

                <div className="space-y-2">
                  <Button
                    className="w-full"
                    disabled={isBusy || !amountInput.trim()}
                    onClick={() => void handleCreateOrder()}
                  >
                    {createMutation.isPending ? (
                      <Loader2Icon
                        data-icon="inline-start"
                        className="animate-spin"
                      />
                    ) : (
                      <LockIcon data-icon="inline-start" />
                    )}
                    Proceed to payment
                  </Button>
                  <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                    <ShieldCheckIcon className="size-3.5" />
                    Secure payment through Razorpay. Credits are added only
                    after backend verification.
                  </p>
                </div>
              </div>
            ) : effectiveStep === "order_ready" && activeOrder ? (
              <div className="space-y-5">
                <div className="divide-y rounded-lg border text-sm">
                  <div className="flex items-center justify-between gap-3 p-3">
                    <span className="text-muted-foreground">
                      Purchase reference
                    </span>
                    <span className="font-mono font-medium">
                      {activeOrder.purchase_reference}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 p-3">
                    <span className="text-muted-foreground">
                      Credits to be allocated
                    </span>
                    <span className="font-medium tabular-nums">
                      {formatMicroPaiseInr(
                        activeOrder.credit_amount_micro_paise
                      ) ?? "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 p-3">
                    <span className="font-medium">Final payable amount</span>
                    <span className="text-lg font-semibold tabular-nums">
                      {formatPaiseInr(activeOrder.amount)}{" "}
                      {activeOrder.currency}
                    </span>
                  </div>
                </div>

                {flowError ? (
                  <Alert variant="destructive">
                    <CircleAlertIcon />
                    <AlertTitle>Checkout error</AlertTitle>
                    <AlertDescription>{flowError}</AlertDescription>
                  </Alert>
                ) : null}

                <div className="space-y-2">
                  <Button
                    className="w-full"
                    disabled={isBusy}
                    onClick={() => void handleOpenCheckout()}
                  >
                    <LockIcon data-icon="inline-start" />
                    Pay {formatPaiseInr(activeOrder.amount)} with Razorpay
                  </Button>
                  <p className="text-center text-xs text-muted-foreground">
                    Your order has been created. Final payable amount includes
                    any applicable server-calculated taxes.
                  </p>
                </div>
              </div>
            ) : effectiveStep === "checkout_open" ? (
              <div className="space-y-3 py-6 text-center">
                <Loader2Icon className="mx-auto size-7 animate-spin text-muted-foreground" />
                <p className="text-sm font-medium">
                  Complete payment in Razorpay Checkout
                </p>
                <p className="text-xs text-muted-foreground">
                  Do not close this tab while your payment is being processed.
                </p>
              </div>
            ) : effectiveStep === "verifying" ? (
              <div className="space-y-3 py-6 text-center">
                <Loader2Icon className="mx-auto size-7 animate-spin text-muted-foreground" />
                <p className="text-sm font-medium">
                  Verifying payment with server…
                </p>
                <p className="text-xs text-muted-foreground">
                  Credits will be added only after backend signature and capture
                  verification completes.
                </p>
              </div>
            ) : effectiveStep === "pending" ? (
              <div className="space-y-4">
                <Alert>
                  <ClockIcon />
                  <AlertTitle>
                    {currentDetail
                      ? getPurchaseStatusMeta(currentDetail.purchase_status)
                          .label
                      : "Payment confirmation pending"}
                  </AlertTitle>
                  <AlertDescription>
                    {effectiveStatusMessage ??
                      "Checking the latest payment and credit allocation status. Do not pay again while the outcome is pending."}
                  </AlertDescription>
                </Alert>

                {currentDetail ? (
                  <div className="divide-y rounded-lg border text-sm">
                    <div className="flex items-center justify-between gap-3 p-3">
                      <span className="text-muted-foreground">Reference</span>
                      <span className="font-mono text-xs">
                        {currentDetail.purchase_reference}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 p-3">
                      <span className="text-muted-foreground">
                        Payment status
                      </span>
                      <span>
                        {
                          getPaymentStatusMeta(currentDetail.payment_status)
                            .label
                        }
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3 p-3">
                      <span className="text-muted-foreground">
                        Credit allocation
                      </span>
                      <span>
                        {
                          getFundingStatusMeta(currentDetail.funding_status)
                            .label
                        }
                      </span>
                    </div>
                  </div>
                ) : null}

                {flowError ? (
                  <Alert variant="destructive">
                    <CircleAlertIcon />
                    <AlertTitle>Status check error</AlertTitle>
                    <AlertDescription>{flowError}</AlertDescription>
                  </Alert>
                ) : null}

                <div className="flex flex-col gap-2">
                  <Button
                    variant="outline"
                    disabled={
                      purchaseDetailQuery.isFetching || !activePurchaseId
                    }
                    onClick={() => void purchaseDetailQuery.refetch()}
                  >
                    <RefreshCwIcon
                      data-icon="inline-start"
                      className={
                        purchaseDetailQuery.isFetching ? "animate-spin" : ""
                      }
                    />
                    Refresh status
                  </Button>
                  {canTryReconcile &&
                  currentDetail &&
                  !isPurchaseTerminal(currentDetail) ? (
                    <Button
                      disabled={reconcileMutation.isPending}
                      onClick={() => void handleReconcile()}
                    >
                      {reconcileMutation.isPending ? (
                        <Loader2Icon
                          data-icon="inline-start"
                          className="animate-spin"
                        />
                      ) : null}
                      Reconcile payment
                    </Button>
                  ) : null}
                  {activeOrder ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleOpenCheckout()}
                    >
                      Re-open Razorpay Checkout
                    </Button>
                  ) : null}
                </div>
              </div>
            ) : (
              /* Failed step */
              <div className="space-y-4">
                <Alert variant="destructive">
                  <CircleAlertIcon />
                  <AlertTitle>Payment unsuccessful</AlertTitle>
                  <AlertDescription>
                    {flowError ??
                      (isFailedFromPoll
                        ? "Payment failed. No credits were added to your account."
                        : "Payment did not complete. No credits were added to your account.")}
                  </AlertDescription>
                </Alert>
                <div className="flex flex-col gap-2">
                  <Button
                    onClick={() => {
                      idempotencyKeyRef.current =
                        generatePurchaseIdempotencyKey()
                      setFlowError(null)
                      setActiveOrder(null)
                      setActivePurchaseId(null)
                      setPollingEnabled(false)
                      setStep("amount")
                    }}
                  >
                    Start new purchase
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => onOpenChange(false)}
                  >
                    Close
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
