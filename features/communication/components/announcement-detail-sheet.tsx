"use client"

import { useState } from "react"
import {
  ArchiveIcon,
  BanIcon,
  CalendarClockIcon,
  CircleAlertIcon,
  CopyPlusIcon,
  InfoIcon,
  Loader2Icon,
  PencilIcon,
  RefreshCwIcon,
  SendIcon,
  Trash2Icon,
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

import type { AnnouncementDetail } from "../announcements.types"
import {
  canArchiveAnnouncement,
  canCancelAnnouncementSchedule,
  canCorrectAnnouncement,
  canDeleteAnnouncement,
  canEditAnnouncement,
  canPublishAnnouncement,
  canScheduleAnnouncement,
  canWithdrawAnnouncement,
  formatAnnouncementAudienceType,
  getAnnouncementPriorityBadge,
  getAnnouncementStatusBadge,
} from "../announcements.utils"
import { getCommunicationErrorMessage } from "../errors"
import {
  useAnnouncementDetail,
  useArchiveAnnouncement,
  useCancelAnnouncementSchedule,
  useCorrectAnnouncement,
  useDeleteAnnouncementDraft,
  usePublishAnnouncement,
  useScheduleAnnouncement,
  useWithdrawAnnouncement,
} from "../hooks/use-announcements"
import {
  extractDateAndTimeInTimezone,
  formatDateTimeInTimezone,
  generateIdempotencyKey,
  getDeviceTimezone,
  isIsoTimestampInFuture,
  zonedDateTimeToIso,
} from "../requests.utils"

type AnnouncementDetailSheetProps = {
  announcementId: string | null
  open: boolean
  instituteTimezone: string
  canManage: boolean
  canPublish: boolean
  onOpenChange: (open: boolean) => void
  onEdit: (detail: AnnouncementDetail) => void
}

export function AnnouncementDetailSheet({
  announcementId,
  open,
  instituteTimezone,
  canManage,
  canPublish,
  onOpenChange,
  onEdit,
}: AnnouncementDetailSheetProps) {
  const detailQuery = useAnnouncementDetail(announcementId, {
    enabled: open && Boolean(announcementId),
  })
  const scheduleMutation = useScheduleAnnouncement()
  const cancelScheduleMutation = useCancelAnnouncementSchedule()
  const publishMutation = usePublishAnnouncement()
  const withdrawMutation = useWithdrawAnnouncement()
  const correctMutation = useCorrectAnnouncement()
  const archiveMutation = useArchiveAnnouncement()
  const deleteMutation = useDeleteAnnouncementDraft()

  const [scheduleOpen, setScheduleOpen] = useState(false)
  const [scheduleDate, setScheduleDate] = useState("")
  const [scheduleTime, setScheduleTime] = useState("10:00")
  const [scheduleError, setScheduleError] = useState<string | null>(null)
  const [publishOpen, setPublishOpen] = useState(false)
  const [withdrawOpen, setWithdrawOpen] = useState(false)
  const [withdrawReason, setWithdrawReason] = useState("")
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  const detail = detailQuery.data ?? null
  const deviceTz = getDeviceTimezone()
  const showDeviceTz = deviceTz !== instituteTimezone

  const openSchedule = () => {
    const initial = extractDateAndTimeInTimezone(
      detail?.scheduled_at,
      instituteTimezone
    )
    setScheduleDate(initial.date)
    setScheduleTime(initial.time || "10:00")
    setScheduleError(null)
    setScheduleOpen(true)
  }

  const handleSchedule = async () => {
    if (!detail) return
    const iso = zonedDateTimeToIso(scheduleDate, scheduleTime, instituteTimezone)
    if (!iso) {
      setScheduleError("Enter a valid date and time.")
      return
    }
    if (!isIsoTimestampInFuture(iso)) {
      setScheduleError("Scheduled publication time must be in the future.")
      return
    }
    setScheduleError(null)
    try {
      await scheduleMutation.mutateAsync({
        id: detail.id,
        payload: {
          scheduled_at: iso,
          expected_revision: detail.revision,
        },
      })
      toast.success("Announcement scheduled.")
      setScheduleOpen(false)
    } catch (error) {
      setScheduleError(
        getCommunicationErrorMessage(error, "Could not schedule announcement.")
      )
    }
  }

  const handleCancelSchedule = async () => {
    if (!detail) return
    try {
      await cancelScheduleMutation.mutateAsync({
        id: detail.id,
        payload: { expected_revision: detail.revision },
      })
      toast.success("Schedule cancelled — announcement returned to draft.")
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(error, "Could not cancel schedule.")
      )
    }
  }

  const handlePublish = async () => {
    if (!detail) return
    try {
      await publishMutation.mutateAsync({
        id: detail.id,
        payload: { idempotency_key: generateIdempotencyKey() },
      })
      toast.success("Announcement published.")
      setPublishOpen(false)
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(error, "Could not publish announcement.")
      )
    }
  }

  const handleWithdraw = async () => {
    if (!detail) return
    try {
      await withdrawMutation.mutateAsync({
        id: detail.id,
        payload: withdrawReason.trim()
          ? { reason: withdrawReason.trim() }
          : undefined,
      })
      toast.success("Announcement withdrawn.")
      setWithdrawOpen(false)
      setWithdrawReason("")
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(error, "Could not withdraw announcement.")
      )
    }
  }

  const handleCorrect = async () => {
    if (!detail) return
    try {
      const correction = await correctMutation.mutateAsync({
        id: detail.id,
      })
      toast.success("Correction draft created.")
      onOpenChange(false)
      onEdit(correction)
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(error, "Could not create correction draft.")
      )
    }
  }

  const handleArchive = async () => {
    if (!detail) return
    try {
      await archiveMutation.mutateAsync(detail.id)
      toast.success("Announcement archived.")
      setArchiveOpen(false)
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(error, "Could not archive announcement.")
      )
    }
  }

  const handleDelete = async () => {
    if (!detail) return
    try {
      await deleteMutation.mutateAsync(detail.id)
      toast.success("Draft deleted.")
      setDeleteOpen(false)
      onOpenChange(false)
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(error, "Could not delete draft.")
      )
    }
  }

  const statusBadge = detail ? getAnnouncementStatusBadge(detail.status) : null
  const priorityBadge = detail
    ? getAnnouncementPriorityBadge(detail.priority)
    : null
  const pubReq = detail?.publication_request ?? null

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-xl">
          <SheetHeader>
            <div className="flex flex-wrap items-center gap-2 pr-6">
              <SheetTitle>{detail?.title ?? "Announcement details"}</SheetTitle>
              {statusBadge ? (
                <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
              ) : null}
              {priorityBadge ? (
                <Badge variant={priorityBadge.variant}>
                  {priorityBadge.label}
                </Badge>
              ) : null}
            </div>
            <SheetDescription>
              {detail
                ? `Revision ${detail.revision} · ${detail.channels.join(", ")}`
                : "Inspect announcement content, targeting, and publication state."}
            </SheetDescription>
          </SheetHeader>

          <div className="mt-6 space-y-5 text-sm">
            {detailQuery.isPending ? (
              <div className="space-y-3">
                <Skeleton className="h-24 w-full rounded-lg" />
                <Skeleton className="h-28 w-full rounded-lg" />
              </div>
            ) : detailQuery.isError ? (
              <Alert variant="destructive">
                <CircleAlertIcon />
                <AlertTitle>Couldn&apos;t load announcement</AlertTitle>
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
            ) : detail ? (
              <>
                <div className="flex flex-wrap gap-2">
                  {canManage && canEditAnnouncement(detail.status) ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        onOpenChange(false)
                        onEdit(detail)
                      }}
                    >
                      <PencilIcon />
                      Edit
                    </Button>
                  ) : null}
                  {canPublish && canPublishAnnouncement(detail.status) ? (
                    <Button size="sm" onClick={() => setPublishOpen(true)}>
                      <SendIcon />
                      Publish now
                    </Button>
                  ) : null}
                  {canManage && canScheduleAnnouncement(detail.status) ? (
                    <Button size="sm" variant="outline" onClick={openSchedule}>
                      <CalendarClockIcon />
                      {detail.status === "scheduled" ? "Reschedule" : "Schedule"}
                    </Button>
                  ) : null}
                  {canManage && canCancelAnnouncementSchedule(detail.status) ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={cancelScheduleMutation.isPending}
                      onClick={() => void handleCancelSchedule()}
                    >
                      Cancel schedule
                    </Button>
                  ) : null}
                  {canPublish && canWithdrawAnnouncement(detail.status) ? (
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => setWithdrawOpen(true)}
                    >
                      <BanIcon />
                      Withdraw
                    </Button>
                  ) : null}
                  {canManage && canCorrectAnnouncement(detail.status) ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={correctMutation.isPending}
                      onClick={() => void handleCorrect()}
                    >
                      <CopyPlusIcon />
                      Create correction
                    </Button>
                  ) : null}
                  {canManage && canArchiveAnnouncement(detail.status) ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setArchiveOpen(true)}
                    >
                      <ArchiveIcon />
                      Archive
                    </Button>
                  ) : null}
                  {canManage && canDeleteAnnouncement(detail.status) ? (
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => setDeleteOpen(true)}
                    >
                      <Trash2Icon />
                      Delete
                    </Button>
                  ) : null}
                </div>

                <div className="space-y-2 rounded-lg border p-4">
                  <p className="font-medium">Content</p>
                  <p className="whitespace-pre-wrap text-muted-foreground">
                    {detail.content}
                  </p>
                </div>

                <div className="space-y-2 rounded-lg border p-4 text-xs">
                  <p className="text-sm font-medium">Audience &amp; channels</p>
                  <p>
                    <span className="text-muted-foreground">Categories: </span>
                    {detail.recipient_categories.join(", ")}
                  </p>
                  <p>
                    <span className="text-muted-foreground">Channels: </span>
                    {detail.channels.join(", ")}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {detail.targets.length === 0 ? (
                      <span className="text-muted-foreground">
                        No targets added yet.
                      </span>
                    ) : (
                      detail.targets.map((target, idx) => (
                        <Badge
                          key={idx}
                          variant="outline"
                          className="text-xs font-normal"
                        >
                          {formatAnnouncementAudienceType(
                            String(target.audience_type ?? "target")
                          )}
                        </Badge>
                      ))
                    )}
                  </div>
                </div>

                <div className="space-y-1.5 rounded-lg border p-4 text-xs">
                  <p className="text-sm font-medium">Timeline</p>
                  {detail.scheduled_at ? (
                    <p>
                      <span className="text-muted-foreground">
                        Scheduled ({instituteTimezone}):{" "}
                      </span>
                      {formatDateTimeInTimezone(
                        detail.scheduled_at,
                        instituteTimezone
                      )}
                      {showDeviceTz
                        ? ` (${formatDateTimeInTimezone(detail.scheduled_at, deviceTz)} ${deviceTz})`
                        : ""}
                    </p>
                  ) : null}
                  {detail.published_at ? (
                    <p>
                      <span className="text-muted-foreground">Published: </span>
                      {formatDateTimeInTimezone(
                        detail.published_at,
                        instituteTimezone
                      )}
                    </p>
                  ) : null}
                  {detail.expires_at ? (
                    <p>
                      <span className="text-muted-foreground">Expires: </span>
                      {formatDateTimeInTimezone(
                        detail.expires_at,
                        instituteTimezone
                      )}
                    </p>
                  ) : null}
                  {detail.withdrawn_at ? (
                    <p className="text-destructive">
                      Withdrawn:{" "}
                      {formatDateTimeInTimezone(
                        detail.withdrawn_at,
                        instituteTimezone
                      )}
                      {detail.withdrawal_reason
                        ? ` — ${detail.withdrawal_reason}`
                        : ""}
                    </p>
                  ) : null}
                  {detail.archived_at ? (
                    <p>
                      <span className="text-muted-foreground">Archived: </span>
                      {formatDateTimeInTimezone(
                        detail.archived_at,
                        instituteTimezone
                      )}
                    </p>
                  ) : null}
                </div>

                {detail.attachments.length > 0 ? (
                  <div className="space-y-1.5 rounded-lg border p-4 text-xs">
                    <p className="text-sm font-medium">
                      Attachments (read-only)
                    </p>
                    <ul className="space-y-1">
                      {detail.attachments.map((att) => (
                        <li key={att.file_id} className="text-muted-foreground">
                          {att.original_filename} ({att.mime_type})
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {pubReq ? (
                  <div className="space-y-1.5 rounded-lg border p-4 text-xs">
                    <p className="text-sm font-medium">
                      Publication notification summary
                    </p>
                    <p className="text-muted-foreground">
                      Status:{" "}
                      <span className="font-medium text-foreground">
                        {String(pubReq.status ?? "—")}
                      </span>{" "}
                      · Recipients: {String(pubReq.recipient_count ?? 0)} ·
                      Eligible in-app:{" "}
                      {String(pubReq.eligible_in_app_count ?? 0)}
                    </p>
                  </div>
                ) : null}

                {detail.status === "scheduled" ? (
                  <Alert>
                    <InfoIcon />
                    <AlertDescription className="text-xs">
                      Scheduled announcement auto-execution depends on the
                      backend scheduler runtime (currently marked{" "}
                      <code className="font-mono">
                        pending_scheduler_com_be_10
                      </code>
                      ). You can publish manually at any time.
                    </AlertDescription>
                  </Alert>
                ) : null}
              </>
            ) : null}
          </div>
        </SheetContent>
      </Sheet>

      <Dialog open={scheduleOpen} onOpenChange={setScheduleOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Schedule announcement</DialogTitle>
            <DialogDescription>
              Choose a future publication date and time in {instituteTimezone}.
              Requires at least one audience target.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="ann-sched-date">Date</FieldLabel>
              <Input
                id="ann-sched-date"
                type="date"
                value={scheduleDate}
                onChange={(event) => setScheduleDate(event.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="ann-sched-time">Time</FieldLabel>
              <Input
                id="ann-sched-time"
                type="time"
                value={scheduleTime}
                onChange={(event) => setScheduleTime(event.target.value)}
              />
            </Field>
          </div>
          {scheduleError ? (
            <Alert variant="destructive">
              <AlertDescription className="text-xs">
                {scheduleError}
              </AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter>
            <Button
              variant="outline"
              disabled={scheduleMutation.isPending}
              onClick={() => setScheduleOpen(false)}
            >
              Cancel
            </Button>
            <Button
              disabled={scheduleMutation.isPending}
              onClick={() => void handleSchedule()}
            >
              {scheduleMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <CalendarClockIcon />
              )}
              Save schedule
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={publishOpen} onOpenChange={setPublishOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Publish announcement?</DialogTitle>
            <DialogDescription>
              Published announcements are immutable and immediately resolve
              eligible recipients for in-app notification generation.
            </DialogDescription>
          </DialogHeader>
          {detail?.channels.some((c) => c !== "in_app") ? (
            <Alert>
              <InfoIcon />
              <AlertDescription className="text-xs">
                External channels (email, SMS, WhatsApp) are currently disabled
                on the backend and will not send external messages.
              </AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter>
            <Button
              variant="outline"
              disabled={publishMutation.isPending}
              onClick={() => setPublishOpen(false)}
            >
              Cancel
            </Button>
            <Button
              disabled={publishMutation.isPending}
              onClick={() => void handlePublish()}
            >
              {publishMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <SendIcon />
              )}
              Confirm publish
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={withdrawOpen} onOpenChange={setWithdrawOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Withdraw announcement?</DialogTitle>
            <DialogDescription>
              Removes active recipient visibility and stops unprocessed
              notifications. Previously delivered notifications remain in
              history.
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="withdraw-reason">Reason (optional)</FieldLabel>
            <Textarea
              id="withdraw-reason"
              rows={3}
              maxLength={500}
              value={withdrawReason}
              onChange={(event) => setWithdrawReason(event.target.value)}
            />
            <FieldDescription>
              You can create a linked correction draft after withdrawal.
            </FieldDescription>
          </Field>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={withdrawMutation.isPending}
              onClick={() => setWithdrawOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={withdrawMutation.isPending}
              onClick={() => void handleWithdraw()}
            >
              {withdrawMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <BanIcon />
              )}
              Confirm withdrawal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={archiveOpen} onOpenChange={setArchiveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Archive announcement?</DialogTitle>
            <DialogDescription>
              Archived announcements are hidden from the default listing while
              preserving historical snapshots and notifications.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={archiveMutation.isPending}
              onClick={() => setArchiveOpen(false)}
            >
              Cancel
            </Button>
            <Button
              disabled={archiveMutation.isPending}
              onClick={() => void handleArchive()}
            >
              {archiveMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <ArchiveIcon />
              )}
              Archive
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete draft?</DialogTitle>
            <DialogDescription>
              Permanently deletes this draft announcement. Only draft
              announcements can be deleted.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={deleteMutation.isPending}
              onClick={() => setDeleteOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => void handleDelete()}
            >
              {deleteMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <Trash2Icon />
              )}
              Delete draft
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
