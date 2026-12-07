import { CalendarDaysIcon, TrendingUpIcon } from "lucide-react"

import { cn } from "@/lib/utils"

/*
 * Decorative product panel for the auth screens. Everything here is
 * illustrative (aria-hidden) — sample cards that hint at what the CRM does.
 * Rendered with the dark palette in both themes.
 */

const weekDays = [
  { day: "Sun", date: 22 },
  { day: "Mon", date: 23 },
  { day: "Tue", date: 24 },
  { day: "Wed", date: 25, active: true },
  { day: "Thu", date: 26 },
  { day: "Fri", date: 27 },
  { day: "Sat", date: 28 },
]

const people = [
  { initials: "AR", tone: "bg-chart-2" },
  { initials: "PK", tone: "bg-chart-3" },
  { initials: "SM", tone: "bg-chart-5" },
  { initials: "VJ", tone: "bg-chart-4" },
]

const attendanceBars = [52, 68, 61, 80, 74, 90, 94]

function Avatar({
  initials,
  tone,
  className,
}: {
  initials: string
  tone: string
  className?: string
}) {
  return (
    <span
      className={cn(
        "flex items-center justify-center rounded-full font-semibold text-white ring-2 ring-sidebar",
        tone,
        className
      )}
    >
      {initials}
    </span>
  )
}

export function AuthShowcase({ className }: { className?: string }) {
  return (
    <aside
      aria-hidden
      className={cn(
        "dark relative isolate overflow-hidden rounded-[1.6rem] bg-sidebar text-foreground select-none",
        className
      )}
    >
      {/* Colour mesh */}
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(42rem_30rem_at_85%_5%,color-mix(in_oklch,var(--brand)_45%,transparent),transparent_60%),radial-gradient(36rem_30rem_at_5%_95%,color-mix(in_oklch,var(--chart-2)_35%,transparent),transparent_60%),radial-gradient(22rem_18rem_at_60%_60%,color-mix(in_oklch,var(--chart-3)_16%,transparent),transparent_70%)]" />
      {/* Fine grid */}
      <div className="absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_75%)] bg-[linear-gradient(to_right,color-mix(in_oklch,var(--foreground)_7%,transparent)_1px,transparent_1px),linear-gradient(to_bottom,color-mix(in_oklch,var(--foreground)_7%,transparent)_1px,transparent_1px)] bg-[size:48px_48px]" />
      {/* Orbit rings */}
      <div className="absolute top-1/2 left-1/2 -z-10 size-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-foreground/[0.06]" />
      <div className="absolute top-1/2 left-1/2 -z-10 size-[380px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-foreground/[0.08]" />

      {/* Batch card (stacked) */}
      <div className="absolute top-[8%] left-[8%]">
        <div className="absolute top-12 left-10 w-64 rounded-2xl bg-foreground/[0.07] px-5 pt-9 pb-4 text-sm text-muted-foreground ring-1 ring-foreground/10 backdrop-blur-md">
          Physics · Room 204
        </div>
        <div className="relative w-64 rounded-2xl bg-brand px-5 py-4 text-brand-foreground shadow-[0_20px_40px_-15px_color-mix(in_oklch,var(--brand)_70%,transparent)]">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-semibold">JEE Advanced · Batch A</p>
            <span className="mt-1 size-2 rounded-full bg-brand-foreground" />
          </div>
          <p className="mt-1 text-xs opacity-80">09:30 – 11:00 am</p>
        </div>
      </div>

      {/* Attendance stat */}
      <div className="absolute top-[9%] right-[7%] w-52 rounded-2xl bg-foreground/[0.07] p-4 ring-1 ring-foreground/10 backdrop-blur-md">
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">Attendance today</p>
          <TrendingUpIcon className="size-3.5 text-brand" />
        </div>
        <p className="mt-1 text-2xl font-semibold tabular-nums">94%</p>
        <div className="mt-3 flex h-10 items-end gap-1.5">
          {attendanceBars.map((height, index) => (
            <span
              key={index}
              style={{ height: `${height}%` }}
              className={cn(
                "flex-1 rounded-sm",
                index === attendanceBars.length - 1
                  ? "bg-brand"
                  : "bg-foreground/15"
              )}
            />
          ))}
        </div>
      </div>

      {/* Avatar cluster */}
      <div className="absolute top-[29%] right-[8%] h-40 w-44">
        <Avatar
          initials="AR"
          tone="bg-chart-2"
          className="absolute top-0 left-0 size-20 text-lg ring-4"
        />
        <Avatar
          initials="PK"
          tone="bg-chart-3"
          className="absolute top-8 right-0 size-16 text-base ring-4"
        />
        <Avatar
          initials="SM"
          tone="bg-chart-5"
          className="absolute bottom-0 left-8 size-12 text-sm ring-4"
        />
      </div>

      {/* Headline */}
      <div className="absolute top-[34%] left-[8%] max-w-[min(17rem,44%)] space-y-2">
        <p className="text-3xl leading-tight font-medium tracking-tight text-balance">
          Your whole institute, in one place.
        </p>
        <p className="text-sm text-muted-foreground">
          Admissions, batches, attendance and fees.
        </p>
      </div>

      {/* Week calendar */}
      <div className="absolute top-[57%] right-[7%] left-[26%] overflow-hidden rounded-2xl bg-foreground/[0.08] ring-1 ring-foreground/10 backdrop-blur-md">
        <div className="grid grid-cols-7 px-4 pt-4 pb-3 text-center">
          {weekDays.map(({ day, date, active }) => (
            <div key={day} className="space-y-1.5">
              <p
                className={cn(
                  "text-xs",
                  active ? "text-brand" : "text-muted-foreground"
                )}
              >
                {day}
              </p>
              <p
                className={cn(
                  "mx-auto flex size-9 items-center justify-center rounded-full text-lg tabular-nums",
                  active && "bg-brand font-semibold text-brand-foreground"
                )}
              >
                {date}
              </p>
            </div>
          ))}
        </div>
        <div className="ml-auto h-14 w-1/2 bg-[repeating-linear-gradient(135deg,color-mix(in_oklch,var(--foreground)_14%,transparent)_0_2px,transparent_2px_10px)]" />
      </div>

      {/* Meeting card */}
      <div className="absolute bottom-[8%] left-[8%] w-72 rounded-2xl bg-foreground p-5 text-background shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">Parent–teacher meeting</p>
            <p className="mt-0.5 text-xs opacity-60">12:00 – 01:00 pm</p>
          </div>
          <CalendarDaysIcon className="size-4 text-brand" />
        </div>
        <div className="mt-5 flex items-center justify-between">
          <div className="flex -space-x-2">
            {people.map((person) => (
              <Avatar
                key={person.initials}
                initials={person.initials}
                tone={person.tone}
                className="size-8 text-[10px] ring-foreground"
              />
            ))}
          </div>
          <span className="rounded-full bg-brand/15 px-2.5 py-1 text-xs font-medium text-brand">
            12 joined
          </span>
        </div>
      </div>
    </aside>
  )
}
