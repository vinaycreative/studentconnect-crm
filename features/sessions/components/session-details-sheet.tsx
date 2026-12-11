"use client"

import {
  ArchiveIcon,
  CalendarRangeIcon,
  CheckCircle2Icon,
  CircleAlertIcon,
  PencilIcon,
  PlayIcon,
  RefreshCwIcon,
} from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"

import { getAcademicSessionErrorMessage } from "../errors"
import { useAcademicSessionDetails } from "../hooks/use-academic-session-details"
import type { AcademicSessionCapabilities } from "../permissions"
import type {
  AcademicSession,
  AcademicSessionLifecycleAction,
} from "../types"
import {
  AcademicSessionStatusBadge,
  formatAcademicSessionDate,
  formatAcademicSessionTimestamp,
} from "./session-status-badge"

type AcademicSessionDetailsSheetProps = {
  sessionId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  capabilities: AcademicSessionCapabilities
  onEdit: (session: AcademicSession) => void
  onLifecycleAction: (
    session: AcademicSession,
    action: AcademicSessionLifecycleAction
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

export function AcademicSessionDetailsSheet({
  sessionId,
  open,
  onOpenChange,
  capabilities,
  onEdit,
  onLifecycleAction,
}: AcademicSessionDetailsSheetProps) {
  const detailQuery = useAcademicSessionDetails(sessionId, {
    enabled: open && Boolean(sessionId),
  })

  const session = detailQuery.data

  const canEdit = session ? capabilities.canEditSession(session) : false
  const canActivate = session
    ? capabilities.canActivateSession(session)
    : false
  const canComplete = session
    ? capabilities.canCompleteSession(session)
    : false
  const canArchive = session ? capabilities.canArchiveSession(session) : false

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg">
        <SheetHeader className="border-b pb-4">
          {detailQuery.isPending ? (
            <div className="space-y-2 pr-8">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-32" />
            </div>
          ) : session ? (
            <div className="space-y-2 pr-8">
              <div className="flex flex-wrap items-center gap-2">
                <SheetTitle>{session.name}</SheetTitle>
                <AcademicSessionStatusBadge status={session.status} />
                <Badge variant="outline">Institute-wide</Badge>
              </div>
              <SheetDescription className="tabular-nums">
                {formatAcademicSessionDate(session.start_date)} –{" "}
                {formatAcademicSessionDate(session.end_date)}
              </SheetDescription>
            </div>
          ) : (
            <div className="pr-8">
              <SheetTitle>Academic session details</SheetTitle>
              <SheetDescription>
                Inspect session dates, lifecycle state, and institute metadata.
              </SheetDescription>
            </div>
          )}
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-3">
          {detailQuery.isPending ? (
            <div className="space-y-4">
              <Skeleton className="h-24 w-full" />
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
                  {getAcademicSessionErrorMessage(
                    detailQuery.error,
                    "Unable to load academic session details."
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
          ) : session ? (
            <>
              <div className="space-y-3">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  <CalendarRangeIcon className="size-3.5" />
                  Schedule &amp; lifecycle
                </h3>
                <div className="grid gap-4 rounded-lg border bg-muted/20 p-3.5 sm:grid-cols-2">
                  <DetailRow label="Session name" value={session.name} />
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Backend status
                    </p>
                    <div>
                      <AcademicSessionStatusBadge status={session.status} />
                    </div>
                  </div>
                  <DetailRow
                    label="Start date"
                    value={`${formatAcademicSessionDate(session.start_date)} (${session.start_date})`}
                  />
                  <DetailRow
                    label="End date"
                    value={`${formatAcademicSessionDate(session.end_date)} (${session.end_date})`}
                  />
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
                    value={formatAcademicSessionTimestamp(session.created_at)}
                  />
                  <DetailRow
                    label="Last updated"
                    value={formatAcademicSessionTimestamp(session.updated_at)}
                  />
                  <div className="space-y-1 sm:col-span-2">
                    <p className="text-xs font-medium text-muted-foreground">
                      Session ID
                    </p>
                    <p className="break-all font-mono text-xs text-muted-foreground">
                      {session.id}
                    </p>
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </div>

        {session ? (
          <SheetFooter className="border-t pt-4">
            <div className="flex w-full flex-wrap items-center justify-end gap-2">
              {canEdit ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onOpenChange(false)
                    onEdit(session)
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
                  onClick={() => onLifecycleAction(session, "activate")}
                >
                  <PlayIcon />
                  Activate
                </Button>
              ) : null}
              {canComplete ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onLifecycleAction(session, "complete")}
                >
                  <CheckCircle2Icon />
                  Complete
                </Button>
              ) : null}
              {canArchive ? (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => onLifecycleAction(session, "archive")}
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
          </SheetFooter>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
