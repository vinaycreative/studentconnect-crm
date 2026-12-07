"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { GraduationCapIcon } from "lucide-react"

import { ThemeToggle } from "@/components/layout/theme-toggle"
import { cn } from "@/lib/utils"

import { AUTH_ROUTES } from "../constants"

/** Page background, shared with the notches so they blend in seamlessly. */
const pageGradientClass =
  "bg-[linear-gradient(165deg,var(--muted)_0%,var(--background)_40%,color-mix(in_oklch,var(--brand)_26%,var(--background))_100%)]"

/** Concave corner piece: page gradient except for a quarter circle. */
const notchCornerBase = cn(
  pageGradientClass,
  "pointer-events-none absolute size-5 bg-fixed"
)
/** Corner filled at its top-right (used by the top-right notch). */
const cornerFillTopRight =
  "[mask-image:radial-gradient(circle_at_0_100%,transparent_1.25rem,black_calc(1.25rem+0.5px))]"
/** Corner filled at its top-left (used by the top-left notch). */
const cornerFillTopLeft =
  "[mask-image:radial-gradient(circle_at_100%_100%,transparent_1.25rem,black_calc(1.25rem+0.5px))]"

/** Shared slide animation for the form and the panel when they swap sides. */
const slideClass =
  "lg:transition-[left] lg:duration-700 lg:ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:transition-none"

/**
 * Notch reveal: the cut-out grows out of the screen corner (a circular clip
 * from the outer corner) as the panel arrives, and shrinks back into it as
 * the panel leaves, so it never pops in or travels across the screen.
 */
const notchRevealClass =
  "transition-[clip-path] motion-reduce:transition-none"
const notchShownClass =
  "duration-[450ms] ease-[cubic-bezier(0.22,1,0.36,1)] delay-[380ms] motion-reduce:delay-0"
const notchHiddenClass =
  "duration-[280ms] ease-[cubic-bezier(0.55,0,1,0.45)] delay-0"
/** Clip circles anchored at each notch's outer corner (radius covers the
    notch and its concave corner pieces). */
const rightNotchClip = {
  shown: "[clip-path:circle(260%_at_100%_0)]",
  hidden: "[clip-path:circle(0%_at_100%_0)]",
}
const leftNotchClip = {
  shown: "[clip-path:circle(260%_at_0_0)]",
  hidden: "[clip-path:circle(0%_at_0_0)]",
}

/** Routes that show the form on the right and the panel on the left. */
const formOnRightRoutes: string[] = [AUTH_ROUTES.registerInstitute]

function LogoPill({ hidden = false }: { hidden?: boolean }) {
  return (
    <Link
      href={AUTH_ROUTES.login}
      aria-hidden={hidden || undefined}
      tabIndex={hidden ? -1 : undefined}
      className={cn(
        "pointer-events-auto inline-flex items-center gap-2 rounded-full border border-foreground/15 bg-background/40 py-1.5 pr-4 pl-1.5 backdrop-blur-sm transition-colors hover:bg-background/70 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
        hidden && "invisible"
      )}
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
 * Full-screen frame for the auth screens. On desktop the form (47%) and the
 * product panel sit side by side; on Register they swap sides with a slide,
 * and slide back on Sign in. The logo stays in the top-left corner and the
 * theme toggle in the top-right corner of the screen; whichever one sits
 * over the panel gets a notch cut into the panel's corner.
 */
export function AuthFrame({ children, showcase }: AuthFrameProps) {
  const pathname = usePathname()
  const formOnRight = formOnRightRoutes.includes(pathname)

  return (
    <div
      className={cn(
        pageGradientClass,
        "relative flex min-h-svh w-full flex-1 flex-col lg:block lg:h-svh lg:overflow-hidden"
      )}
    >
      {/* Corner controls: logo top-left, theme toggle top-right, always. */}
      <header className="pointer-events-none relative z-20 flex items-center justify-between gap-3 px-5 pt-5 sm:px-8 sm:pt-7 lg:absolute lg:inset-x-3 lg:top-3 lg:p-0">
        <LogoPill />
        <div className="pointer-events-auto">
          <ThemeToggle />
        </div>
      </header>

      {/* Form side */}
      <section
        className={cn(
          "flex flex-1 flex-col px-5 pb-5 sm:px-8 sm:pb-7 lg:absolute lg:inset-y-0 lg:w-[47%] lg:overflow-y-auto lg:px-10 lg:pt-14 lg:pb-5",
          slideClass,
          formOnRight ? "lg:left-[53%]" : "lg:left-0"
        )}
      >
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

      {/* Product panel with a notch in its outer top corner */}
      <div
        className={cn(
          "absolute inset-y-3 hidden w-[calc(53%-0.75rem)] lg:block",
          slideClass,
          formOnRight ? "lg:left-3" : "lg:left-[47%]"
        )}
      >
        {showcase}

        {/* Top-right notch: holds the theme toggle (panel on the right). */}
        <div
          aria-hidden
          className={cn(
            pageGradientClass,
            notchRevealClass,
            "absolute top-0 right-0 z-10 rounded-bl-[1.5rem] bg-fixed pb-2 pl-2",
            formOnRight
              ? cn(notchHiddenClass, rightNotchClip.hidden)
              : cn(notchShownClass, rightNotchClip.shown)
          )}
        >
          <span className={cn(notchCornerBase, cornerFillTopRight, "top-0 right-full")} />
          <span className={cn(notchCornerBase, cornerFillTopRight, "top-full right-0")} />
          <span className="block size-8" />
        </div>

        {/* Top-left notch: holds the logo (panel on the left). */}
        <div
          aria-hidden
          className={cn(
            pageGradientClass,
            notchRevealClass,
            "absolute top-0 left-0 z-10 rounded-br-[1.5rem] bg-fixed pr-2 pb-2",
            formOnRight
              ? cn(notchShownClass, leftNotchClip.shown)
              : cn(notchHiddenClass, leftNotchClip.hidden)
          )}
        >
          <span className={cn(notchCornerBase, cornerFillTopLeft, "top-0 left-full")} />
          <span className={cn(notchCornerBase, cornerFillTopLeft, "top-full left-0")} />
          <LogoPill hidden />
        </div>
      </div>
    </div>
  )
}
