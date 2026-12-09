"use client"

import { Fragment, type ReactNode } from "react"

import { cn } from "@/lib/utils"

import { useInstituteStore } from "../store"

/**
 * Isolates CRM main content by active institute UUID without tearing down
 * the page into a blank spinner or navigating away during a switch transition.
 */
export function InstituteScopedContent({ children }: { children: ReactNode }) {
  const instituteId = useInstituteStore((state) => state.activeInstituteId)
  const isSwitching = useInstituteStore((state) => state.isSwitching)

  return (
    <>
      {isSwitching ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-14 z-20 h-0.5 overflow-hidden bg-brand/15"
        >
          <div className="h-full w-1/2 animate-pulse bg-brand" />
        </div>
      ) : null}
      <main
        aria-busy={isSwitching || undefined}
        className={cn(
          "flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain p-4 transition-[padding,opacity] duration-150 ease-out *:shrink-0 md:p-6 page-collapsed:pl-20",
          isSwitching && "pointer-events-none opacity-55 select-none"
        )}
      >
        <Fragment key={instituteId ?? "none"}>{children}</Fragment>
      </main>
    </>
  )
}
