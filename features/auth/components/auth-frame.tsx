"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { GraduationCapIcon } from "lucide-react"

import { ThemeToggle } from "@/components/layout/theme-toggle"
import { cn } from "@/lib/utils"

import { AUTH_ROUTES } from "../constants"

/** Page background, shared with the notch so it blends in seamlessly. */
export const authPageGradientClass =
  "bg-[linear-gradient(165deg,var(--muted)_0%,var(--background)_40%,color-mix(in_oklch,var(--brand)_6%,var(--background))_100%)]"

/** Concave corner piece: page gradient except for a quarter circle. */
const notchCornerClass = cn(
  authPageGradientClass,
  "pointer-events-none absolute size-5 bg-fixed [mask-image:radial-gradient(circle_at_0_100%,transparent_1.25rem,black_calc(1.25rem+0.5px))]"
)

export function LogoPill() {
  return (
    <Link
      href={AUTH_ROUTES.login}
      className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-foreground/15 bg-background/40 py-1.5 pr-4 pl-1.5 backdrop-blur-sm transition-colors hover:bg-background/70 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <span className="flex size-7 items-center justify-center rounded-full bg-brand text-brand-foreground">
        <GraduationCapIcon className="size-4" />
      </span>
      <span className="text-sm font-medium tracking-tight">StudentConnect</span>
    </Link>
  )
}

type AuthFrameProps = {
  children: ReactNode
  /** Decorative product panel (desktop only). */
  showcase: ReactNode
}

/**
 * Full-screen frame for sign-in, activation and password screens: the form
 * (47%) on the left and the product panel on the right on desktop. The logo
 * sits top-left; the theme toggle sits top-right in a notch cut into the
 * panel's corner.
 */
export function AuthFrame({ children, showcase }: AuthFrameProps) {
  const pathname = usePathname()

  return (
    <div
      className={cn(
        authPageGradientClass,
        "relative flex min-h-svh w-full flex-1 flex-col lg:block lg:h-svh lg:overflow-hidden"
      )}
    >
      <header className="pointer-events-none relative z-20 flex items-center justify-between gap-3 px-5 pt-5 sm:px-8 sm:pt-7 lg:absolute lg:inset-x-3 lg:top-3 lg:p-0">
        <LogoPill />
        <div className="pointer-events-auto">
          <ThemeToggle />
        </div>
      </header>

      {/* Form side */}
      <section className="flex flex-1 flex-col px-5 pb-5 sm:px-8 sm:pb-7 lg:absolute lg:inset-y-0 lg:left-0 lg:w-[47%] lg:overflow-y-auto lg:px-10 lg:pt-14 lg:pb-5">
        <main className="flex flex-1 items-center justify-center py-8 lg:py-4">
          <div
            key={pathname}
            className="w-full max-w-[400px] animate-in duration-500 fade-in slide-in-from-bottom-2 motion-reduce:animate-none"
          >
            {children}
          </div>
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>© StudentConnect</span>
          <span>Institute CRM for coaching &amp; training centres</span>
        </footer>
      </section>

      {/* Product panel with a notch in its top-right corner for the toggle */}
      <div className="absolute inset-y-3 left-[47%] hidden w-[calc(53%-0.75rem)] lg:block">
        {showcase}

        <div
          aria-hidden
          className={cn(
            authPageGradientClass,
            "absolute -top-px -right-px z-10 rounded-bl-[1.5rem] bg-fixed pb-2 pl-2"
          )}
        >
          <span className={cn(notchCornerClass, "top-0 right-full")} />
          <span className={cn(notchCornerClass, "top-full right-0")} />
          <span className="block size-8" />
        </div>
      </div>
    </div>
  )
}
