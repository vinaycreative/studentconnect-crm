import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

type AuthHeadingProps = {
  title: string
  description: ReactNode
  /** Optional icon tile shown above the title (status screens). */
  icon?: ReactNode
  iconClassName?: string
}

/** Centred page heading shared by every auth screen. */
export function AuthHeading({
  title,
  description,
  icon,
  iconClassName,
}: AuthHeadingProps) {
  return (
    <div className="space-y-2.5 text-center">
      {icon ? (
        <div
          aria-hidden
          className={cn(
            "mx-auto mb-6 flex size-14 items-center justify-center rounded-full ring-1 [&_svg]:size-6",
            iconClassName
          )}
        >
          {icon}
        </div>
      ) : null}
      <h1 className="text-3xl font-medium tracking-tight text-balance">
        {title}
      </h1>
      <p className="mx-auto max-w-xs text-sm text-pretty text-muted-foreground">
        {description}
      </p>
    </div>
  )
}
