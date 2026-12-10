"use client"

import {
  ArchiveIcon,
  ArmchairIcon,
  CircleAlertIcon,
  DoorOpenIcon,
  MapPinIcon,
  PencilIcon,
  PowerIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  WrenchIcon,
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
import { cn } from "@/lib/utils"

import { getClassroomErrorMessage } from "../errors"
import { useClassroomDetails } from "../hooks/use-classroom-details"
import type { ClassroomCapabilities } from "../permissions"
import { CLASSROOM_BOOLEAN_AMENITY_KEYS } from "../schema"
import type { ClassroomLifecycleAction, InstituteClassroom } from "../types"
import {
  CLASSROOM_BOOLEAN_AMENITY_META,
  ClassroomCodeBadge,
  ClassroomStatusBadge,
  formatClassroomTimestamp,
  formatSeatingType,
} from "./classroom-status-badge"

type ClassroomDetailsSheetProps = {
  classroomId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  capabilities: ClassroomCapabilities
  onEdit: (classroom: InstituteClassroom) => void
  onLifecycleAction: (
    classroom: InstituteClassroom,
    action: ClassroomLifecycleAction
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

export function ClassroomDetailsSheet({
  classroomId,
  open,
  onOpenChange,
  capabilities,
  onEdit,
  onLifecycleAction,
}: ClassroomDetailsSheetProps) {
  const detailQuery = useClassroomDetails(classroomId, {
    enabled: open && Boolean(classroomId),
  })

  const classroom = detailQuery.data

  const canEdit = classroom ? capabilities.canEditClassroom(classroom) : false
  const canDeactivate = classroom
    ? capabilities.canDeactivateClassroom(classroom)
    : false
  const canReactivate = classroom
    ? capabilities.canReactivateClassroom(classroom)
    : false
  const canArchive = classroom
    ? capabilities.canArchiveClassroom(classroom)
    : false
  const rowBlockedReason =
    classroom && capabilities.canManage
      ? capabilities.getRowBlockedReason(classroom)
      : null

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-xl">
        <SheetHeader className="border-b pb-4">
          {detailQuery.isPending ? (
            <div className="space-y-2 pr-8">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-36" />
            </div>
          ) : classroom ? (
            <div className="space-y-2 pr-8">
              <div className="flex flex-wrap items-center gap-2">
                <SheetTitle>{classroom.name}</SheetTitle>
                <ClassroomCodeBadge code={classroom.code} />
                <ClassroomStatusBadge status={classroom.status} />
              </div>
              <SheetDescription className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="gap-1">
                  <MapPinIcon className="size-3" />
                  {classroom.branch.name} ({classroom.branch.code})
                </Badge>
                {classroom.branch.status !== "active" ? (
                  <ClassroomStatusBadge status={classroom.branch.status} />
                ) : null}
              </SheetDescription>
            </div>
          ) : (
            <div className="pr-8">
              <SheetTitle>Classroom details</SheetTitle>
              <SheetDescription>
                Inspect room capacity, branch ownership, amenities, equipment,
                and lifecycle state.
              </SheetDescription>
            </div>
          )}
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-3">
          {detailQuery.isPending ? (
            <div className="space-y-4">
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-40 w-full" />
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
                  {getClassroomErrorMessage(
                    detailQuery.error,
                    "Unable to load classroom details."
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
          ) : classroom ? (
            <>
              {rowBlockedReason && classroom.status !== "archived" ? (
                <Alert>
                  <CircleAlertIcon />
                  <AlertDescription>{rowBlockedReason}</AlertDescription>
                </Alert>
              ) : null}

              <div className="space-y-3">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  <DoorOpenIcon className="size-3.5" />
                  Overview &amp; branch ownership
                </h3>
                <div className="grid gap-4 rounded-lg border bg-muted/20 p-3.5 sm:grid-cols-2">
                  <DetailRow label="Classroom name" value={classroom.name} />
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Generated code
                    </p>
                    <div>
                      <ClassroomCodeBadge code={classroom.code} />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Branch (immutable)
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm text-foreground">
                        {classroom.branch.name} ({classroom.branch.code})
                      </span>
                      {classroom.branch.status !== "active" ? (
                        <ClassroomStatusBadge
                          status={classroom.branch.status}
                        />
                      ) : null}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Seating capacity
                    </p>
                    <p className="text-sm text-foreground tabular-nums">
                      {classroom.capacity !== null
                        ? `${classroom.capacity.toLocaleString()} seats`
                        : "Not specified"}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Status
                    </p>
                    <div>
                      <ClassroomStatusBadge status={classroom.status} />
                    </div>
                  </div>
                  <DetailRow
                    label="Seating arrangement"
                    value={formatSeatingType(classroom.amenities.seating_type)}
                  />
                  <div className="space-y-1 sm:col-span-2">
                    <p className="text-xs font-medium text-muted-foreground">
                      Description
                    </p>
                    <p className="whitespace-pre-wrap break-words text-sm text-foreground">
                      {classroom.description ?? "No description provided."}
                    </p>
                  </div>
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  <ArmchairIcon className="size-3.5" />
                  Amenities &amp; facilities
                </h3>
                <div className="grid gap-2 sm:grid-cols-2">
                  {CLASSROOM_BOOLEAN_AMENITY_KEYS.map((key) => {
                    const meta = CLASSROOM_BOOLEAN_AMENITY_META[key]
                    const Icon = meta.icon
                    const value = classroom.amenities[key]

                    return (
                      <div
                        key={key}
                        className="flex items-center justify-between gap-2 rounded-lg border bg-muted/20 px-3 py-2"
                      >
                        <div className="flex items-center gap-2 text-sm">
                          <Icon className="size-4 shrink-0 text-muted-foreground" />
                          <span>{meta.label}</span>
                        </div>
                        <Badge
                          variant={value === true ? "default" : "outline"}
                          className={cn(
                            "text-[11px]",
                            value === true &&
                              "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
                            value === false &&
                              "border-destructive/30 text-destructive",
                            value === undefined && "text-muted-foreground"
                          )}
                        >
                          {value === true
                            ? "Yes"
                            : value === false
                              ? "No"
                              : "Unset"}
                        </Badge>
                      </div>
                    )
                  })}
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  <WrenchIcon className="size-3.5" />
                  Equipment &amp; notes
                </h3>
                <div className="space-y-3 rounded-lg border bg-muted/20 p-3.5">
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-muted-foreground">
                      Equipment (
                      {classroom.amenities.equipment?.length ?? 0})
                    </p>
                    {classroom.amenities.equipment &&
                    classroom.amenities.equipment.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {classroom.amenities.equipment.map((item) => (
                          <Badge key={item} variant="secondary">
                            {item}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        No equipment listed.
                      </p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Amenity notes
                    </p>
                    <p className="whitespace-pre-wrap break-words text-sm text-foreground">
                      {classroom.amenities.notes ?? "No amenity notes."}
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
                    value={formatClassroomTimestamp(classroom.created_at)}
                  />
                  <DetailRow
                    label="Last updated"
                    value={formatClassroomTimestamp(classroom.updated_at)}
                  />
                  <div className="space-y-1 sm:col-span-2">
                    <p className="text-xs font-medium text-muted-foreground">
                      Classroom ID
                    </p>
                    <p className="break-all font-mono text-xs text-muted-foreground">
                      {classroom.id}
                    </p>
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </div>

        {classroom ? (
          <SheetFooter className="border-t pt-4">
            <div className="flex w-full flex-wrap items-center justify-end gap-2">
              {canEdit ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    onOpenChange(false)
                    onEdit(classroom)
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
                  onClick={() => onLifecycleAction(classroom, "deactivate")}
                >
                  <PowerIcon />
                  Deactivate
                </Button>
              ) : null}
              {canReactivate ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onLifecycleAction(classroom, "reactivate")}
                >
                  <RotateCcwIcon />
                  Reactivate
                </Button>
              ) : null}
              {canArchive ? (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => onLifecycleAction(classroom, "archive")}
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
