export type CalendarView = "day" | "week" | "month" | "list"

export function localDate(value: string, timezone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(value))
  const fields = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${fields.year}-${fields.month}-${fields.day}`
}

export function localDateTime(value: string, timezone: string): string {
  const parts = new Intl.DateTimeFormat("sv-SE", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(value))
  const fields = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${fields.year}-${fields.month}-${fields.day}T${fields.hour}:${fields.minute}`
}

export function instituteDateTimeToIso(value: string, timezone: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value)
  if (!match) throw new Error("Enter a valid date and time.")
  const [, year, month, day, hour, minute] = match
  const local = Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute))
  const offsetText = (date: Date) => new Intl.DateTimeFormat("en", { timeZone: timezone, timeZoneName: "longOffset" }).formatToParts(date).find((part) => part.type === "timeZoneName")?.value ?? "GMT"
  const offsetFor = (date: Date) => {
    const offset = /^GMT([+-])(\d{2}):(\d{2})$/.exec(offsetText(date))
    return offset ? (offset[1] === "+" ? 1 : -1) * (Number(offset[2]) * 60 + Number(offset[3])) : 0
  }
  const instant = new Date(local - offsetFor(new Date(local)) * 60_000)
  if (localDateTime(instant.toISOString(), timezone) !== value) throw new Error("That local time does not exist because of a daylight-saving change.")
  return instant.toISOString()
}

export function dateRangeForView(view: CalendarView, selectedDate: string): { from: string; to: string } {
  const date = new Date(`${selectedDate}T00:00:00.000Z`)
  if (view === "day") return { from: selectedDate, to: selectedDate }
  const weekStart = new Date(date)
  const weekday = weekStart.getUTCDay() || 7
  weekStart.setUTCDate(weekStart.getUTCDate() - weekday + 1)
  if (view === "week") {
    const end = new Date(weekStart)
    end.setUTCDate(end.getUTCDate() + 6)
    return { from: weekStart.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) }
  }
  const first = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1))
  const startDay = first.getUTCDay() || 7
  first.setUTCDate(first.getUTCDate() - startDay + 1)
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0))
  const endDay = last.getUTCDay() || 7
  last.setUTCDate(last.getUTCDate() + (7 - endDay))
  return { from: first.toISOString().slice(0, 10), to: last.toISOString().slice(0, 10) }
}

export function shiftLocalDate(value: string, days: number): string {
  const date = new Date(`${value}T00:00:00.000Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export function monthGrid(from: string, to: string): string[] {
  const dates: string[] = []
  for (let cursor = from; cursor <= to; cursor = shiftLocalDate(cursor, 1)) dates.push(cursor)
  return dates
}

export function startOfDayIso(date: string, timezone: string): string {
  return instituteDateTimeToIso(`${date}T00:00`, timezone)
}

export function startOfNextDayIso(date: string, timezone: string): string {
  return startOfDayIso(shiftLocalDate(date, 1), timezone)
}

export function formatLectureDate(value: string, timezone: string, options: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }): string {
  return new Intl.DateTimeFormat(undefined, { ...options, timeZone: timezone }).format(new Date(value))
}

export function formatClock(value: string, timezone: string): string {
  return new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", timeZone: timezone }).format(new Date(value))
}
