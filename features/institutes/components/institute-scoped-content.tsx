"use client"

import { Fragment, useEffect, type ReactNode } from "react"
import { usePathname } from "next/navigation"

import { AUTH_ROUTES } from "@/features/auth/constants"
import { cn } from "@/lib/utils"

import { useInstituteStore } from "../store"

/**
 * Isolates CRM main content by active institute UUID without tearing down
 * the page into a blank spinner during a switch transition.
 */
export function InstituteScopedContent({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const instituteId = useInstituteStore((state) => state.activeInstituteId)
  const outgoingInstituteId = useInstituteStore(
    (state) => state.outgoingInstituteId
  )
  const isSwitching = useInstituteStore((state) => state.isSwitching)
  const isRedirectingToDashboard = useInstituteStore(
    (state) => state.isRedirectingToDashboard
  )
  const setRedirectingToDashboard = useInstituteStore(
    (state) => state.setRedirectingToDashboard
  )

  const isTransitioning = isSwitching || isRedirectingToDashboard

  useEffect(() => {
    if (isRedirectingToDashboard && pathname === AUTH_ROUTES.home) {
      setRedirectingToDashboard(false)
    }
  }, [isRedirectingToDashboard, pathname, setRedirectingToDashboard])

  // While redirecting from another CRM route to /dashboard after a switch,
  // keep the outgoing React key so the outgoing route never flashes under the new ID.
  const renderKey =
    isRedirectingToDashboard && outgoingInstituteId
      ? outgoingInstituteId
      : (instituteId ?? "none")

  return (
    <>
      {isTransitioning ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-14 z-20 h-0.5 overflow-hidden bg-brand/15"
        >
          <div className="h-full w-1/2 animate-pulse bg-brand" />
        </div>
      ) : null}
      <main
        aria-busy={isTransitioning || undefined}
        className={cn(
          "flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain p-4 transition-[padding,opacity] duration-150 ease-out *:shrink-0 md:p-6 page-collapsed:pl-20",
          isTransitioning && "pointer-events-none opacity-55 select-none"
        )}
      >
        <Fragment key={renderKey}>{children}</Fragment>
      </main>
    </>
  )
}
