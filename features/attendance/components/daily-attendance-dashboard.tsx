"use client"

import { CalendarDaysIcon, CircleAlertIcon, LoaderCircleIcon, RefreshCwIcon } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { InstituteBranch } from "@/features/branches/types"
import type { AcademicBatch } from "@/features/batches/types"
import type { DailyBatchAttendanceOverview } from "../academic-api"

type DailyAttendanceDashboardProps = {
  date: string
  maxDate: string
  onDateChange: (date: string) => void
  branchId: string
  onBranchChange: (branchId: string) => void
  batchId: string
  onBatchChange: (batchId: string) => void
  branches: InstituteBranch[]
  batches: AcademicBatch[]
  rows: DailyBatchAttendanceOverview[]
  isPending: boolean
  error: Error | null
  onRetry: () => void
  canManage: boolean
  onViewRoster: (row: DailyBatchAttendanceOverview) => void
  onStartAttendance: (row: DailyBatchAttendanceOverview) => void
}

export function DailyAttendanceDashboard(props: DailyAttendanceDashboardProps) {
  const totals = props.rows.reduce((total, row) => ({
    eligible: total.eligible + row.eligible,
    present: total.present + row.present,
    absent: total.absent + row.absent,
    late: total.late + row.late,
    unrecorded: total.unrecorded + row.unrecorded,
  }), { eligible: 0, present: 0, absent: 0, late: 0, unrecorded: 0 })

  return <section className="space-y-4 rounded-xl border bg-card p-4 md:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><h2 className="font-medium">Daily attendance overview</h2><p className="text-sm text-muted-foreground">Attendance by batch for the selected date and branch scope.</p></div>
      <Badge variant="outline" className="font-normal">{props.rows.length} batches</Badge>
    </div>
    <div className="grid gap-3 md:grid-cols-3">
      <label className="space-y-1.5 text-sm"><span className="text-muted-foreground">Attendance date</span><div className="relative"><CalendarDaysIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><Input className="pl-9" type="date" value={props.date} max={props.maxDate} onChange={(event) => props.onDateChange(event.target.value)}/></div></label>
      <label className="space-y-1.5 text-sm"><span className="text-muted-foreground">Branch</span><Select value={props.branchId || "all"} onValueChange={(value) => props.onBranchChange(!value || value === "all" ? "" : value)}><SelectTrigger><SelectValue placeholder="All accessible branches"/></SelectTrigger><SelectContent><SelectItem value="all">All branches</SelectItem>{props.branches.map((branch) => <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>)}</SelectContent></Select></label>
      <label className="space-y-1.5 text-sm"><span className="text-muted-foreground">Batch</span><Select value={props.batchId || "all"} onValueChange={(value) => props.onBatchChange(!value || value === "all" ? "" : value)}><SelectTrigger><SelectValue placeholder="All batches"/></SelectTrigger><SelectContent><SelectItem value="all">All batches</SelectItem>{props.batches.filter((batch) => !props.branchId || batch.branch_id === props.branchId).map((batch) => <SelectItem key={batch.id} value={batch.id}>{batch.name}</SelectItem>)}</SelectContent></Select></label>
    </div>
    {props.error ? <Alert variant="destructive"><CircleAlertIcon/><AlertTitle>Couldn’t load daily attendance</AlertTitle><AlertDescription className="flex flex-wrap items-center justify-between gap-3"><span>{props.error.message}</span><Button size="sm" variant="outline" onClick={props.onRetry}><RefreshCwIcon/>Retry</Button></AlertDescription></Alert> : <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <Metric label="Eligible students" value={totals.eligible}/><Metric label="Present" value={totals.present} tone="text-emerald-600 dark:text-emerald-400"/><Metric label="Absent" value={totals.absent} tone="text-destructive"/><Metric label="Late" value={totals.late} tone="text-amber-600 dark:text-amber-400"/><Metric label="Excused" value={props.rows.reduce((sum, row) => sum + row.excused, 0)}/><Metric label="Unrecorded" value={totals.unrecorded}/>
      </div>
      {props.isPending ? <div className="flex items-center justify-center gap-2 rounded-lg border border-dashed p-10 text-sm text-muted-foreground"><LoaderCircleIcon className="size-4 animate-spin"/>Loading batch attendance…</div> : props.rows.length === 0 ? <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">No batches are available in this branch scope.</div> : <div className="overflow-x-auto rounded-lg border"><table className="w-full text-sm"><thead className="bg-muted/50"><tr><th className="p-3 text-left font-medium">Batch</th><th className="p-3 text-left font-medium">Branch</th><th className="p-3 text-right font-medium">Eligible</th><th className="p-3 text-right font-medium">Present</th><th className="p-3 text-right font-medium">Absent</th><th className="p-3 text-right font-medium">Late</th><th className="p-3 text-right font-medium">Excused</th><th className="p-3 text-right font-medium">Unrecorded</th><th className="p-3 text-left font-medium">Session</th><th className="p-3 text-right font-medium">Action</th></tr></thead><tbody>{props.rows.map((row) => <tr key={row.batch.id} className="border-t"><td className="p-3 font-medium">{row.batch.name}</td><td className="p-3 text-muted-foreground">{row.batch.branch_name}</td><td className="p-3 text-right tabular-nums">{row.eligible}</td><td className="p-3 text-right font-medium tabular-nums text-emerald-600 dark:text-emerald-400">{row.present}</td><td className="p-3 text-right tabular-nums text-destructive">{row.absent}</td><td className="p-3 text-right tabular-nums">{row.late}</td><td className="p-3 text-right tabular-nums">{row.excused}</td><td className="p-3 text-right tabular-nums">{row.unrecorded}</td><td className="p-3"><Badge variant="outline">{row.session ? row.session.status.replace(/^\w/, (letter) => letter.toUpperCase()) : "Not started"}</Badge></td><td className="p-3 text-right">{row.session ? <Button size="sm" variant="outline" onClick={() => props.onViewRoster(row)}>View roster</Button> : props.canManage ? <Button size="sm" variant="outline" disabled={!row.eligible} onClick={() => props.onStartAttendance(row)}>Start attendance</Button> : <span className="text-xs text-muted-foreground">No session</span>}</td></tr>)}</tbody></table></div>}
      <p className="text-xs text-muted-foreground">Missing marks remain unrecorded; they are not counted as absent. Totals include date-eligible students in accessible batches.</p>
    </>}
  </section>
}

function Metric({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return <Card size="sm"><CardContent className="p-3"><p className="text-xs text-muted-foreground">{label}</p><p className={`mt-1 text-2xl font-semibold tabular-nums ${tone ?? ""}`}>{value}</p></CardContent></Card>
}
