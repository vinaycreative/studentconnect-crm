import {
  BellRingIcon,
  BookOpenIcon,
  CheckIcon,
  ClipboardCheckIcon,
  IndianRupeeIcon,
  TrendingUpIcon,
  UsersIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"

/*
 * Decorative product panel for the sign-in screens. A small, believable
 * "day at the institute" scene: today's overview with batches, a new
 * enquiry and a fee receipt, floating gently. Light surfaces with soft
 * tints so it feels alive without pulling focus from the form.
 * Everything here is sample content and aria-hidden.
 */

const stats = [
  { label: "Students", value: "1,248", icon: UsersIcon },
  { label: "Attendance", value: "94%", icon: ClipboardCheckIcon },
  { label: "Fees this month", value: "₹4.2L", icon: IndianRupeeIcon },
]

const batches = [
  {
    name: "JEE Advanced · Batch A",
    meta: "Physics · Room 204",
    time: "09:30",
    tone: "bg-brand",
    live: true,
  },
  {
    name: "NEET · Biology",
    meta: "Dr. Kavya Rao · Room 112",
    time: "11:00",
    tone: "bg-[var(--chart-2)]",
  },
  {
    name: "Class 10 · Mathematics",
    meta: "Ankit Verma · Room 08",
    time: "16:00",
    tone: "bg-[var(--chart-3)]",
  },
]

const weekAttendance = [
  { day: "M", value: 72 },
  { day: "T", value: 84 },
  { day: "W", value: 78 },
  { day: "T", value: 90 },
  { day: "F", value: 86 },
  { day: "S", value: 94 },
]

const funnel = [
  { label: "Enquiries", value: 86, width: "100%", tone: "bg-foreground/20" },
  {
    label: "Counselled",
    value: 54,
    width: "63%",
    tone: "bg-[var(--chart-2)]/60",
  },
  { label: "Admitted", value: 32, width: "37%", tone: "bg-brand" },
]

const floatClass =
  "motion-safe:animate-[auth-float_7s_ease-in-out_infinite] will-change-transform"

const cardClass =
  "rounded-2xl bg-background/90 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_20px_44px_-24px_rgb(0_0_0/0.22)] ring-1 ring-foreground/6 backdrop-blur-md dark:bg-background/70"

export function AuthShowcase({ className }: { className?: string }) {
  return (
    <aside
      aria-hidden
      className={cn(
        "relative isolate flex flex-col overflow-hidden rounded-[1.6rem] bg-muted/70 px-[8%] pt-20 pb-[7%] select-none dark:bg-muted/30",
        className,
      )}
    >
      {/* Soft colour washes and a faint dot grid. */}
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(34rem_26rem_at_85%_8%,color-mix(in_oklch,var(--brand)_16%,transparent),transparent_70%),radial-gradient(30rem_24rem_at_8%_92%,color-mix(in_oklch,var(--chart-2)_12%,transparent),transparent_70%)]" />
      <div className="absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_at_center,black_15%,transparent_72%)] bg-[radial-gradient(color-mix(in_oklch,var(--foreground)_12%,transparent)_1px,transparent_1px)] bg-[size:22px_22px]" />

      {/* Scene */}
      <div className="flex min-h-0 flex-1 items-center justify-center py-8">
        <div className="relative w-full max-w-[30rem] [@media(min-height:820px)]:pb-12">
          {/* Today overview */}
          <div className={cn(cardClass, "p-5")}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold">Today at your institute</p>
                <p className="text-xs text-muted-foreground">
                  3 batches · 2 classrooms in use
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-medium text-brand">
                <TrendingUpIcon className="size-3" />
                +12% this week
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              {stats.map(({ label, value, icon: Icon }) => (
                <div key={label} className="rounded-xl bg-muted/60 p-2.5">
                  <Icon className="size-3.5 text-foreground/50" />
                  <p className="mt-2 text-base font-semibold tabular-nums">
                    {value}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {label}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-4 space-y-1">
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                <BookOpenIcon className="size-3" />
                Today&apos;s batches
              </p>
              {batches.map((batch) => (
                <div
                  key={batch.name}
                  className="flex items-center gap-3 rounded-lg px-1 py-1.5"
                >
                  <span
                    className={cn(
                      "h-8 w-1 rounded-full opacity-70",
                      batch.tone,
                    )}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{batch.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {batch.meta}
                    </p>
                  </div>
                  {batch.live ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-medium text-brand">
                      <span className="relative flex size-1.5">
                        <span className="absolute inline-flex size-full rounded-full bg-brand opacity-60 motion-safe:animate-ping" />
                        <span className="relative inline-flex size-1.5 rounded-full bg-brand" />
                      </span>
                      Live
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {batch.time}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Second row: only when the panel is tall enough. */}
          <div className="mt-4 hidden grid-cols-2 gap-4 [@media(min-height:820px)]:grid">
            <div className={cn(cardClass, "p-4")}>
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold">Attendance</p>
                <span className="text-[11px] text-muted-foreground">
                  This week
                </span>
              </div>
              <div className="mt-4 flex h-16 items-end gap-1.5">
                {weekAttendance.map(({ day, value }, index) => (
                  <div
                    key={`${day}-${index}`}
                    className="flex h-full flex-1 flex-col items-center gap-1.5"
                  >
                    <span className="flex w-full flex-1 items-end">
                      <span
                        style={{ height: `${value}%` }}
                        className={cn(
                          "w-full rounded-[4px]",
                          index === weekAttendance.length - 1
                            ? "bg-brand"
                            : "bg-foreground/10",
                        )}
                      />
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {day}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className={cn(cardClass, "p-4")}>
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold">Admissions</p>
                <span className="text-[11px] text-muted-foreground">
                  December
                </span>
              </div>
              <div className="mt-3 space-y-2.5">
                {funnel.map(({ label, value, width, tone }) => (
                  <div key={label}>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-muted-foreground">{label}</span>
                      <span className="font-medium tabular-nums">{value}</span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-foreground/6">
                      <span
                        style={{ width }}
                        className={cn("block h-full rounded-full", tone)}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* New enquiry notification */}
          <div
            className={cn(
              cardClass,
              floatClass,
              "absolute -top-10 -right-12 flex w-60 items-center gap-3 p-3",
            )}
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_oklch,var(--chart-5)_14%,transparent)] text-xs font-semibold text-[color-mix(in_oklch,var(--chart-5)_75%,var(--foreground))]">
              PS
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1 text-xs font-semibold">
                <BellRingIcon className="size-3 text-brand" />
                New enquiry
              </p>
              <p className="truncate text-xs text-muted-foreground">
                Priya Shah · Class 11 Science
              </p>
            </div>
            <span className="self-start text-[10px] text-muted-foreground">
              now
            </span>
          </div>

          {/* Fee received */}
          <div
            className={cn(
              cardClass,
              floatClass,
              "absolute -bottom-14 -left-12 flex w-56 [@media(min-height:820px)]:-bottom-2 items-center gap-3 p-3 [animation-delay:-3.5s]",
            )}
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand text-brand-foreground">
              <CheckIcon className="size-4" strokeWidth={2.5} />
            </span>
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Fee received</p>
              <p className="text-sm font-semibold tabular-nums">₹12,500</p>
              <p className="truncate text-[11px] text-muted-foreground">
                Aarav Mehta · Term 2
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Headline */}
      <div className="shrink-0 space-y-3">
        <p className="max-w-md text-[1.65rem] leading-tight font-semibold tracking-tight text-balance">
          Your whole institute, in one place.
        </p>
        <div className="flex flex-wrap gap-2">
          {["Admissions", "Batches", "Attendance", "Fees"].map((item) => (
            <span
              key={item}
              className="rounded-full bg-background/70 px-3 py-1 text-xs text-foreground/70 ring-1 ring-foreground/8 backdrop-blur-sm"
            >
              {item}
            </span>
          ))}
        </div>
      </div>
    </aside>
  )
}
