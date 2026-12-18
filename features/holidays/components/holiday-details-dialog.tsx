"use client"

import { CalendarDaysIcon, CircleAlertIcon, Clock3Icon } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useAcademicHolidayDetails } from "@/features/timetables/hooks/use-timetables"
import { getHolidayErrorMessage } from "../errors"

function dateLabel(date: string) {
  return new Intl.DateTimeFormat(undefined, { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${date}T00:00:00.000Z`))
}

export function HolidayDetailsDialog({ holidayId, onOpenChange, branchName }: { holidayId: string | null; onOpenChange: (open: boolean) => void; branchName?: string }) {
  const query = useAcademicHolidayDetails(holidayId)
  const holiday = query.data
  return <Dialog open={Boolean(holidayId)} onOpenChange={onOpenChange}><DialogContent>
    <DialogHeader><DialogTitle>{holiday?.name ?? (query.isError ? "Holiday details unavailable" : "Holiday details")}</DialogTitle><DialogDescription>{holiday ? holiday.branch_id ? branchName ?? "Branch-specific" : "Institute-wide" : "Loading the latest holiday information."}</DialogDescription></DialogHeader>
    {query.isPending ? <p className="py-4 text-sm text-muted-foreground">Loading holiday details…</p> : null}
    {query.isError ? <div className="flex gap-2 text-sm text-destructive"><CircleAlertIcon className="size-4 shrink-0"/>{getHolidayErrorMessage(query.error, "Holiday details could not be loaded.")}</div> : null}
    {holiday ? <div className="space-y-4 text-sm"><div className="flex flex-wrap items-center gap-2 rounded-lg border p-3"><CalendarDaysIcon className="size-4 text-muted-foreground"/><span>{dateLabel(holiday.start_date)}{holiday.end_date !== holiday.start_date ? ` – ${dateLabel(holiday.end_date)}` : ""}</span><Badge variant="outline" className="ml-auto">{holiday.start_date === holiday.end_date ? "1 day" : `${Math.round((Date.parse(`${holiday.end_date}T00:00:00Z`) - Date.parse(`${holiday.start_date}T00:00:00Z`)) / 86400000) + 1} days`}</Badge></div><p className="whitespace-pre-wrap text-muted-foreground">{holiday.description || "No description provided."}</p><p className="flex items-start gap-2 text-xs text-muted-foreground"><Clock3Icon className="mt-0.5 size-3.5 shrink-0"/>Holiday dates affect future timetable generation. Existing lectures and attendance are preserved.</p></div> : null}
    <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button></DialogFooter>
  </DialogContent></Dialog>
}
