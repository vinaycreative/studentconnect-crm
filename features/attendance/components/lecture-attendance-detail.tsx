"use client"

import { useMemo, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { toast } from "sonner"
import { ActivityIcon, ArrowLeftIcon, LoaderCircleIcon, MessageSquareTextIcon, PencilIcon } from "lucide-react"
import { ContextualCommunicationSheet } from "@/features/communication/components/contextual-communication-sheet"
import { COMMUNICATION_PERMISSIONS } from "@/features/communication/constants"
import type { ContextualComposerContext } from "@/features/communication/contextual.utils"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { PageHeader } from "@/components/shared/page-header"
import { useInstitute, useAuthorization, useInstituteEntitlements } from "@/features/institutes"
import { useProfessorDetails } from "@/features/professors"
import { useAcademicEvents, useAcademicRoster, useAcademicSession, useAcademicSessions, useCorrectAcademicAttendance, useMarkAcademicAttendance, useReopenAcademicSession } from "../hooks/use-academic-attendance"
import type { AttendanceStatus, RosterEntry } from "../academic-api"

const formatLabel = (value: string) => value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
const studentName = (student: RosterEntry) => `${student.first_name} ${student.last_name ?? ""}`.trim()
const genderGroup = (gender?: string | null) => {
  const normalized = gender?.toLowerCase()
  return normalized === "male" ? "male" : normalized === "female" ? "female" : "other"
}
const markColor = (status?: string) => status === "present" ? "default" : status === "late" ? "secondary" : status === "absent" ? "destructive" : "outline"
const formatTime = (value: unknown, timezone?: string) => {
  if (typeof value !== "string" || !value) return "—"
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: timezone || "Asia/Kolkata" }).format(date)
}
const formatClock = (value: unknown, timezone?: string) => {
  if (typeof value !== "string" || !value) return "—"
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("en-IN", { timeStyle: "short", timeZone: timezone || "Asia/Kolkata" }).format(date)
}

export function LectureAttendanceDetail({ sessionId }: { sessionId: string }) {
  const { activeInstitute } = useInstitute()
  const { canAccess, isReady } = useAuthorization()
  const { businessOperationsEnabled } = useInstituteEntitlements()
  const [commContext, setCommContext] = useState<ContextualComposerContext | null>(null)
  const timezone = activeInstitute?.timezone
  const detail = useAcademicSession(sessionId)
  const session = detail.data
  const rowQuery = useAcademicSessions({ type: "lecture", from: session?.attendance_date, to: session?.attendance_date, batchId: session?.batch_id, limit: 100, offset: 0 }, Boolean(session))
  const row = rowQuery.data?.data.sessions.find((item) => item.session.id === sessionId) ?? null
  const roster = useAcademicRoster(sessionId, Boolean(session))
  const events = useAcademicEvents(sessionId, Boolean(session))
  const professorId = typeof row?.lecture?.professor_id === "string" ? row.lecture.professor_id : null
  const professor = useProfessorDetails(professorId, { enabled: Boolean(professorId) })
  const correctAttendance = useCorrectAcademicAttendance()
  const reopenSession = useReopenAcademicSession()
  const markAttendance = useMarkAcademicAttendance()
  const [editing, setEditing] = useState<RosterEntry | null>(null)
  const [nextStatus, setNextStatus] = useState<AttendanceStatus>("present")
  const [remarks, setRemarks] = useState("")
  const [reason, setReason] = useState("")

  const grouped = useMemo(() => {
    const groups = { male: [] as RosterEntry[], female: [] as RosterEntry[], other: [] as RosterEntry[] }
    for (const entry of roster.data ?? []) groups[genderGroup(entry.gender)].push(entry)
    return groups
  }, [roster.data])
  const counts = useMemo(() => (roster.data ?? []).reduce((total, entry) => {
    total.all += 1
    const status = entry.attendance?.status ?? "unrecorded"
    total[status] += 1
    return total
  }, { all: 0, present: 0, absent: 0, late: 0, excused: 0, unrecorded: 0 }), [roster.data])
  const canCorrect = isReady && canAccess({ anyPermissions: ["academic.attendance.correct"] })
  const canManage = isReady && canAccess({ anyPermissions: ["academic.attendance.manage"] })
  const canSendAbsenceNotice = isReady && businessOperationsEnabled && canAccess({ anyPermissions: [COMMUNICATION_PERMISSIONS.requestsSend] }) && canAccess({ anyPermissions: ["academic.attendance.read", "academic.attendance.manage"] })
  const openAbsenceNotice = (entry: RosterEntry) => {
    if (!entry.attendance || !session) return
    setCommContext({
      sourceReference: { resource_type: "attendance_absence", resource_id: entry.attendance.id },
      resourceTitle: studentName(entry),
      resourceSubtitle: `${row?.batch.name ?? "Batch"} · ${session.attendance_date}`,
      details: [{ label: "Status", value: "Absent (finalized)" }, { label: "Date", value: session.attendance_date }],
    })
  }

  const openCorrection = (entry: RosterEntry) => {
    setEditing(entry)
    setNextStatus(entry.attendance?.status ?? "present")
    setRemarks(entry.attendance?.remarks ?? "")
    setReason("")
  }

  const saveCorrection = async () => {
    if (!session || !editing || !reason.trim()) return
    try {
      if (editing.attendance) {
        await correctAttendance.mutateAsync({ sessionId, record_id: editing.attendance.id, status: nextStatus, remarks: remarks.trim() || null, reason: reason.trim() })
      } else {
        await reopenSession.mutateAsync({ sessionId, reason: reason.trim() })
        await markAttendance.mutateAsync({ sessionId, batchAssignmentId: editing.batch_assignment_id, status: nextStatus, remarks: remarks.trim() || null })
      }
      toast.success("Attendance updated")
      setEditing(null)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn’t update attendance.")
    }
  }

  if (detail.isPending) return <p className="p-10 text-center text-sm text-muted-foreground">Loading lecture attendance…</p>
  if (detail.isError) return <Alert variant="destructive"><AlertTitle>Couldn’t load lecture attendance</AlertTitle><AlertDescription>{detail.error instanceof Error ? detail.error.message : "The session could not be loaded."}</AlertDescription></Alert>
  if (!session || session.attendance_type !== "lecture") return <Alert><AlertTitle>Lecture session unavailable</AlertTitle><AlertDescription>This attendance session is not a lecture session.</AlertDescription></Alert>
  if (rowQuery.isError) return <Alert variant="destructive"><AlertTitle>Couldn’t load lecture details</AlertTitle><AlertDescription>{rowQuery.error instanceof Error ? rowQuery.error.message : "The lecture details could not be loaded."}</AlertDescription></Alert>
  if (rowQuery.isPending) return <p className="p-10 text-center text-sm text-muted-foreground">Loading lecture details…</p>
  if (!row) return <Alert><AlertTitle>Lecture details unavailable</AlertTitle><AlertDescription>This attendance session is no longer in the selected lecture list.</AlertDescription></Alert>

  const lecture = row.lecture
  const lectureTitle = String(lecture?.title ?? lecture?.topic ?? "Lecture attendance")
  const professorName = professor.data ? `${professor.data.member.first_name} ${professor.data.member.last_name ?? ""}`.trim() : professorId ? "Professor details unavailable" : "Not assigned"
  const timeRange = lecture ? `${formatClock(lecture.starts_at, timezone)} – ${formatClock(lecture.ends_at, timezone)}` : "—"

  return <main className="space-y-6">
    <div><Button variant="ghost" size="sm" render={<Link href="/attendance/lectures"/>}><ArrowLeftIcon/>Back to lecture attendance</Button></div>
    <PageHeader title={lectureTitle} description="Lecture attendance roster and session details." />

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Lecture details">
      <DetailCard label="Date" value={new Date(`${session.attendance_date}T12:00:00`).toLocaleDateString("en-IN", { dateStyle: "long" })} />
      <DetailCard label="Time" value={timeRange} />
      <DetailCard label="Professor" value={professor.isError ? "Professor details unavailable" : professor.isPending && professorId ? "Loading…" : professorName} />
      <DetailCard label="Batch · Session" value={`${row?.batch.name ?? "Batch"} · ${formatLabel(session.status)}`} />
    </section>

    <section className="grid gap-3 grid-cols-2 sm:grid-cols-3 xl:grid-cols-6" aria-label="Attendance counts">
      {([ ["Total", counts.all], ["Present", counts.present], ["Absent", counts.absent], ["Late", counts.late], ["Excused", counts.excused], ["Unrecorded", counts.unrecorded] ] as const).map(([label, value]) => <DetailCard key={label} label={label} value={String(value)} numeric />)}
    </section>

    {roster.isError ? <Alert variant="destructive"><AlertTitle>Couldn’t load the student roster</AlertTitle><AlertDescription>{roster.error instanceof Error ? roster.error.message : "The roster could not be loaded."}</AlertDescription></Alert> : roster.isPending ? <p className="p-10 text-center text-sm text-muted-foreground">Loading eligible students…</p> : <>
      {grouped.other.length > 0 ? <Alert><AlertTitle>Gender data unavailable for {grouped.other.length} student{grouped.other.length === 1 ? "" : "s"}</AlertTitle><AlertDescription>The current attendance roster API does not return student gender. These students are listed below without gender classification.</AlertDescription></Alert> : null}
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <RosterGroup title="Male students" entries={grouped.male} onCorrect={openCorrection} onNotifyAbsence={canSendAbsenceNotice ? openAbsenceNotice : undefined} canCorrect={canCorrect} canManage={canManage} status={session.status} timezone={timezone} />
        <RosterGroup title="Female students" entries={grouped.female} onCorrect={openCorrection} onNotifyAbsence={canSendAbsenceNotice ? openAbsenceNotice : undefined} canCorrect={canCorrect} canManage={canManage} status={session.status} timezone={timezone} />
        {grouped.other.length ? <div className="xl:col-span-2"><RosterGroup title="Gender not available" entries={grouped.other} onCorrect={openCorrection} onNotifyAbsence={canSendAbsenceNotice ? openAbsenceNotice : undefined} canCorrect={canCorrect} canManage={canManage} status={session.status} timezone={timezone} /></div> : null}
      </div>
    </>}

    <section className="space-y-3"><h2 className="flex items-center gap-2 font-medium"><ActivityIcon className="size-4"/>Session activity</h2>{events.isPending ? <p className="text-sm text-muted-foreground">Loading session activity…</p> : events.isError ? <p className="text-sm text-destructive">{events.error instanceof Error ? events.error.message : "Activity could not be loaded."}</p> : events.data?.length ? <div className="space-y-2">{events.data.map((event, index) => <div key={String(event.id ?? index)} className="rounded-lg border bg-card p-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><strong>{formatLabel(String(event.event_type ?? event.type ?? "Attendance event"))}</strong><span className="text-xs text-muted-foreground">{formatTime(event.created_at ?? event.occurred_at, timezone)}</span></div><p className="mt-1 text-muted-foreground">{String(event.reason ?? "No reason supplied")}</p></div>)}</div> : <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">No session activity recorded.</p>}</section>

    <Dialog open={Boolean(editing)} onOpenChange={(open) => { if (!open) setEditing(null) }}><DialogContent><DialogHeader><DialogTitle>{editing?.attendance ? "Correct attendance" : "Add missing mark"}</DialogTitle><DialogDescription>{editing ? `${studentName(editing)} · ${editing.student_code}. Enter a reason for the audit history.` : "Attendance correction"}</DialogDescription></DialogHeader><Select value={nextStatus} onValueChange={(value) => setNextStatus((value ?? "present") as AttendanceStatus)}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{["present", "absent", "late", "excused"].map((value) => <SelectItem key={value} value={value}>{formatLabel(value)}</SelectItem>)}</SelectContent></Select><Textarea placeholder="Remarks (optional)" value={remarks} onChange={(event) => setRemarks(event.target.value)} maxLength={1000}/><Textarea placeholder="Required correction reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={1000}/><DialogFooter><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button onClick={() => void saveCorrection()} disabled={!reason.trim() || correctAttendance.isPending || reopenSession.isPending || markAttendance.isPending}>{correctAttendance.isPending || reopenSession.isPending || markAttendance.isPending ? <LoaderCircleIcon className="animate-spin"/> : <PencilIcon/>}Save correction</Button></DialogFooter></DialogContent></Dialog>
    <ContextualCommunicationSheet open={Boolean(commContext)} onOpenChange={(next) => { if (!next) setCommContext(null) }} context={commContext} />
  </main>
}

function DetailCard({ label, value, numeric = false }: { label: string; value: string; numeric?: boolean }) {
  return <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground">{label}</p><p className={`mt-1 font-semibold ${numeric ? "text-2xl tabular-nums" : "text-sm"}`}>{value}</p></CardContent></Card>
}

function RosterGroup({ title, entries, onCorrect, onNotifyAbsence, canCorrect, canManage, status, timezone }: { title: string; entries: RosterEntry[]; onCorrect: (entry: RosterEntry) => void; onNotifyAbsence?: (entry: RosterEntry) => void; canCorrect: boolean; canManage: boolean; status: string; timezone?: string }) {
  return <section className="overflow-hidden rounded-xl border bg-card"><header className="flex items-center justify-between border-b px-4 py-3"><h2 className="font-medium">{title}</h2><Badge variant="outline" className="tabular-nums">{entries.length} students</Badge></header>{entries.length ? <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="bg-muted/50"><tr><th className="p-3 text-left">Student</th><th className="p-3 text-left">Attendance</th><th className="p-3 text-left">Marked at</th><th className="p-3 text-right">Actions</th></tr></thead><tbody>{entries.map((entry) => <tr key={entry.batch_assignment_id} className="border-t"><td className="p-3"><div className="flex items-center gap-2">{entry.photo_url ? <Image src={entry.photo_url} alt="" width={34} height={34} unoptimized className="size-8 rounded-full object-cover"/> : <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-xs">{studentName(entry).slice(0,1)}</span>}<span className="min-w-0"><strong className="block truncate font-medium">{studentName(entry)}</strong><small className="text-muted-foreground">{entry.student_code}{entry.roll_number ? ` · Roll ${entry.roll_number}` : ""}</small></span></div></td><td className="p-3">{entry.attendance ? <Badge variant={markColor(entry.attendance.status) as "default"}>{formatLabel(entry.attendance.status)}</Badge> : <Badge variant="outline">Unrecorded</Badge>}{entry.attendance?.remarks ? <p className="mt-1 max-w-48 truncate text-xs text-muted-foreground">{entry.attendance.remarks}</p> : null}</td><td className="whitespace-nowrap p-3 text-xs text-muted-foreground">{formatTime(entry.attendance?.marked_at, timezone)}</td><td className="p-3 text-right"><div className="flex justify-end gap-1">{onNotifyAbsence && status === "finalized" && entry.attendance?.status === "absent" ? <Button size="xs" variant="outline" onClick={() => onNotifyAbsence(entry)}><MessageSquareTextIcon/>Absence notice</Button> : null}{canCorrect && status === "finalized" && (entry.attendance || canManage) ? <Button size="xs" variant="outline" onClick={() => onCorrect(entry)}><PencilIcon/>Edit</Button> : null}</div></td></tr>)}</tbody></table></div> : <p className="px-4 py-8 text-center text-sm text-muted-foreground">No students in this group.</p>}</section>
}
