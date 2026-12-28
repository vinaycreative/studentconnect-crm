"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { ArrowUpRightIcon, CalendarClockIcon, CheckIcon, LoaderCircleIcon, MessageSquareTextIcon, PlayIcon, UserRoundIcon, XIcon } from "lucide-react"
import { ContextualCommunicationSheet } from "@/features/communication/components/contextual-communication-sheet"
import { COMMUNICATION_PERMISSIONS } from "@/features/communication/constants"
import type { ContextualComposerContext } from "@/features/communication/contextual.utils"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import { useProfessorAssignmentsForBatch } from "@/features/assignments"
import { useClassroomsList } from "@/features/classrooms"
import { useCreateLectureAttendanceSession, useAcademicRoster, useAcademicSessions } from "@/features/attendance/hooks/use-academic-attendance"
import { useAuthorization, useInstituteEntitlements } from "@/features/institutes"
import { getLectureErrorMessage } from "../errors"
import { useLectureDetails } from "../hooks/use-lectures"
import { useLectureMutations } from "../hooks/use-lecture-mutations"
import { formatClock, formatLectureDate, instituteDateTimeToIso, localDate, localDateTime } from "../date-utils"
import type { LectureCalendarEntry } from "./lecture-calendar"
import { LectureStatusBadge } from "./lecture-status-badge"

type Props = { open: boolean; onOpenChange: (open: boolean) => void; entry: LectureCalendarEntry | null; timezone: string; canManage: boolean; canReadAssignments: boolean; canReadAttendance: boolean; canManageAttendance: boolean; canUseScanner: boolean }
type Action = "reschedule" | "substitute" | "cancel" | null

function Info({ label, children }: { label: string; children: React.ReactNode }) { return <div className="min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 truncate text-sm font-medium">{children}</dd></div> }

export function LectureDetailsSheet({ open, onOpenChange, entry, timezone, canManage, canReadAssignments, canReadAttendance, canManageAttendance, canUseScanner }: Props) {
  const router = useRouter()
  const lectureId = entry?.lecture.id ?? null
  const detail = useLectureDetails(lectureId, open)
  const lecture = detail.data ?? entry?.lecture ?? null
  const { canAccess, isReady } = useAuthorization()
  const { businessOperationsEnabled } = useInstituteEntitlements()
  const mutations = useLectureMutations()
  const canPrepareAttendance = isReady && canManageAttendance && canAccess({ anyPermissions: ["academic.attendance.manage"] })
  const canSendLectureUpdate = isReady && businessOperationsEnabled && Boolean(lecture) && lecture?.status !== "cancelled" && canAccess({ anyPermissions: [COMMUNICATION_PERMISSIONS.requestsSend] }) && canAccess({ anyPermissions: ["academic.lectures.read", "academic.lectures.manage"] })
  const [commContext, setCommContext] = useState<ContextualComposerContext | null>(null)
  const [action, setAction] = useState<Action>(null)
  const [actionError, setActionError] = useState("")
  const [startsAt, setStartsAt] = useState("")
  const [endsAt, setEndsAt] = useState("")
  const [roomId, setRoomId] = useState("none")
  const [replacementId, setReplacementId] = useState("")
  const [reason, setReason] = useState("")
  const sessionList = useAcademicSessions({ type: "lecture", from: lecture ? localDate(lecture.starts_at, timezone) : undefined, to: lecture ? localDate(lecture.starts_at, timezone) : undefined, batchId: lecture?.batch_id, limit: 100, offset: 0 }, open && Boolean(lecture && canReadAttendance))
  const attendanceSession = sessionList.data?.data.sessions.find((row) => row.session.lecture_id === lecture?.id)?.session ?? null
  const roster = useAcademicRoster(attendanceSession?.id ?? null, Boolean(attendanceSession && canReadAttendance))
  const createAttendance = useCreateLectureAttendanceSession()
  const effectiveDate = action === "reschedule" && startsAt ? startsAt.slice(0, 10) : lecture ? localDate(lecture.starts_at, timezone) : undefined
  const assignments = useProfessorAssignmentsForBatch(lecture?.batch_id, { status: "active", effective_on: effectiveDate, limit: 100, offset: 0 }, { enabled: open && canReadAssignments && Boolean(lecture?.batch_id) })
  const rooms = useClassroomsList({ branch_id: entry?.branchId ?? undefined, status: "active", limit: 100, offset: 0 }, { enabled: open && action === "reschedule" && Boolean(entry?.branchId) })
  const teachers = useMemo(() => [...new Map((assignments.data?.data.assignments ?? []).filter((item) => item.subject_id === null || item.subject_id === lecture?.subject_id).map((item) => [item.professor_id, item])).values()], [assignments.data, lecture?.subject_id])
  const counts = useMemo(() => (roster.data ?? []).reduce((value, row) => { value.eligible += 1; const status = row.attendance?.status; if (status === "present" || status === "late") value.present += status === "present" ? 1 : 0; if (status === "late") value.late += 1; else if (status === "absent") value.absent += 1; else if (status === "excused") value.excused += 1; else if (!status) value.unrecorded += 1; return value }, { eligible: 0, present: 0, absent: 0, late: 0, excused: 0, unrecorded: 0 }), [roster.data])
  const canRunLifecycle = canManage && lecture?.status !== "cancelled" && lecture?.status !== "completed"
  const makeAction = (next: Action) => {
    setActionError(""); setReason(""); setReplacementId("");
    if (lecture && next === "reschedule") { setStartsAt(localDateTime(lecture.starts_at, timezone)); setEndsAt(localDateTime(lecture.ends_at, timezone)); setRoomId(lecture.classroom_id ?? "none") }
    setAction(next)
  }

  const submitAction = async () => {
    if (!lecture) return
    setActionError("")
    try {
      if (action === "reschedule") {
        await mutations.reschedule.mutateAsync({ id: lecture.id, value: { starts_at: instituteDateTimeToIso(startsAt, timezone), ends_at: instituteDateTimeToIso(endsAt, timezone), classroom_id: roomId === "none" ? null : roomId } })
        toast.success("Lecture rescheduled")
      } else if (action === "substitute") {
        await mutations.substitute.mutateAsync({ id: lecture.id, professor_id: replacementId, reason: reason.trim() })
        toast.success("Teacher substituted")
      } else if (action === "cancel") {
        await mutations.cancel.mutateAsync({ id: lecture.id, reason: reason.trim() })
        toast.success("Lecture cancelled")
      }
      setAction(null)
    } catch (error) { setActionError(getLectureErrorMessage(error)) }
  }

  const runLifecycle = async (kind: "start" | "complete") => {
    if (!lecture) return
    try { await (kind === "start" ? mutations.start.mutateAsync(lecture.id) : mutations.complete.mutateAsync(lecture.id)); toast.success(kind === "start" ? "Lecture started" : "Lecture completed") }
    catch (error) { toast.error(getLectureErrorMessage(error)) }
  }

  const prepareAttendance = async () => {
    if (!lecture) return
    try { const session = await createAttendance.mutateAsync(lecture.id); toast.success("Lecture attendance is ready"); router.push(`/attendance/lectures/${session.id}`) }
    catch (error) { toast.error(getLectureErrorMessage(error, "Couldn’t prepare lecture attendance.")) }
  }

  return <Sheet open={open} onOpenChange={onOpenChange}>
    <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">
      <SheetHeader className="border-b pb-4"><div className="flex items-center gap-2"><SheetTitle>{lecture?.title || entry?.subjectName || "Lecture details"}</SheetTitle>{lecture ? <LectureStatusBadge status={lecture.status}/> : null}</div><SheetDescription>{entry ? `${entry.courseName} · ${entry.batchName}` : "Lecture occurrence details and actions."}</SheetDescription></SheetHeader>
      {detail.isPending && !entry ? <div className="space-y-3 p-4"><div className="h-6 animate-pulse rounded bg-muted"/><div className="h-24 animate-pulse rounded bg-muted"/></div> : detail.isError && !entry ? <Alert variant="destructive" className="m-4"><AlertTitle>Lecture could not be loaded</AlertTitle><AlertDescription>{getLectureErrorMessage(detail.error)}</AlertDescription></Alert> : lecture ? <div className="space-y-5 overflow-y-auto px-4 py-4">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-4 rounded-lg border p-4">
          <Info label="Date">{formatLectureDate(lecture.starts_at, timezone, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</Info>
          <Info label="Scheduled time">{formatClock(lecture.starts_at, timezone)} – {formatClock(lecture.ends_at, timezone)}</Info>
          <Info label="Branch">{entry?.branchName ?? "—"}</Info><Info label="Course">{entry?.courseName ?? "—"}</Info>
          <Info label="Batch">{entry?.batchName ?? "—"}</Info><Info label="Subject">{entry?.subjectName ?? "No subject"}</Info>
          <Info label="Teacher">{entry?.teacherName ?? lecture.professor_id}</Info><Info label="Room">{entry?.roomName ?? "No room assigned"}</Info>
          <Info label="Source">{lecture.timetable_id ? <Link className="inline-flex items-center gap-1 text-primary underline" href="/timetables">Recurring timetable<ArrowUpRightIcon className="size-3"/></Link> : "Individual lecture"}</Info>
          {lecture.original_starts_at ? <Info label="Original scheduled start">{formatLectureDate(lecture.original_starts_at, timezone, { dateStyle: "medium", timeStyle: "short" })}</Info> : null}
          {lecture.cancellation_reason ? <Info label="Cancellation reason">{lecture.cancellation_reason}</Info> : null}
        </dl>
        {lecture.topic ? <section className="space-y-1"><h3 className="text-sm font-medium">Topic</h3><p className="text-sm text-muted-foreground">{lecture.topic}</p></section> : null}
        {lecture.notes ? <section className="space-y-1"><h3 className="text-sm font-medium">Notes</h3><p className="whitespace-pre-wrap text-sm text-muted-foreground">{lecture.notes}</p></section> : null}
        {detail.isError ? <Alert variant="destructive"><AlertDescription>Showing the lecture data from the current calendar view because the latest details request failed.</AlertDescription></Alert> : null}

        {canReadAttendance ? <section className="space-y-3 rounded-lg border p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-sm font-semibold">Attendance</h3><p className="mt-1 text-xs text-muted-foreground">Unrecorded students remain unrecorded.</p></div>{attendanceSession?.id ? <Badge variant="outline">{attendanceSession.status.replaceAll("_", " ")}</Badge> : null}</div>
          {lecture.status === "cancelled" ? <p className="text-sm text-muted-foreground">Cancelled lectures cannot receive attendance.</p> : attendanceSession ? roster.isPending ? <p className="text-sm text-muted-foreground">Loading eligible roster…</p> : roster.isError ? <p className="text-sm text-destructive">Attendance roster could not be loaded.</p> : <><div className="grid grid-cols-2 gap-2 sm:grid-cols-5">{([ ["Eligible", counts.eligible], ["Present", counts.present], ["Absent", counts.absent], ["Late", counts.late], ["Unrecorded", counts.unrecorded] ] as const).map(([label, number]) => <div key={label} className="rounded-md bg-muted/50 p-2"><p className="text-[10px] text-muted-foreground">{label}</p><p className="mt-1 text-lg font-semibold tabular-nums">{number}</p></div>)}</div><div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" render={<Link href={`/attendance/lectures/${attendanceSession.id}`}/>}>Open attendance roster</Button>{canUseScanner && entry?.branchId ? <Button size="sm" variant="outline" render={<Link href={`/attendance?lecture_id=${lecture.id}&branch_id=${entry.branchId}`}/>}>Open reception scanner</Button> : null}</div></> : sessionList.isPending ? <p className="text-sm text-muted-foreground">Checking for an attendance session…</p> : sessionList.isError ? <p className="text-sm text-destructive">Attendance session could not be checked.</p> : canPrepareAttendance ? <Button size="sm" variant="outline" onClick={() => void prepareAttendance()} disabled={createAttendance.isPending}>{createAttendance.isPending ? <LoaderCircleIcon className="animate-spin"/> : <CalendarClockIcon/>}Prepare attendance</Button> : <p className="text-sm text-muted-foreground">No attendance session has been prepared.</p>}
        </section> : null}

        {canManage || canSendLectureUpdate ? <section className="space-y-2 border-t pt-4"><h3 className="text-sm font-semibold">Lecture actions</h3><div className="flex flex-wrap gap-2">
          {canSendLectureUpdate ? <Button size="sm" variant="outline" onClick={() => setCommContext({ sourceReference: { resource_type: "lecture", resource_id: lecture.id }, resourceTitle: lecture.title || entry?.subjectName || "Lecture", resourceSubtitle: `${entry?.batchName ?? "Batch"} · ${formatClock(lecture.starts_at, timezone)}`, details: [{ label: "Date", value: formatLectureDate(lecture.starts_at, timezone, { dateStyle: "medium" }) }, { label: "Time", value: `${formatClock(lecture.starts_at, timezone)} – ${formatClock(lecture.ends_at, timezone)}` }] })}><MessageSquareTextIcon/>Send schedule update</Button> : null}
          {canManage && lecture.status === "scheduled" ? <><Button size="sm" onClick={() => void runLifecycle("start")} disabled={mutations.start.isPending}><PlayIcon/>Start lecture</Button><Button size="sm" variant="outline" onClick={() => makeAction("reschedule")}><CalendarClockIcon/>Reschedule</Button><Button size="sm" variant="outline" onClick={() => makeAction("substitute")} disabled={!canReadAssignments}><UserRoundIcon/>Substitute teacher</Button><Button size="sm" variant="destructive" onClick={() => makeAction("cancel")}><XIcon/>Cancel lecture</Button></> : canManage && lecture.status === "in_progress" ? <Button size="sm" onClick={() => void runLifecycle("complete")} disabled={mutations.complete.isPending}><CheckIcon/>Complete lecture</Button> : null}
        </div>{canManage && !canRunLifecycle && lecture.status !== "completed" && lecture.status !== "cancelled" ? <p className="text-xs text-muted-foreground">Actions are unavailable for this lecture status.</p> : null}</section> : null}
      </div> : null}
    </SheetContent>

    <Dialog open={action !== null} onOpenChange={(value) => { if (!value) setAction(null) }}><DialogContent><DialogHeader><DialogTitle>{action === "reschedule" ? "Reschedule lecture" : action === "substitute" ? "Substitute teacher" : "Cancel lecture"}</DialogTitle><DialogDescription>{action === "reschedule" ? `Current schedule: ${lecture ? formatLectureDate(lecture.starts_at, timezone, { dateStyle: "medium", timeStyle: "short" }) : "—"} – ${lecture ? formatClock(lecture.ends_at, timezone) : "—"}. Attendance marks prevent rescheduling.` : action === "substitute" ? `Current teacher: ${entry?.teacherName ?? "Assigned teacher"}. Only this lecture will change.` : "Cancellation preserves existing attendance history and cannot be undone."}</DialogDescription></DialogHeader>
      {action === "reschedule" ? <div className="grid gap-3 sm:grid-cols-2"><div className="space-y-1.5"><Label htmlFor="lecture-reschedule-start">New start</Label><Input id="lecture-reschedule-start" type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)}/></div><div className="space-y-1.5"><Label htmlFor="lecture-reschedule-end">New end</Label><Input id="lecture-reschedule-end" type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)}/></div><div className="space-y-1.5 sm:col-span-2"><Label>Room</Label><Select value={roomId} onValueChange={(value) => value && setRoomId(value)}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="none">No room</SelectItem>{(rooms.data?.data.classrooms ?? []).filter((room) => room.status === "active").map((room) => <SelectItem key={room.id} value={room.id}>{room.name} · {room.code}</SelectItem>)}</SelectContent></Select></div></div> : null}
      {action === "substitute" ? <><Select value={replacementId} onValueChange={(value) => setReplacementId(value ?? "")}><SelectTrigger aria-label="Replacement teacher"><SelectValue placeholder="Select replacement teacher"/></SelectTrigger><SelectContent>{teachers.filter((item) => item.professor_id !== lecture?.professor_id).map((item) => <SelectItem key={item.professor_id} value={item.professor_id}>{item.professor ? `${item.professor.first_name} ${item.professor.last_name ?? ""}`.trim() : "Assigned teacher"}</SelectItem>)}</SelectContent></Select><Textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={1000} placeholder="Substitution reason (required)"/></> : null}
      {action === "cancel" ? <Textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={1000} placeholder="Cancellation reason (required)"/> : null}
      {actionError ? <Alert variant="destructive"><AlertDescription>{actionError}</AlertDescription></Alert> : null}
      <DialogFooter><Button variant="outline" onClick={() => setAction(null)}>Keep lecture</Button><Button variant={action === "cancel" ? "destructive" : "default"} onClick={() => void submitAction()} disabled={(action === "reschedule" && (!startsAt || !endsAt)) || (action === "substitute" && (!replacementId || !reason.trim())) || (action === "cancel" && !reason.trim()) || mutations.reschedule.isPending || mutations.substitute.isPending || mutations.cancel.isPending}>{mutations.reschedule.isPending || mutations.substitute.isPending || mutations.cancel.isPending ? <LoaderCircleIcon className="animate-spin"/> : null}{action === "reschedule" ? "Save new time" : action === "substitute" ? "Confirm substitution" : "Cancel lecture"}</Button></DialogFooter>
    </DialogContent></Dialog>
    <ContextualCommunicationSheet open={Boolean(commContext)} onOpenChange={(next) => { if (!next) setCommContext(null) }} context={commContext} />
  </Sheet>
}
