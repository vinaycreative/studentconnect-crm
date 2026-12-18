"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import Image from "next/image"
import { toast } from "sonner"
import { ActivityIcon, AlertCircleIcon, CheckCircle2Icon, Clock3Icon, LoaderCircleIcon, ScanBarcodeIcon, SearchIcon, ShieldCheckIcon, UserRoundPlusIcon, XCircleIcon, XIcon } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { PageHeader } from "@/components/shared/page-header"
import { useAuthorization, useInstitute, useInstituteEntitlements } from "@/features/institutes"
import { useBatchesList } from "@/features/batches/hooks/use-batches"
import { useStudentsList } from "@/features/students/hooks/use-students"
import type { Student } from "@/features/students/types"
import { HttpError } from "@/lib/http"
import { useBranchLectures, useCheckInReceptionVisit, useCreateManualReceptionVisit, useReceptionVisits, useSubmitFeeDecision } from "../hooks/use-reception-attendance"
import type { UnifiedAttendanceData } from "../schema"

type ScanRequest = { branch_id: string; card_token: string; lecture_id?: string; enrollment_id?: string }
type Feedback = { id: number; data?: UnifiedAttendanceData; error?: string; request: ScanRequest; student?: Student; source: "card" | "manual"; manualReason?: string; feeDecision?: { decision: "approve" | "deny"; reason: string; idempotencyKey: string }; feeError?: string }
const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`

function instituteToday(timezone?: string) {
  try { return new Intl.DateTimeFormat("en-CA", { timeZone: timezone || "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()) }
  catch { return new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()) }
}
function isInstituteDate(value: string, date: string, timezone?: string) {
  try { return new Intl.DateTimeFormat("en-CA", { timeZone: timezone || "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value)) === date }
  catch { return new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(value)) === date }
}
function dateTime(value?: string | null) { if (!value) return "—"; const date = new Date(value); return Number.isNaN(+date) ? "—" : new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(date) }
function titleFor(data: UnifiedAttendanceData) {
  switch (data.outcome) {
    case "recorded": return data.approval?.decision === "approved" ? "Attendance allowed after fee approval" : "Lecture attendance recorded"
    case "already_recorded": return "Already recorded"
    case "lecture_selection_required": return "Choose the lecture"
    case "enrollment_selection_required": return "Choose the enrollment"
    case "attendance_window_restricted": return "Lecture has not started"
    case "no_applicable_lecture": return "No eligible lecture today"
    case "fee_approval_required": return "Overdue fees need a decision"
    case "attendance_finalized": return "Lecture attendance is finalized"
    case "attendance_denied": return "Attendance request denied"
  }
}
function detailFor(data: UnifiedAttendanceData) {
  if (data.outcome === "recorded") return `Attendance is recorded${data.daily_attendance?.outcome === "marked" ? " and today’s batch attendance was marked" : data.daily_attendance?.outcome === "already_marked" ? "; daily attendance was already marked" : data.daily_attendance?.outcome === "skipped" ? `; daily mark skipped (${data.daily_attendance.reason ?? "not applicable"})` : ""}.`
  if (data.outcome === "already_recorded") return "This student already has attendance for this lecture. No duplicate mark was created."
  if (data.outcome === "lecture_selection_required" || data.outcome === "attendance_window_restricted") return "Select one of the matching lectures below. Nothing has been marked yet."
  if (data.outcome === "enrollment_selection_required") return "This student has more than one eligible enrollment. Select the enrollment to continue."
  if (data.outcome === "no_applicable_lecture") return "No eligible lecture matches this student and branch today. No academic attendance was added. The reception visit may still be recorded."
  if (data.outcome === "fee_approval_required") return `Overdue balance: ${data.fee_eligibility?.currency ?? ""} ${data.fee_eligibility?.overdue_amount ?? "—"}. Review the installment details and decide for this lecture.`
  if (data.outcome === "attendance_finalized") return "The lecture roster is finalized, so it cannot be changed through reception scanning."
  return "The fee request was denied. No lecture or daily attendance was added."
}
function readableError(error: unknown) {
  if (!(error instanceof HttpError)) return error instanceof Error ? error.message : "Attendance could not be recorded. Check activity before retrying."
  const map: Record<string, string> = { CARD_NOT_FOUND: "No active student card matched this scan.", CARD_INVALID: "This card is invalid or revoked.", STUDENT_INACTIVE: "This student profile is inactive.", STUDENT_NOT_ELIGIBLE: "This student is not eligible for attendance.", BRANCH_MISMATCH: "This lecture or student belongs to a different branch.", BATCH_MISMATCH: "The student is not assigned to this lecture’s batch today.", ENROLLMENT_MISMATCH: "The selected enrollment is not eligible for this lecture.", ATTENDANCE_WINDOW_RESTRICTED: "This lecture is scheduled. Attendance can be marked after it starts.", ATTENDANCE_FINALIZED: "This lecture roster has already been finalized.", LECTURE_CANCELLED: "This lecture was cancelled.", BRANCH_INACTIVE: "This branch is inactive. Select an active branch.", PERMISSION_DENIED: "Your account cannot manage attendance at this branch." }
  if (map[error.code ?? ""]) return map[error.code ?? ""]
  if (error.message.toLowerCase().includes("unable to complete the attendance operation")) return "The attendance service returned an unexpected error. Check today’s activity or ask an administrator to confirm whether it was processed before scanning again."
  return error.message
}
function candidateId(candidate: Record<string, unknown>) { const id = candidate.id ?? candidate.lecture_id ?? candidate.enrollment_id; return typeof id === "string" ? id : "" }
function candidateName(candidate: Record<string, unknown>, fallback: string) { return [candidate.title, candidate.course_name, candidate.batch_name, candidate.name, candidate.code].find((part) => typeof part === "string" && part.length) as string | undefined ?? fallback }
function StudentPhoto({ name, photoUrl }: { name: string; photoUrl?: string | null }) { return <span role="img" aria-label={`${name} photo`} className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 font-semibold text-primary">{photoUrl ? <Image src={photoUrl} alt="" fill sizes="40px" unoptimized className="object-cover"/> : name.slice(0, 1).toUpperCase()}</span> }

function OutcomeCard({ item, onResolve, onDecision, onDismiss, busy, resolved }: { item: Feedback; onResolve: (item: Feedback, lectureId: string, enrollmentId?: string) => void; onDecision: (item: Feedback, decision: "approve" | "deny", reason: string) => void; onDismiss: (item: Feedback) => void; busy: boolean; resolved: boolean }) {
  const data = item.data
  const [lectureId, setLectureId] = useState("")
  const [enrollmentId, setEnrollmentId] = useState("")
  const [decisionReason, setDecisionReason] = useState("")
  if (!data) return <div className="flex items-start gap-3 rounded-xl border border-destructive/25 bg-destructive/[0.04] p-4">
    <XCircleIcon className="mt-0.5 size-5 shrink-0 text-destructive"/>
    {item.student ? <StudentPhoto name={`${item.student.first_name} ${item.student.last_name ?? ""}`} photoUrl={item.student.photo_url}/> : null}
    <div className="min-w-0 flex-1"><p className="font-medium text-destructive">{item.student ? `Scan failed for ${item.student.first_name} ${item.student.last_name ?? ""}` : "Scan failed"}</p><p className="mt-1 text-sm text-muted-foreground">{item.error}</p></div>
    <Button type="button" size="icon" variant="ghost" className="-mt-1 size-8 shrink-0" aria-label="Dismiss attendance error" onClick={() => onDismiss(item)}><XIcon className="size-4"/></Button>
  </div>
  const needsLecture = data.outcome === "lecture_selection_required" || data.outcome === "attendance_window_restricted"
  const needsEnrollment = data.outcome === "enrollment_selection_required"
  const lectures = (data.lecture_candidates ?? []) as Array<Record<string, unknown>>
  const enrollments = (data.enrollment_candidates ?? []) as Array<Record<string, unknown>>
  const lectureOptions = needsLecture ? lectures : data.lecture ? [data.lecture as Record<string, unknown>] : []
  const enrollmentOptions = needsEnrollment ? enrollments : []
  const approval = data.approval_request
  const isSuccess = data.outcome === "recorded"
  const isWarning = ["already_recorded", "lecture_selection_required", "enrollment_selection_required", "attendance_window_restricted", "fee_approval_required"].includes(data.outcome)
  const statusClass = isSuccess ? "border-emerald-500/30 bg-emerald-500/[0.04] text-emerald-700 dark:text-emerald-400" : isWarning ? "border-amber-500/30 bg-amber-500/[0.04] text-amber-700 dark:text-amber-400" : data.outcome === "attendance_denied" ? "border-destructive/25 bg-destructive/[0.04] text-destructive" : "border-border bg-muted/30 text-muted-foreground"
  const Icon = isSuccess ? CheckCircle2Icon : data.outcome === "already_recorded" ? Clock3Icon : data.outcome === "attendance_denied" ? XCircleIcon : AlertCircleIcon
  const studentName = data.student?.name ?? (item.student ? `${item.student.first_name} ${item.student.last_name ?? ""}`.trim() : "Student")
  const activity = data.lecture
    ? [data.lecture.course_name, data.lecture.batch_name, data.lecture.title].filter(Boolean).join(" · ")
    : data.visit ? `Reception visit · ${dateTime(data.visit.checked_in_at)}` : ""
  const outcomeLabel = resolved && approval ? "Decision complete" : titleFor(data)
  return <div className={`rounded-xl border p-4 ${statusClass}`}>
    <div className="flex items-start gap-3">
      <div className="mt-0.5 shrink-0"><Icon className="size-5"/></div>
      {data.student ? <StudentPhoto name={data.student.name} photoUrl={data.student.photo_url}/> : item.student ? <StudentPhoto name={studentName} photoUrl={item.student.photo_url}/> : null}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="font-semibold text-foreground">{studentName}</p>
          <Badge variant="outline" className="bg-background/70">{outcomeLabel}</Badge>
          {data.visit?.checked_in_at ? <span className="text-xs text-muted-foreground">{dateTime(data.visit.checked_in_at)}</span> : null}
        </div>
        {data.student?.student_code ? <p className="mt-0.5 font-mono text-xs text-muted-foreground">{data.student.student_code}</p> : item.student?.student_code ? <p className="mt-0.5 font-mono text-xs text-muted-foreground">{item.student.student_code}</p> : null}
        {activity ? <p className="mt-1 text-sm text-muted-foreground">{activity}</p> : null}
        <p className="mt-1 text-sm text-foreground/80">{resolved && approval ? `Fee decision ${data.approval?.decision ?? "complete"}.` : detailFor(data)}{data.approval ? ` ${data.approval.reason}` : ""}</p>
      </div>
      <Button type="button" size="icon" variant="ghost" className="-mt-1 size-8 shrink-0 text-muted-foreground" aria-label="Dismiss attendance result" onClick={() => onDismiss(item)}><XIcon className="size-4"/></Button>
    </div>
    {needsLecture && !resolved ? <div className="mt-4 flex flex-col gap-2 border-t border-current/10 pt-4 sm:flex-row"><Select value={lectureId} onValueChange={(value) => setLectureId(value ?? "")}><SelectTrigger className="min-h-10 min-w-64 flex-1 bg-background"><SelectValue placeholder="Select lecture"/></SelectTrigger><SelectContent>{lectureOptions.map((candidate) => <SelectItem key={candidateId(candidate)} value={candidateId(candidate)}>{candidateName(candidate, "Lecture")}{candidate.starts_at ? ` · ${dateTime(String(candidate.starts_at))}` : ""}{candidate.status ? ` · ${String(candidate.status).replaceAll("_", " ")}` : ""}</SelectItem>)}</SelectContent></Select><Button className="min-h-10" disabled={!lectureId || busy} onClick={() => onResolve(item, lectureId)}>Continue</Button></div> : null}
    {needsEnrollment && !resolved ? <div className="mt-4 flex flex-col gap-2 border-t border-current/10 pt-4 sm:flex-row"><Select value={enrollmentId} onValueChange={(value) => setEnrollmentId(value ?? "")}><SelectTrigger className="min-h-10 min-w-64 flex-1 bg-background"><SelectValue placeholder="Select enrollment"/></SelectTrigger><SelectContent>{enrollmentOptions.map((candidate) => <SelectItem key={candidateId(candidate)} value={candidateId(candidate)}>{candidateName(candidate, "Enrollment")}</SelectItem>)}</SelectContent></Select><Button className="min-h-10" disabled={!enrollmentId || busy} onClick={() => onResolve(item, data.lecture?.id ?? data.lecture?.lecture_id ?? "", enrollmentId)}>Continue</Button></div> : null}
    {approval && !resolved ? <div className="mt-4 space-y-3 border-t border-current/10 pt-4">
      <div className="rounded-lg bg-background/70 p-3"><p className="text-sm font-medium text-foreground">Overdue installments</p>{(data.fee_eligibility?.installments ?? []).map((installment, index) => <p key={installment.installment_id ?? index} className="mt-1 text-sm text-muted-foreground">{installment.name ?? "Installment"} · due {installment.due_date} · outstanding {data.fee_eligibility?.currency ?? ""} {installment.outstanding_amount} · {installment.overdue_days} days overdue</p>)}</div>
      {item.feeDecision ? <><p className="text-sm text-destructive">{item.feeError ?? "Decision is being submitted."}</p><Textarea value={item.feeDecision.reason} disabled maxLength={1000}/><div className="flex justify-end"><Button size="sm" disabled={!item.feeError || busy} onClick={() => onDecision(item, item.feeDecision!.decision, item.feeDecision!.reason)}>{busy ? <><LoaderCircleIcon className="animate-spin"/>Submitting…</> : `Retry ${item.feeDecision.decision} with the same request ID`}</Button></div></> : <><Textarea value={decisionReason} onChange={(event) => setDecisionReason(event.target.value)} maxLength={1000} placeholder="Reason for approving or denying this lecture attendance"/><div className="flex flex-wrap justify-end gap-2"><Button size="sm" variant="outline" disabled={!decisionReason.trim() || busy} onClick={() => onDecision(item, "deny", decisionReason.trim())}>Deny attendance</Button><Button size="sm" disabled={!decisionReason.trim() || busy} onClick={() => onDecision(item, "approve", decisionReason.trim())}>Allow attendance</Button></div></>}
    </div> : null}
  </div>
}

function ManualDialog({ open, onOpenChange, branchId, disabled, onSubmit }: { open: boolean; onOpenChange: (open: boolean) => void; branchId: string | null; disabled: boolean; onSubmit: (student: Student, reason: string, lectureId?: string, enrollmentId?: string) => Promise<void> }) {
  const [search, setSearch] = useState(""); const [applied, setApplied] = useState(""); const [reason, setReason] = useState(""); const [student, setStudent] = useState<Student | null>(null)
  useEffect(() => { const timer = window.setTimeout(() => setApplied(search.trim()), 250); return () => window.clearTimeout(timer) }, [search])
  const students = useStudentsList({ search: applied || undefined, status: "active", limit: 10, offset: 0 }, { enabled: open && !disabled })
  const submit = async () => { if (!student || !reason.trim()) return; await onSubmit(student, reason.trim()); onOpenChange(false); setStudent(null); setReason(""); setSearch(""); setApplied("") }
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="sm:max-w-lg"><DialogHeader><DialogTitle>Record manual attendance</DialogTitle><DialogDescription>Manual attendance uses the same lecture, enrollment and fee checks as a card scan.</DialogDescription></DialogHeader>
    <div className="space-y-4"><div className="space-y-2"><label className="text-sm font-medium" htmlFor="manual-student-search">Student</label><div className="relative"><SearchIcon className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><Input id="manual-student-search" className="pl-9" value={search} onChange={(event) => { setSearch(event.target.value); setStudent(null) }} placeholder="Search name, student code, phone or email" autoComplete="off"/></div>
      {student ? <div className="flex items-center justify-between rounded-md border p-3"><span className="font-medium">{student.first_name} {student.last_name ?? ""} <span className="font-mono text-xs text-muted-foreground">· {student.student_code}</span></span><Button variant="ghost" size="sm" onClick={() => setStudent(null)}>Change</Button></div> : <div className="max-h-48 overflow-y-auto rounded-md border">{students.isPending ? <p className="p-3 text-sm text-muted-foreground">Searching…</p> : (students.data?.data.students ?? []).map((candidate) => <button type="button" key={candidate.id} onClick={() => setStudent(candidate)} className="block w-full border-b p-3 text-left text-sm last:border-0 hover:bg-muted/50">{candidate.first_name} {candidate.last_name ?? ""}<span className="ml-2 font-mono text-xs text-muted-foreground">{candidate.student_code}</span></button>)}{applied && !students.isPending && !students.data?.data.students.length ? <p className="p-3 text-sm text-muted-foreground">No active students found.</p> : null}</div>}</div>
      <div className="space-y-2"><label htmlFor="manual-reason" className="text-sm font-medium">Reason</label><Textarea id="manual-reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={1000} placeholder="Why is the student being recorded manually?"/><p className="text-xs text-muted-foreground">Required · {reason.trim().length}/1000</p></div></div>
    <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button disabled={!branchId || disabled || !student || !reason.trim()} onClick={() => void submit()}>Record and check eligibility</Button></DialogFooter></DialogContent></Dialog>
}

export function ReceptionAttendanceView({ lectureContextId, lectureContextBranchId }: { lectureContextId?: string; lectureContextBranchId?: string }) {
  const { activeInstitute } = useInstitute(); const { isReady, canAccess, authorizedBranches } = useAuthorization(); const { hasResolved, isFeatureEnabled } = useInstituteEntitlements()
  const canRead = isReady && canAccess({ anyPermissions: ["institute.attendance.read", "institute.attendance.manage", "institute.attendance.correct"] }); const canManage = isReady && canAccess({ anyPermissions: ["institute.attendance.manage"] }); const academicEnabled = isFeatureEnabled("academic.enabled")
  const [branchId, setBranchId] = useState<string | null>(lectureContextBranchId ?? null); const [token, setToken] = useState(""); const [manualOpen, setManualOpen] = useState(false); const [feedback, setFeedback] = useState<Feedback[]>([]); const [resolved, setResolved] = useState<number[]>([]); const [decisionPending, setDecisionPending] = useState<number[]>([]); const [pending, setPending] = useState(0); const scanner = useRef<HTMLInputElement>(null); const nextId = useRef(0); const decisionPendingRef = useRef(new Set<number>())
  const today = instituteToday(activeInstitute?.timezone); const fallback = authorizedBranches.find((branch) => branch.status === "active") ?? authorizedBranches[0]; const activeBranchId = authorizedBranches.some((branch) => branch.id === branchId) ? branchId : fallback?.id ?? null; const branch = authorizedBranches.find((item) => item.id === activeBranchId); const branchActive = branch?.status === "active"
  const batches = useBatchesList({ branch_id: activeBranchId ?? undefined, status: "active", limit: 100, offset: 0 }, { enabled: Boolean(activeBranchId && canRead && academicEnabled) })
  const batchIds = useMemo(() => (batches.data?.data.batches ?? []).filter((batch) => batch.branch_id === activeBranchId).map((batch) => batch.id), [batches.data, activeBranchId])
  const start = new Date(`${today}T00:00:00Z`); start.setUTCHours(start.getUTCHours() - 14); const end = new Date(`${today}T00:00:00Z`); end.setUTCHours(end.getUTCHours() + 38)
  const lectures = useBranchLectures(batchIds, start.toISOString(), end.toISOString(), Boolean(activeBranchId && academicEnabled))
  const todayLectures = useMemo(() => (lectures.data ?? []).filter((lecture) => isInstituteDate(lecture.starts_at, today, activeInstitute?.timezone)), [lectures.data, today, activeInstitute?.timezone])
  const visits = useReceptionVisits(today, activeBranchId, canRead && academicEnabled); const checkIn = useCheckInReceptionVisit(); const manual = useCreateManualReceptionVisit(); const decideFee = useSubmitFeeDecision()
  useEffect(() => {
    const hasUnresolved = pending > 0 || feedback.some((item) => !resolved.includes(item.id) && (!item.data || ["lecture_selection_required", "enrollment_selection_required", "attendance_window_restricted", "fee_approval_required"].includes(item.data.outcome)))
    if (!hasUnresolved) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = "" }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [feedback, pending, resolved])
  const addResult = (entry: Feedback, replaceId?: number) => setFeedback((current) => [entry, ...current.filter((previous) => previous.id !== replaceId && !(entry.data && previous.source === "card" && !previous.data && previous.request.branch_id === entry.request.branch_id && previous.request.card_token === entry.request.card_token))].slice(0, 12))
  const dismissResult = (item: Feedback) => setFeedback((current) => current.filter((entry) => entry.id !== item.id))
  const sendScan = async (request: ScanRequest, source: Feedback["source"], student?: Student, replaceId?: number) => {
    setPending((count) => count + 1)
    try { const data = await checkIn.mutateAsync(request); addResult({ id: ++nextId.current, data, request, source, student }, replaceId) }
    catch (error) { addResult({ id: ++nextId.current, error: readableError(error), request, source, student }, replaceId) }
    finally { setPending((count) => Math.max(0, count - 1)); requestAnimationFrame(() => scanner.current?.focus()) }
  }
  const scan = (value: string) => { const card_token = value.trim(); if (!card_token || !activeBranchId || !canManage || !academicEnabled || !branchActive) return; void sendScan({ branch_id: activeBranchId, card_token, ...(lectureContextId ? { lecture_id: lectureContextId } : {}) }, "card"); setToken("") }
  const resolve = (item: Feedback, lectureId: string, enrollmentId?: string) => {
    if (!lectureId) return
    setResolved((current) => current.includes(item.id) ? current : [...current, item.id])
    if (item.source === "card") { void sendScan({ ...item.request, lecture_id: lectureId, ...(enrollmentId ? { enrollment_id: enrollmentId } : {}) }, "card", item.student, item.id); return }
    if (!item.student || !item.manualReason) return
    setPending((count) => count + 1)
    void manual.mutateAsync({ branch_id: item.request.branch_id, student_id: item.student.id, reason: item.manualReason, lecture_id: lectureId, ...(enrollmentId ? { enrollment_id: enrollmentId } : {}) }).then((data) => addResult({ id: ++nextId.current, data, request: item.request, source: "manual", student: item.student, manualReason: item.manualReason }, item.id)).catch((error: unknown) => addResult({ id: ++nextId.current, error: readableError(error), request: item.request, source: "manual", student: item.student, manualReason: item.manualReason }, item.id)).finally(() => setPending((count) => Math.max(0, count - 1)))
  }
  const decide = async (item: Feedback, decision: "approve" | "deny", reason: string) => {
    const approval = item.data?.approval_request; const student = item.data?.student; if (!approval || !student || decisionPendingRef.current.has(item.id) || (item.feeDecision && item.feeDecision.decision !== decision)) return
    decisionPendingRef.current.add(item.id); setDecisionPending((current) => [...current, item.id])
    const attempt = item.feeDecision ?? { decision, reason, idempotencyKey: uid() }
    setFeedback((current) => current.map((entry) => entry.id === item.id ? { ...entry, feeDecision: attempt, feeError: undefined } : entry))
    setPending((count) => count + 1)
    try {
      const data = await decideFee.mutateAsync({ branch_id: item.request.branch_id, ...(item.source === "card" ? { card_token: item.request.card_token } : { student_id: student.id }), visit_id: approval.visit_id, lecture_id: approval.lecture_id, enrollment_id: approval.enrollment_id, decision: attempt.decision, reason: attempt.reason, idempotency_key: attempt.idempotencyKey })
      setResolved((current) => current.includes(item.id) ? current : [...current, item.id])
      addResult({ id: ++nextId.current, data, request: item.request, source: item.source, student: item.student }, item.id)
    } catch (error) { const message = readableError(error); setFeedback((current) => current.map((entry) => entry.id === item.id ? { ...entry, feeError: message } : entry)); toast.error("Fee decision not confirmed", { description: "Retry the same decision to safely replay this request, or check with an administrator." }) }
    finally { decisionPendingRef.current.delete(item.id); setDecisionPending((current) => current.filter((id) => id !== item.id)); setPending((count) => Math.max(0, count - 1)) }
  }
  const manualSubmit = async (student: Student, reason: string) => {
    if (!activeBranchId) return
    const request: ScanRequest = { branch_id: activeBranchId, card_token: "" }; setPending((count) => count + 1)
    try { const data = await manual.mutateAsync({ branch_id: activeBranchId, student_id: student.id, reason, ...(lectureContextId ? { lecture_id: lectureContextId } : {}) }); addResult({ id: ++nextId.current, data, request, source: "manual", student, manualReason: reason }) }
    catch (error) { addResult({ id: ++nextId.current, error: readableError(error), request, source: "manual", student, manualReason: reason }) }
    finally { setPending((count) => Math.max(0, count - 1)) }
  }

  if (!isReady) return <div className="space-y-4"><PageHeader title="Reception attendance" description="Scan student cards to record lecture and daily attendance."/><Card><CardContent className="p-8 text-center text-sm text-muted-foreground">Loading attendance permissions…</CardContent></Card></div>
  if (!canRead) return <div className="space-y-4"><PageHeader title="Reception attendance"/><Alert variant="destructive"><ShieldCheckIcon/><AlertTitle>Attendance access required</AlertTitle><AlertDescription>Your account needs reception attendance read or manage access.</AlertDescription></Alert></div>

  return <div className="mx-auto w-full max-w-6xl space-y-6"><PageHeader title="Reception attendance" description="Scan a student ID to record attendance." actions={<Button variant="outline" onClick={() => setManualOpen(true)} disabled={!canManage || !activeBranchId || !academicEnabled || !branchActive}><UserRoundPlusIcon/>Manual attendance</Button>}/>
    {lectureContextId ? <Alert><ScanBarcodeIcon/><AlertTitle>Lecture context active</AlertTitle><AlertDescription>Scans from this terminal will include the selected lecture when recording attendance. The backend still verifies lecture status, branch, and student eligibility.</AlertDescription></Alert> : null}
    {!hasResolved ? <Alert><AlertCircleIcon/><AlertTitle>Checking attendance access</AlertTitle><AlertDescription>Confirming the institute attendance entitlement.</AlertDescription></Alert> : !academicEnabled ? <Alert variant="destructive"><AlertCircleIcon/><AlertTitle>Attendance is unavailable</AlertTitle><AlertDescription>The institute needs the academic attendance entitlement enabled.</AlertDescription></Alert> : null}
    {!authorizedBranches.length ? <Alert><AlertCircleIcon/><AlertTitle>No authorized branch</AlertTitle><AlertDescription>Ask an institute administrator to grant branch access.</AlertDescription></Alert> : <>
      <Card className="overflow-hidden">
        <CardHeader className="gap-4 border-b bg-muted/20 md:flex-row md:items-center md:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><ScanBarcodeIcon className="size-6"/></span>
            <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><CardTitle className="text-lg">{pending ? "Scanning card" : "Ready to scan"}</CardTitle><Badge variant="outline" className={pending ? "" : "border-emerald-600/30 text-emerald-700 dark:text-emerald-400"}>{pending ? `Processing ${pending}` : "Scanner ready"}</Badge></div><p className="mt-1 text-sm text-muted-foreground">Scan a student ID card. The reader submits when it presses Enter.</p></div>
          </div>
          <div className="flex shrink-0 items-center gap-3"><label htmlFor="attendance-branch" className="text-sm font-medium">Branch</label><Select value={activeBranchId ?? ""} onValueChange={(value) => { setBranchId(value); setToken("") }}><SelectTrigger id="attendance-branch" className="w-52 bg-background"><SelectValue placeholder="Select branch">{branch?.name ?? "Select branch"}</SelectValue></SelectTrigger><SelectContent>{authorizedBranches.map((entry) => <SelectItem key={entry.id} value={entry.id}>{entry.name}{entry.status === "active" ? "" : ` · ${entry.status}`}</SelectItem>)}</SelectContent></Select></div>
        </CardHeader>
        <CardContent className="space-y-3 p-4 md:p-6">
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <div><label htmlFor="attendance-scanner" className="sr-only">Student ID card</label><Input ref={scanner} id="attendance-scanner" autoFocus value={token} onChange={(event) => setToken(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); scan(event.currentTarget.value) } }} placeholder={canManage ? "Scan student ID card" : "Read-only attendance access"} autoComplete="off" autoCapitalize="off" spellCheck={false} disabled={!canManage || !activeBranchId || !academicEnabled || !branchActive} className="h-14 bg-background font-mono text-lg"/></div>
            <Button className="h-14 px-6" onClick={() => scan(token)} disabled={!token.trim() || !canManage || !activeBranchId || !academicEnabled || !branchActive}>{pending ? <><LoaderCircleIcon className="animate-spin"/>Recording</> : "Record attendance"}</Button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"><span>Choose a lecture if more than one matches. Fee checks appear when required.</span><span className="inline-flex items-center gap-1.5"><ShieldCheckIcon className="size-3.5"/>Card verified by attendance API</span></div>
          {branch && !branchActive ? <Alert variant="destructive"><AlertCircleIcon/><AlertTitle>Branch inactive</AlertTitle><AlertDescription>New reception and academic attendance cannot be recorded at this branch.</AlertDescription></Alert> : null}
          {lectures.isError ? <Alert variant="destructive"><AlertCircleIcon/><AlertTitle>Could not load today&apos;s lecture context</AlertTitle><AlertDescription>Card scans can still resolve automatically; if the API asks you to select a lecture, refresh this page or contact an administrator.</AlertDescription></Alert> : null}
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3"><div><CardTitle>Recent activity</CardTitle><p className="mt-1 text-sm text-muted-foreground">Scan results for this session</p></div>{feedback.length ? <Badge variant="secondary">{feedback.length} {feedback.length === 1 ? "result" : "results"}</Badge> : null}</CardHeader>
        <CardContent className="pt-0">{feedback.length ? <div className="space-y-3" aria-live="polite">{feedback.map((item) => <OutcomeCard key={item.id} item={item} busy={decisionPending.includes(item.id)} resolved={resolved.includes(item.id)} onResolve={resolve} onDecision={(entry, decision, reason) => void decide(entry, decision, reason)} onDismiss={dismissResult}/>)}</div> : <div className="flex flex-col items-center justify-center rounded-xl border border-dashed bg-muted/20 px-6 py-10 text-center"><ScanBarcodeIcon className="size-8 text-muted-foreground"/><p className="mt-3 font-medium">No scans yet</p><p className="mt-1 text-sm text-muted-foreground">Student attendance results will appear here.</p></div>}</CardContent>
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader className="flex-row items-center justify-between gap-3"><div><CardTitle className="text-base">Today&apos;s lectures</CardTitle><p className="mt-1 text-sm text-muted-foreground">{branch?.name ?? "Selected branch"} · {todayLectures.length} scheduled today</p></div><Button variant="ghost" size="sm" onClick={() => void lectures.refetch()} disabled={lectures.isFetching}><ActivityIcon/>Refresh</Button></CardHeader><CardContent className="pt-0">{lectures.isPending ? <p className="p-5 text-sm text-muted-foreground">Loading lecture context…</p> : !todayLectures.length ? <p className="rounded-lg border border-dashed p-5 text-center text-sm text-muted-foreground">No lectures were returned for this branch and date.</p> : <div className="divide-y rounded-lg border">{todayLectures.map((lecture) => { const batch = batches.data?.data.batches.find((item) => item.id === lecture.batch_id); return <div key={lecture.id} className="flex flex-wrap items-center justify-between gap-3 p-3"><div className="min-w-0"><p className="font-medium">{lecture.title ?? lecture.topic ?? batch?.course.name ?? "Lecture"}</p><p className="mt-0.5 text-xs text-muted-foreground">{batch?.course.name ?? "Course"} · {batch?.name ?? "Batch"} · {dateTime(lecture.starts_at)}</p></div><Badge variant="outline">{lecture.status.replaceAll("_", " ")}</Badge></div> })}</div>}</CardContent></Card>
        <Card><CardHeader className="flex-row items-center justify-between gap-3"><div><CardTitle className="text-base">Reception visits</CardTitle><p className="mt-1 text-sm text-muted-foreground">{today} · {branch?.name ?? "Selected branch"} · {visits.data?.pagination.total ?? 0} today</p></div><Button variant="ghost" size="sm" onClick={() => void visits.refetch()} disabled={visits.isFetching}><ActivityIcon/>Refresh</Button></CardHeader><CardContent className="pt-0">{visits.isPending ? <p className="p-5 text-center text-sm text-muted-foreground">Loading visits…</p> : visits.isError ? <Alert variant="destructive"><AlertCircleIcon/><AlertTitle>Couldn&apos;t load visits</AlertTitle><AlertDescription><Button size="sm" variant="outline" onClick={() => void visits.refetch()}>Retry</Button></AlertDescription></Alert> : !visits.data?.data.visits.length ? <p className="rounded-lg border border-dashed p-5 text-center text-sm text-muted-foreground">No reception visits recorded today.</p> : <div className="divide-y rounded-lg border">{visits.data.data.visits.map((entry) => <div key={entry.visit.id} className="flex flex-wrap items-center gap-3 p-3"><StudentPhoto name={entry.student.name} photoUrl={entry.student.photo_url}/><div className="min-w-0 flex-1"><p className="truncate font-medium">{entry.student.name}</p><p className="text-xs text-muted-foreground">{entry.student.student_code} · {dateTime(entry.visit.checked_in_at)}</p></div><Badge variant="outline">{entry.visit.status === "open" ? "On premises" : entry.visit.status === "voided" ? "Voided" : "Visit closed"}</Badge></div>)}</div>}</CardContent></Card>
      </div>
    </>}
    <ManualDialog open={manualOpen} onOpenChange={setManualOpen} branchId={activeBranchId} disabled={!canManage || !academicEnabled || !branchActive} onSubmit={manualSubmit}/>
  </div>
}
