"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import Image from "next/image"
import { toast } from "sonner"
import { ActivityIcon, CircleAlertIcon, Clock3Icon, DownloadIcon, LoaderCircleIcon, MessageSquareTextIcon, PencilIcon, RefreshCwIcon, ShieldCheckIcon } from "lucide-react"
import { ContextualCommunicationSheet } from "@/features/communication/components/contextual-communication-sheet"
import { COMMUNICATION_PERMISSIONS } from "@/features/communication/constants"
import type { ContextualComposerContext } from "@/features/communication/contextual.utils"
import { useInstituteEntitlements } from "@/features/institutes"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import { PageHeader } from "@/components/shared/page-header"
import { SectionCard } from "@/components/shared/section-card"
import { DailyAttendanceDashboard } from "./daily-attendance-dashboard"
import { useAuthorization, useInstitute } from "@/features/institutes"
import { useBranchesList } from "@/features/branches/hooks/use-branches"
import { useBatchesList } from "@/features/batches/hooks/use-batches"
import { useSubjectsList } from "@/features/subjects/hooks/use-subjects"
import { useReceptionVisits } from "../hooks/use-reception-attendance"
import { useAcademicEvents, useAcademicRoster, useAcademicSessions, useAcademicSummary, useCorrectAcademicAttendance, useCorrectReceptionVisit, useCreateDailyAttendanceSession, useDailyAttendanceOverview, useFinalizeAcademicSession, useMarkAcademicAttendance, useReceptionVisitEvents, useReopenAcademicSession } from "../hooks/use-academic-attendance"
import type { AcademicSessionRow, AttendanceStatus, AttendanceType, RosterEntry } from "../academic-api"

type View = "daily" | "lecture" | "reception"
const today = (timezone?: string) => new Intl.DateTimeFormat("en-CA", { timeZone: timezone || "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date())
const readable = (value: string | null | undefined) => value ? value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) : "—"
const dateTime = (value: string | null | undefined, timezone?: string) => value ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", ...(timezone ? { timeZone: timezone } : {}) }).format(new Date(value)) : "—"
const toLocalInput = (value: string | null | undefined, timezone?: string) => value ? new Intl.DateTimeFormat("sv-SE", { timeZone: timezone || "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(value)).replace(" ", "T") : ""
function fromLocalInput(value: string, timezone?: string) {
  const [datePart, timePart] = value.split("T")
  const [year, month, day] = (datePart ?? "").split("-").map(Number)
  const [hour, minute] = (timePart ?? "").split(":").map(Number)
  if (![year, month, day, hour, minute].every(Number.isFinite)) throw new Error("Enter a valid institute-local date and time.")
  const zone = timezone || "Asia/Kolkata"
  const localAsUtc = Date.UTC(year, month - 1, day, hour, minute)
  const zoneName = new Intl.DateTimeFormat("en", { timeZone: zone, timeZoneName: "longOffset" }).formatToParts(new Date(localAsUtc)).find((part) => part.type === "timeZoneName")?.value ?? "GMT"
  const offset = zoneName.match(/^GMT([+-])(\d{2}):(\d{2})$/)
  const offsetMinutes = offset ? (offset[1] === "+" ? 1 : -1) * (Number(offset[2]) * 60 + Number(offset[3])) : 0
  return new Date(localAsUtc - offsetMinutes * 60_000).toISOString()
}
const name = (entry: RosterEntry) => `${entry.first_name} ${entry.last_name ?? ""}`.trim()
const statusColor = (status?: string | null) => status === "present" ? "default" : status === "late" ? "secondary" : status === "absent" ? "destructive" : "outline"

export function AttendanceWorkspace({ view }: { view: View }) {
  const router = useRouter()
  const { isReady, canAccess } = useAuthorization()
  const { activeInstitute } = useInstitute()
  const { businessOperationsEnabled } = useInstituteEntitlements()
  const timezone = activeInstitute?.timezone
  const canAcademicRead = isReady && canAccess({ anyPermissions: ["academic.attendance.read", "academic.attendance.manage", "academic.attendance.correct"] })
  const canSendAbsenceNotice = isReady && businessOperationsEnabled && canAccess({ anyPermissions: [COMMUNICATION_PERMISSIONS.requestsSend] }) && canAccess({ anyPermissions: ["academic.attendance.read", "academic.attendance.manage"] })
  const [commContext, setCommContext] = useState<ContextualComposerContext | null>(null)
  const canReceptionRead = isReady && canAccess({ anyPermissions: ["institute.attendance.read", "institute.attendance.manage", "institute.attendance.correct"] })
  const canRead = view === "reception" ? canReceptionRead : canAcademicRead
  const [from, setFrom] = useState(today(activeInstitute?.timezone))
  const [to, setTo] = useState(today(activeInstitute?.timezone))
  const [batchId, setBatchId] = useState("")
  const [subjectId, setSubjectId] = useState("")
  const [session, setSession] = useState<AcademicSessionRow | null>(null)
  const [visitId, setVisitId] = useState<string | null>(null)
  const [branchId, setBranchId] = useState("")
  const [receptionDate, setReceptionDate] = useState(today(activeInstitute?.timezone))
  const [status, setStatus] = useState("all")
  const [rosterStatus, setRosterStatus] = useState("all")
  const [offset, setOffset] = useState(0)
  const [receptionOffset, setReceptionOffset] = useState(0)
  const type: AttendanceType = view === "daily" ? "daily" : "lecture"
  const branches = useBranchesList(view === "daily" ? { include_archived: true, limit: 100, offset: 0 } : { status: "active", limit: 100, offset: 0 }, { enabled: (view === "reception" && canReceptionRead) || (view === "daily" && canAcademicRead) })
  const batches = useBatchesList({ status: "active", limit: 100, offset: 0 }, { enabled: view !== "reception" && canAcademicRead })
  const subjects = useSubjectsList({ status: "active", limit: 100, offset: 0 }, { enabled: view === "lecture" })
  const sessions = useAcademicSessions({ type, from: from || undefined, to: to || undefined, batchId: batchId || undefined, subjectId: type === "lecture" ? subjectId || undefined : undefined, status: status === "all" ? undefined : status, limit: 50, offset }, canAcademicRead && view === "lecture")
  const sessionRows = sessions.data?.data.sessions ?? []
  const total = sessions.data?.pagination.total ?? 0
  const roster = useAcademicRoster(session?.session.id ?? null, Boolean(session))
  const events = useAcademicEvents(session?.session.id ?? null, Boolean(session))
  const summaryEnabled = canAcademicRead && view === "lecture" && Boolean(batchId) !== Boolean(subjectId)
  const summary = useAcademicSummary({ type, from: from || undefined, to: to || undefined, batchId: batchId || undefined, subjectId: type === "lecture" ? subjectId || undefined : undefined }, summaryEnabled)
  const dailyOverview = useDailyAttendanceOverview(from, branchId, batchId, canAcademicRead && view === "daily")
  const visits = useReceptionVisits(receptionDate, branchId || null, canReceptionRead && view === "reception", 50, receptionOffset)
  const correctAcademic = useCorrectAcademicAttendance()
  const createDailySession = useCreateDailyAttendanceSession()
  const finalizeSession = useFinalizeAcademicSession()
  const correctVisit = useCorrectReceptionVisit()
  const reopenSession = useReopenAcademicSession()
  const markAcademic = useMarkAcademicAttendance()
  const [editMark, setEditMark] = useState<RosterEntry | null>(null)
  const [addingMissingMark, setAddingMissingMark] = useState(false)
  const [reopenedSessionIds, setReopenedSessionIds] = useState<Set<string>>(() => new Set())
  const [editStatus, setEditStatus] = useState<AttendanceStatus>("present")
  const [editRemarks, setEditRemarks] = useState("")
  const [reason, setReason] = useState("")
  const [visitCorrectionOpen, setVisitCorrectionOpen] = useState(false)
  const [visitCheckIn, setVisitCheckIn] = useState("")
  const [visitCheckOut, setVisitCheckOut] = useState("")
  const [visitReason, setVisitReason] = useState("")
  const visitEvents = useReceptionVisitEvents(visitId, Boolean(visitId))
  const filteredRoster = useMemo(() => (roster.data ?? []).filter((row) => rosterStatus === "all" || (rosterStatus === "unrecorded" ? !row.attendance : row.attendance?.status === rosterStatus)), [roster.data, rosterStatus])
  const counts = useMemo(() => (roster.data ?? []).reduce((result, row) => { const mark = row.attendance?.status; if (mark) result[mark] += 1; else result.unrecorded += 1; return result }, { present: 0, absent: 0, late: 0, excused: 0, unrecorded: 0 }), [roster.data])

  if (!isReady) return <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">Checking attendance permissions…</CardContent></Card>
  if (!canRead) return <Alert variant="destructive"><ShieldCheckIcon/><AlertTitle>Attendance access required</AlertTitle><AlertDescription>Your account does not have permission to view attendance.</AlertDescription></Alert>

  const submitMarkCorrection = async () => {
    if (!session || !editMark || (session.session.status !== "draft" && !reason.trim())) return
    try {
      if (session.session.status === "draft") {
        await markAcademic.mutateAsync({ sessionId: session.session.id, batchAssignmentId: editMark.batch_assignment_id, status: editStatus, remarks: editRemarks.trim() || null })
        toast.success("Daily attendance saved.")
      } else if (addingMissingMark) {
        if (!reopenedSessionIds.has(session.session.id)) {
          await reopenSession.mutateAsync({ sessionId: session.session.id, reason: reason.trim() })
          setReopenedSessionIds((previous) => new Set(previous).add(session.session.id))
        }
        await markAcademic.mutateAsync({ sessionId: session.session.id, batchAssignmentId: editMark.batch_assignment_id, status: editStatus, remarks: editRemarks.trim() || null })
        toast.success("Session reopened and missing attendance recorded.")
      } else if (editMark.attendance) {
        await correctAcademic.mutateAsync({ sessionId: session.session.id, record_id: editMark.attendance.id, status: editStatus, remarks: editRemarks.trim() || null, reason: reason.trim() })
        toast.success("Attendance correction recorded with an audit event.")
      }
      setEditMark(null); setReason(""); setAddingMissingMark(false)
    }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not correct attendance.") }
  }
  const startBatchAttendance = async (batch: { id: string; name: string }) => {
    try {
      const created = await createDailySession.mutateAsync({ batchId: batch.id, attendanceDate: from })
      setSession({ session: created, batch, lecture: null })
      toast.success("Daily attendance session is ready. Mark each student, then finalize it.")
    } catch (error) { toast.error(error instanceof Error ? error.message : "Couldn’t start daily attendance.") }
  }
  const submitVisitCorrection = async () => {
    if (!visitId || !visitReason.trim()) return
    try { await correctVisit.mutateAsync({ visitId, ...(visitCheckIn ? { checked_in_at: fromLocalInput(visitCheckIn, timezone) } : {}), ...(visitCheckOut ? { checked_out_at: fromLocalInput(visitCheckOut, timezone) } : {}), reason: visitReason.trim() }); toast.success("Reception visit correction saved."); setVisitCorrectionOpen(false); setVisitReason("") }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not correct the visit.") }
  }
  const exportRoster = () => {
    if (!session || !roster.data) return
    const rows = [["Student", "Student code", "Roll number", "Attendance", "Marked at", "Remarks"], ...roster.data.map((row) => [name(row), row.student_code, row.roll_number ?? "", row.attendance?.status ?? "Unrecorded", row.attendance?.marked_at ?? "", row.attendance?.remarks ?? ""])]
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\r\n")
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })); const link = document.createElement("a"); link.href = url; link.download = `${type}-attendance-${session.session.attendance_date}.csv`; link.click(); URL.revokeObjectURL(url)
  }

  return <div className="mx-auto max-w-7xl space-y-5">
    <PageHeader title={view === "daily" ? "Daily attendance" : view === "lecture" ? "Lecture attendance" : "Reception history"} description={view === "daily" ? "View attendance across batches for a date and branch scope." : view === "lecture" ? "Review lecture rosters, records, reports, and corrections." : "Review student reception visits and their correction history."} />
    {view === "reception" ? !canReceptionRead ? <Alert variant="destructive"><AlertTitle>Reception attendance access required</AlertTitle><AlertDescription>Your role does not include reception attendance read access.</AlertDescription></Alert> : <ReceptionHistory timezone={timezone} receptionDate={receptionDate} setReceptionDate={(value) => { setReceptionDate(value); setReceptionOffset(0) }} branchId={branchId} setBranchId={(value) => { setBranchId(value); setReceptionOffset(0) }} offset={receptionOffset} setOffset={setReceptionOffset} branches={branches.data?.data.branches ?? []} visits={visits} onSelect={(id) => { setVisitId(id); const found = visits.data?.data.visits.find((item) => item.visit.id === id)?.visit; if (found) { setVisitCheckIn(toLocalInput(found.checked_in_at, timezone)); setVisitCheckOut(toLocalInput(found.checked_out_at, timezone)) } }} /> : !canAcademicRead ? <Alert variant="destructive"><AlertTitle>Academic attendance access required</AlertTitle><AlertDescription>Your role does not include academic attendance read access.</AlertDescription></Alert> : <>
      {view === "daily" ? <>
        <DailyAttendanceDashboard
          date={from}
          maxDate={today(timezone)}
          onDateChange={(date) => { setFrom(date); setTo(date); setOffset(0) }}
          branchId={branchId}
          onBranchChange={(value) => { setBranchId(value); setBatchId("") }}
          batchId={batchId}
          onBatchChange={(value) => setBatchId(value)}
          branches={branches.data?.data.branches ?? []}
          batches={dailyOverview.data?.batches ?? batches.data?.data.batches ?? []}
          rows={dailyOverview.data?.rows ?? []}
          isPending={dailyOverview.isPending}
          error={dailyOverview.error instanceof Error ? dailyOverview.error : null}
          onRetry={() => void dailyOverview.refetch()}
          canManage={canAccess({ anyPermissions: ["academic.attendance.manage"] })}
          onViewRoster={(row) => { if (row.session) setSession({ session: row.session, batch: { id: row.batch.id, name: row.batch.name }, lecture: null }) }}
          onStartAttendance={(row) => void startBatchAttendance({ id: row.batch.id, name: row.batch.name })}
        />
      </> : <SectionCard title="Lecture attendance history" description="Each lecture has an independent roster. Reports include finalized sessions only.">
        <div className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5"><label className="space-y-1 text-xs text-muted-foreground">From date<Input type="date" value={from} onChange={(event) => { setFrom(event.target.value); setOffset(0) }}/></label><label className="space-y-1 text-xs text-muted-foreground">To date<Input type="date" value={to} onChange={(event) => { setTo(event.target.value); setOffset(0) }}/></label><label className="space-y-1 text-xs text-muted-foreground">Batch<Select value={batchId || "all"} onValueChange={(value) => { setBatchId(!value || value === "all" ? "" : value); setOffset(0) }}><SelectTrigger><SelectValue placeholder="All accessible batches"/></SelectTrigger><SelectContent><SelectItem value="all">All accessible batches</SelectItem>{(batches.data?.data.batches ?? []).map((batch) => <SelectItem key={batch.id} value={batch.id}>{batch.name}</SelectItem>)}</SelectContent></Select></label>{view === "lecture" ? <label className="space-y-1 text-xs text-muted-foreground">Subject<Select value={subjectId || "all"} onValueChange={(value) => { setSubjectId(!value || value === "all" ? "" : value); setOffset(0) }}><SelectTrigger><SelectValue placeholder="All subjects"/></SelectTrigger><SelectContent><SelectItem value="all">All subjects</SelectItem>{(subjects.data?.data.subjects ?? []).map((subject) => <SelectItem key={subject.id} value={subject.id}>{subject.name}</SelectItem>)}</SelectContent></Select></label> : null}<label className="space-y-1 text-xs text-muted-foreground">Session state<Select value={status} onValueChange={(value) => { setStatus(value ?? "all"); setOffset(0) }}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">All states</SelectItem>{["draft", "finalized", "cancelled"].map((value) => <SelectItem key={value} value={value}>{readable(value)}</SelectItem>)}</SelectContent></Select></label></div>
        {summary.data?.data ? <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-5">{Object.entries(summary.data.data as Record<string, unknown>).filter(([key]) => ["sessions", "present", "absent", "late", "attendance_percentage"].includes(key)).map(([key, value]) => <div key={key} className="rounded-lg border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">{key === "attendance_percentage" ? "Attendance" : readable(key)}</p><p className="mt-1 text-lg font-semibold tabular-nums">{key === "attendance_percentage" && value !== null ? `${value}%` : value === null ? "—" : String(value)}</p></div>)}</div> : null}
        {sessions.isPending ? <p className="p-8 text-center text-sm text-muted-foreground">Loading attendance sessions…</p> : sessions.isError ? <Alert variant="destructive"><CircleAlertIcon/><AlertTitle>Couldn’t load attendance</AlertTitle><AlertDescription className="flex items-center justify-between gap-3"><span>{sessions.error instanceof Error ? sessions.error.message : "Request failed."}</span><Button size="sm" variant="outline" onClick={() => void sessions.refetch()}><RefreshCwIcon/>Retry</Button></AlertDescription></Alert> : !sessionRows.length ? <Empty text="No lecture attendance sessions match these filters."/> : <div className="overflow-x-auto rounded-lg border"><table className="w-full text-sm"><thead className="bg-muted/50"><tr><th className="p-3 text-left">Date</th><th className="p-3 text-left">Batch</th><th className="p-3 text-left">Lecture</th><th className="p-3 text-left">Status</th><th className="p-3 text-left">Session</th><th className="p-3 text-right">Action</th></tr></thead><tbody>{sessionRows.map((row) => <tr key={row.session.id} className="border-t"><td className="p-3">{new Date(`${row.session.attendance_date}T12:00:00`).toLocaleDateString("en-IN", { dateStyle: "medium" })}</td><td className="p-3">{row.batch.name}</td><td className="p-3">{String(row.lecture?.title ?? row.lecture?.name ?? "Lecture")}</td><td className="p-3"><Badge variant="outline">{readable(row.session.status)}</Badge></td><td className="p-3 text-xs text-muted-foreground">{row.session.lecture_id ? String(row.lecture?.status ?? "Lecture") : "Lecture"}</td><td className="p-3 text-right"><Button size="sm" variant="outline" onClick={() => router.push(`/attendance/lectures/${row.session.id}`)}>View attendance</Button></td></tr>)}</tbody></table></div>}
        <div className="mt-3 flex justify-between text-xs text-muted-foreground"><span>{total} sessions · page {Math.floor(offset / 50) + 1}</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={!offset || sessions.isFetching} onClick={() => setOffset(Math.max(0, offset - 50))}>Previous</Button><Button size="sm" variant="outline" disabled={offset + 50 >= total || sessions.isFetching} onClick={() => setOffset(offset + 50)}>Next</Button></div></div>
      </SectionCard>}
      {view === "lecture" ? <p className="text-xs text-muted-foreground">Summary metrics are from the selected batch or subject and finalized sessions only.</p> : null}
    </>}
    <SessionSheet timezone={timezone} row={session} onOpenChange={(open) => { if (!open) setSession(null) }} roster={roster} events={events} filteredRoster={filteredRoster} counts={counts} rosterStatus={rosterStatus} setRosterStatus={setRosterStatus} onCorrect={(entry) => { setAddingMissingMark(false); setEditMark(entry); setEditStatus(entry.attendance?.status ?? "present"); setEditRemarks(entry.attendance?.remarks ?? ""); setReason("") }} onMark={(entry) => { setAddingMissingMark(false); setEditMark(entry); setEditStatus(entry.attendance?.status ?? "present"); setEditRemarks(entry.attendance?.remarks ?? ""); setReason("") }} onAddMissing={(entry) => { setAddingMissingMark(true); setEditMark(entry); setEditStatus("present"); setEditRemarks(""); setReason("") }} onNotifyAbsence={canSendAbsenceNotice ? (entry) => { if (!entry.attendance || !session) return; setCommContext({ sourceReference: { resource_type: "attendance_absence", resource_id: entry.attendance.id }, resourceTitle: name(entry), resourceSubtitle: `${session.batch.name} · ${session.session.attendance_date}`, details: [{ label: "Status", value: "Absent (finalized)" }, { label: "Date", value: session.session.attendance_date }] }) } : undefined} onFinalize={async () => { if (!session) return; try { const finalized = await finalizeSession.mutateAsync(session.session.id); setSession((current) => current ? { ...current, session: finalized } : null); toast.success("Daily attendance finalized.") } catch (error) { toast.error(error instanceof Error ? error.message : "Couldn’t finalize attendance.") } }} isFinalizing={finalizeSession.isPending} onExport={exportRoster} canCorrect={canAccess({ anyPermissions: ["academic.attendance.correct"] })} canManage={canAccess({ anyPermissions: ["academic.attendance.manage"] })}/>
    <ContextualCommunicationSheet open={Boolean(commContext)} onOpenChange={(next) => { if (!next) setCommContext(null) }} context={commContext} />
    <Dialog open={Boolean(editMark)} onOpenChange={(open) => { if (!open) { setEditMark(null); setAddingMissingMark(false) } }}><DialogContent><DialogHeader><DialogTitle>{session?.session.status === "draft" ? editMark?.attendance ? "Update attendance mark" : "Record attendance" : addingMissingMark ? "Add missing attendance" : "Correct attendance"}</DialogTitle><DialogDescription>{session?.session.status === "draft" ? `Record a mark for ${editMark ? name(editMark) : "the student"}. Draft attendance can be updated until the session is finalized.` : addingMissingMark ? "The finalized session will be reopened with your reason, then the selected mark will be added and audited." : `Original: ${readable(editMark?.attendance?.status)} · ${dateTime(editMark?.attendance?.marked_at, timezone)}. The reason and before/after values are written to attendance audit history.`}</DialogDescription></DialogHeader><Select value={editStatus} onValueChange={(value) => setEditStatus((value ?? "present") as AttendanceStatus)}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{["present", "absent", "late", "excused"].map((value) => <SelectItem key={value} value={value}>{readable(value)}</SelectItem>)}</SelectContent></Select><Textarea placeholder="Updated remarks (optional)" value={editRemarks} onChange={(event) => setEditRemarks(event.target.value)} maxLength={1000}/>{session?.session.status !== "draft" ? <Textarea placeholder="Required correction reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={1000}/> : null}<DialogFooter><Button variant="outline" onClick={() => setEditMark(null)}>Cancel</Button><Button onClick={() => void submitMarkCorrection()} disabled={Boolean(session?.session.status !== "draft" && !reason.trim()) || correctAcademic.isPending || reopenSession.isPending || markAcademic.isPending}>{correctAcademic.isPending || reopenSession.isPending || markAcademic.isPending ? <LoaderCircleIcon className="animate-spin"/> : <PencilIcon/>}{session?.session.status === "draft" ? "Save mark" : "Save correction"}</Button></DialogFooter></DialogContent></Dialog>
    <VisitSheet timezone={timezone} visitId={visitId} events={visitEvents} onOpenChange={(open) => { if (!open) setVisitId(null) }} onCorrect={() => setVisitCorrectionOpen(true)} canCorrect={canAccess({ anyPermissions: ["institute.attendance.correct"] })}/>
    <Dialog open={visitCorrectionOpen} onOpenChange={setVisitCorrectionOpen}><DialogContent><DialogHeader><DialogTitle>Correct reception visit</DialogTitle><DialogDescription>Leave a timestamp blank to keep its current value. The backend requires a reason and preserves event snapshots.</DialogDescription></DialogHeader><label className="space-y-1 text-sm">Check-in time<Input type="datetime-local" value={visitCheckIn} onChange={(event) => setVisitCheckIn(event.target.value)}/></label><label className="space-y-1 text-sm">Check-out time<Input type="datetime-local" value={visitCheckOut} onChange={(event) => setVisitCheckOut(event.target.value)}/></label><Textarea placeholder="Required correction reason" value={visitReason} onChange={(event) => setVisitReason(event.target.value)}/><DialogFooter><Button variant="outline" onClick={() => setVisitCorrectionOpen(false)}>Cancel</Button><Button onClick={() => void submitVisitCorrection()} disabled={!visitReason.trim() || correctVisit.isPending}>Save correction</Button></DialogFooter></DialogContent></Dialog>
  </div>
}

function ReceptionHistory({ timezone, receptionDate, setReceptionDate, branchId, setBranchId, branches, visits, onSelect, offset, setOffset }: { timezone?: string; receptionDate: string; setReceptionDate: (value: string) => void; branchId: string; setBranchId: (value: string) => void; branches: Array<{ id: string; name: string }>; visits: ReturnType<typeof useReceptionVisits>; onSelect: (id: string) => void; offset: number; setOffset: (value: number) => void }) {
  return <SectionCard title="Reception visit history" description="Physical check-ins are separate from academic attendance. An open visit has no check-out timestamp until one is recorded."><div className="mb-4 flex flex-wrap gap-3"><label className="space-y-1 text-xs text-muted-foreground">Attendance date<Input type="date" value={receptionDate} onChange={(event) => setReceptionDate(event.target.value)}/></label><label className="min-w-48 space-y-1 text-xs text-muted-foreground">Branch<Select value={branchId || "all"} onValueChange={(value) => setBranchId(!value || value === "all" ? "" : value)}><SelectTrigger><SelectValue placeholder="All accessible branches"/></SelectTrigger><SelectContent><SelectItem value="all">All accessible branches</SelectItem>{branches.map((branch) => <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>)}</SelectContent></Select></label></div>{visits.isPending ? <p className="p-8 text-center text-sm text-muted-foreground">Loading reception visits…</p> : visits.isError ? <Alert variant="destructive"><AlertTitle>Couldn’t load reception history</AlertTitle><AlertDescription>{visits.error instanceof Error ? visits.error.message : "Request failed."}</AlertDescription></Alert> : !visits.data?.data.visits.length ? <Empty text="No reception visits for this date and branch scope."/> : <div className="overflow-x-auto rounded-lg border"><table className="w-full text-sm"><thead className="bg-muted/50"><tr><th className="p-3 text-left">Student</th><th className="p-3 text-left">Branch</th><th className="p-3 text-left">Check-in</th><th className="p-3 text-left">Check-out</th><th className="p-3 text-left">Source</th><th className="p-3 text-left">State</th><th className="p-3"/></tr></thead><tbody>{visits.data.data.visits.map(({ visit, student, branch }) => <tr key={visit.id} className="border-t"><td className="p-3"><div className="flex items-center gap-2">{student.photo_url ? <Image src={student.photo_url} alt="" width={32} height={32} unoptimized className="size-8 rounded-full object-cover"/> : <span className="grid size-8 place-items-center rounded-full bg-muted">{student.name.slice(0,1)}</span>}<span><strong className="block font-medium">{student.name}</strong><small className="text-muted-foreground">{student.student_code}</small></span></div></td><td className="p-3">{branch.name}</td><td className="p-3">{dateTime(visit.checked_in_at, timezone)}</td><td className="p-3">{dateTime(visit.checked_out_at, timezone)}</td><td className="p-3">{readable(visit.source)}</td><td className="p-3"><Badge variant="outline">{readable(visit.status)}</Badge></td><td className="p-3 text-right"><Button size="sm" variant="outline" onClick={() => onSelect(visit.id)}>Details</Button></td></tr>)}</tbody></table></div>}<div className="mt-3 flex items-center justify-between text-xs text-muted-foreground"><span>{visits.data?.pagination.total ?? 0} visits · page {Math.floor(offset / 50) + 1} · API supports date and branch filters</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={!offset || visits.isFetching} onClick={() => setOffset(Math.max(0, offset - 50))}>Previous</Button><Button size="sm" variant="outline" disabled={offset + 50 >= (visits.data?.pagination.total ?? 0) || visits.isFetching} onClick={() => setOffset(offset + 50)}>Next</Button></div></div></SectionCard>
}

function SessionSheet({ timezone, row, onOpenChange, roster, events, filteredRoster, counts, rosterStatus, setRosterStatus, onCorrect, onMark, onAddMissing, onNotifyAbsence, onFinalize, isFinalizing, onExport, canCorrect, canManage }: { timezone?: string; row: AcademicSessionRow | null; onOpenChange: (open: boolean) => void; roster: ReturnType<typeof useAcademicRoster>; events: ReturnType<typeof useAcademicEvents>; filteredRoster: RosterEntry[]; counts: Record<string, number>; rosterStatus: string; setRosterStatus: (value: string) => void; onCorrect: (entry: RosterEntry) => void; onMark: (entry: RosterEntry) => void; onAddMissing: (entry: RosterEntry) => void; onNotifyAbsence?: (entry: RosterEntry) => void; onFinalize: () => void; isFinalizing: boolean; onExport: () => void; canCorrect: boolean; canManage: boolean }) {
  return <Sheet open={Boolean(row)} onOpenChange={onOpenChange}><SheetContent className="w-full overflow-y-auto sm:max-w-3xl"><SheetHeader><SheetTitle>{row ? `${row.batch.name} · ${row.session.attendance_type === "daily" ? "Daily attendance" : String(row.lecture?.title ?? "Lecture attendance")}` : "Attendance details"}</SheetTitle><SheetDescription>{row ? `${row.session.attendance_date} · ${readable(row.session.status)}${row.session.lecture_id ? ` · Lecture ${row.session.lecture_id.slice(0,8)}` : ""}` : ""}</SheetDescription></SheetHeader>{row?.session.status === "draft" && row.session.attendance_type === "daily" && canManage ? <div className="px-4"><Button size="sm" onClick={onFinalize} disabled={isFinalizing || roster.isPending || !roster.data?.length || counts.unrecorded > 0}>{isFinalizing ? <LoaderCircleIcon className="animate-spin"/> : <ShieldCheckIcon/>}Finalize attendance</Button>{counts.unrecorded > 0 ? <p className="mt-2 text-xs text-muted-foreground">Mark all {counts.unrecorded} remaining students before finalizing.</p> : null}</div> : null}{row ? <div className="space-y-5 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div className="flex flex-wrap gap-2">{Object.entries(counts).map(([key,value]) => <Badge key={key} variant={key === "unrecorded" ? "outline" : statusColor(key) as "default"}>{readable(key)} · {value}</Badge>)}</div><Button size="sm" variant="outline" onClick={onExport} disabled={!roster.data?.length}><DownloadIcon/>Export roster CSV</Button></div>{roster.isPending ? <p className="p-8 text-center text-sm text-muted-foreground">Loading eligible roster…</p> : roster.isError ? <Alert variant="destructive"><AlertDescription>{roster.error instanceof Error ? roster.error.message : "Roster unavailable."}</AlertDescription></Alert> : <><div className="flex items-center justify-between gap-2"><p className="text-sm text-muted-foreground">{roster.data?.length ?? 0} date-eligible students</p><Select value={rosterStatus} onValueChange={(value) => setRosterStatus(value ?? "all")}><SelectTrigger className="w-40"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem>{["present", "absent", "late", "excused", "unrecorded"].map((value) => <SelectItem key={value} value={value}>{readable(value)}</SelectItem>)}</SelectContent></Select></div><div className="overflow-x-auto rounded-lg border"><table className="w-full text-sm"><thead className="bg-muted/50"><tr><th className="p-3 text-left">Student</th><th className="p-3 text-left">Mark</th><th className="p-3 text-left">Marked at</th><th className="p-3 text-left">Remarks</th><th className="p-3"/></tr></thead><tbody>{filteredRoster.map((entry) => <tr key={entry.batch_assignment_id} className="border-t"><td className="p-3"><div className="flex items-center gap-2">{entry.photo_url ? <Image src={entry.photo_url} alt="" width={32} height={32} unoptimized className="size-8 rounded-full object-cover"/> : <span className="grid size-8 place-items-center rounded-full bg-muted">{name(entry).slice(0,1)}</span>}<span><span className="block font-medium">{name(entry)}</span><small className="text-muted-foreground">{entry.student_code}{entry.roll_number ? ` · ${entry.roll_number}` : ""}</small></span></div></td><td className="p-3">{entry.attendance ? <Badge variant={statusColor(entry.attendance.status) as "default"}>{readable(entry.attendance.status)}</Badge> : <Badge variant="outline">Unrecorded</Badge>}</td><td className="p-3 text-xs">{dateTime(entry.attendance?.marked_at, timezone)}</td><td className="max-w-52 truncate p-3 text-xs text-muted-foreground">{entry.attendance?.remarks ?? "—"}</td><td className="p-3 text-right"><div className="flex justify-end gap-1">{onNotifyAbsence && row.session.status === "finalized" && entry.attendance?.status === "absent" ? <Button size="xs" variant="outline" onClick={() => onNotifyAbsence(entry)}><MessageSquareTextIcon/>Absence notice</Button> : null}{canManage && row.session.status === "draft" ? <Button size="xs" variant="outline" onClick={() => onMark(entry)}><PencilIcon/>{entry.attendance ? "Update" : "Mark"}</Button> : canCorrect && row.session.status === "finalized" && entry.attendance ? <Button size="xs" variant="outline" onClick={() => onCorrect(entry)}><PencilIcon/>Correct</Button> : canCorrect && canManage && row.session.status === "finalized" && !entry.attendance ? <Button size="xs" variant="outline" onClick={() => onAddMissing(entry)}><PencilIcon/>Add mark</Button> : null}</div></td></tr>)}</tbody></table></div></>}
    <section className="space-y-2"><h3 className="flex items-center gap-2 text-sm font-medium"><ActivityIcon className="size-4"/>Audit history</h3>{events.isPending ? <p className="text-sm text-muted-foreground">Loading events…</p> : events.isError ? <p className="text-sm text-destructive">{events.error instanceof Error ? events.error.message : "Events unavailable."}</p> : events.data?.length ? <div className="space-y-2">{events.data.map((event, index) => { const before = typeof event.before_state === "object" && event.before_state !== null ? event.before_state as Record<string, unknown> : {}; const after = typeof event.after_state === "object" && event.after_state !== null ? event.after_state as Record<string, unknown> : {}; return <div key={String(event.id ?? index)} className="rounded-lg border p-3 text-sm"><div className="flex flex-wrap justify-between gap-2"><strong>{readable(String(event.event_type ?? event.type ?? "Attendance event"))}</strong><span className="text-xs text-muted-foreground">{dateTime(String(event.created_at ?? event.occurred_at ?? ""), timezone)}</span></div><p className="mt-1 text-muted-foreground">{String(event.reason ?? "No reason supplied")}</p><p className="mt-1 text-xs text-muted-foreground">By {String(event.actor_member_id ?? event.actor_id ?? "staff not identified").slice(0, 12)} · Previous: {readable(String(before.status ?? "—"))} · Updated: {readable(String(after.status ?? "—"))}</p></div> })}</div> : <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">No attendance audit events.</p>}</section></div> : null}</SheetContent></Sheet>
}

function VisitSheet({ timezone, visitId, events, onOpenChange, onCorrect, canCorrect }: { timezone?: string; visitId: string | null; events: ReturnType<typeof useReceptionVisitEvents>; onOpenChange: (open: boolean) => void; onCorrect: () => void; canCorrect: boolean }) {
  return <Sheet open={Boolean(visitId)} onOpenChange={onOpenChange}><SheetContent className="overflow-y-auto sm:max-w-xl"><SheetHeader><SheetTitle>Reception visit activity</SheetTitle><SheetDescription>Check-in/out and corrections are recorded as append-only visit events.</SheetDescription></SheetHeader><div className="space-y-4 p-4">{canCorrect && visitId ? <Button variant="outline" onClick={onCorrect}><PencilIcon/>Correct visit timestamps</Button> : null}{events.isPending ? <p className="text-sm text-muted-foreground">Loading visit events…</p> : events.isError ? <Alert variant="destructive"><AlertDescription>{events.error instanceof Error ? events.error.message : "Could not load visit events."}</AlertDescription></Alert> : (events.data?.data.events ?? []).map((event: Record<string, unknown>, index: number) => <div key={String(event.id ?? index)} className="rounded-lg border p-3"><div className="flex justify-between gap-2 text-sm"><strong>{readable(String(event.event_type ?? "Visit event"))}</strong><span className="text-xs text-muted-foreground">{dateTime(String(event.created_at ?? ""), timezone)}</span></div><p className="mt-1 text-sm text-muted-foreground">{String(event.reason ?? "No reason supplied")}</p><p className="text-xs text-muted-foreground">By {String(event.actor_member_id ?? "staff not identified").slice(0, 12)}</p><pre className="mt-2 overflow-auto rounded bg-muted p-2 text-[10px]">{JSON.stringify({ before: event.before_state ?? event.before, after: event.after_state ?? event.after }, null, 2)}</pre></div>)}{!events.isPending && !events.data?.data.events?.length ? <p className="text-sm text-muted-foreground">No visit events were returned.</p> : null}</div></SheetContent></Sheet>
}

function Empty({ text }: { text: string }) { return <div className="rounded-lg border border-dashed p-10 text-center"><Clock3Icon className="mx-auto size-5 text-muted-foreground"/><p className="mt-2 text-sm text-muted-foreground">{text}</p></div> }
