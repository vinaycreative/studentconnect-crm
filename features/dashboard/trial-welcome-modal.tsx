"use client"

import { useEffect, useSyncExternalStore } from "react"
import { CalendarDaysIcon, CheckIcon, SparklesIcon, XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useAuth } from "@/features/auth"
import { useInstitute } from "@/features/institutes"
import {
  formatRemainingTrialDays,
  formatTrialExpiryDate,
  selectSubscriptionStatusViewModel,
  useCurrentSubscription,
  type EffectiveEntitlement,
} from "@/features/subscriptions"

const TRIAL_NOTICE_SHOWN_PREFIX = "studentconnect:trial-notice-shown:"

function hasSeenTrialNotice(accountId: string): boolean {
  try {
    return Boolean(
      window.localStorage.getItem(`${TRIAL_NOTICE_SHOWN_PREFIX}${accountId}`)
    )
  } catch {
    return false
  }
}

function markTrialNoticeShown(accountId: string): void {
  try {
    window.localStorage.setItem(
      `${TRIAL_NOTICE_SHOWN_PREFIX}${accountId}`,
      new Date().toISOString()
    )
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

let openAccountId: string | null = null
const listeners = new Set<() => void>()

function emitChange(): void {
  for (const listener of listeners) {
    listener()
  }
}

const trialNoticeStore = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
  getSnapshot() {
    return openAccountId
  },
  getServerSnapshot() {
    return null
  },
  open(accountId: string) {
    if (openAccountId === accountId) {
      return
    }
    markTrialNoticeShown(accountId)
    openAccountId = accountId
    emitChange()
  },
  close() {
    if (openAccountId === null) {
      return
    }
    openAccountId = null
    emitChange()
  },
}

function formatTrialHighlight(entitlement: EffectiveEntitlement): string {
  if (entitlement.feature_type === "limit") {
    const unitLabel = entitlement.unit ?? entitlement.feature_name
    if (entitlement.unlimited) {
      return `Unlimited ${unitLabel}`
    }
    if (entitlement.limit_value !== null) {
      return `${entitlement.limit_value} ${unitLabel}`
    }
  }
  return entitlement.feature_name
}

export function TrialWelcomeModal() {
  const { account, isAuthenticated } = useAuth()
  const { membership, isReady: isInstituteReady } = useInstitute()
  const isOwner = isInstituteReady && membership?.is_owner === true
  const subscriptionQuery = useCurrentSubscription({ enabled: isOwner })
  const activeModalAccountId = useSyncExternalStore(
    trialNoticeStore.subscribe,
    trialNoticeStore.getSnapshot,
    trialNoticeStore.getServerSnapshot
  )

  const accountId = account?.id ?? null
  const viewModel = selectSubscriptionStatusViewModel(subscriptionQuery.data)
  const isActiveTrial = Boolean(
    isOwner && viewModel?.isActiveTrial && viewModel.trialExpiryDate
  )

  useEffect(() => {
    if (!isAuthenticated || !accountId || !isActiveTrial) {
      return
    }

    if (hasSeenTrialNotice(accountId)) {
      return
    }

    trialNoticeStore.open(accountId)
  }, [accountId, isActiveTrial, isAuthenticated])

  const isOpen = Boolean(
    isAuthenticated &&
      accountId &&
      isOwner &&
      activeModalAccountId === accountId &&
      viewModel?.isActiveTrial &&
      viewModel.trialExpiryDate
  )

  useEffect(() => {
    if (!isOpen) {
      return
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        trialNoticeStore.close()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [isOpen])

  if (!isOpen || !viewModel?.trialExpiryDate) {
    return null
  }

  const trialEndDate =
    formatTrialExpiryDate(viewModel.trialExpiryDate, "long") ?? ""
  const daysLabel = formatRemainingTrialDays(viewModel.remainingTrialDays, {
    isActive: true,
  })
  const durationLabel =
    viewModel.trialDurationDays !== null
      ? `${viewModel.trialDurationDays}-day free trial`
      : "Free trial"

  const enabledEntitlements = (subscriptionQuery.data?.entitlements ?? [])
    .filter((item) => item.is_enabled)
    .slice(0, 4)

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/35 p-4 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="trial-welcome-title"
        className="relative w-full max-w-md overflow-hidden rounded-3xl border border-primary/20 bg-background shadow-2xl shadow-slate-950/20"
      >
        <div className="absolute inset-x-0 top-0 h-1.5 bg-primary" />
        <button
          type="button"
          aria-label="Close trial welcome dialog"
          className="absolute right-4 top-4 rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => trialNoticeStore.close()}
        >
          <XIcon className="size-4" />
        </button>

        <div className="space-y-6 p-7 pt-9">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <SparklesIcon className="size-7" />
          </div>
          <div className="space-y-2 pr-8">
            <h2 id="trial-welcome-title" className="text-2xl font-semibold tracking-tight">
              Welcome to StudentConnect!
            </h2>
            <p className="text-sm leading-6 text-muted-foreground">
              Your free trial is active. You&apos;re ready to start managing your institute.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-muted/35 p-4">
            <div className="flex items-center gap-3 text-sm font-medium">
              <CalendarDaysIcon className="size-4 text-primary" />
              <span>
                {durationLabel}
                {daysLabel ? ` · ${daysLabel}` : ""}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Trial access until {trialEndDate}. Access to included features within trial resource limits.
            </p>
            {enabledEntitlements.length > 0 ? (
              <div className="mt-3 grid gap-2 text-sm text-muted-foreground sm:grid-cols-2">
                {enabledEntitlements.map((item) => (
                  <span key={item.feature_id} className="flex items-center gap-2">
                    <CheckIcon className="size-4 shrink-0 text-primary" />
                    <span className="truncate">{formatTrialHighlight(item)}</span>
                  </span>
                ))}
              </div>
            ) : null}
          </div>

          <Button className="h-10 w-full" onClick={() => trialNoticeStore.close()}>
            Get started
          </Button>
        </div>
      </div>
    </div>
  )
}
