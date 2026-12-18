"use client"

import { useMemo, useState } from "react"
import {
  CalendarDaysIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Clock3Icon,
  DoorOpenIcon,
  UserRoundIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import type { AcademicHoliday, AcademicTimetable, TimetableStatus } from "../types"
import {
  formatDateOnly,
  formatMonthYear,
  formatTime,
  getIsoWeekday,
  getMonthGridDates,
  getWeekDates,
  shiftMonth,
} from "../date-utils"
import { TimetableStatusBadge } from "./timetable-status-badge"
import type { TimetableDisplayEntry } from "./timetable-week-view"

const DAY_HEADERS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
const START_HOUR = 6
const END_HOUR = 22
const HOUR_HEIGHT = 64
const TIME_GRID_HEIGHT = (END_HOUR - START_HOUR) * HOUR_HEIGHT
const EVENT_COLORS = [
  "border-violet-200 bg-violet-50 text-violet-950 hover:bg-violet-100 dark:border-violet-300/30 dark:bg-violet-500/20 dark:text-violet-50 dark:hover:bg-violet-500/30",
  "border-teal-200 bg-teal-50 text-teal-950 hover:bg-teal-100 dark:border-teal-300/30 dark:bg-teal-500/20 dark:text-teal-50 dark:hover:bg-teal-500/30",
  "border-amber-200 bg-amber-50 text-amber-950 hover:bg-amber-100 dark:border-amber-300/30 dark:bg-amber-500/20 dark:text-amber-50 dark:hover:bg-amber-500/30",
  "border-sky-200 bg-sky-50 text-sky-950 hover:bg-sky-100 dark:border-sky-300/30 dark:bg-sky-500/20 dark:text-sky-50 dark:hover:bg-sky-500/30",
  "border-rose-200 bg-rose-50 text-rose-950 hover:bg-rose-100 dark:border-rose-300/30 dark:bg-rose-500/20 dark:text-rose-50 dark:hover:bg-rose-500/30",
]

function isScheduleOnDate(schedule: AcademicTimetable, date: string): boolean {
  return schedule.day_of_week === getIsoWeekday(date)
    && schedule.effective_from <= date
    && (!schedule.effective_until || schedule.effective_until >= date)
}

function dateLabel(value: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(undefined, { timeZone: "UTC", ...options })
    .format(new Date(`${value}T00:00:00.000Z`))
}

function hourLabel(hour: number): string {
  return new Intl.DateTimeFormat(undefined, { timeZone: "UTC", hour: "numeric" })
    .format(new Date(Date.UTC(2020, 0, 1, hour)))
}

function scheduleMinutes(value: string): number {
  const [hour, minute] = value.split(":").map(Number)
  return hour * 60 + minute
}

function assignLanes(entries: TimetableDisplayEntry[]) {
  const sorted = [...entries].sort((a, b) => a.schedule.start_time.localeCompare(b.schedule.start_time))
  const laneEnds: number[] = []
  const positioned = sorted.map((entry) => {
    const start = scheduleMinutes(entry.schedule.start_time)
    const end = scheduleMinutes(entry.schedule.end_time)
    let lane = laneEnds.findIndex((laneEnd) => laneEnd <= start)
    if (lane < 0) lane = laneEnds.length
    laneEnds[lane] = end
    return { entry, lane, start, end }
  })
  return positioned.map((item) => ({ ...item, laneCount: laneEnds.length }))
}

function useEntryColors(entries: TimetableDisplayEntry[]) {
  return useMemo(() => new Map(entries.map((entry) => {
    const hash = [...entry.schedule.id].reduce((sum, character) => sum + character.charCodeAt(0), 0)
    return [entry.schedule.id, EVENT_COLORS[hash % EVENT_COLORS.length]]
  })), [entries])
}

export function TimetableCalendarView({
  weekStart,
  selectedDate,
  today,
  entries,
  holidays,
  isLoading,
  branchId,
  onDateChange,
  onWeekChange,
  onToday,
  onSelect,
  onHolidaySelect,
}: {
  weekStart: string
  selectedDate: string
  today: string
  entries: TimetableDisplayEntry[]
  holidays: AcademicHoliday[]
  isLoading?: boolean
  branchId?: string
  onDateChange: (date: string) => void
  onWeekChange: (weeks: number) => void
  onToday: () => void
  onSelect: (schedule: AcademicTimetable) => void
  onHolidaySelect: (holiday: AcademicHoliday) => void
}) {
  const [monthOverride, setMonthOverride] = useState<string | null>(null)
  const displayMonth = monthOverride ?? selectedDate.slice(0, 7)
  function selectDate(date: string) {
    setMonthOverride(null)
    onDateChange(date)
  }
  function changeWeek(weeks: number) {
    setMonthOverride(null)
    onWeekChange(weeks)
  }
  function goToday() {
    setMonthOverride(null)
    onToday()
  }

  const monthDates = useMemo(() => getMonthGridDates(displayMonth), [displayMonth])
  const weekDates = getWeekDates(weekStart)
  const colors = useEntryColors(entries)
  const selectedEntries = entries.filter((entry) => isScheduleOnDate(entry.schedule, selectedDate))
  const weekOccurrences = weekDates.flatMap((date) => entries.filter(({ schedule }) => isScheduleOnDate(schedule, date)))
  const rangeLabel = `${formatDateOnly(weekStart, { month: "short", day: "numeric" })} – ${formatDateOnly(weekDates[6], { month: "short", day: "numeric", year: "numeric" })}`
  const applicableHolidays = holidays.filter((holiday) => holiday.start_date <= selectedDate && holiday.end_date >= selectedDate && (!holiday.branch_id || !branchId || holiday.branch_id === branchId))

  if (isLoading) {
    return <div className="grid min-h-[680px] gap-0 sm:grid-cols-[220px_minmax(0,1fr)]">
      <div className="space-y-4 border-b border-border p-5 sm:border-b-0 sm:border-r"><Skeleton className="h-6 w-36" /><Skeleton className="h-56 w-full" /><Skeleton className="h-6 w-28" /></div>
      <div className="space-y-4 p-5"><Skeleton className="h-10 w-full" /><Skeleton className="h-[580px] w-full" /></div>
    </div>
  }

  return <div className="grid min-h-[720px] sm:grid-cols-[220px_minmax(0,1fr)]">
    <aside className="flex min-h-0 flex-col border-b border-border sm:border-b-0 sm:border-r">
      <div className="p-5">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">Calendar</h2>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon-sm" className="text-muted-foreground hover:bg-accent hover:text-accent-foreground" aria-label="Previous month" onClick={() => setMonthOverride(shiftMonth(`${displayMonth}-01`, -1).slice(0, 7))}><ChevronLeftIcon /></Button>
            <Button variant="ghost" size="icon-sm" className="text-muted-foreground hover:bg-accent hover:text-accent-foreground" aria-label="Next month" onClick={() => setMonthOverride(shiftMonth(`${displayMonth}-01`, 1).slice(0, 7))}><ChevronRightIcon /></Button>
          </div>
        </div>
        <p className="mb-4 text-base font-medium text-foreground">{formatMonthYear(`${displayMonth}-01`)}</p>
        <div className="grid grid-cols-7 gap-y-1 text-center">
          {DAY_HEADERS.map((day) => <span key={day} className="pb-2 text-[10px] font-medium text-muted-foreground">{day.slice(0, 1)}</span>)}
          {monthDates.map((date) => {
            const inMonth = date.slice(0, 7) === displayMonth
            const hasSchedule = entries.some(({ schedule }) => isScheduleOnDate(schedule, date))
            const hasHoliday = holidays.some((holiday) => holiday.start_date <= date && holiday.end_date >= date && (!holiday.branch_id || !branchId || holiday.branch_id === branchId))
            const selected = date === selectedDate
            return <button key={date} type="button" aria-label={dateLabel(date, { weekday: "long", month: "long", day: "numeric", year: "numeric" })} aria-pressed={selected} onClick={() => selectDate(date)} className={`relative mx-auto flex size-8 items-center justify-center rounded-full text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${selected ? "bg-primary font-semibold text-primary-foreground" : inMonth ? "text-foreground hover:bg-accent" : "text-muted-foreground/50 hover:bg-accent/60"} ${date === today && !selected ? "ring-1 ring-primary/40" : ""}`}>
              {Number(date.slice(-2))}
              {hasSchedule || hasHoliday ? <span className={`absolute bottom-1 size-1 rounded-full ${selected ? "bg-primary-foreground" : hasSchedule ? "bg-teal-600 dark:bg-teal-300" : "bg-amber-600 dark:bg-amber-300"}`} /> : null}
            </button>
          })}
        </div>
      </div>

      <div className="min-h-0 flex-1 border-t border-border p-5">
        <div className="mb-4 flex items-start justify-between gap-2">
          <div>
            <p className="text-sm font-semibold text-foreground">{dateLabel(selectedDate, { weekday: "short", month: "short", day: "numeric" })}</p>
            <p className="mt-1 text-xs text-muted-foreground">{selectedEntries.length} {selectedEntries.length === 1 ? "class" : "classes"}</p>
          </div>
          <CalendarDaysIcon className="mt-0.5 size-4 text-muted-foreground" />
        </div>
        {applicableHolidays.map((holiday) => <button key={holiday.id} type="button" onClick={() => onHolidaySelect(holiday)} className="mb-3 block w-full rounded-md border border-amber-700/20 bg-amber-100 px-3 py-2 text-left text-xs text-amber-950 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-amber-300/20 dark:bg-amber-300/10 dark:text-amber-100">{holiday.name}<span className="mt-1 block text-[11px] opacity-70">Holiday details · future generation only</span></button>)}
        <div className="space-y-2">
          {selectedEntries.length ? selectedEntries.sort((a, b) => a.schedule.start_time.localeCompare(b.schedule.start_time)).map(({ schedule, subjectName, batchName, teacherName, roomName }) => <button key={schedule.id} type="button" onClick={() => onSelect(schedule)} className={`w-full rounded-md border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${colors.get(schedule.id)}`}>
            <span className="flex items-center gap-1.5 text-[11px] opacity-75"><Clock3Icon className="size-3" />{formatTime(schedule.start_time)} – {formatTime(schedule.end_time)}</span>
            <span className="mt-2 block truncate text-sm font-semibold">{subjectName}</span>
            <span className="mt-1 block truncate text-xs opacity-75">{batchName}</span>
            <span className="mt-3 flex items-center gap-1.5 truncate text-[11px] opacity-75"><UserRoundIcon className="size-3 shrink-0" />{teacherName}</span>
            <span className="mt-1 flex items-center gap-1.5 truncate text-[11px] opacity-75"><DoorOpenIcon className="size-3 shrink-0" />{roomName}</span>
          </button>) : <div className="rounded-md border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">No classes scheduled for this day.</div>}
        </div>
      </div>
    </aside>

    <section className="min-w-0">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={goToday}>Today</Button>
          <div className="flex items-center">
            <Button variant="ghost" size="icon-sm" className="text-muted-foreground hover:bg-accent hover:text-accent-foreground" aria-label="Previous week" onClick={() => changeWeek(-1)}><ChevronLeftIcon /></Button>
            <Button variant="ghost" size="icon-sm" className="text-muted-foreground hover:bg-accent hover:text-accent-foreground" aria-label="Next week" onClick={() => changeWeek(1)}><ChevronRightIcon /></Button>
          </div>
          <h2 className="ml-1 text-sm font-semibold text-foreground sm:text-base">{rangeLabel}</h2>
        </div>
        <span className="text-xs text-muted-foreground">{weekOccurrences.length} {weekOccurrences.length === 1 ? "class this week" : "classes this week"}</span>
      </header>

      {weekOccurrences.length === 0 ? <div className="m-4 flex min-h-24 items-center gap-2 rounded-md border border-amber-700/15 bg-amber-50 px-4 text-xs text-amber-950 dark:border-amber-200/15 dark:bg-amber-200/[0.04] dark:text-amber-100/80"><CalendarDaysIcon className="size-4 shrink-0" />No recurring classes are scheduled this week. Choose another week or create a timetable.</div> : null}
      <div className="overflow-x-auto">
        <div className="min-w-[980px]">
          <div className="grid grid-cols-[58px_repeat(7,minmax(120px,1fr))] border-b border-border">
            <div className="border-r border-border" />
            {weekDates.map((date, index) => <button key={date} type="button" onClick={() => selectDate(date)} aria-pressed={selectedDate === date} className={`flex h-[58px] flex-col items-center justify-center gap-1 border-r border-border last:border-r-0 hover:bg-accent/60 ${selectedDate === date ? "bg-accent/40" : ""}`}>
              <span className="text-[10px] font-medium text-muted-foreground">{DAY_HEADERS[index]}</span>
              <span className={`flex size-7 items-center justify-center rounded-full text-sm ${date === today ? "bg-primary font-semibold text-primary-foreground" : selectedDate === date ? "text-foreground" : "text-muted-foreground"}`}>{Number(date.slice(-2))}</span>
            </button>)}
          </div>
          <div className="grid grid-cols-[58px_repeat(7,minmax(120px,1fr))]">
            <div className="relative border-r border-border" style={{ height: TIME_GRID_HEIGHT }}>
              {Array.from({ length: END_HOUR - START_HOUR + 1 }, (_, index) => <span key={index} className="absolute right-2 -translate-y-1/2 text-[10px] tabular-nums text-muted-foreground" style={{ top: index * HOUR_HEIGHT }}>{hourLabel(START_HOUR + index)}</span>)}
            </div>
            {weekDates.map((date) => {
              const dayEntries = entries.filter(({ schedule }) => isScheduleOnDate(schedule, date))
              const positioned = assignLanes(dayEntries)
              const dayHolidays = holidays.filter((holiday) => holiday.start_date <= date && holiday.end_date >= date && (!holiday.branch_id || !branchId || holiday.branch_id === branchId))
              return <div key={date} className={`relative border-r border-border last:border-r-0 ${selectedDate === date ? "bg-accent/20" : ""}`} style={{ height: TIME_GRID_HEIGHT, backgroundImage: "repeating-linear-gradient(to bottom, transparent 0, transparent 63px, color-mix(in srgb, var(--foreground) 8%, transparent) 63px, color-mix(in srgb, var(--foreground) 8%, transparent) 64px)" }}>
                {dayHolidays.length ? <div className="absolute inset-x-1 top-1 z-20 flex flex-col gap-0.5">{dayHolidays.map((holiday) => <button key={holiday.id} type="button" title={`${holiday.name} · view details`} onClick={() => onHolidaySelect(holiday)} className="truncate rounded-sm bg-amber-100 px-1.5 py-1 text-left text-[9px] text-amber-950 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:bg-amber-300/15 dark:text-amber-100">{holiday.name}</button>)}</div> : null}
                {positioned.map(({ entry, lane, laneCount, start, end }) => {
                  if (end <= START_HOUR * 60 || start >= END_HOUR * 60) return null
                  const top = Math.max(0, (start - START_HOUR * 60) / 60 * HOUR_HEIGHT)
                  const bottom = Math.min(TIME_GRID_HEIGHT, (end - START_HOUR * 60) / 60 * HOUR_HEIGHT)
                  const height = Math.max(40, Math.min(TIME_GRID_HEIGHT - top, bottom - top - 3))
                  const inset = 3
                  const width = `calc(${100 / laneCount}% - ${inset * 2}px)`
                  const left = `calc(${lane * (100 / laneCount)}% + ${inset}px)`
                  const { schedule, subjectName, batchName, teacherName } = entry
                  return <button key={schedule.id} type="button" title={`${subjectName} · ${batchName} · ${teacherName} · ${formatTime(schedule.start_time)}–${formatTime(schedule.end_time)}`} onClick={() => onSelect(schedule)} className={`absolute z-10 overflow-hidden rounded-md border px-2 py-1.5 text-left text-[11px] leading-4 shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${colors.get(schedule.id)} ${schedule.status !== "active" ? "opacity-60" : ""}`} style={{ top, height, left, width }}>
                    <span className="block truncate font-semibold">{subjectName}</span>
                    <span className="block truncate opacity-80">{batchName}</span>
                    {height > 52 ? <span className="mt-1 block truncate text-[10px] opacity-70">{formatTime(schedule.start_time)} · {teacherName}</span> : null}
                    {height > 78 ? <TimetableStatusBadge status={schedule.status as TimetableStatus} className="mt-1 h-4 border-border bg-background/50 px-1.5 text-[9px] text-foreground" /> : null}
                  </button>
                })}
              </div>
            })}
          </div>
        </div>
      </div>
      <footer className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border px-5 py-3 text-[11px] text-muted-foreground">
        <span>Recurring schedules repeat on their weekday</span>
        <span>•</span>
        <span>Click a class to view details</span>
        <span className="ml-auto">All times · institute timezone</span>
      </footer>
    </section>
  </div>
}
