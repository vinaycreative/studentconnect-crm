"use client"

import Link from "next/link"
import { LockIcon } from "lucide-react"

import { useAuthorization, useInstituteEntitlements } from "@/features/institutes"

const SUBSCRIPTION_SETTINGS_PERMISSIONS = [
  "institute.read",
  "institute.update",
  "branches.read",
  "branches.manage",
  "roles.manage",
  "members.read",
  "members.manage",
  "members.invite",
  "employees.read",
  "employees.manage",
  "academic.sessions.read",
  "academic.sessions.manage",
  "academic.courses.read",
  "academic.courses.manage",
] as const

/**
 * Compact, non-blocking shell banner shown only when the active institute's
 * effective backend `access_mode` is `"read_only"`. Preserves all read access
 * and links authorized users to `/settings/subscription`.
 */
export function SubscriptionReadOnlyBanner() {
  const { accessMode, subscriptionStatus, hasResolved, isLoading, isError } =
    useInstituteEntitlements()
  const { isReady: isAuthReady, canAccess } = useAuthorization()

  if (!hasResolved || isLoading || isError || accessMode !== "read_only") {
    return null
  }

  const canViewSubscription =
    isAuthReady &&
    canAccess({ anyPermissions: [...SUBSCRIPTION_SETTINGS_PERMISSIONS] })

  const message =
    subscriptionStatus === "expired"
      ? "Your subscription has expired. You can view existing records, but business operations are restricted."
      : "Your subscription is in read-only mode. You can view existing records, but business operations are restricted."

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/50 dark:text-amber-200"
    >
      <div className="flex min-w-0 items-center gap-2">
        <LockIcon className="size-3.5 shrink-0" aria-hidden="true" />
        <p className="truncate sm:whitespace-normal">{message}</p>
      </div>
      {canViewSubscription ? (
        <Link
          href="/settings/subscription"
          className="shrink-0 font-medium underline underline-offset-4 hover:opacity-80"
        >
          View subscription
        </Link>
      ) : (
        <span className="shrink-0 text-amber-800/80 dark:text-amber-300/80">
          Contact your institute owner for subscription details.
        </span>
      )}
    </div>
  )
}
