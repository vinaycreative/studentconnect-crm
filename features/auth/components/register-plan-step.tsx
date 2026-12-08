"use client"

import { CheckIcon, SparklesIcon } from "lucide-react"

import { cn } from "@/lib/utils"

import {
  PLAN_FEATURES,
  PLAN_HIGHLIGHTS,
  SUBSCRIPTION_PLANS,
  formatInr,
  type SubscriptionPlanId,
} from "../plans"

type RegisterPlanStepProps = {
  value: SubscriptionPlanId
  onChange: (plan: SubscriptionPlanId) => void
  disabled?: boolean
}

const numberFormatter = new Intl.NumberFormat("en-IN")

/** Soft per-plan accent for the icon tile (light tints only). */
const planTone: Record<SubscriptionPlanId, string> = {
  starter:
    "bg-[color-mix(in_oklch,var(--chart-2)_12%,transparent)] text-[color-mix(in_oklch,var(--chart-2)_85%,var(--foreground))]",
  growth: "bg-brand/12 text-brand",
  professional:
    "bg-[color-mix(in_oklch,var(--chart-3)_16%,transparent)] text-[color-mix(in_oklch,var(--chart-3)_70%,var(--foreground))]",
}

/**
 * Pricing step: three yearly plans as a radio group (native radios, so arrow
 * keys and screen readers work), then the features every plan includes.
 */
export function RegisterPlanStep({
  value,
  onChange,
  disabled,
}: RegisterPlanStepProps) {
  return (
    <div className="space-y-5 [@media(min-height:900px)]:space-y-7">
      <fieldset disabled={disabled} className="min-w-0">
        <legend className="sr-only">Subscription plan</legend>
        <div className="grid gap-4 pt-3 sm:grid-cols-3">
          {SUBSCRIPTION_PLANS.map((plan, index) => {
            const selected = plan.id === value
            const Icon = plan.icon
            const monthly = Math.round(plan.priceYearly / 12)
            return (
              <label
                key={plan.id}
                className={cn(
                  "group relative flex cursor-pointer flex-col rounded-2xl border p-4 transition-[border-color,box-shadow,background-color,transform] duration-300 ease-out has-focus-visible:ring-3 has-focus-visible:ring-ring/50 has-disabled:cursor-not-allowed has-disabled:opacity-70 motion-safe:hover:-translate-y-0.5",
                  selected
                    ? "border-brand bg-[linear-gradient(180deg,color-mix(in_oklch,var(--brand)_7%,var(--card))_0%,var(--card)_55%)] shadow-[0_0_0_1px_var(--brand),0_18px_40px_-24px_color-mix(in_oklch,var(--brand)_70%,transparent)]"
                    : "border-foreground/10 bg-card hover:border-foreground/20 hover:shadow-[0_14px_30px_-22px_rgb(0_0_0/0.25)]",
                )}
              >
                <input
                  type="radio"
                  name="plan"
                  value={plan.id}
                  checked={selected}
                  onChange={() => onChange(plan.id)}
                  className="sr-only"
                />

                {plan.popular ? (
                  <span className="absolute -top-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 rounded-full bg-brand px-2.5 py-1 text-[11px] font-medium whitespace-nowrap text-brand-foreground shadow-[0_6px_14px_-6px_color-mix(in_oklch,var(--brand)_80%,transparent)]">
                    <SparklesIcon className="size-3" />
                    Most popular
                  </span>
                ) : null}

                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      "flex size-10 shrink-0 items-center justify-center rounded-xl",
                      planTone[plan.id],
                    )}
                  >
                    <Icon className="size-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-base font-semibold">{plan.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {plan.tagline}
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <p className="flex items-baseline gap-1 whitespace-nowrap">
                    <span className="text-[1.75rem] leading-none font-semibold tracking-tight tabular-nums">
                      {formatInr(plan.priceYearly)}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      / year
                    </span>
                  </p>
                  <p className="mt-1.5 text-xs text-muted-foreground tabular-nums [@media(max-height:760px)]:hidden">
                    ≈ {formatInr(monthly)}/month, billed yearly
                  </p>
                </div>

                {/* Capacity meter: 1, 2 or 3 of 3 segments. Dropped on short screens so the step fits without scrolling. */}
                <div className="mt-4 [@media(max-height:820px)]:hidden">
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>Capacity</span>
                    <span>{["Small", "Medium", "Large"][index]}</span>
                  </div>
                  <div className="mt-1.5 grid grid-cols-3 gap-1">
                    {[0, 1, 2].map((segment) => (
                      <span
                        key={segment}
                        className={cn(
                          "h-1.5 rounded-full transition-colors duration-300",
                          segment <= index
                            ? selected
                              ? "bg-brand"
                              : "bg-foreground/25"
                            : "bg-foreground/8",
                        )}
                      />
                    ))}
                  </div>
                </div>

                <ul className="mt-4 space-y-2 text-sm">
                  {[
                    `Up to ${plan.branches} ${plan.branches === 1 ? "branch" : "branches"}`,
                    `Up to ${numberFormatter.format(plan.students)} students`,
                    "All features included",
                  ].map((line) => (
                    <li key={line} className="flex items-center gap-2.5">
                      <span
                        className={cn(
                          "flex size-4 shrink-0 items-center justify-center rounded-full transition-colors duration-300",
                          selected
                            ? "bg-brand text-brand-foreground"
                            : "bg-foreground/8 text-foreground/60",
                        )}
                      >
                        <CheckIcon className="size-2.5" strokeWidth={3} />
                      </span>
                      {line}
                    </li>
                  ))}
                </ul>

                <span
                  aria-hidden
                  className={cn(
                    "mt-5 inline-flex h-9 items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition-colors duration-300",
                    selected
                      ? "bg-brand text-brand-foreground"
                      : "border border-foreground/12 text-foreground group-hover:bg-muted/60",
                  )}
                >
                  {selected ? (
                    <>
                      <CheckIcon className="size-4" />
                      Selected
                    </>
                  ) : (
                    `Choose ${plan.name}`
                  )}
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>

      <section
        aria-labelledby="plan-features-heading"
        className="rounded-2xl border border-foreground/8 bg-muted/30 p-4 sm:px-5"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="plan-features-heading" className="text-sm font-semibold">
              Everything you need, in every plan
            </h2>
            <p className="mt-1 text-xs text-muted-foreground [@media(max-height:760px)]:hidden">
              Plans differ only in branches and students.
            </p>
          </div>
          <ul className="flex flex-wrap gap-2">
            {PLAN_HIGHLIGHTS.map(({ label, icon: Icon }) => (
              <li
                key={label}
                className="inline-flex items-center gap-1.5 rounded-full bg-background px-2.5 py-1 text-xs text-foreground/80 ring-1 ring-foreground/8"
              >
                <Icon className="size-3.5 text-brand" />
                {label}
              </li>
            ))}
          </ul>
        </div>

        <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
          {PLAN_FEATURES.map(({ label, icon: Icon }) => (
            <li
              key={label}
              className="flex items-center gap-3 rounded-xl bg-background px-3 py-2.5 text-sm ring-1 ring-foreground/6 transition-shadow duration-200 hover:shadow-[0_8px_20px_-14px_rgb(0_0_0/0.3)]"
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                <Icon className="size-4" />
              </span>
              <span className="leading-snug">{label}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
