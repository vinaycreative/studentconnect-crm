"use client"

import Link from "next/link"
import { ArrowUpRightIcon, CalendarDaysIcon, SparklesIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/features/auth"
import { useInstituteStore } from "@/features/institutes/store"
import { cn } from "@/lib/utils"

import { useCurrentSubscription } from "../../hooks/use-current-subscription"
import {
  formatRemainingTrialDays,
  formatTrialExpiryDate,
  selectSubscriptionStatusViewModel,
  selectTrialRemainingProgressPercent,
} from "../../selectors"

function SidebarTrialBannerSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="rounded-xl border border-sidebar-border/80 bg-card/60 p-3 collapsed:hidden"
    >
      <div className="flex items-center justify-between gap-2">
        <Skeleton className="h-4 w-20 rounded-md" />
        <Skeleton className="h-5 w-16 rounded-full" />
      </div>
      <Skeleton className="mt-2 h-3.5 w-28 rounded-md" />
      <Skeleton className="mt-1 h-3 w-24 rounded-md" />
      <Skeleton className="mt-2.5 h-7 w-full rounded-lg" />
    </div>
  )
}

/**
 * Persistent sidebar status card shown above NavUser while the owner's
 * trial is active. Collapses to an icon trigger with tooltip in icon mode.
 */
export function SidebarTrialBanner() {
  const { isAuthenticated, account } = useAuth()
  const { setOpenMobile } = useSidebar()
  const activeInstitute = useInstituteStore((state) => state.activeInstitute)
  const membership = useInstituteStore((state) => state.membership)
  const isSwitching = useInstituteStore((state) => state.isSwitching)

  const isOwner = membership?.is_owner === true
  const workspaceSubStatus = activeInstitute?.workspace_state?.subscription_status
  const shouldCheckTrial = Boolean(
    isAuthenticated &&
      account?.id &&
      isOwner &&
      (!workspaceSubStatus || workspaceSubStatus === "active")
  )

  const subscriptionQuery = useCurrentSubscription({ enabled: shouldCheckTrial })

  if (!shouldCheckTrial) {
    return null
  }

  if (subscriptionQuery.isPending) {
    return isSwitching ? null : <SidebarTrialBannerSkeleton />
  }

  if (subscriptionQuery.isError) {
    return null
  }

  const viewModel = selectSubscriptionStatusViewModel(subscriptionQuery.data)
  if (!viewModel?.isActiveTrial) {
    return null
  }

  const trialHeading = "Free trial"
  const daysLabel = formatRemainingTrialDays(viewModel.remainingTrialDays, {
    isActive: true,
  })
  const progressPercent = selectTrialRemainingProgressPercent(
    subscriptionQuery.data
  )
  const durationSummary =
    viewModel.trialDurationDays !== null && viewModel.remainingTrialDays !== null
      ? `${Math.max(0, viewModel.remainingTrialDays)} of ${viewModel.trialDurationDays} days remaining`
      : null
  const expiryLabel = formatTrialExpiryDate(viewModel.trialExpiryDate, "medium")
  const tooltipSummary = [
    trialHeading,
    daysLabel,
    expiryLabel ? `Ends ${expiryLabel}` : null,
    "View subscription",
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <>
      <div
        className={cn(
          "rounded-xl border border-sidebar-border bg-card/90 p-3 shadow-xs ring-1 ring-foreground/5 transition-opacity duration-150 collapsed:hidden dark:bg-sidebar-accent/50",
          isSwitching && "pointer-events-none opacity-60"
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <SparklesIcon className="size-3.5 shrink-0 text-brand" />
            <span>{trialHeading}</span>
          </span>
          {daysLabel ? (
            <Badge className="bg-emerald-50 text-emerald-700 tabular-nums dark:bg-emerald-950 dark:text-emerald-300">
              {daysLabel}
            </Badge>
          ) : null}
        </div>

        {durationSummary ? (
          <p className="mt-1.5 text-xs text-muted-foreground tabular-nums">
            {durationSummary}
          </p>
        ) : null}

        {progressPercent !== null ? (
          <div
            role="progressbar"
            aria-label="Remaining trial progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPercent}
            className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-brand transition-[width] duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        ) : null}

        {expiryLabel ? (
          <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
            <CalendarDaysIcon className="size-3 shrink-0" />
            <span className="truncate">Ends {expiryLabel}</span>
          </p>
        ) : null}

        <Button
          variant="outline"
          size="sm"
          nativeButton={false}
          className="mt-2.5 w-full justify-between rounded-lg text-xs"
          render={
            <Link
              href="/settings/subscription"
              onClick={() => setOpenMobile(false)}
            />
          }
        >
          <span>View subscription</span>
          <ArrowUpRightIcon className="size-3.5 text-muted-foreground" />
        </Button>
      </div>

      <SidebarMenu className="hidden collapsed:flex">
        <SidebarMenuItem>
          <SidebarMenuButton
            tooltip={tooltipSummary}
            className="justify-center text-brand hover:bg-sidebar-accent hover:text-brand"
            render={
              <Link
                href="/settings/subscription"
                aria-label={tooltipSummary}
              />
            }
          >
            <SparklesIcon />
            <span className="sr-only">{tooltipSummary}</span>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    </>
  )
}
