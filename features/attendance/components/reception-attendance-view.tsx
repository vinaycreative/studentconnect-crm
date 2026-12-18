"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { ActivityIcon, AlertCircleIcon, ArrowDownToLineIcon, ArrowUpFromLineIcon, CheckCircle2Icon, Clock3Icon, LoaderCircleIcon, SearchIcon, ShieldCheckIcon, UserRoundPlusIcon, UsersRoundIcon, XCircleIcon } from "lucide-react"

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
import { useStudentsList } from "@/features/students/hooks/use-students"
import type { Student } from "@/features/students/types"
import { HttpError } from "@/lib/http"
import { useCheckInReceptionVisit, useCheckOutReceptionVisit, useCreateManualReceptionVisit, useOnPremises, useReceptionVisits } from "../hooks/use-reception-attendance"
import { drainScanQueue } from "../scan-queue"
import type { ReceptionVisitListItem } from "../schema"

type TerminalMode = "check-in" | "check-out"
type QueuedScan = { token: string; branchId: string; mode: TerminalMode; id: number }
type ScanFeedback = { kind: "success" | "error"; title: string; detail: string; id: number }

function instituteToday(timezone: string | undefined): string {
  try { return new Intl.DateTimeFormat("en-CA", { timeZone: timezone || "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()) }
  catch { return new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()) }
}

function dateTime(value: string | null): string {
  if (!value) return "—"
  const date = new Date(value)
  return Number.isNaN(date.valueOf()) ? "—" : new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(date)
}

function readableError(error: unknown, mode: TerminalMode): { title: string; detail: string } {
  const code = error instanceof HttpError ? error.code : undefined
  const fallback = error instanceof Error ? error.message : "The attendance request could not be completed. Check the visit status before trying again."
  if (code === "VISIT_ALREADY_OPEN") return { title: "Student is already checked in", detail: "This student has an open visit. Switch to Check out to close it." }
  if (code === "OPEN_VISIT_NOT_FOUND") return { title: "No open visit found", detail: "This student does not have a visit to check out at this branch." }
  if (code === "VISIT_BRANCH_MISMATCH") return { title: "Visit belongs to another branch", detail: "Select the branch where the student originally checked in, then scan again." }
  if (code === "CARD_NOT_FOUND") return { title: "No active student card found", detail: "Check that the card is current and belongs to this institute. Search for the student to record a manual visit if appropriate." }
  if (code === "STUDENT_NOT_ELIGIBLE") return { title: "Student is not eligible for attendance", detail: "Only active students with an active enrollment can check in using a card." }
  if (code === "BRANCH_INACTIVE") return { title: "Branch is inactive", detail: "Choose an active branch to start a new visit." }
  if (code === "BRANCH_ACCESS_DENIED" || code === "PERMISSION_DENIED") return { title: "Access denied", detail: "Your attendance permission or branch access may have changed. Ask an institute administrator to review your access." }
  if (fallback.toLowerCase().includes("network") || fallback.toLowerCase().includes("timeout") || code === "ERR_NETWORK" || code === "ECONNABORTED") return { title: "Connection interrupted", detail: `The ${mode} result is uncertain. Check Today's activity or On premises before scanning this card again.` }
  return { title: mode === "check-in" ? "Check-in failed" : "Check-out failed", detail: fallback }
}

function VisitRow({ item }: { item: ReceptionVisitListItem }) {
  return <tr className="border-t border-border/70 hover:bg-muted/30">
    <td className="p-3"><div className="font-medium">{item.student.name}</div><div className="mt-0.5 font-mono text-xs text-muted-foreground">{item.student.student_code}</div></td>
    <td className="p-3"><span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"><span className={`size-1.5 rounded-full ${item.visit.status === "open" ? "bg-emerald-500" : "bg-muted-foreground/50"}`} />{item.visit.status === "open" ? "On premises" : item.visit.status === "voided" ? "Voided" : "Checked out"}</span></td>
    <td className="p-3 text-xs text-muted-foreground">{item.branch.name}</td>
    <td className="p-3 text-xs tabular-nums">{dateTime(item.visit.checked_in_at)}</td>
    <td className="p-3 text-xs tabular-nums">{dateTime(item.visit.checked_out_at)}</td>
    <td className="p-3"><Badge variant="outline" className="text-[10px]">{item.visit.source === "card_scan" ? "Card scan" : "Manual"}</Badge></td>
  </tr>
}

function ManualVisitDialog({ open, onOpenChange, branchId, canManage, onSuccess }: { open: boolean; onOpenChange: (open: boolean) => void; branchId: string | null; canManage: boolean; onSuccess: (student: Student) => void }) {
  const [search, setSearch] = useState("")
  const [appliedSearch, setAppliedSearch] = useState("")
  const [reason, setReason] = useState("")
  const [selected, setSelected] = useState<Student | null>(null)
  useEffect(() => { const timeout = window.setTimeout(() => setAppliedSearch(search.trim()), 250); return () => window.clearTimeout(timeout) }, [search])
  const studentsQuery = useStudentsList({ search: appliedSearch || undefined, status: "active", limit: 10, offset: 0 }, { enabled: open && canManage })
  const createVisit = useCreateManualReceptionVisit()

  const submit = async () => {
    if (!branchId || !selected || !reason.trim() || !canManage) return
    try {
      await createVisit.mutateAsync({ branch_id: branchId, student_id: selected.id, reason: reason.trim() })
      onSuccess(selected)
      onOpenChange(false)
      setSelected(null); setReason(""); setSearch(""); setAppliedSearch("")
    } catch (error) { const info = readableError(error, "check-in"); toast.error(info.title, { description: info.detail }) }
  }

  return <Dialog open={open} onOpenChange={(next) => { if (!createVisit.isPending) onOpenChange(next) }}>
    <DialogContent className="sm:max-w-lg">
      <DialogHeader><DialogTitle>Record a manual visit</DialogTitle><DialogDescription>Find an active student, enter why the card scan is unavailable, and record the visit at the selected branch.</DialogDescription></DialogHeader>
      <div className="space-y-4">
        <div className="space-y-2"><label htmlFor="manual-student-search" className="text-sm font-medium">Student</label>
          <div className="relative"><SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><Input id="manual-student-search" value={search} onChange={(event) => { setSearch(event.target.value); setSelected(null) }} placeholder="Search name, student code, phone or email" className="pl-9" autoComplete="off" /></div>
          {selected ? <div className="flex items-center justify-between rounded-lg border bg-muted/30 p-3"><div><p className="font-medium">{selected.first_name} {selected.last_name ?? ""}</p><p className="font-mono text-xs text-muted-foreground">{selected.student_code}</p></div><Button type="button" size="sm" variant="ghost" onClick={() => setSelected(null)}>Change</Button></div>
            : <div className="max-h-52 overflow-y-auto rounded-lg border">
              {studentsQuery.isPending ? <p className="p-4 text-center text-sm text-muted-foreground">Searching students…</p>
                : studentsQuery.isError ? <div className="p-3 text-sm text-destructive">Couldn&apos;t search students. Check student profile access and retry.</div>
                  : !appliedSearch ? <p className="p-4 text-center text-sm text-muted-foreground">Type at least part of a name, student code or phone number.</p>
                    : (studentsQuery.data?.data.students ?? []).length === 0 ? <p className="p-4 text-center text-sm text-muted-foreground">No active students matched “{appliedSearch}”.</p>
                      : (studentsQuery.data?.data.students ?? []).map((student) => <button type="button" key={student.id} onClick={() => setSelected(student)} className="flex w-full items-center justify-between border-b p-3 text-left last:border-0 hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="font-medium">{student.first_name} {student.last_name ?? ""}</span><span className="font-mono text-xs text-muted-foreground">{student.student_code}</span></button>)}</div>}
        </div>
        <div className="space-y-2"><label htmlFor="manual-visit-reason" className="text-sm font-medium">Reason <span className="text-destructive">*</span></label><Textarea id="manual-visit-reason" maxLength={1000} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="For example: student card is damaged" aria-required="true" /><p className="text-xs text-muted-foreground">Required for the attendance record ({reason.trim().length}/1000).</p></div>
      </div>
      <DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={createVisit.isPending}>Cancel</Button><Button type="button" onClick={() => void submit()} disabled={!canManage || !branchId || !selected || !reason.trim() || createVisit.isPending}>{createVisit.isPending ? <><LoaderCircleIcon className="animate-spin"/>Recording…</> : "Record check-in"}</Button></DialogFooter>
    </DialogContent>
  </Dialog>
}

export function ReceptionAttendanceView() {
  const { activeInstitute } = useInstitute()
  const { isReady, canAccess, authorizedBranches } = useAuthorization()
  const { hasResolved: entitlementsResolved, isFeatureEnabled } = useInstituteEntitlements()
  const canRead = isReady && canAccess({ anyPermissions: ["institute.attendance.read", "institute.attendance.manage", "institute.attendance.correct"] })
  const canManage = isReady && canAccess({ anyPermissions: ["institute.attendance.manage"] })
  const academicEnabled = isFeatureEnabled("academic.enabled")
  const branches = authorizedBranches
  const [branchId, setBranchId] = useState<string | null>(null)
  const [mode, setMode] = useState<TerminalMode>("check-in")
  const [scannerValue, setScannerValue] = useState("")
  const [manualOpen, setManualOpen] = useState(false)
  const [scanQueue, setScanQueue] = useState<QueuedScan[]>([])
  const [feedback, setFeedback] = useState<ScanFeedback[]>([])
  const [isProcessing, setIsProcessing] = useState(false)
  const scanInput = useRef<HTMLInputElement>(null)
  const queueRef = useRef<QueuedScan[]>([])
  const processingRef = useRef(false)
  const idRef = useRef(0)
  const checkIn = useCheckInReceptionVisit()
  const checkOut = useCheckOutReceptionVisit()
  const today = instituteToday(activeInstitute?.timezone)
  const fallbackBranch = branches.find((branch) => branch.status === "active") ?? branches[0]
  const activeBranchId = branches.some((branch) => branch.id === branchId) ? branchId : fallbackBranch?.id ?? null
  const activeBranch = branches.find((branch) => branch.id === activeBranchId) ?? null
  const branchCanStartVisit = activeBranch?.status === "active"
  const visitsQuery = useReceptionVisits(today, activeBranchId, canRead && academicEnabled)
  const onPremisesQuery = useOnPremises(activeBranchId, canRead && academicEnabled)
  const todayVisits = visitsQuery.data?.data.visits ?? []
  const openVisits = onPremisesQuery.data?.data.visits ?? []
  const occupancy = onPremisesQuery.data?.pagination.total ?? 0
  const todayTotal = visitsQuery.data?.pagination.total ?? 0

  const addFeedback = useCallback((entry: ScanFeedback) => setFeedback((current) => [entry, ...current].slice(0, 4)), [])
  const processQueue = useCallback(async () => {
    if (processingRef.current) return
    processingRef.current = true
    setIsProcessing(true)
    await drainScanQueue(queueRef.current, setScanQueue, async (scan) => {
      const mutation = scan.mode === "check-in" ? checkIn : checkOut
      try {
        await mutation.mutateAsync({ branch_id: scan.branchId, card_token: scan.token })
        addFeedback({ id: scan.id, kind: "success", title: scan.mode === "check-in" ? "Student checked in" : "Student checked out", detail: "Visit recorded successfully. Activity and occupancy are refreshed." })
      } catch (error) {
        const info = readableError(error, scan.mode)
        addFeedback({ id: scan.id, kind: "error", title: info.title, detail: info.detail })
      }
    })
    processingRef.current = false
    setIsProcessing(false)
    if (document.activeElement === scanInput.current || document.activeElement === document.body) requestAnimationFrame(() => scanInput.current?.focus())
  }, [addFeedback, checkIn, checkOut])

  const enqueueScan = (tokenValue: string) => {
    const token = tokenValue.trim()
    if (!token || !activeBranchId || !canManage || !academicEnabled || (mode === "check-in" && !branchCanStartVisit)) return
    const scan: QueuedScan = { id: ++idRef.current, token, branchId: activeBranchId, mode }
    queueRef.current.push(scan)
    setScanQueue([...queueRef.current])
    void processQueue()
  }

  const chooseBranch = (value: string | null) => { setBranchId(value); setScannerValue(""); setFeedback([]) }
  const activityError = visitsQuery.error instanceof Error ? visitsQuery.error.message : "Could not load today's attendance activity."
  const occupancyError = onPremisesQuery.error instanceof Error ? onPremisesQuery.error.message : "Could not load current open visits."

  if (!isReady) return <div className="space-y-4"><PageHeader title="Reception attendance" description="Scan student ID cards to record branch visits."/><Card><CardContent className="p-8 text-center text-sm text-muted-foreground">Loading attendance permissions…</CardContent></Card></div>
  if (!canRead) return <div className="space-y-4"><PageHeader title="Reception attendance"/><Alert variant="destructive"><ShieldCheckIcon/><AlertTitle>Attendance access required</AlertTitle><AlertDescription>Your account needs reception attendance read or manage access to open this page.</AlertDescription></Alert></div>

  return <div className="space-y-6">
    <PageHeader title="Reception attendance" description="Check students in or out with their ID card, or record a manual visit." actions={canManage ? <Button variant="outline" onClick={() => setManualOpen(true)} disabled={!activeBranchId || !academicEnabled || !branchCanStartVisit || isProcessing || scanQueue.length > 0}><UserRoundPlusIcon/>Manual check-in</Button> : null}/>
    {!entitlementsResolved ? <Alert><AlertCircleIcon/><AlertTitle>Checking attendance access</AlertTitle><AlertDescription>Confirming that reception attendance is enabled for this institute.</AlertDescription></Alert> : !academicEnabled ? <Alert variant="destructive"><AlertCircleIcon/><AlertTitle>Attendance is unavailable</AlertTitle><AlertDescription>The institute needs the academic attendance entitlement enabled before reception visits can be recorded.</AlertDescription></Alert> : null}
    {!branches.length ? <Alert><AlertCircleIcon/><AlertTitle>No authorized branch available</AlertTitle><AlertDescription>Your account has no authorized branch. Ask an institute administrator to grant branch access.</AlertDescription></Alert> : <>
      <Card className="overflow-hidden border-primary/15 bg-gradient-to-br from-primary/[0.06] via-card to-card shadow-sm">
        <CardHeader className="gap-4 border-b border-border/60 pb-4 md:flex-row md:items-center md:justify-between">
          <div><div className="flex items-center gap-2"><span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground"><ActivityIcon className="size-4"/></span><CardTitle>Scanner terminal</CardTitle><Badge variant="outline" className="border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"><span className="mr-1.5 size-1.5 rounded-full bg-emerald-500"/>Ready</Badge></div><p className="mt-1 text-sm text-muted-foreground">Connect a keyboard-wedge scanner or type a card token and press Enter.</p></div>
          <div className="flex flex-wrap items-center gap-2"><label htmlFor="attendance-branch" className="text-sm font-medium">Branch</label><Select value={activeBranchId ?? ""} onValueChange={chooseBranch}><SelectTrigger id="attendance-branch" className="w-full min-w-48 bg-background sm:w-56"><SelectValue placeholder="Select a branch">{activeBranch?.name ?? "Select a branch"}</SelectValue></SelectTrigger><SelectContent>{branches.map((branch) => <SelectItem key={branch.id} value={branch.id}>{branch.name}{branch.status === "active" ? branch.is_default ? " · Default" : "" : ` · ${branch.status} (checkout only)`}</SelectItem>)}</SelectContent></Select></div>
        </CardHeader>
        <CardContent className="space-y-5 p-4 md:p-6">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted/60 p-1 sm:max-w-md">
            <Button type="button" variant={mode === "check-in" ? "default" : "ghost"} className="h-10" aria-pressed={mode === "check-in"} onClick={() => { setMode("check-in"); setScannerValue(""); scanInput.current?.focus() }} disabled={!canManage || scanQueue.length > 0 || isProcessing}><ArrowDownToLineIcon/>Check in</Button>
            <Button type="button" variant={mode === "check-out" ? "default" : "ghost"} className="h-10" aria-pressed={mode === "check-out"} onClick={() => { setMode("check-out"); setScannerValue(""); scanInput.current?.focus() }} disabled={!canManage || scanQueue.length > 0 || isProcessing}><ArrowUpFromLineIcon/>Check out</Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <div><label htmlFor="attendance-scanner" className="mb-2 block text-sm font-medium">Card token <span className="text-muted-foreground">· {mode === "check-in" ? "check-in mode" : "check-out mode"}</span></label><Input ref={scanInput} id="attendance-scanner" autoFocus value={scannerValue} onChange={(event) => setScannerValue(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); enqueueScan(event.currentTarget.value); setScannerValue("") } }} placeholder={canManage ? "Scan card or enter token, then press Enter" : "You have read-only attendance access"} autoComplete="off" autoCapitalize="off" spellCheck={false} disabled={!canManage || !activeBranchId || !academicEnabled || (mode === "check-in" && !branchCanStartVisit)} className="h-12 border-primary/20 bg-background font-mono text-base tracking-wide focus-visible:border-primary" aria-describedby="scanner-help"/></div>
            <div className="flex items-end"><Button className="h-12 w-full px-6 sm:w-auto" onClick={() => { enqueueScan(scannerValue); setScannerValue("") }} disabled={!canManage || !activeBranchId || !academicEnabled || (mode === "check-in" && !branchCanStartVisit) || !scannerValue.trim()}>{isProcessing ? <><LoaderCircleIcon className="animate-spin"/>Processing…</> : scanQueue.length ? <><LoaderCircleIcon className="animate-spin"/>Queued ({scanQueue.length})</> : mode === "check-in" ? "Check in" : "Check out"}</Button></div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-background/70 px-3 py-2.5 text-xs text-muted-foreground" id="scanner-help"><span>QR and Code 128 scanners work when configured to type the card token followed by Enter.</span><span className="inline-flex items-center gap-1.5"><ShieldCheckIcon className="size-3.5"/>Card is verified by the attendance API</span></div>
          {mode === "check-in" && activeBranch?.status === "inactive" ? <Alert><AlertCircleIcon/><AlertTitle>This branch is inactive</AlertTitle><AlertDescription>Check-in and manual visits are disabled. Select Check out to close visits that began at this branch.</AlertDescription></Alert> : null}
          {scanQueue.length > 0 ? <p role="status" aria-live="polite" className="text-sm text-muted-foreground">Processing {scanQueue.length} queued scan{scanQueue.length === 1 ? "" : "s"} in order. Each scan keeps its original branch and mode.</p> : null}
          {feedback.length ? <div className="space-y-2" aria-live="polite">{feedback.map((item) => <Alert key={item.id} variant={item.kind === "error" ? "destructive" : undefined} className={item.kind === "success" ? "border-emerald-500/25 bg-emerald-500/[0.06]" : ""}>{item.kind === "success" ? <CheckCircle2Icon className="text-emerald-600 dark:text-emerald-400"/> : <XCircleIcon/>}<AlertTitle>{item.title}</AlertTitle><AlertDescription>{item.detail}</AlertDescription></Alert>)}</div> : null}
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card size="sm"><CardContent className="flex items-center gap-4"><span className="flex size-11 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400"><UsersRoundIcon className="size-5"/></span><div><p className="text-xs font-medium text-muted-foreground">Currently on premises</p><p className="text-2xl font-semibold tabular-nums">{onPremisesQuery.isPending ? "—" : occupancy}</p></div><div className="ml-auto text-right text-xs text-muted-foreground">Open visits<br/>at this branch</div></CardContent></Card>
        <Card size="sm"><CardContent className="flex items-center gap-4"><span className="flex size-11 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-400"><Clock3Icon className="size-5"/></span><div><p className="text-xs font-medium text-muted-foreground">Visits today</p><p className="text-2xl font-semibold tabular-nums">{visitsQuery.isPending ? "—" : todayTotal}</p></div><div className="ml-auto text-right text-xs text-muted-foreground">Institute local date<br/>{today}</div></CardContent></Card>
      </div>

      <Card><CardHeader className="flex-row items-center justify-between"><div><CardTitle className="text-base">On premises</CardTitle><p className="mt-1 text-sm text-muted-foreground">Students with an open visit at {branches.find((branch) => branch.id === activeBranchId)?.name ?? "this branch"}.</p></div><Button variant="ghost" size="sm" onClick={() => void onPremisesQuery.refetch()} disabled={onPremisesQuery.isFetching}><ActivityIcon/>Refresh</Button></CardHeader><CardContent>
        {onPremisesQuery.isPending ? <div className="p-8 text-center text-sm text-muted-foreground">Loading open visits…</div> : onPremisesQuery.isError ? <Alert variant="destructive"><AlertCircleIcon/><AlertTitle>Couldn&apos;t load open visits</AlertTitle><AlertDescription className="flex flex-wrap items-center justify-between gap-3"><span>{occupancyError}</span><Button size="sm" variant="outline" onClick={() => void onPremisesQuery.refetch()}>Retry</Button></AlertDescription></Alert> : !openVisits.length ? <div className="rounded-xl border border-dashed p-8 text-center"><CheckCircle2Icon className="mx-auto size-8 text-muted-foreground"/><p className="mt-3 font-medium">No students are currently on premises</p><p className="mt-1 text-sm text-muted-foreground">Successful check-ins appear here until they check out.</p></div> : <div className="overflow-x-auto rounded-lg border"><table className="w-full min-w-[620px] text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="p-3 font-medium">Student</th><th className="p-3 font-medium">Checked in</th><th className="p-3 font-medium">Branch</th><th className="p-3 font-medium">Source</th><th className="p-3 text-right font-medium">Status</th></tr></thead><tbody>{openVisits.map((item) => <tr key={item.visit.id} className="border-t"><td className="p-3"><div className="font-medium">{item.student.name}</div><div className="font-mono text-xs text-muted-foreground">{item.student.student_code}</div></td><td className="p-3 text-xs">{dateTime(item.visit.checked_in_at)}</td><td className="p-3 text-xs">{item.branch.name}</td><td className="p-3"><Badge variant="outline">{item.visit.source === "card_scan" ? "Card scan" : "Manual"}</Badge></td><td className="p-3 text-right"><Badge className="bg-emerald-600/10 text-emerald-700 dark:text-emerald-300">Open</Badge></td></tr>)}</tbody></table>{occupancy > openVisits.length ? <p className="border-t p-3 text-center text-xs text-muted-foreground">Showing {openVisits.length} of {occupancy} open visits.</p> : null}</div>}
      </CardContent></Card>

      <Card><CardHeader className="flex-row items-center justify-between"><div><CardTitle className="text-base">Today&apos;s activity</CardTitle><p className="mt-1 text-sm text-muted-foreground">Reception visits for {today} at the selected branch.</p></div><Button variant="ghost" size="sm" onClick={() => void visitsQuery.refetch()} disabled={visitsQuery.isFetching}><ActivityIcon/>Refresh</Button></CardHeader><CardContent>
        {visitsQuery.isPending ? <div className="p-8 text-center text-sm text-muted-foreground">Loading today&apos;s activity…</div> : visitsQuery.isError ? <Alert variant="destructive"><AlertCircleIcon/><AlertTitle>Couldn&apos;t load today&apos;s activity</AlertTitle><AlertDescription className="flex flex-wrap items-center justify-between gap-3"><span>{activityError}</span><Button size="sm" variant="outline" onClick={() => void visitsQuery.refetch()}>Retry</Button></AlertDescription></Alert> : !todayVisits.length ? <div className="rounded-xl border border-dashed p-8 text-center"><ActivityIcon className="mx-auto size-8 text-muted-foreground"/><p className="mt-3 font-medium">No visits recorded today</p><p className="mt-1 text-sm text-muted-foreground">Check-ins and manual visits will show here.</p></div> : <div className="overflow-x-auto rounded-lg border"><table className="w-full min-w-[740px] text-left text-sm"><thead className="bg-muted/50 text-xs text-muted-foreground"><tr><th className="p-3 font-medium">Student</th><th className="p-3 font-medium">Visit status</th><th className="p-3 font-medium">Branch</th><th className="p-3 font-medium">Check-in time</th><th className="p-3 font-medium">Check-out time</th><th className="p-3 font-medium">Source</th></tr></thead><tbody>{todayVisits.map((item) => <VisitRow key={item.visit.id} item={item}/>)}</tbody></table>{todayTotal > todayVisits.length ? <p className="border-t p-3 text-center text-xs text-muted-foreground">Showing the latest {todayVisits.length} of {todayTotal} visits today.</p> : null}</div>}
      </CardContent></Card>
    </>}
    <ManualVisitDialog open={manualOpen} onOpenChange={setManualOpen} branchId={activeBranchId} canManage={canManage && academicEnabled && branchCanStartVisit} onSuccess={(student) => toast.success(`Manual check-in recorded for ${student.first_name} ${student.last_name ?? ""}`.trim())}/>
  </div>
}
