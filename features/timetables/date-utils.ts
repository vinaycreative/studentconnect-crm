import { WEEKDAY_LABELS } from "./types"

export function getDateInTimezone(timezone: string, now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now)
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day}`
}

export function getWeekStart(date: string): string {
  const parsed = new Date(`${date}T00:00:00.000Z`)
  const day = parsed.getUTCDay() || 7
  parsed.setUTCDate(parsed.getUTCDate() - day + 1)
  return parsed.toISOString().slice(0, 10)
}

export function shiftDate(date: string, days: number): string {
  const parsed = new Date(`${date}T00:00:00.000Z`)
  parsed.setUTCDate(parsed.getUTCDate() + days)
  return parsed.toISOString().slice(0, 10)
}

export function getWeekDates(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, index) => shiftDate(weekStart, index))
}

export function getMonthGridDates(month: string): string[] {
  const firstDay = `${month.slice(0, 7)}-01`
  const gridStart = getWeekStart(firstDay)
  return Array.from({ length: 6 }, (_, index) => getWeekDates(shiftDate(gridStart, index * 7))).flat()
}

export function shiftMonth(date: string, months: number): string {
  const parsed = new Date(`${date.slice(0, 7)}-01T00:00:00.000Z`)
  parsed.setUTCMonth(parsed.getUTCMonth() + months)
  return parsed.toISOString().slice(0, 10)
}

export function formatMonthYear(value: string): string {
  return new Intl.DateTimeFormat(undefined, { timeZone: "UTC", month: "long", year: "numeric" })
    .format(new Date(`${value.slice(0, 7)}-01T00:00:00.000Z`))
}

export function getIsoWeekday(value: string): number {
  const day = new Date(`${value}T00:00:00.000Z`).getUTCDay()
  return day === 0 ? 7 : day
}

export function formatDateOnly(value: string, options?: Intl.DateTimeFormatOptions): string {
  const date = new Date(`${value}T00:00:00.000Z`)
  return new Intl.DateTimeFormat(undefined, {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    ...options,
  }).format(date)
}

export function formatTime(value: string): string {
  const [rawHour, minute] = value.split(":")
  const hour = Number(rawHour)
  return `${hour % 12 || 12}:${minute} ${hour >= 12 ? "PM" : "AM"}`
}

export function getWeekdayName(day: number, short = false): string {
  return WEEKDAY_LABELS.find((item) => item.value === day)?.[short ? "short" : "full"] ?? "Unknown"
}

export function overlapsWeek(effectiveFrom: string, effectiveUntil: string | null, weekStart: string): boolean {
  const weekEnd = shiftDate(weekStart, 6)
  return effectiveFrom <= weekEnd && (!effectiveUntil || effectiveUntil >= weekStart)
}
