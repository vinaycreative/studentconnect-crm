"use client"

import { useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  BanIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  ClockIcon,
  FilterIcon,
  InfoIcon,
  Loader2Icon,
  MailIcon,
  MessageSquareIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
  SmartphoneIcon,
} from "lucide-react"
import { toast } from "sonner"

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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { useInstitute } from "@/features/institutes"
import { cn } from "@/lib/utils"

import type {
  CommunicationRecipientCategory,
  DeliveryStatus,
} from "../communication.types"
import {
  COMMUNICATION_PERMISSIONS,
  COMMUNICATION_RECIPIENT_CATEGORIES,
  COMMUNICATION_ROUTES,
} from "../constants"
import {
  canCancelDelivery,
  canReconcileDelivery,
  canRetryDelivery,
  getDeliveryStatusMeta,
  isPermanentDeliveryFailure,
} from "../deliveries.utils"
import { getCommunicationErrorMessage } from "../errors"
import { useCommunicationSettings } from "../hooks/use-channel-settings"
import { useCommunicationAccess } from "../hooks/use-communication-access"
import {
  useCancelDelivery,
  useDeliveriesList,
  useDeliveryAttempts,
  useDeliveryDetail,
  useDeliveryEvents,
  useReconcileDelivery,
  useRetryDelivery,
} from "../hooks/use-deliveries"
import { PROVIDER_IDS } from "../providers.schema"
import type { CommunicationProviderId } from "../providers.types"
import { formatDateTimeInTimezone } from "../requests.utils"

const PAGE_LIMIT = 20

const STATUS_PILLS: Array<{ id: "all" | DeliveryStatus; label: string }> = [
  { id: "all", label: "All deliveries" },
  { id: "delivered", label: "Delivered" },
  { id: "processing", label: "Processing" },
  { id: "provider_accepted", label: "Provider accepted" },
  { id: "failed", label: "Failed" },
  { id: "uncertain", label: "Unknown outcome" },
]

const CHANNEL_META = {
  email: { label: "Email", icon: MailIcon },
  sms: { label: "SMS", icon: SmartphoneIcon },
  whatsapp: { label: "WhatsApp", icon: MessageSquareIcon },
} as const

const TONE_CLASS = {
  success: "text-emerald-600",
  warning: "text-amber-600",
  danger: "text-destructive",
  neutral: "text-muted-foreground",
} as const

export function DeliveriesManagementView() {
  const searchParams = useSearchParams()
  const initialRequestId = searchParams.get("request_id") ?? ""

  const { activeInstitute } = useInstitute()
  const {
    authorization,
    hasPermissionAccess,
    isSubscriptionRestricted,
    isLoading,
    isError,
    error,
    refetchAuthorization,
  } = useCommunicationAccess(COMMUNICATION_ROUTES.history)

  const canRead =
    authorization.isReady &&
    authorization.hasPermission(COMMUNICATION_PERMISSIONS.deliveriesRead)
  const canManage =
    authorization.isReady &&
    authorization.hasPermission(COMMUNICATION_PERMISSIONS.deliveriesManage)
  const canReadSettings =
    authorization.isReady &&
    authorization.hasPermission(COMMUNICATION_PERMISSIONS.settingsManage)

  const settingsQuery = useCommunicationSettings({ enabled: canReadSettings })
  const timezone = settingsQuery.data?.timezone || "Asia/Kolkata"

  const [statusFilter, setStatusFilter] = useState<"all" | DeliveryStatus>("all")
  const [channelFilter, setChannelFilter] = useState<
    "all" | "email" | "sms" | "whatsapp"
  >("all")
  const [providerFilter, setProviderFilter] = useState<
    "all" | CommunicationProviderId
  >("all")
  const [recipientTypeFilter, setRecipientTypeFilter] = useState<
    "all" | CommunicationRecipientCategory
  >("all")
  const [requestIdFilter, setRequestIdFilter] = useState(initialRequestId)
  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")
  const [showFilters, setShowFilters] = useState(Boolean(initialRequestId))
  const [offset, setOffset] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const [retryOpen, setRetryOpen] = useState(false)
  const [reconcileOpen, setReconcileOpen] = useState(false)
  const [reconcileReason, setReconcileReason] = useState("")
  const [reconcileError, setReconcileError] = useState<string | null>(null)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelReason, setCancelReason] = useState("")

  const validRequestId =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      requestIdFilter.trim()
    )
      ? requestIdFilter.trim()
      : undefined

  const listQuery = useDeliveriesList(
    {
      ...(statusFilter !== "all" ? { status: statusFilter } : {}),
      ...(channelFilter !== "all" ? { channel: channelFilter } : {}),
      ...(providerFilter !== "all" ? { provider: providerFilter } : {}),
      ...(recipientTypeFilter !== "all"
        ? { recipient_type: recipientTypeFilter }
        : {}),
      ...(validRequestId ? { request_id: validRequestId } : {}),
      ...(fromDate ? { from: `${fromDate}T00:00:00.000Z` } : {}),
      ...(toDate ? { to: `${toDate}T23:59:59.999Z` } : {}),
      limit: PAGE_LIMIT,
      offset,
    },
    { enabled: canRead && !selectedId }
  )

  const detailQuery = useDeliveryDetail(selectedId, {
    enabled: canRead && Boolean(selectedId),
  })
  const attemptsQuery = useDeliveryAttempts(selectedId, {
    enabled: canRead && Boolean(selectedId),
  })
  const eventsQuery = useDeliveryEvents(selectedId, {
    enabled: canRead && Boolean(selectedId),
  })
  const retryMutation = useRetryDelivery()
  const reconcileMutation = useReconcileDelivery()
  const cancelMutation = useCancelDelivery()

  if (authorization.isLoading || (!authorization.isReady && !isError)) {
    return (
      <div
        className="space-y-6"
        aria-busy="true"
        aria-label="Loading Delivery history"
      >
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    )
  }

  if (isError) {
    return (
      <Alert variant="destructive">
        <CircleAlertIcon />
        <AlertTitle>Couldn&apos;t verify permissions</AlertTitle>
        <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
          <span>
            {error instanceof Error ? error.message : "Please try again."}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refetchAuthorization()}
          >
            <RefreshCwIcon />
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  if (!hasPermissionAccess) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <ShieldAlertIcon className="size-6" />
          </div>
          <div className="max-w-md space-y-1">
            <h2 className="text-base font-semibold">Access restricted</h2>
            <p className="text-sm text-muted-foreground">
              You don&apos;t have permission to view Delivery history in{" "}
              {activeInstitute?.name ?? "this institute"}.
            </p>
          </div>
          <Button nativeButton={false}
            variant="outline"
            size="sm"
            render={<Link href="/dashboard" />}
          >
            Return to Dashboard
          </Button>
        </CardContent>
      </Card>
    )
  }

  // Detail view (matches reference screenshots 2 & 3!)
  if (selectedId) {
    const record = detailQuery.data ?? null
    const attempts = attemptsQuery.data?.attempts ?? []
    const events = eventsQuery.data?.events ?? []
    const chMeta = record ? CHANNEL_META[record.channel] : null
    const ChIcon = chMeta?.icon ?? MailIcon
    const statusMeta = record ? getDeliveryStatusMeta(record.status) : null

    const timelineItems: Array<{
      label: string
      time: string
      tone: "success" | "warning" | "danger" | "neutral"
    }> = []
    if (record) {
      if (record.read_at) {
        timelineItems.push({
          label: "Message read",
          time: record.read_at,
          tone: "success",
        })
      }
      if (record.delivered_at) {
        timelineItems.push({
          label: "Delivered",
          time: record.delivered_at,
          tone: "success",
        })
      }
      if (record.accepted_at) {
        timelineItems.push({
          label: "Provider accepted",
          time: record.accepted_at,
          tone: "warning",
        })
      }
      if (record.cancelled_at) {
        timelineItems.push({
          label: "Cancelled",
          time: record.cancelled_at,
          tone: "neutral",
        })
      }
      timelineItems.push({
        label: "Delivery queued",
        time: record.created_at,
        tone: "neutral",
      })
    }

    const handleRetry = async () => {
      if (!record) return
      try {
        await retryMutation.mutateAsync(record.id)
        toast.success("Delivery queued for retry.")
        setRetryOpen(false)
      } catch (err) {
        toast.error(getCommunicationErrorMessage(err, "Could not retry delivery."))
      }
    }

    const handleReconcile = async () => {
      if (!record) return
      if (reconcileReason.trim().length < 10) {
        setReconcileError("Enter at least 10 characters explaining why.")
        return
      }
      setReconcileError(null)
      try {
        const res = await reconcileMutation.mutateAsync({
          deliveryId: record.id,
          payload: { reason: reconcileReason.trim() },
        })
        toast.success(
          `Reconciliation requested (${res.queued_provider_events} event(s) queued).`
        )
        setReconcileOpen(false)
        setReconcileReason("")
      } catch (err) {
        setReconcileError(
          getCommunicationErrorMessage(
            err,
            "Could not request reconciliation."
          )
        )
      }
    }

    const handleCancel = async () => {
      if (!record) return
      try {
        await cancelMutation.mutateAsync({
          deliveryId: record.id,
          payload: cancelReason.trim()
            ? { reason: cancelReason.trim() }
            : undefined,
        })
        toast.success("Delivery cancelled.")
        setCancelOpen(false)
        setCancelReason("")
      } catch (err) {
        toast.error(
          getCommunicationErrorMessage(err, "Could not cancel delivery.")
        )
      }
    }

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="-ml-2 text-muted-foreground"
            onClick={() => setSelectedId(null)}
          >
            <ArrowLeftIcon />
            Back to Delivery history
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={detailQuery.isFetching}
            onClick={() => {
              void detailQuery.refetch()
              void attemptsQuery.refetch()
              void eventsQuery.refetch()
            }}
          >
            <RefreshCwIcon />
            Refresh
          </Button>
        </div>

        {detailQuery.isPending ? (
          <div className="space-y-3">
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-48 w-full rounded-xl" />
          </div>
        ) : detailQuery.isError ? (
          <Alert variant="destructive">
            <CircleAlertIcon />
            <AlertTitle>Couldn&apos;t load delivery details</AlertTitle>
            <AlertDescription>
              {getCommunicationErrorMessage(detailQuery.error)}
            </AlertDescription>
          </Alert>
        ) : record ? (
          <>
            <Card>
              <CardHeader className="flex-row flex-wrap items-start justify-between gap-3 space-y-0">
                <div className="flex items-start gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border bg-muted/40">
                    <ChIcon className="size-5" />
                  </div>
                  <div className="space-y-1">
                    <CardTitle className="text-lg">
                      {record.rendered_subject ||
                        `${chMeta?.label ?? record.channel} delivery`}
                    </CardTitle>
                    <CardDescription className="capitalize">
                      {chMeta?.label ?? record.channel} ·{" "}
                      {record.recipient_type}
                      {record.provider ? ` · ${record.provider}` : ""}
                      {record.is_simulated ? " · Simulated" : ""}
                    </CardDescription>
                  </div>
                </div>
                {statusMeta ? (
                  <Badge
                    variant={
                      statusMeta.tone === "danger"
                        ? "destructive"
                        : statusMeta.tone === "success"
                          ? "default"
                          : "secondary"
                    }
                  >
                    {statusMeta.label}
                  </Badge>
                ) : null}
              </CardHeader>

              <CardContent className="space-y-5">
                {record.status === "failed" ? (
                  <Alert variant="destructive">
                    <CircleAlertIcon />
                    <AlertTitle>Delivery failed</AlertTitle>
                    <AlertDescription className="space-y-1 text-xs">
                      <p>
                        {record.last_error_message ||
                          "The communication provider reported a failure."}
                      </p>
                      {record.last_error_code ? (
                        <p className="font-mono">
                          Code: {record.last_error_code}
                          {isPermanentDeliveryFailure(record.last_error_code)
                            ? " (permanent — cannot be retried)"
                            : ""}
                        </p>
                      ) : null}
                    </AlertDescription>
                  </Alert>
                ) : record.status === "uncertain" ? (
                  <Alert>
                    <AlertTriangleIcon />
                    <AlertTitle>Unknown delivery outcome</AlertTitle>
                    <AlertDescription className="text-xs">
                      No final confirmation was received from the provider (
                      {record.last_error_code ?? "outcome pending"}). Blind
                      retry is blocked to prevent duplicate messages — request
                      reconciliation instead.
                    </AlertDescription>
                  </Alert>
                ) : record.status === "provider_accepted" ? (
                  <Alert>
                    <InfoIcon />
                    <AlertDescription className="text-xs">
                      Accepted by provider. Provider acceptance does not confirm
                      final delivery to the recipient.
                    </AlertDescription>
                  </Alert>
                ) : null}

                {/* 2-column details + timeline */}
                <div className="grid gap-6 lg:grid-cols-2">
                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold">
                      Recipient &amp; provider
                    </h3>
                    <dl className="space-y-2.5 text-sm">
                      <div>
                        <dt className="text-xs text-muted-foreground">
                          Destination (masked)
                        </dt>
                        <dd className="font-mono font-medium">
                          {record.destination_masked ?? "Masked / unavailable"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">
                          Recipient type
                        </dt>
                        <dd className="capitalize">{record.recipient_type}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">
                          Provider
                        </dt>
                        <dd className="capitalize">
                          {record.provider ?? "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">
                          Ownership
                        </dt>
                        <dd>
                          {record.provider_ownership_model === "managed"
                            ? "Platform-managed"
                            : record.provider_ownership_model === "institute"
                              ? "Institute-owned"
                              : "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">
                          Attempts
                        </dt>
                        <dd className="tabular-nums">
                          {record.attempt_count} / {record.max_attempts}
                        </dd>
                      </div>
                      {record.provider_message_id ? (
                        <div>
                          <dt className="text-xs text-muted-foreground">
                            Provider message ID
                          </dt>
                          <dd className="break-all font-mono text-xs">
                            {record.provider_message_id}
                          </dd>
                        </div>
                      ) : null}
                    </dl>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-sm font-semibold">Delivery timeline</h3>
                    <div className="space-y-3">
                      {timelineItems.map((item, idx) => (
                        <div key={`${item.label}-${idx}`} className="flex gap-3">
                          {item.tone === "success" ? (
                            <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                          ) : (
                            <ClockIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                          )}
                          <div className="text-sm">
                            <p className="font-medium">{item.label}</p>
                            <p className="text-xs text-muted-foreground">
                              {formatDateTimeInTimezone(item.time, timezone)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Delivery attempts */}
                <div className="space-y-2.5 border-t pt-4">
                  <h3 className="text-sm font-semibold">Delivery attempts</h3>
                  {attemptsQuery.isPending ? (
                    <Skeleton className="h-14 w-full rounded-lg" />
                  ) : attempts.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No provider attempts recorded yet.
                    </p>
                  ) : (
                    <div className="divide-y rounded-lg border text-xs">
                      {attempts.map((att) => (
                        <div
                          key={att.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
                        >
                          <div className="space-y-0.5">
                            <p className="font-medium">
                              Attempt {att.attempt_number}
                              {att.is_simulated ? " (simulated)" : ""}
                            </p>
                            <p className="text-muted-foreground">
                              {formatDateTimeInTimezone(
                                att.completed_at ?? att.started_at,
                                timezone
                              )}
                              {att.error_code ? ` · ${att.error_code}` : ""}
                              {att.error_message ? ` — ${att.error_message}` : ""}
                            </p>
                          </div>
                          <Badge variant="outline" className="capitalize">
                            {att.status}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Provider events */}
                <div className="space-y-2.5 border-t pt-4">
                  <h3 className="text-sm font-semibold">Provider events</h3>
                  {eventsQuery.isPending ? (
                    <Skeleton className="h-12 w-full rounded-lg" />
                  ) : events.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No authenticated provider callback events recorded.
                    </p>
                  ) : (
                    <div className="divide-y rounded-lg border text-xs">
                      {events.map((ev) => (
                        <div
                          key={ev.id}
                          className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5"
                        >
                          <div className="space-y-0.5">
                            <p className="font-medium">
                              {ev.normalized_status ?? ev.event_type ?? "Event"}
                            </p>
                            <p className="text-muted-foreground">
                              {formatDateTimeInTimezone(
                                ev.occurred_at ?? ev.received_at,
                                timezone
                              )}
                              {ev.processing_status
                                ? ` · ${ev.processing_status}`
                                : ""}
                            </p>
                          </div>
                          {ev.last_error_code ? (
                            <Badge variant="outline">{ev.last_error_code}</Badge>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Action bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                  <div className="flex flex-wrap gap-2">
                    {record.request_id ? (
                      <Button nativeButton={false}
                        variant="outline"
                        size="sm"
                        render={<Link href="/communication/messages" />}
                      >
                        View messages
                      </Button>
                    ) : null}
                    {record.announcement_id ? (
                      <Button nativeButton={false}
                        variant="outline"
                        size="sm"
                        render={<Link href="/communication/announcements" />}
                      >
                        View announcements
                      </Button>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {canManage && canCancelDelivery(record) ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setCancelOpen(true)}
                      >
                        <BanIcon />
                        Cancel delivery
                      </Button>
                    ) : null}
                    {canManage && canReconcileDelivery(record) ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setReconcileError(null)
                          setReconcileOpen(true)
                        }}
                      >
                        <RefreshCwIcon />
                        Request reconciliation
                      </Button>
                    ) : null}
                    {canManage && canRetryDelivery(record) ? (
                      <Button size="sm" onClick={() => setRetryOpen(true)}>
                        <RefreshCwIcon />
                        Retry delivery
                      </Button>
                    ) : null}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Dialog open={retryOpen} onOpenChange={setRetryOpen}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Retry delivery?</DialogTitle>
                  <DialogDescription>
                    Queues a manual retry for this failed delivery. The backend
                    revalidates eligibility and may incur applicable charges.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <Button
                    variant="outline"
                    disabled={retryMutation.isPending}
                    onClick={() => setRetryOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    disabled={retryMutation.isPending}
                    onClick={() => void handleRetry()}
                  >
                    {retryMutation.isPending ? (
                      <Loader2Icon className="animate-spin" />
                    ) : (
                      <RefreshCwIcon />
                    )}
                    Confirm retry
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <Dialog open={reconcileOpen} onOpenChange={setReconcileOpen}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Request reconciliation</DialogTitle>
                  <DialogDescription>
                    Requeues matching unmatched provider callback events for
                    this uncertain delivery. Does not resend the message.
                  </DialogDescription>
                </DialogHeader>
                <Field>
                  <FieldLabel htmlFor="reconcile-reason">Reason</FieldLabel>
                  <Textarea
                    id="reconcile-reason"
                    rows={3}
                    maxLength={500}
                    placeholder="Explain why reconciliation is needed (10–500 characters)…"
                    value={reconcileReason}
                    onChange={(e) => setReconcileReason(e.target.value)}
                  />
                  <FieldDescription>
                    Minimum 10 characters required.
                  </FieldDescription>
                </Field>
                {reconcileError ? (
                  <Alert variant="destructive">
                    <AlertDescription className="text-xs">
                      {reconcileError}
                    </AlertDescription>
                  </Alert>
                ) : null}
                <DialogFooter>
                  <Button
                    variant="outline"
                    disabled={reconcileMutation.isPending}
                    onClick={() => setReconcileOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    disabled={reconcileMutation.isPending}
                    onClick={() => void handleReconcile()}
                  >
                    {reconcileMutation.isPending ? (
                      <Loader2Icon className="animate-spin" />
                    ) : null}
                    Request reconciliation
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Cancel delivery?</DialogTitle>
                  <DialogDescription>
                    Cancels this unprocessed delivery. Accepted or delivered
                    messages cannot be recalled.
                  </DialogDescription>
                </DialogHeader>
                <Field>
                  <FieldLabel htmlFor="cancel-delivery-reason">
                    Reason (optional)
                  </FieldLabel>
                  <Input
                    id="cancel-delivery-reason"
                    maxLength={500}
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                  />
                </Field>
                <DialogFooter>
                  <Button
                    variant="outline"
                    disabled={cancelMutation.isPending}
                    onClick={() => setCancelOpen(false)}
                  >
                    Keep
                  </Button>
                  <Button
                    variant="destructive"
                    disabled={cancelMutation.isPending}
                    onClick={() => void handleCancel()}
                  >
                    {cancelMutation.isPending ? (
                      <Loader2Icon className="animate-spin" />
                    ) : null}
                    Confirm cancel
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </>
        ) : null}
      </div>
    )
  }

  // Centralized listing view (matches reference screenshot 1!)
  const deliveries = listQuery.data?.deliveries ?? []
  const total = listQuery.data?.total ?? 0
  const hasFilters =
    channelFilter !== "all" ||
    providerFilter !== "all" ||
    recipientTypeFilter !== "all" ||
    Boolean(requestIdFilter) ||
    Boolean(fromDate) ||
    Boolean(toDate)

  const clearFilters = () => {
    setStatusFilter("all")
    setChannelFilter("all")
    setProviderFilter("all")
    setRecipientTypeFilter("all")
    setRequestIdFilter("")
    setFromDate("")
    setToDate("")
    setOffset(0)
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="History"
        description="Track external delivery records, statuses, attempts, and reconciliation."
        actions={
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowFilters((prev) => !prev)}
            >
              <FilterIcon />
              Filters
            </Button>
            {canRead ? (
              <Button
                variant="outline"
                size="sm"
                disabled={listQuery.isFetching}
                onClick={() => void listQuery.refetch()}
              >
                <RefreshCwIcon />
                Refresh
              </Button>
            ) : null}
          </div>
        }
      />

      <Alert>
        <InfoIcon />
        <AlertDescription className="text-xs">
          History displays external delivery records (Email, SMS, and WhatsApp).
          Built-in in-app request status is available under{" "}
          <Link
            href="/communication/messages"
            className="font-medium underline underline-offset-4 hover:text-foreground"
          >
            Messages
          </Link>
          ; automatic in-app notifications are not exposed in this external
          delivery ledger.
        </AlertDescription>
      </Alert>

      {!isLoading && isSubscriptionRestricted ? (
        <Alert>
          <InfoIcon />
          <AlertTitle>Subscription required</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              An active subscription or trial is required to manage deliveries.
            </span>
            <Button nativeButton={false}
              variant="outline"
              size="sm"
              render={<Link href="/settings/subscription" />}
            >
              View subscription
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <div
        className="flex items-center gap-5 overflow-x-auto border-b"
        role="tablist"
        aria-label="Delivery status filters"
      >
        {STATUS_PILLS.map((pill) => {
          const active = statusFilter === pill.id
          return (
            <button
              key={pill.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setStatusFilter(pill.id)
                setOffset(0)
              }}
              className={cn(
                "-mb-px shrink-0 whitespace-nowrap border-b-2 pb-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                active
                  ? "border-foreground text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              {pill.label}
            </button>
          )
        })}
      </div>

      {showFilters ? (
        <div className="grid gap-2 rounded-xl border bg-card p-3 sm:grid-cols-2 lg:grid-cols-5">
          <Select
            value={channelFilter}
            onValueChange={(v) => {
              setChannelFilter(
                (v ?? "all") as "all" | "email" | "sms" | "whatsapp"
              )
              setOffset(0)
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Channel" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All channels</SelectItem>
              <SelectItem value="email">Email</SelectItem>
              <SelectItem value="sms">SMS</SelectItem>
              <SelectItem value="whatsapp">WhatsApp</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={recipientTypeFilter}
            onValueChange={(v) => {
              setRecipientTypeFilter(
                (v ?? "all") as "all" | CommunicationRecipientCategory
              )
              setOffset(0)
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Recipient" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All recipients</SelectItem>
              {COMMUNICATION_RECIPIENT_CATEGORIES.map((rec) => (
                <SelectItem key={rec} value={rec}>
                  {rec}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={providerFilter}
            onValueChange={(v) => {
              setProviderFilter(
                (v ?? "all") as "all" | CommunicationProviderId
              )
              setOffset(0)
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Provider" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All providers</SelectItem>
              {PROVIDER_IDS.map((prov) => (
                <SelectItem key={prov} value={prov}>
                  {prov}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Input
            type="date"
            aria-label="From date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value)
              setOffset(0)
            }}
          />
          <Input
            type="date"
            aria-label="To date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value)
              setOffset(0)
            }}
          />
          <Input
            className="sm:col-span-2 lg:col-span-4"
            placeholder="Filter by communication request UUID…"
            value={requestIdFilter}
            onChange={(e) => {
              setRequestIdFilter(e.target.value)
              setOffset(0)
            }}
          />
          <Button
            variant="ghost"
            size="sm"
            disabled={!hasFilters && statusFilter === "all"}
            onClick={clearFilters}
          >
            Clear filters
          </Button>
        </div>
      ) : null}

      {!canRead ? (
        <Alert>
          <InfoIcon />
          <AlertDescription className="text-xs">
            Viewing delivery history requires{" "}
            <code className="font-mono">communication.deliveries.read</code>.
          </AlertDescription>
        </Alert>
      ) : listQuery.isPending ? (
        <div className="space-y-2">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      ) : listQuery.isError ? (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>Couldn&apos;t load deliveries</AlertTitle>
          <AlertDescription>
            {getCommunicationErrorMessage(listQuery.error)}
          </AlertDescription>
        </Alert>
      ) : deliveries.length === 0 ? (
        <div className="rounded-xl border border-dashed p-12 text-center">
          <p className="font-medium">No deliveries found</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {hasFilters || statusFilter !== "all"
              ? "Try changing your filters."
              : "External delivery records will appear here once messages are processed."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="divide-y rounded-xl border bg-card">
            {deliveries.map((row) => {
              const ch = CHANNEL_META[row.channel]
              const Icon = ch.icon
              const meta = getDeliveryStatusMeta(row.status)
              const timeIso =
                row.delivered_at ?? row.accepted_at ?? row.updated_at

              return (
                <div
                  key={row.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedId(row.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault()
                      setSelectedId(row.id)
                    }
                  }}
                  className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border bg-muted/30">
                      <Icon className="size-4 text-muted-foreground" />
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <p className="truncate text-sm font-medium">
                        {row.destination_masked ?? "Masked recipient"}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {row.rendered_subject ||
                          `${ch.label} ${row.recipient_type}`}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {ch.label}
                        {row.provider ? ` · ${row.provider}` : ""}
                        {row.is_simulated ? " · Simulated" : ""}
                      </p>
                      <p className={`text-xs font-medium ${TONE_CLASS[meta.tone]}`}>
                        {meta.label} ·{" "}
                        <span className="font-normal text-muted-foreground">
                          {formatDateTimeInTimezone(timeIso, timezone)}
                        </span>
                      </p>
                    </div>
                  </div>
                  <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
                </div>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              Showing {offset + 1}–{Math.min(offset + deliveries.length, total)}{" "}
              of {total} deliveries
            </span>
            <div className="flex gap-1.5">
              <Button
                size="xs"
                variant="outline"
                disabled={offset === 0 || listQuery.isFetching}
                onClick={() => setOffset(Math.max(0, offset - PAGE_LIMIT))}
              >
                <ChevronLeftIcon />
                Prev
              </Button>
              <Button
                size="xs"
                variant="outline"
                disabled={
                  offset + PAGE_LIMIT >= total || listQuery.isFetching
                }
                onClick={() => setOffset(offset + PAGE_LIMIT)}
              >
                Next
                <ChevronRightIcon />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
