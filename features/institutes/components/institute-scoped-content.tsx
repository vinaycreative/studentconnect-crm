"use client"

import { Fragment, type ReactNode } from "react"
import { Loader2Icon } from "lucide-react"

import { useInstitute } from "../hooks/use-institute"

/**
 * Isolates CRM main content by active institute UUID and masks stale UI
 * while an institute switch transition is in flight.
 */
export function InstituteScopedContent({ children }: { children: ReactNode }) {
  const { instituteId, isSwitching } = useInstitute()

  if (isSwitching) {
    return (
      <div
        className="flex flex-1 flex-col items-center justify-center gap-2 py-16 text-sm text-muted-foreground"
        aria-busy="true"
        aria-label="Switching institute"
      >
        <Loader2Icon className="size-5 animate-spin" />
        <span>Switching institute…</span>
      </div>
    )
  }

  return <Fragment key={instituteId ?? "none"}>{children}</Fragment>
}
