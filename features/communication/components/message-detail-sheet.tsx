"use client"

import { useState } from "react"
import Link from "next/link"
import {
  BanIcon,
  CalendarClockIcon,
  CircleAlertIcon,
  InfoIcon,
  Loader2Icon,
  RefreshCwIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"

import { getCommunicationErrorMessage } from "../errors"
import {
  useCancelCommunicationRequest,
  useCommunicationRequestDetail,
  useRescheduleCommunicationRequest,
} from "../hooks/use-communication-requests"
import {
  canCancelRequest,
  canRescheduleRequest,
  extractDateAndTimeInTimezone,
  formatDateTimeInTimezone,
  getDeviceTimezone,
  getRequestStatusBadge,
  zonedDateTimeToIso,
} from "../requests.utils"

type MessageDetailSheetProps = {
  requestId: string | null
  open: boolean
  instituteTimezone: string
  canSend: boolean
  onOpenChange: (open: boolean) => void
}

export function MessageDetailSheet({
  requestId,
  open,
  instituteTimezone,
  canSend,
  onOpenChange,
}: MessageDetailSheetProps) {
  const detailQuery = useCommunicationRequestDetail(requestId, {
    enabled: open && Boolean(requestId),
  })
  const cancelMutation = useCancelCommunicationRequest()
  const rescheduleMutation = useRescheduleCommunicationRequest()

  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelReason, setCancelReason] = useState("")
  const [rescheduleOpen, setRescheduleOpen] = useState(false)
  const [rescheduleDate, setRescheduleDate] = useState("")
  const [rescheduleTime, setRescheduleTime] = useState("")
  const [rescheduleError, setRescheduleError] = useState<string | null>(null)

  const record = detailQuery.data ?? null
  const deviceTz = getDeviceTimezone()
  const showDeviceTz = deviceTz !== instituteTimezone

  const openRescheduleDialog = () => {
    const initial = extractDateAndTimeInTimezone(
      record?.scheduled_at,
      instituteTimezone
    )
    setRescheduleDate(initial.date)
    setRescheduleTime(initial.time)
    setRescheduleError(null)
    setRescheduleOpen(true)
  }

  const handleConfirmReschedule = async () => {
    if (!record) return
    const iso = zonedDateTimeToIso(
      rescheduleDate,
      rescheduleTime,
      instituteTimezone
    )
    if (!iso) {
      setRescheduleError("Enter a valid future date and time.")
      return
    }
    if (new Date(iso).getTime() <= Date.now()) {
      setRescheduleError("Scheduled execution time must be in the future.")
      return
    }
    setRescheduleError(null)
    try {
      await rescheduleMutation.mutateAsync({
        requestId: record.id,
        payload: {
          scheduled_at: iso,
          ...(record.schedule_revision && record.schedule_revision > 0
            ? { expected_schedule_revision: record.schedule_revision }
            : {}),
        },
      })
      toast.success("Message rescheduled.")
      setRescheduleOpen(false)
    } catch (error) {
      setRescheduleError(
        getCommunicationErrorMessage(error, "Could not reschedule message.")
      )
    }
  }

  const handleConfirmCancel = async () => {
    if (!record) return
    try {
      await cancelMutation.mutateAsync({
        requestId: record.id,
        payload: cancelReason.trim()
          ? { reason: cancelReason.trim() }
          : undefined,
      })
      toast.success("Communication request cancelled.")
      setCancelOpen(false)
      setCancelReason("")
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(error, "Could not cancel request.")
      )
    }
  }

  const badge = record ? getRequestStatusBadge(record.status) : null
  const allowCancel = Boolean(record && canSend && canCancelRequest(record))
  const allowReschedule = Boolean(
    record && canSend && canRescheduleRequest(record)
  )

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader>
            <div className="flex flex-wrap items-center gap-2 pr-6">
              <SheetTitle>{record?.title ?? "Message details"}</SheetTitle>
              {badge ? <Badge variant={badge.variant}>{badge.label}</Badge> : null}
            </div>
            <SheetDescription>
              {record
                ? `${record.request_type} · ${record.category} · ${record.channels.join(", ")}`
                : "Inspect communication metadata, scheduling, and processing counts."}
            </SheetDescription>
          </SheetHeader>

          <div className="mt-6 space-y-5 text-sm">
            {detailQuery.isPending ? (
              <div className="space-y-3">
                <Skeleton className="h-20 w-full rounded-lg" />
                <Skeleton className="h-28 w-full rounded-lg" />
                <Skeleton className="h-24 w-full rounded-lg" />
              </div>
            ) : detailQuery.isError ? (
              <Alert variant="destructive">
                <CircleAlertIcon />
                <AlertTitle>Couldn&apos;t load message</AlertTitle>
                <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                  <span>{getCommunicationErrorMessage(detailQuery.error)}</span>
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => void detailQuery.refetch()}
                  >
                    <RefreshCwIcon />
                    Retry
                  </Button>
                </AlertDescription>
              </Alert>
            ) : record ? (
              <>
                {record.announcement_id ? (
                  <Alert>
                    <InfoIcon />
                    <AlertDescription className="text-xs">
                      This request is linked to an announcement. Manage schedule
                      or withdrawal in{" "}
                      <Link
                        href="/communication/announcements"
                        className="underline hover:text-foreground"
                      >
                        Announcements
                      </Link>
                      .
                    </AlertDescription>
                  </Alert>
                ) : null}

                {record.external_simulation_only ? (
                  <Alert>
                    <InfoIcon />
                    <AlertDescription className="text-xs">
                      Simulated external execution only — no real email, SMS, or
                      WhatsApp message was sent.
                    </AlertDescription>
                  </Alert>
                ) : null}

                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={detailQuery.isFetching}
                    onClick={() => void detailQuery.refetch()}
                  >
                    <RefreshCwIcon />
                    Refresh
                  </Button>
                  <Button nativeButton={false}
                    size="sm"
                    variant="outline"
                    render={
                      <Link
                        href={`/communication/history?request_id=${record.id}`}
                      />
                    }
                  >
                    View delivery history
                  </Button>
                  {allowReschedule ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={openRescheduleDialog}
                    >
                      <CalendarClockIcon />
                      Reschedule
                    </Button>
                  ) : null}
                  {allowCancel ? (
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => setCancelOpen(true)}
                    >
                      <BanIcon />
                      Cancel
                    </Button>
                  ) : null}
                </div>

                <div className="space-y-2 rounded-lg border p-4">
                  <p className="font-medium">Processing summary</p>
                  <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
                    <div>
                      <p className="text-muted-foreground">Total recipients</p>
                      <p className="font-semibold tabular-nums">
                        {record.recipient_count}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Processed</p>
                      <p className="font-semibold tabular-nums">
                        {record.processed_count}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Failed</p>
                      <p className="font-semibold tabular-nums">
                        {record.failed_count}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Eligible in-app</p>
                      <p className="font-semibold tabular-nums">
                        {record.eligible_in_app_count}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Suppressed</p>
                      <p className="font-semibold tabular-nums">
                        {record.suppressed_count}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Deferred / Invalid</p>
                      <p className="font-semibold tabular-nums">
                        {record.deferred_count + record.invalid_count}
                      </p>
                    </div>
                  </div>
                  {record.status === "scheduled" ? (
                    <p className="pt-1 text-xs text-muted-foreground">
                      Scheduled recipients are re-resolved at execution time
                      using the pinned template version.
                    </p>
                  ) : (
                    <p className="pt-1 text-xs text-muted-foreground">
                      Overall status does not guarantee every recipient received
                      the message. Recipient delivery tracking belongs to
                      Delivery History.
                    </p>
                  )}
                </div>

                <div className="space-y-2 rounded-lg border p-4 text-xs">
                  <p className="text-sm font-medium">Communication info</p>
                  <dl className="grid grid-cols-2 gap-2">
                    <div>
                      <dt className="text-muted-foreground">Request ID</dt>
                      <dd className="break-all font-mono">{record.id}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Composition</dt>
                      <dd className="capitalize">{record.composition_mode}</dd>
                    </div>
                    {record.subject ? (
                      <div className="col-span-2">
                        <dt className="text-muted-foreground">Subject</dt>
                        <dd>{record.subject}</dd>
                      </div>
                    ) : null}
                    {record.template_key ? (
                      <div className="col-span-2">
                        <dt className="text-muted-foreground">Template</dt>
                        <dd className="font-mono">
                          {record.template_key} ({record.template_language ?? "en"}
                          {record.template_version ? ` · v${record.template_version}` : ""}
                          )
                        </dd>
                      </div>
                    ) : null}
                    <div>
                      <dt className="text-muted-foreground">Submitted</dt>
                      <dd>
                        {formatDateTimeInTimezone(
                          record.submitted_at ?? record.created_at,
                          instituteTimezone
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Executed</dt>
                      <dd>
                        {formatDateTimeInTimezone(
                          record.executed_at,
                          instituteTimezone
                        )}
                      </dd>
                    </div>
                  </dl>
                  <p className="pt-1 text-muted-foreground">
                    Historical message body and raw audience criteria are not
                    returned by{" "}
                    <code className="font-mono">GET /requests/:id</code>.
                  </p>
                </div>

                {record.scheduled_at ? (
                  <div className="space-y-1.5 rounded-lg border p-4 text-xs">
                    <p className="text-sm font-medium">Scheduling</p>
                    <p>
                      <span className="text-muted-foreground">
                        Institute time ({instituteTimezone}):{" "}
                      </span>
                      <span className="font-medium">
                        {formatDateTimeInTimezone(
                          record.scheduled_at,
                          instituteTimezone
                        )}
                      </span>
                    </p>
                    {showDeviceTz ? (
                      <p>
                        <span className="text-muted-foreground">
                          Your device time ({deviceTz}):{" "}
                        </span>
                        {formatDateTimeInTimezone(
                          record.scheduled_at,
                          deviceTz
                        )}
                      </p>
                    ) : null}
                    {record.schedule_revision != null ? (
                      <p className="text-muted-foreground">
                        Schedule revision: {record.schedule_revision}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                {record.cancelled_at ? (
                  <div className="space-y-1 rounded-lg border p-4 text-xs">
                    <p className="text-sm font-medium">Cancellation</p>
                    <p>
                      <span className="text-muted-foreground">Cancelled: </span>
                      {formatDateTimeInTimezone(
                        record.cancelled_at,
                        instituteTimezone
                      )}
                    </p>
                    {record.cancellation_reason ? (
                      <p>
                        <span className="text-muted-foreground">Reason: </span>
                        {record.cancellation_reason}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
        </SheetContent>
      </Sheet>

      <Dialog open={rescheduleOpen} onOpenChange={setRescheduleOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reschedule message</DialogTitle>
            <DialogDescription>
              Choose a new execution date and time in the institute timezone (
              {instituteTimezone}).
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="reschedule-date">Date</FieldLabel>
              <Input
                id="reschedule-date"
                type="date"
                value={rescheduleDate}
                onChange={(event) => setRescheduleDate(event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="reschedule-time">Time</FieldLabel>
              <Input
                id="reschedule-time"
                type="time"
                value={rescheduleTime}
                onChange={(event) => setRescheduleTime(event.target.value)}
              />
            </Field>
          </div>
          {rescheduleError ? (
            <Alert variant="destructive">
              <AlertDescription className="text-xs">
                {rescheduleError}
              </AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter>
            <Button
              variant="outline"
              disabled={rescheduleMutation.isPending}
              onClick={() => setRescheduleOpen(false)}
            >
              Cancel
            </Button>
            <Button
              disabled={rescheduleMutation.isPending}
              onClick={() => void handleConfirmReschedule()}
            >
              {rescheduleMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <CalendarClockIcon />
              )}
              Save schedule
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel communication request?</DialogTitle>
            <DialogDescription>
              Pending recipients will be marked cancelled. Messages already
              processed cannot be recalled.
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="cancel-reason">Reason (optional)</FieldLabel>
            <Textarea
              id="cancel-reason"
              maxLength={500}
              rows={3}
              placeholder="Optional cancellation note…"
              value={cancelReason}
              onChange={(event) => setCancelReason(event.target.value)}
            />
            <FieldDescription>
              The record remains in Messages history with status cancelled.
            </FieldDescription>
          </Field>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={cancelMutation.isPending}
              onClick={() => setCancelOpen(false)}
            >
              Keep request
            </Button>
            <Button
              variant="destructive"
              disabled={cancelMutation.isPending}
              onClick={() => void handleConfirmCancel()}
            >
              {cancelMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <BanIcon />
              )}
              Confirm cancellation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
