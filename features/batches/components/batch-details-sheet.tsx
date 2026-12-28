"use client"

import { useState } from "react"
import Link from "next/link"
import {
  ArchiveIcon,
  BanIcon,
  BookOpenIcon,
  BookOpenCheckIcon,
  CalendarRangeIcon,
  CheckCircle2Icon,
  CircleAlertIcon,
  MapPinIcon,
  MessageSquareTextIcon,
  PencilIcon,
  PlayIcon,
  RefreshCwIcon,
  UsersIcon,
} from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { COMMUNICATION_PERMISSIONS } from "@/features/communication/constants"
import { ContextualCommunicationSheet } from "@/features/communication/components/contextual-communication-sheet"
import type { ContextualComposerContext } from "@/features/communication/contextual.utils"
import { useAuthorization, useInstituteEntitlements } from "@/features/institutes"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { BatchAssignedProfessorsSection } from "@/features/assignments"
import { BatchParticipantsSection } from "./batch-participants-section"

import { getBatchErrorMessage } from "../errors"
import { useBatchDetails } from "../hooks/use-batch-details"
import type { BatchCapabilities } from "../permissions"
import type { AcademicBatch, BatchLifecycleAction } from "../types"
import {
  BatchCodeBadge,
  BatchStatusBadge,
  formatBatchDate,
  formatBatchDateRange,
  formatBatchTimestamp,
} from "./batch-status-badge"

type BatchDetailsSheetProps = {
  batchId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  capabilities: BatchCapabilities
  onEdit: (batch: AcademicBatch) => void
  onLifecycleAction: (
    batch: AcademicBatch,
    action: BatchLifecycleAction
  ) => void
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="break-words text-sm text-foreground">{value}</p>
    </div>
  )
}

export function BatchDetailsSheet({
  batchId,
  open,
  onOpenChange,
  capabilities,
  onEdit,
  onLifecycleAction,
}: BatchDetailsSheetProps) {
  const detailQuery = useBatchDetails(batchId, {
    enabled: open && Boolean(batchId),
  })

  const { isReady, canAccess } = useAuthorization()
  const { businessOperationsEnabled } = useInstituteEntitlements()
  const canSendCommunication =
    isReady &&
    businessOperationsEnabled &&
    canAccess({ anyPermissions: [COMMUNICATION_PERMISSIONS.requestsSend] })

  const [commContext, setCommContext] = useState<ContextualComposerContext | null>(null)
  const batch = detailQuery.data
  const canMessageBatch =
    canSendCommunication &&
    Boolean(batch) &&
    (batch?.status === "active" || batch?.status === "upcoming")

  const canEdit = batch ? capabilities.canEditBatch(batch) : false
  const canActivate = batch ? capabilities.canActivateBatch(batch) : false
  const canComplete = batch ? capabilities.canCompleteBatch(batch) : false
  const canCancel = batch ? capabilities.canCancelBatch(batch) : false
  const canArchive = batch ? capabilities.canArchiveBatch(batch) : false
  const rowBlockedReason =
    batch && capabilities.canManage
      ? capabilities.getRowBlockedReason(batch)
      : null

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-xl">
        <SheetHeader className="border-b pb-4">
          {detailQuery.isPending ? (
            <div className="space-y-2 pr-8">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-40" />
            </div>
          ) : batch ? (
            <div className="space-y-2 pr-8">
              <div className="flex flex-wrap items-center gap-2">
                <SheetTitle>{batch.name}</SheetTitle>
                <BatchCodeBadge code={batch.code} />
                <BatchStatusBadge status={batch.status} />
              </div>
              <SheetDescription className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="gap-1">
                  <MapPinIcon className="size-3" />
                  {batch.branch.name} ({batch.branch.code})
                </Badge>
                <Badge variant="outline" className="gap-1">
                  <BookOpenIcon className="size-3" />
                  {batch.course.name} ({batch.course.code})
                </Badge>
              </SheetDescription>
              {canMessageBatch && batch ? (
                <div className="pt-1">
                  <Button
                    size="sm"
                    onClick={() =>
                      setCommContext({
                        sourceReference: {
                          resource_type: "batch",
                          resource_id: batch.id,
                        },
                        resourceTitle: batch.name,
                        resourceSubtitle: `${batch.course.name} · ${batch.branch.name}`,
                        details: [
                          { label: "Course", value: batch.course.name },
                          { label: "Branch", value: batch.branch.name },
                        ],
                      })
                    }
                  >
                    <MessageSquareTextIcon className="size-4" />
                    Message students
                  </Button>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="pr-8">
              <SheetTitle>Batch details</SheetTitle>
              <SheetDescription>
                Inspect linked branch, course, optional academic session,
                capacity, schedule dates, and lifecycle status.
              </SheetDescription>
            </div>
          )}
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-3">
          {detailQuery.isPending ? (
            <div className="space-y-4">
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-36 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : detailQuery.isError ? (
            <div className="space-y-3">
              <Alert
                variant="destructive"
                className="border-destructive/30 bg-destructive/5"
              >
                <CircleAlertIcon />
                <AlertDescription>
                  {getBatchErrorMessage(
                    detailQuery.error,
                    "Unable to load batch details."
                  )}
                </AlertDescription>
              </Alert>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void detailQuery.refetch()}
              >
                <RefreshCwIcon />
                Retry
              </Button>
            </div>
          ) : batch ? (
            <>
              {rowBlockedReason && batch.status !== "archived" ? (
                <Alert>
                  <CircleAlertIcon />
                  <AlertDescription>{rowBlockedReason}</AlertDescription>
                </Alert>
              ) : null}

              <div className="space-y-3">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  <UsersIcon className="size-3.5" />
                  Batch overview
                </h3>
                <div className="grid gap-4 rounded-lg border bg-muted/20 p-3.5 sm:grid-cols-2">
                  <DetailRow label="Batch name" value={batch.name} />
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Generated code
                    </p>
                    <div>
                      <BatchCodeBadge code={batch.code} />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Status
                    </p>
                    <div>
                      <BatchStatusBadge status={batch.status} />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Seat capacity
                    </p>
                    <p className="text-sm text-foreground tabular-nums">
                      {batch.capacity !== null
                        ? `${batch.capacity.toLocaleString()} seats`
                        : "Not specified (unlimited)"}
                    </p>
                  </div>
                  <DetailRow
                    label="Start date"
                    value={
                      batch.start_date
                        ? formatBatchDate(batch.start_date)
                        : "Not specified"
                    }
                  />
                  <DetailRow
                    label="End date"
                    value={
                      batch.end_date
                        ? formatBatchDate(batch.end_date)
                        : "Not specified"
                    }
                  />
                  <div className="space-y-1 sm:col-span-2">
                    <p className="text-xs font-medium text-muted-foreground">
                      Description
                    </p>
                    <p className="whitespace-pre-wrap break-words text-sm text-foreground">
                      {batch.description ?? "No description provided."}
                    </p>
                  </div>
                </div>
              </div>

              <Separator />

              <BatchAssignedProfessorsSection batchId={batch.id} />

              <Separator />

              <BatchParticipantsSection batchId={batch.id} />

              <Separator />

              <div className="space-y-3">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  <BookOpenIcon className="size-3.5" />
                  Branch &amp; course (immutable)
                </h3>
                <div className="grid gap-3 rounded-lg border bg-muted/20 p-3.5 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-muted-foreground">
                      Branch
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-medium text-foreground">
                        {batch.branch.name}
                      </span>
                      <BatchCodeBadge code={batch.branch.code} />
                      <BatchStatusBadge status={batch.branch.status} />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-muted-foreground">
                      Course
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-medium text-foreground">
                        {batch.course.name}
                      </span>
                      <BatchCodeBadge code={batch.course.code} />
                      <BatchStatusBadge status={batch.course.status} />
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  <CalendarRangeIcon className="size-3.5" />
                  Academic session
                </h3>
                <div className="rounded-lg border bg-muted/20 p-3.5">
                  {batch.session ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-foreground">
                            {batch.session.name}
                          </span>
                          <BatchStatusBadge status={batch.session.status} />
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {formatBatchDateRange(
                            batch.session.start_date,
                            batch.session.end_date
                          )}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No academic session linked to this batch.
                    </p>
                  )}
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Record metadata
                </h3>
                <div className="grid gap-4 rounded-lg border bg-muted/20 p-3.5 sm:grid-cols-2">
                  <DetailRow
                    label="Created at"
                    value={formatBatchTimestamp(batch.created_at)}
                  />
                  <DetailRow
                    label="Last updated"
                    value={formatBatchTimestamp(batch.updated_at)}
                  />
                  <div className="space-y-1 sm:col-span-2">
                    <p className="text-xs font-medium text-muted-foreground">
                      Batch ID
                    </p>
                    <p className="break-all font-mono text-xs text-muted-foreground">
                      {batch.id}
                    </p>
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </div>

        {batch ? (
          <SheetFooter className="border-t pt-4">
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <Link href={`/materials?batch_id=${batch.id}`} className="inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-[0.8rem] font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <BookOpenCheckIcon className="size-3.5" />
                Batch materials
              </Link>
              <div className="flex flex-wrap items-center justify-end gap-2">
              {canEdit ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onOpenChange(false)
                    onEdit(batch)
                  }}
                >
                  <PencilIcon />
                  Edit
                </Button>
              ) : null}
              {canActivate ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onLifecycleAction(batch, "activate")}
                >
                  <PlayIcon />
                  Activate
                </Button>
              ) : null}
              {canComplete ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onLifecycleAction(batch, "complete")}
                >
                  <CheckCircle2Icon />
                  Complete
                </Button>
              ) : null}
              {canCancel ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onLifecycleAction(batch, "cancel")}
                >
                  <BanIcon />
                  Cancel
                </Button>
              ) : null}
              {canArchive ? (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => onLifecycleAction(batch, "archive")}
                >
                  <ArchiveIcon />
                  Archive
                </Button>
              ) : null}
              <Button
                variant="outline"
                size="sm"
                onClick={() => onOpenChange(false)}
              >
                Close
              </Button>
              </div>
            </div>
          </SheetFooter>
        ) : null}
      </SheetContent>
      <ContextualCommunicationSheet
        open={Boolean(commContext)}
        onOpenChange={(next) => {
          if (!next) setCommContext(null)
        }}
        context={commContext}
      />
    </Sheet>
  )
}
