"use client"

import { CircleAlertIcon, Loader2Icon, RefreshCwIcon } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

import { getTimetableErrorMessage } from "../errors"
import { formatDateOnly, getWeekdayName } from "../date-utils"
import type { AcademicTimetable, GenerateLecturesResult, TimetableLifecycleAction } from "../types"

type LifecycleDialogProps = {
  schedule: AcademicTimetable | null
  action: TimetableLifecycleAction | null
  open: boolean
  onOpenChange: (open: boolean) => void
  isPending: boolean
  error: unknown
  onConfirm: () => Promise<void>
}

const lifecycleCopy: Record<TimetableLifecycleAction, { title: string; confirm: string; description: string; destructive?: boolean }> = {
  deactivate: { title: "Deactivate timetable", confirm: "Deactivate", description: "This stops the recurring schedule from being used for future lecture generation. Existing generated lectures and attendance remain unchanged." },
  reactivate: { title: "Reactivate timetable", confirm: "Reactivate", description: "The backend will check whether this schedule can be used again. Conflicts may prevent reactivation." },
  archive: { title: "Archive timetable", confirm: "Archive timetable", description: "Archiving is terminal. This schedule becomes read-only; existing lectures and attendance remain preserved.", destructive: true },
}

export function TimetableLifecycleDialog({ schedule, action, open, onOpenChange, isPending, error, onConfirm }: LifecycleDialogProps) {
  if (!schedule || !action) return null
  const copy = lifecycleCopy[action]
  async function confirm() {
    try { await onConfirm() } catch { /* The mutation error is rendered below. */ }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>{copy.title}</DialogTitle><DialogDescription>{copy.description}</DialogDescription></DialogHeader>
        <p className="text-sm font-medium">{getWeekdayName(schedule.day_of_week)} · {schedule.start_time.slice(0, 5)}–{schedule.end_time.slice(0, 5)}</p>
        {error ? <Alert variant="destructive"><CircleAlertIcon /><AlertDescription>{getTimetableErrorMessage(error)}</AlertDescription></Alert> : null}
        <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button variant={copy.destructive ? "destructive" : "default"} disabled={isPending} onClick={() => void confirm()}>{isPending ? <Loader2Icon className="animate-spin" /> : null}{copy.confirm}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

type GenerationDialogProps = {
  schedule: AcademicTimetable | null
  open: boolean
  onOpenChange: (open: boolean) => void
  result: GenerateLecturesResult | null
  error: unknown
  isPending: boolean
  onConfirm: () => Promise<void>
}

export function TimetableGenerationDialog({ schedule, open, onOpenChange, result, error, isPending, onConfirm }: GenerationDialogProps) {
  if (!schedule) return null
  async function confirm() {
    try { await onConfirm() } catch { /* The mutation error is rendered below. */ }
  }
  const failureText = error ? getTimetableErrorMessage(error, "Lecture generation failed.") : null
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!isPending) onOpenChange(next) }}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        {result ? <>
          <DialogHeader><DialogTitle>Lecture generation complete</DialogTitle><DialogDescription>The backend processed this timetable&apos;s next rolling 30-day window.</DialogDescription></DialogHeader>
          <div className="grid grid-cols-2 gap-3"><div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Generated</p><p className="text-2xl font-semibold tabular-nums">{result.generated_count}</p></div><div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Skipped</p><p className="text-2xl font-semibold tabular-nums">{result.skipped_occurrences.length}</p></div></div>
          {result.skipped_occurrences.length ? <div className="space-y-2"><h3 className="text-sm font-medium">Skipped occurrences</h3><div className="max-h-56 space-y-1 overflow-y-auto rounded-lg border p-2">{result.skipped_occurrences.map((item, index) => <div key={`${item.local_date}-${item.reason}-${index}`} className="flex justify-between gap-3 px-1 py-1 text-sm"><span>{formatDateOnly(item.local_date, { year: "numeric" })}</span><span className="text-right text-muted-foreground">{item.reason.replaceAll("_", " ")}</span></div>)}</div></div> : <p className="text-sm text-muted-foreground">No occurrences were skipped.</p>}
          <DialogFooter><Button onClick={() => onOpenChange(false)}>Done</Button></DialogFooter>
        </> : <>
          <DialogHeader><DialogTitle>Generate lectures</DialogTitle><DialogDescription>Generate this recurring timetable&apos;s lectures in the backend&apos;s next 30-day rolling window. You cannot choose custom dates. Repeating this action does not create duplicates.</DialogDescription></DialogHeader>
          <div className="rounded-lg border bg-muted/30 p-3 text-sm"><p className="font-medium">{schedule.start_time.slice(0, 5)}–{schedule.end_time.slice(0, 5)} · recurring weekday {schedule.day_of_week}</p><p className="mt-1 text-xs text-muted-foreground">The backend applies institute timezone, applicable holidays, effective dates and conflict rules.</p></div>
          {failureText ? <Alert variant="destructive"><CircleAlertIcon /><AlertDescription>{failureText}</AlertDescription></Alert> : null}
          <DialogFooter><Button variant="outline" disabled={isPending} onClick={() => onOpenChange(false)}>Cancel</Button><Button disabled={isPending} onClick={() => void confirm()}>{isPending ? <Loader2Icon className="animate-spin" /> : <RefreshCwIcon />}{isPending ? "Generating…" : "Generate next 30 days"}</Button></DialogFooter>
        </>}
      </DialogContent>
    </Dialog>
  )
}
