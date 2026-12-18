"use client"

import Link from "next/link"
import { ArchiveIcon, CalendarDaysIcon, CircleAlertIcon, Clock3Icon, DoorOpenIcon, PencilIcon, PlayIcon, RefreshCwIcon, UserRoundIcon } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { getTimetableErrorMessage } from "../errors"
import { formatDateOnly, formatTime, getWeekdayName } from "../date-utils"
import { useTimetableDetails, useUpcomingTimetableLectures } from "../hooks/use-timetables"
import type { AcademicTimetable, TimetableLifecycleAction } from "../types"
import type { AcademicBatch } from "@/features/batches"
import { TimetableStatusBadge } from "./timetable-status-badge"

type TimetableDetailsSheetProps = {
  timetableId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  batch: AcademicBatch | undefined
  subjectName: (id: string | null) => string
  teacherName: (id: string) => string
  classroomName: (id: string | null) => string
  instituteTimezone: string
  canEdit: (schedule: AcademicTimetable) => boolean
  canGenerate: (schedule: AcademicTimetable) => boolean
  onEdit: (schedule: AcademicTimetable) => void
  onLifecycleAction: (schedule: AcademicTimetable, action: TimetableLifecycleAction) => void
  onGenerate: (schedule: AcademicTimetable) => void
}

function DetailField({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="space-y-1"><p className="text-xs font-medium text-muted-foreground">{label}</p><div className="break-words text-sm">{children}</div></div>
}

export function TimetableDetailsSheet(props: TimetableDetailsSheetProps) {
  const { timetableId, open, onOpenChange, batch, subjectName, teacherName, classroomName, instituteTimezone, canEdit, canGenerate, onEdit, onLifecycleAction, onGenerate } = props
  const scheduleQuery = useTimetableDetails(open ? timetableId : null)
  const schedule = scheduleQuery.data
  const lecturesQuery = useUpcomingTimetableLectures(schedule?.id ?? null, schedule?.batch_id ?? null, schedule?.professor_id ?? null)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">
        <SheetHeader className="border-b pb-4">
          {scheduleQuery.isPending ? <div className="space-y-2"><Skeleton className="h-5 w-52" /><Skeleton className="h-4 w-40" /></div> : schedule ? (
            <>
              <div className="flex flex-wrap items-center gap-2"><SheetTitle>Recurring schedule</SheetTitle><TimetableStatusBadge status={schedule.status} /></div>
              <SheetDescription>{batch?.name ?? `Batch ${schedule.batch_id.slice(0, 8)}`} · {getWeekdayName(schedule.day_of_week)} · {formatTime(schedule.start_time)}–{formatTime(schedule.end_time)}</SheetDescription>
            </>
          ) : <><SheetTitle>Timetable details</SheetTitle><SheetDescription>Inspect the recurring schedule and generated lectures.</SheetDescription></>}
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
          {scheduleQuery.isPending ? <div className="space-y-3"><Skeleton className="h-32 w-full" /><Skeleton className="h-24 w-full" /></div> : scheduleQuery.isError ? (
            <Alert variant="destructive"><CircleAlertIcon /><AlertDescription>{getTimetableErrorMessage(scheduleQuery.error, "Unable to load timetable details.")}</AlertDescription><Button size="sm" variant="outline" onClick={() => void scheduleQuery.refetch()}>Retry</Button></Alert>
          ) : schedule ? (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <DetailField label="Branch">{batch?.branch.name ?? "Branch access limited"}</DetailField>
                <DetailField label="Course">{batch?.course.name ?? "Course details unavailable"}</DetailField>
                <DetailField label="Batch">{batch ? `${batch.name} · ${batch.code}` : schedule.batch_id}</DetailField>
                <DetailField label="Subject">{subjectName(schedule.subject_id)}</DetailField>
                <DetailField label="Assigned teacher"><span className="inline-flex items-center gap-1.5"><UserRoundIcon className="size-3.5 text-muted-foreground" />{teacherName(schedule.professor_id)}</span></DetailField>
                <DetailField label="Room"><span className="inline-flex items-center gap-1.5"><DoorOpenIcon className="size-3.5 text-muted-foreground" />{classroomName(schedule.classroom_id)}</span></DetailField>
                <DetailField label="Recurring day">{getWeekdayName(schedule.day_of_week)}</DetailField>
                <DetailField label="Local time"><span className="inline-flex items-center gap-1.5"><Clock3Icon className="size-3.5 text-muted-foreground" />{formatTime(schedule.start_time)}–{formatTime(schedule.end_time)}</span></DetailField>
                <DetailField label="Effective from">{formatDateOnly(schedule.effective_from, { year: "numeric" })}</DetailField>
                <DetailField label="Effective until">{schedule.effective_until ? formatDateOnly(schedule.effective_until, { year: "numeric" }) : "No end date"}</DetailField>
                <DetailField label="Created">{new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", timeZone: instituteTimezone }).format(new Date(schedule.created_at))}</DetailField>
                <DetailField label="Last updated">{new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", timeZone: instituteTimezone }).format(new Date(schedule.updated_at))}</DetailField>
              </div>

              <Separator />
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div><h3 className="text-sm font-semibold">Upcoming generated lectures</h3><p className="text-xs text-muted-foreground">Scheduled occurrences in the next 30 days. Attendance stays on each lecture.</p></div>
                  <Badge variant="outline">{lecturesQuery.data?.length ?? 0}</Badge>
                </div>
                {lecturesQuery.isPending ? <div className="space-y-2"><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /></div> : lecturesQuery.isError ? <Alert variant="destructive"><AlertDescription>{getTimetableErrorMessage(lecturesQuery.error, "Upcoming lectures could not be loaded.")}</AlertDescription></Alert> : lecturesQuery.data?.length ? (
                  <div className="space-y-2">{lecturesQuery.data.map((lecture) => <div key={lecture.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2.5"><div className="flex items-center gap-2"><CalendarDaysIcon className="size-4 text-muted-foreground" /><div><p className="text-sm font-medium">{lecture.original_local_date ? formatDateOnly(lecture.original_local_date, { weekday: "short", year: "numeric" }) : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeZone: instituteTimezone }).format(new Date(lecture.starts_at))}</p><p className="text-xs text-muted-foreground">{new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", timeZone: instituteTimezone }).format(new Date(lecture.starts_at))} – {new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", timeZone: instituteTimezone }).format(new Date(lecture.ends_at))}</p></div></div><Badge variant="outline">Scheduled</Badge></div>)}</div>
                ) : <p className="rounded-lg border border-dashed px-3 py-5 text-center text-sm text-muted-foreground">No scheduled occurrence is available in the next 30 days.</p>}
              </section>

              <Alert><CalendarDaysIcon /><AlertDescription>Changing a timetable does not rewrite attendance history. The backend may reconcile eligible future generated occurrences; completed, in-progress, cancelled, manual, rescheduled lectures and their attendance are preserved.</AlertDescription></Alert>
            </>
          ) : null}
        </div>

        {schedule ? <SheetFooter className="flex-wrap border-t px-4 py-3">
          <Button variant="outline" render={<Link href="/attendance/lectures" />}><CalendarDaysIcon />Lecture attendance</Button>
          {schedule.status === "active" ? <Button variant="outline" onClick={() => onLifecycleAction(schedule, "deactivate")} disabled={!canEdit(schedule)}>Deactivate</Button> : null}
          {schedule.status === "inactive" ? <Button variant="outline" onClick={() => onLifecycleAction(schedule, "reactivate")} disabled={!canEdit(schedule)}><PlayIcon />Reactivate</Button> : null}
          {schedule.status !== "archived" ? <Button variant="outline" onClick={() => onLifecycleAction(schedule, "archive")} disabled={!canEdit(schedule)}><ArchiveIcon />Archive</Button> : null}
          <Button variant="outline" onClick={() => onEdit(schedule)} disabled={!canEdit(schedule)}><PencilIcon />Edit</Button>
          {schedule.status === "active" ? <Button onClick={() => onGenerate(schedule)} disabled={!canGenerate(schedule)}><RefreshCwIcon />Generate lectures</Button> : null}
        </SheetFooter> : null}
      </SheetContent>
    </Sheet>
  )
}
