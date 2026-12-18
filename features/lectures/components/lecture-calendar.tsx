"use client"

import { CalendarDaysIcon, Clock3Icon, DoorOpenIcon, UserRoundIcon } from "lucide-react"
import { Skeleton } from "@/components/ui/skeleton"
import type { AcademicHoliday } from "@/features/timetables"
import type { Lecture } from "../schema"
import { dateRangeForView, formatClock, formatLectureDate, localDate, monthGrid, type CalendarView } from "../date-utils"
import { LectureStatusBadge } from "./lecture-status-badge"

export type LectureCalendarEntry = {
  lecture: Lecture
  branchId: string | null
  branchName: string
  courseName: string
  batchName: string
  subjectName: string
  teacherName: string
  roomName: string
}

type Props = {
  view: Exclude<CalendarView, "list">
  selectedDate: string
  timezone: string
  entries: LectureCalendarEntry[]
  holidays: AcademicHoliday[]
  loading: boolean
  onDateChange: (date: string) => void
  onSelect: (lecture: Lecture) => void
  onHolidaySelect: (holiday: AcademicHoliday) => void
}

const DAY_START = 6
const DAY_END = 22
const HOUR_HEIGHT = 56
const statusColors: Record<Lecture["status"], string> = {
  scheduled: "border-sky-700/20 bg-sky-50 text-sky-950 dark:border-sky-300/20 dark:bg-sky-300/10 dark:text-sky-100",
  in_progress: "border-emerald-700/20 bg-emerald-50 text-emerald-950 dark:border-emerald-300/20 dark:bg-emerald-300/10 dark:text-emerald-100",
  completed: "border-border bg-muted/70 text-foreground",
  cancelled: "border-destructive/25 bg-destructive/5 text-destructive line-through decoration-destructive/50",
}

function dayLabel(date: string) {
  return new Intl.DateTimeFormat(undefined, { weekday: "short", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`))
}

function minuteOfDay(timestamp: string, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(timestamp))
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return Number(values.hour) * 60 + Number(values.minute)
}

function assignLanes(entries: LectureCalendarEntry[], timezone: string) {
  const sorted = entries.map((entry) => ({
    entry,
    start: minuteOfDay(entry.lecture.starts_at, timezone),
    end: minuteOfDay(entry.lecture.ends_at, timezone),
    lane: 0,
  })).sort((a, b) => a.start - b.start || a.end - b.end)
  const laneEnds: number[] = []
  for (const item of sorted) {
    let lane = laneEnds.findIndex((end) => end <= item.start)
    if (lane < 0) lane = laneEnds.length
    item.lane = lane
    laneEnds[lane] = item.end
  }
  return sorted.map((item) => ({ ...item, laneCount: laneEnds.length }))
}

function HolidayLabel({ holidays, onSelect }: { holidays: AcademicHoliday[]; onSelect: (holiday: AcademicHoliday) => void }) {
  return holidays.length ? <div className="relative z-20 flex flex-wrap gap-1 border-b border-amber-700/15 bg-amber-50 px-2 py-1 dark:border-amber-200/15 dark:bg-amber-200/[0.04]">{holidays.map((holiday) => <button type="button" key={holiday.id} title={`${holiday.name} · view holiday details`} onClick={() => onSelect(holiday)} className="max-w-full truncate rounded bg-amber-100 px-1.5 py-0.5 text-left text-[10px] text-amber-950 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:bg-amber-200/10 dark:text-amber-100">{holiday.name}</button>)}</div> : null
}

export function LectureCalendar({ view, selectedDate, timezone, entries, holidays, loading, onDateChange, onSelect, onHolidaySelect }: Props) {
  if (loading) return <div className="space-y-3 p-4"><Skeleton className="h-10 w-full"/><Skeleton className="h-[620px] w-full"/></div>
  const range = dateRangeForView(view, selectedDate)
  const dates = view === "day" ? [selectedDate] : view === "week" ? monthGrid(range.from, range.to) : monthGrid(range.from, range.to)
  const lecturesForDate = (date: string) => entries.filter(({ lecture }) => localDate(lecture.starts_at, timezone) === date).sort((a, b) => a.lecture.starts_at.localeCompare(b.lecture.starts_at))
  const holidaysForDate = (date: string) => holidays.filter((holiday) => holiday.start_date <= date && holiday.end_date >= date)

  if (view === "month") {
    const month = selectedDate.slice(0, 7)
    return <div className="overflow-x-auto">
      <div className="min-w-[760px]">
        <div className="grid grid-cols-7 border-b bg-muted/30">{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => <div key={day} className="border-r px-3 py-2 text-xs font-medium text-muted-foreground last:border-r-0">{day}</div>)}</div>
        <div className="grid grid-cols-7">
          {dates.map((date) => {
            const dayEntries = lecturesForDate(date)
            const dayHolidays = holidaysForDate(date)
            const currentMonth = date.slice(0, 7) === month
            return <div key={date} className={`min-h-36 border-b border-r p-2 last:border-r-0 ${!currentMonth ? "bg-muted/20" : ""}`}>
              <button type="button" onClick={() => onDateChange(date)} className={`mb-2 grid size-7 place-items-center rounded-full text-xs hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${date === selectedDate ? "bg-primary font-semibold text-primary-foreground hover:bg-primary" : currentMonth ? "text-foreground" : "text-muted-foreground"}`}>{Number(date.slice(-2))}</button>
              {dayHolidays.map((holiday) => <button key={holiday.id} type="button" title={`${holiday.name} · view details`} onClick={() => onHolidaySelect(holiday)} className="mb-1 block max-w-full truncate rounded bg-amber-100 px-1.5 py-1 text-left text-[10px] text-amber-950 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:bg-amber-200/10 dark:text-amber-100">{holiday.name}</button>)}
              <div className="space-y-1">{dayEntries.slice(0, 3).map(({ lecture, subjectName, batchName, teacherName }) => <button key={lecture.id} type="button" title={`${formatClock(lecture.starts_at, timezone)} · ${subjectName} · ${batchName} · ${teacherName}`} onClick={() => onSelect(lecture)} className={`block w-full truncate rounded border px-1.5 py-1 text-left text-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${statusColors[lecture.status]}`}><span className="font-medium">{formatClock(lecture.starts_at, timezone)}</span> {lecture.title || subjectName} · {batchName}</button>)}{dayEntries.length > 3 ? <button type="button" className="text-[10px] text-muted-foreground underline" onClick={() => onDateChange(date)}>+{dayEntries.length - 3} more</button> : null}</div>
            </div>
          })}
        </div>
      </div>
    </div>
  }

  const visibleDates = view === "day" ? dates : monthGrid(range.from, range.to)
  const gridWidth = view === "day" ? "min-w-[700px]" : "min-w-[1120px]"
  return <div className="overflow-x-auto">
    <div className={gridWidth}>
      <div className={`grid border-b border-border ${view === "day" ? "grid-cols-[64px_minmax(0,1fr)]" : "grid-cols-[64px_repeat(7,minmax(150px,1fr))]"}`}>
        <div className="border-r border-border"/>
        {visibleDates.map((date) => <button key={date} type="button" onClick={() => onDateChange(date)} aria-pressed={date === selectedDate} className={`flex h-14 flex-col items-center justify-center gap-1 border-r border-border hover:bg-accent/60 ${date === selectedDate ? "bg-accent/30" : ""}`}><span className="text-[10px] text-muted-foreground">{dayLabel(date)}</span><span className={`grid size-7 place-items-center rounded-full text-sm ${date === selectedDate ? "bg-primary font-semibold text-primary-foreground" : "text-foreground"}`}>{Number(date.slice(-2))}</span></button>)}
      </div>
      <div className={`grid ${view === "day" ? "grid-cols-[64px_minmax(0,1fr)]" : "grid-cols-[64px_repeat(7,minmax(150px,1fr))]"}`}>
        <div className="relative border-r border-border" style={{ height: (DAY_END - DAY_START) * HOUR_HEIGHT }}>{Array.from({ length: DAY_END - DAY_START + 1 }, (_, index) => <span key={index} className="absolute right-2 -translate-y-1/2 text-[10px] tabular-nums text-muted-foreground" style={{ top: index * HOUR_HEIGHT }}>{new Intl.DateTimeFormat(undefined, { hour: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(2020, 0, 1, DAY_START + index)))}</span>)}</div>
        {visibleDates.map((date) => {
          const dayEntries = lecturesForDate(date)
          const positioned = assignLanes(dayEntries, timezone)
          return <div key={date} className={`relative border-r border-border last:border-r-0 ${date === selectedDate ? "bg-accent/10" : ""}`} style={{ height: (DAY_END - DAY_START) * HOUR_HEIGHT, backgroundImage: "repeating-linear-gradient(to bottom, transparent 0, transparent 55px, color-mix(in srgb, var(--foreground) 8%, transparent) 55px, color-mix(in srgb, var(--foreground) 8%, transparent) 56px)" }}>
            <HolidayLabel holidays={holidaysForDate(date)} onSelect={onHolidaySelect}/>
            {positioned.map(({ entry, lane, laneCount, start, end }) => {
              if (end <= DAY_START * 60 || start >= DAY_END * 60) return null
              const top = Math.max(0, (start - DAY_START * 60) / 60 * HOUR_HEIGHT)
              const bottom = Math.min((DAY_END - DAY_START) * HOUR_HEIGHT, (end - DAY_START * 60) / 60 * HOUR_HEIGHT)
              const height = Math.max(38, bottom - top - 3)
              const inset = 3
              const width = `calc(${100 / laneCount}% - ${inset * 2}px)`
              const left = `calc(${lane * (100 / laneCount)}% + ${inset}px)`
              const { lecture, subjectName, batchName, teacherName, roomName } = entry
              return <button key={lecture.id} type="button" title={`${lecture.title || subjectName} · ${batchName} · ${teacherName} · ${formatClock(lecture.starts_at, timezone)}–${formatClock(lecture.ends_at, timezone)}`} onClick={() => onSelect(lecture)} className={`absolute z-10 overflow-hidden rounded-md border px-2 py-1.5 text-left text-[11px] leading-4 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${statusColors[lecture.status]}`} style={{ top, height, left, width }}>
                <span className="block truncate font-semibold">{lecture.title || subjectName}</span><span className="block truncate opacity-80">{batchName}</span>
                {height > 50 ? <span className="mt-1 flex items-center gap-1 truncate text-[10px] opacity-75"><Clock3Icon className="size-3 shrink-0"/>{formatClock(lecture.starts_at, timezone)}–{formatClock(lecture.ends_at, timezone)}</span> : null}
                {height > 76 ? <span className="mt-1 flex items-center gap-1 truncate text-[10px] opacity-75"><UserRoundIcon className="size-3 shrink-0"/>{teacherName}</span> : null}
                {height > 100 ? <span className="mt-1 flex items-center gap-1 truncate text-[10px] opacity-75"><DoorOpenIcon className="size-3 shrink-0"/>{roomName}</span> : null}
                {height > 124 ? <span className="mt-1 block"><LectureStatusBadge status={lecture.status}/></span> : null}
              </button>
            })}
            {!dayEntries.length ? null : null}
          </div>
        })}
      </div>
      <div className="flex items-center gap-2 border-t px-4 py-2 text-xs text-muted-foreground"><CalendarDaysIcon className="size-3.5"/>Each overlapping lecture remains visible in its own lane.<span className="ml-auto">Times shown in {timezone}</span></div>
    </div>
  </div>
}

export function LectureMonthHeading({ date, timezone }: { date: string; timezone: string }) {
  return <span>{formatLectureDate(`${date}T12:00:00.000Z`, timezone, { month: "long", year: "numeric" })}</span>
}
