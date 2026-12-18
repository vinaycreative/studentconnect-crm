"use client"

import { CalendarDaysIcon, Clock3Icon, DoorOpenIcon, UserRoundIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import type { AcademicHoliday, AcademicTimetable, TimetableStatus } from "../types"
import { formatDateOnly, formatTime, getWeekDates, getWeekdayName, shiftDate } from "../date-utils"
import { TimetableStatusBadge } from "./timetable-status-badge"

export type TimetableDisplayEntry = {
  schedule: AcademicTimetable
  branchId: string | null
  branchName: string
  courseName: string
  batchName: string
  batchCode: string
  teacherName: string
  subjectName: string
  roomName: string
}

export function TimetableWeekSkeleton() {
  return <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-7">{Array.from({ length: 7 }).map((_, index) => <div key={index} className="space-y-3 rounded-lg border p-3"><Skeleton className="h-5 w-24" /><Skeleton className="h-20 w-full" /><Skeleton className="h-20 w-full" /></div>)}</div>
}

export function TimetableWeekView({ weekStart, entries, holidays, isLoading, onSelect }: {
  weekStart: string
  entries: TimetableDisplayEntry[]
  holidays: AcademicHoliday[]
  isLoading?: boolean
  onSelect: (schedule: AcademicTimetable) => void
}) {
  if (isLoading) return <TimetableWeekSkeleton />
  const dates = getWeekDates(weekStart)
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">Overlapping schedules stay visible in the same day column and are listed by start time.</p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-7">
        {dates.map((date, index) => {
          const weekday = index + 1
          const dayEntries = entries.filter((entry) => entry.schedule.day_of_week === weekday && entry.schedule.effective_from <= date && (!entry.schedule.effective_until || entry.schedule.effective_until >= date))
          const dayHolidays = holidays.filter((holiday) => holiday.start_date <= date && holiday.end_date >= date)
          return (
            <section key={date} aria-label={`${getWeekdayName(weekday)} ${date}`} className="min-w-0 rounded-lg border bg-card">
              <header className="border-b px-3 py-2.5">
                <p className="text-sm font-medium">{getWeekdayName(weekday, true)} <span className="font-normal text-muted-foreground">{formatDateOnly(date)}</span></p>
                {dayHolidays.length ? <p className="mt-1 text-[11px] leading-4 text-amber-700 dark:text-amber-300">{dayHolidays.length === 1 ? dayHolidays[0].name : `${dayHolidays.length} holidays`} · generation suppressed</p> : null}
              </header>
              <div className="space-y-2 p-2">
                {dayEntries.length ? dayEntries.map(({ schedule, branchId, branchName, courseName, batchName, batchCode, teacherName, subjectName, roomName }) => {
                  const applicableHoliday = dayHolidays.find((holiday) => holiday.branch_id === null || holiday.branch_id === branchId)
                  return <button key={schedule.id} type="button" onClick={() => onSelect(schedule)} className="group w-full rounded-md border border-l-2 border-l-brand/70 bg-muted/30 p-2 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="flex items-start justify-between gap-1"><span className="inline-flex items-center gap-1 text-xs font-semibold tabular-nums"><Clock3Icon className="size-3" />{formatTime(schedule.start_time)}–{formatTime(schedule.end_time)}</span><TimetableStatusBadge status={schedule.status as TimetableStatus} /></span>
                    <span className="mt-2 block truncate text-sm font-medium">{subjectName}</span>
                    <span className="mt-1 block truncate text-xs text-muted-foreground">{batchName} · {batchCode}</span>
                    <span className="mt-2 flex items-center gap-1 truncate text-[11px] text-muted-foreground"><UserRoundIcon className="size-3 shrink-0" />{teacherName}</span>
                    <span className="mt-1 flex items-center gap-1 truncate text-[11px] text-muted-foreground"><DoorOpenIcon className="size-3 shrink-0" />{roomName}</span>
                    <span className="mt-2 flex flex-wrap gap-1"><Badge variant="outline" className="max-w-full truncate text-[10px]">{courseName}</Badge><Badge variant="outline" className="max-w-full truncate text-[10px]">{branchName}</Badge></span>
                    {applicableHoliday ? <span className="mt-2 block text-[10px] text-amber-700 dark:text-amber-300">{applicableHoliday.name} · no generated lecture</span> : null}
                  </button>
                }) : <div className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-md border border-dashed px-2 text-center text-xs text-muted-foreground"><CalendarDaysIcon className="size-4" />No schedule</div>}
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}

export function WeekNavigator({ weekStart, onChange }: { weekStart: string; onChange: (offset: number) => void }) {
  const weekEnd = shiftDate(weekStart, 6)
  return <div className="flex flex-wrap items-center gap-2">
    <Button variant="outline" size="sm" onClick={() => onChange(-1)} aria-label="Previous week">Previous</Button>
    <span className="min-w-40 text-center text-sm font-medium">{formatDateOnly(weekStart, { year: "numeric" })} – {formatDateOnly(weekEnd, { year: "numeric" })}</span>
    <Button variant="outline" size="sm" onClick={() => onChange(1)} aria-label="Next week">Next</Button>
    <Button variant="ghost" size="sm" onClick={() => onChange(0)}>This week</Button>
  </div>
}
