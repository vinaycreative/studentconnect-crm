"use client"

import Link from "next/link"
import {
  ArchiveIcon,
  BookOpenIcon,
  BookOpenCheckIcon,
  CircleAlertIcon,
  PencilIcon,
  PowerIcon,
  RefreshCwIcon,
  RotateCcwIcon,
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

import { getSubjectErrorMessage } from "../errors"
import { useSubjectDetails } from "../hooks/use-subject-details"
import type { SubjectCapabilities } from "../permissions"
import type { AcademicSubject, SubjectLifecycleAction } from "../types"
import {
  SubjectCodeBadge,
  SubjectStatusBadge,
  formatSubjectTimestamp,
} from "./subject-status-badge"

type SubjectDetailsSheetProps = {
  subjectId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  capabilities: SubjectCapabilities
  onEdit: (subject: AcademicSubject) => void
  onLifecycleAction: (
    subject: AcademicSubject,
    action: SubjectLifecycleAction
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

export function SubjectDetailsSheet({
  subjectId,
  open,
  onOpenChange,
  capabilities,
  onEdit,
  onLifecycleAction,
}: SubjectDetailsSheetProps) {
  const detailQuery = useSubjectDetails(subjectId, {
    enabled: open && Boolean(subjectId),
  })

  const subject = detailQuery.data

  const canEdit = subject ? capabilities.canEditSubject(subject) : false
  const canDeactivate = subject
    ? capabilities.canDeactivateSubject(subject)
    : false
  const canReactivate = subject
    ? capabilities.canReactivateSubject(subject)
    : false
  const canArchive = subject ? capabilities.canArchiveSubject(subject) : false

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg">
        <SheetHeader className="border-b pb-4">
          {detailQuery.isPending ? (
            <div className="space-y-2 pr-8">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-32" />
            </div>
          ) : subject ? (
            <div className="space-y-2 pr-8">
              <div className="flex flex-wrap items-center gap-2">
                <SheetTitle>{subject.name}</SheetTitle>
                <SubjectCodeBadge code={subject.code} />
                <SubjectStatusBadge status={subject.status} />
              </div>
              <SheetDescription className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">Institute-wide</Badge>
                <span>Reusable academic catalog subject</span>
              </SheetDescription>
            </div>
          ) : (
            <div className="pr-8">
              <SheetTitle>Subject details</SheetTitle>
              <SheetDescription>
                Inspect subject code, description, lifecycle status, and
                institute metadata.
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
                  {getSubjectErrorMessage(
                    detailQuery.error,
                    "Unable to load subject details."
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
          ) : subject ? (
            <>
              <div className="space-y-3">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  <BookOpenIcon className="size-3.5" />
                  Catalog &amp; lifecycle
                </h3>
                <div className="grid gap-4 rounded-lg border bg-muted/20 p-3.5 sm:grid-cols-2">
                  <DetailRow label="Subject name" value={subject.name} />
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Generated code
                    </p>
                    <div>
                      <SubjectCodeBadge code={subject.code} />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Backend status
                    </p>
                    <div>
                      <SubjectStatusBadge status={subject.status} />
                    </div>
                  </div>
                  <DetailRow label="Scope" value="Institute-wide" />
                  <div className="space-y-1 sm:col-span-2">
                    <p className="text-xs font-medium text-muted-foreground">
                      Description
                    </p>
                    <p className="whitespace-pre-wrap break-words text-sm text-foreground">
                      {subject.description ?? "No description provided."}
                    </p>
                  </div>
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
                    value={formatSubjectTimestamp(subject.created_at)}
                  />
                  <DetailRow
                    label="Last updated"
                    value={formatSubjectTimestamp(subject.updated_at)}
                  />
                  <div className="space-y-1 sm:col-span-2">
                    <p className="text-xs font-medium text-muted-foreground">
                      Subject ID
                    </p>
                    <p className="break-all font-mono text-xs text-muted-foreground">
                      {subject.id}
                    </p>
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </div>

        {subject ? (
          <SheetFooter className="border-t pt-4">
            <div className="flex w-full flex-wrap items-center justify-between gap-2">
              <Link href={`/materials?subject_id=${subject.id}`} className="inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-[0.8rem] font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <BookOpenCheckIcon className="size-3.5" />
                Subject materials
              </Link>
              <div className="flex flex-wrap items-center justify-end gap-2">
              {canEdit ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onOpenChange(false)
                    onEdit(subject)
                  }}
                >
                  <PencilIcon />
                  Edit
                </Button>
              ) : null}
              {canDeactivate ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onLifecycleAction(subject, "deactivate")}
                >
                  <PowerIcon />
                  Deactivate
                </Button>
              ) : null}
              {canReactivate ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onLifecycleAction(subject, "reactivate")}
                >
                  <RotateCcwIcon />
                  Reactivate
                </Button>
              ) : null}
              {canArchive ? (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => onLifecycleAction(subject, "archive")}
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
    </Sheet>
  )
}
