"use client"

import type { ComponentProps, ReactNode } from "react"
import { Loader2Icon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { brandButtonClass } from "./auth-styles"

type SubmitButtonProps = Omit<ComponentProps<typeof Button>, "children"> & {
  pending: boolean
  children: ReactNode
  pendingLabel: ReactNode
}

/**
 * Brand submit button whose idle and pending labels are stacked in the same
 * grid cell and crossfade (with a small slide), so the button keeps its size
 * and the switch to "loading" is gradual rather than a hard swap. A soft
 * shimmer runs across the button while pending.
 */
export function SubmitButton({
  pending,
  children,
  pendingLabel,
  className,
  disabled,
  ...props
}: SubmitButtonProps) {
  return (
    <Button
      type="submit"
      aria-busy={pending || undefined}
      disabled={disabled || pending}
      className={cn(
        brandButtonClass,
        "relative isolate overflow-hidden disabled:opacity-100 aria-busy:cursor-progress",
        className
      )}
      {...props}
    >
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-0 -z-10 -translate-x-full bg-[linear-gradient(90deg,transparent,color-mix(in_oklch,var(--brand-foreground)_18%,transparent),transparent)] opacity-0 transition-opacity duration-300",
          pending &&
            "animate-[auth-shimmer_1.4s_ease-in-out_infinite] opacity-100 motion-reduce:animate-none"
        )}
      />
      <span className="grid place-items-center">
        <span
          aria-hidden={pending || undefined}
          className={cn(
            "col-start-1 row-start-1 inline-flex items-center gap-1.5 transition-[opacity,transform] duration-300 ease-out motion-reduce:transition-none",
            pending && "-translate-y-2 opacity-0"
          )}
        >
          {children}
        </span>
        <span
          aria-hidden={!pending || undefined}
          className={cn(
            "col-start-1 row-start-1 inline-flex items-center gap-2 transition-[opacity,transform] duration-300 ease-out motion-reduce:transition-none",
            pending ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
          )}
        >
          <Loader2Icon className="size-4 animate-spin" />
          {pendingLabel}
        </span>
      </span>
    </Button>
  )
}
