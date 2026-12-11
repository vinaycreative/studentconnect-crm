import type {
  EffectiveEntitlement,
  EffectiveEntitlementsResult,
  InstituteEntitlementSnapshot,
  InstituteUsageReport,
  OwnerSubscriptionOverview,
  OwnerSubscriptionStatus,
  OwnerUsageReport,
  ResourceUsageMetric,
  Subscription,
} from "./types"

const MS_PER_DAY = 86_400_000

function parseValidDate(value: string | null | undefined): Date | null {
  if (!value) {
    return null
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function getEffectiveStatus(subscription: Subscription | null | undefined) {
  if (!subscription) {
    return null
  }
  return subscription.effective_status ?? subscription.status
}

function resolveTrialEndDate(
  overview: OwnerSubscriptionOverview | null | undefined
): Date | null {
  if (!overview) {
    return null
  }

  const currentTrialEnd = parseValidDate(
    overview.current_subscription?.trial_ends_at
  )
  if (currentTrialEnd) {
    return currentTrialEnd
  }

  if (
    overview.latest_subscription &&
    getEffectiveStatus(overview.latest_subscription) === "trial"
  ) {
    return parseValidDate(overview.latest_subscription.trial_ends_at)
  }

  if (overview.latest_subscription?.trial_ends_at) {
    return parseValidDate(overview.latest_subscription.trial_ends_at)
  }

  return null
}

/** Returns true when the owner currently has an active, non-expired trial. */
export function selectIsActiveTrial(
  overview: OwnerSubscriptionOverview | null | undefined,
  now: Date = new Date()
): boolean {
  if (!overview) {
    return false
  }
  if (
    overview.subscription_status === "expired" ||
    overview.subscription_status === "cancelled" ||
    overview.subscription_status === "unsubscribed"
  ) {
    return false
  }

  const subscription = overview.current_subscription
  if (!subscription) {
    return false
  }

  // `status` is lifecycle state; `effective_status` is operational state.
  if (subscription.status !== "trial") {
    return false
  }
  const effectiveStatus = getEffectiveStatus(subscription)
  if (effectiveStatus !== "trial" && effectiveStatus !== "active") {
    return false
  }

  const trialEnd = parseValidDate(subscription.trial_ends_at)
  return trialEnd !== null && trialEnd.getTime() > now.getTime()
}

/** Returns true when the owner has an active or past-due paid subscription. */
export function selectIsPaidSubscription(
  overview: OwnerSubscriptionOverview | null | undefined
): boolean {
  const subscription = overview?.current_subscription
  if (!subscription) {
    return false
  }

  if (subscription.status !== "active" && subscription.status !== "past_due") {
    return false
  }
  const effectiveStatus = getEffectiveStatus(subscription)
  return effectiveStatus === "active" || effectiveStatus === "past_due"
}

/** Returns true when the subscription or trial has expired and is not replaced by an active plan. */
export function selectIsExpiredSubscription(
  overview: OwnerSubscriptionOverview | null | undefined,
  now: Date = new Date()
): boolean {
  if (!overview) {
    return false
  }

  if (selectIsActiveTrial(overview, now) || selectIsPaidSubscription(overview)) {
    return false
  }

  if (overview.subscription_status === "expired") {
    return true
  }

  const current = overview.current_subscription
  if (current) {
    const currentEffective = getEffectiveStatus(current)
    if (currentEffective === "expired") {
      return true
    }
    if (currentEffective === "trial" || current.status === "trial") {
      const trialEnd = parseValidDate(current.trial_ends_at)
      return trialEnd !== null && trialEnd.getTime() <= now.getTime()
    }
    return false
  }

  return (
    overview.subscription_status !== "cancelled" &&
    getEffectiveStatus(overview.latest_subscription) === "expired"
  )
}

/** Returns the current or most recent plan name, if available. */
export function selectPlanName(
  overview: OwnerSubscriptionOverview | null | undefined
): string | null {
  return (
    overview?.current_subscription?.plan?.name ??
    overview?.latest_subscription?.plan?.name ??
    null
  )
}

/** Returns the trial expiry Date when a trial timestamp exists. */
export function selectTrialExpiryDate(
  overview: OwnerSubscriptionOverview | null | undefined
): Date | null {
  return resolveTrialEndDate(overview)
}

/** Returns the raw ISO trial expiry timestamp when available. */
export function selectTrialEndsAt(
  overview: OwnerSubscriptionOverview | null | undefined
): string | null {
  if (!overview) {
    return null
  }
  return (
    overview.current_subscription?.trial_ends_at ??
    overview.latest_subscription?.trial_ends_at ??
    null
  )
}

/**
 * Returns the backend-derived total trial duration in whole days (from `starts_at`
 * to `trial_ends_at`), or null when those timestamps are unavailable.
 */
export function selectTrialDurationDays(
  overview: OwnerSubscriptionOverview | null | undefined
): number | null {
  const subscription =
    overview?.current_subscription ?? overview?.latest_subscription ?? null
  if (!subscription) {
    return null
  }

  const start = parseValidDate(subscription.starts_at)
  const end = parseValidDate(subscription.trial_ends_at)
  if (!start || !end || end.getTime() <= start.getTime()) {
    return null
  }

  return Math.max(1, Math.round((end.getTime() - start.getTime()) / MS_PER_DAY))
}

/**
 * Returns whole days remaining in the trial (rounded up so active trials with
 * < 24h left show 1 day left), 0 when expired, or null if no trial date exists.
 */
export function selectRemainingTrialDays(
  overview: OwnerSubscriptionOverview | null | undefined,
  now: Date = new Date()
): number | null {
  const trialEnd = resolveTrialEndDate(overview)
  if (!trialEnd) {
    return null
  }

  const remainingMs = trialEnd.getTime() - now.getTime()
  if (remainingMs <= 0) {
    return 0
  }

  return Math.ceil(remainingMs / MS_PER_DAY)
}

export function formatTrialExpiryDate(
  dateOrIso: Date | string | null | undefined,
  dateStyle: "medium" | "long" = "medium"
): string | null {
  const date =
    dateOrIso instanceof Date ? dateOrIso : parseValidDate(dateOrIso)
  if (!date || Number.isNaN(date.getTime())) {
    return null
  }

  return date.toLocaleDateString(undefined, { dateStyle })
}

export function formatRemainingTrialDays(days: number | null): string | null {
  if (days === null) {
    return null
  }
  if (days <= 0) {
    return "Trial ended"
  }
  return days === 1 ? "1 day left" : `${days} days left`
}

type EntitlementSourceInput =
  | OwnerSubscriptionOverview
  | EffectiveEntitlementsResult
  | InstituteEntitlementSnapshot
  | readonly EffectiveEntitlement[]
  | null
  | undefined

function extractEntitlements(
  source: EntitlementSourceInput
): readonly EffectiveEntitlement[] {
  if (!source) {
    return []
  }
  if (Array.isArray(source)) {
    return source
  }
  if ("entitlements" in source) {
    return source.entitlements
  }
  return []
}

/** Finds an effective entitlement by `feature_key`. */
export function selectEntitlement(
  source: EntitlementSourceInput,
  featureKey: string
): EffectiveEntitlement | null {
  return (
    extractEntitlements(source).find(
      (item) => item.feature_key === featureKey
    ) ?? null
  )
}

/**
 * Checks whether a feature is enabled in effective entitlements.
 * Missing or disabled entitlements return false.
 */
export function selectIsFeatureEnabled(
  source: EntitlementSourceInput,
  featureKey: string
): boolean {
  return Boolean(selectEntitlement(source, featureKey)?.is_enabled)
}

type OwnerUsageSourceInput =
  | OwnerSubscriptionOverview
  | OwnerUsageReport
  | null
  | undefined

type InstituteUsageSourceInput =
  | OwnerSubscriptionOverview
  | OwnerUsageReport
  | InstituteEntitlementSnapshot
  | InstituteUsageReport
  | null
  | undefined

function extractUsageReport(
  source: OwnerUsageSourceInput
): OwnerUsageReport | null {
  if (!source) {
    return null
  }
  return "usage" in source ? source.usage : source
}

/** Finds an owner-scoped resource usage metric by `feature_key`. */
export function selectOwnerUsageMetric(
  source: OwnerUsageSourceInput,
  featureKey: string
): ResourceUsageMetric | null {
  const report = extractUsageReport(source)
  if (!report) {
    return null
  }
  return (
    report.owner_limits.find((metric) => metric.feature_key === featureKey) ??
    null
  )
}

/** Finds an institute-scoped resource usage metric by institute UUID and `feature_key`. */
export function selectInstituteUsageMetric(
  source: InstituteUsageSourceInput,
  instituteId: string | null | undefined,
  featureKey: string
): ResourceUsageMetric | null {
  if (!source || !instituteId) {
    return null
  }

  if ("limits" in source) {
    if (source.institute_id !== instituteId) {
      return null
    }
    return (
      source.limits.find((metric) => metric.feature_key === featureKey) ?? null
    )
  }

  if ("institute_id" in source) {
    if (source.institute_id !== instituteId) {
      return null
    }
    return (
      source.usage.find((metric) => metric.feature_key === featureKey) ?? null
    )
  }

  const report = extractUsageReport(source)
  if (!report) {
    return null
  }
  const institute = report.institutes.find(
    (item) => item.institute_id === instituteId
  )
  if (!institute) {
    return null
  }
  return (
    institute.limits.find((metric) => metric.feature_key === featureKey) ?? null
  )
}

/**
 * Evaluates whether a usage metric still permits consumption.
 * Missing, disabled, exceeded, or unpopulated non-unlimited metrics return false.
 */
export function selectHasRemainingQuota(
  metric: ResourceUsageMetric | null | undefined
): boolean {
  if (!metric || !metric.is_enabled) {
    return false
  }
  if (metric.unlimited) {
    return true
  }
  if (metric.exceeded) {
    return false
  }
  return metric.remaining !== null && metric.remaining > 0
}

/**
 * Returns true only when an enabled, non-unlimited metric is explicitly exhausted
 * (`exceeded === true` or `remaining <= 0`). Missing/untracked metrics return false.
 */
export function selectIsQuotaExhausted(
  metric: ResourceUsageMetric | null | undefined
): boolean {
  if (!metric || !metric.is_enabled || metric.unlimited) {
    return false
  }
  if (metric.exceeded) {
    return true
  }
  return metric.remaining !== null && metric.remaining <= 0
}

/**
 * Formats a resource usage metric without ever treating missing usage (`null`
 * or `tracked === false`) as zero consumption.
 */
export function formatUsageMetricSummary(
  metric: ResourceUsageMetric | null | undefined,
  entitlement?: EffectiveEntitlement | null
): string {
  if (!metric) {
    if (!entitlement) {
      return "Usage unavailable"
    }
    if (!entitlement.is_enabled) {
      return "Disabled"
    }
    if (entitlement.unlimited) {
      return "Unlimited"
    }
    if (entitlement.limit_value !== null) {
      return `Limit ${entitlement.limit_value} (usage unavailable)`
    }
    return "Usage unavailable"
  }

  if (!metric.is_enabled) {
    return "Disabled"
  }
  if (metric.unlimited) {
    return metric.used !== null ? `${metric.used} / Unlimited` : "Unlimited"
  }
  if (!metric.tracked || metric.used === null) {
    return metric.limit_value !== null
      ? `Limit ${metric.limit_value} (usage unavailable)`
      : "Usage unavailable"
  }
  if (metric.limit_value !== null) {
    return `${metric.used} / ${metric.limit_value} used`
  }
  return `${metric.used} used`
}

export type SubscriptionStatusKind =
  | "trial"
  | "paid"
  | "expired"
  | "cancelled"
  | "unsubscribed"

export type SubscriptionStatusViewModel = {
  kind: SubscriptionStatusKind
  isActiveTrial: boolean
  isPaid: boolean
  isExpired: boolean
  isCancelled: boolean
  isUnsubscribed: boolean
  planName: string | null
  trialEndsAt: string | null
  trialExpiryDate: Date | null
  trialDurationDays: number | null
  remainingTrialDays: number | null
  subscriptionStatus: OwnerSubscriptionStatus
  currentSubscription: Subscription | null
}

/** Builds a normalized view model from `OwnerSubscriptionOverview`. */
export function selectSubscriptionStatusViewModel(
  overview: OwnerSubscriptionOverview | null | undefined,
  now: Date = new Date()
): SubscriptionStatusViewModel | null {
  if (!overview) {
    return null
  }

  const isActiveTrial = selectIsActiveTrial(overview, now)
  const isPaid = selectIsPaidSubscription(overview)
  const isExpired = selectIsExpiredSubscription(overview, now)
  const isCancelled =
    !isActiveTrial &&
    !isPaid &&
    !isExpired &&
    (overview.subscription_status === "cancelled" ||
      getEffectiveStatus(overview.current_subscription) === "cancelled")
  const isUnsubscribed =
    !isActiveTrial && !isPaid && !isExpired && !isCancelled

  const kind: SubscriptionStatusKind = isActiveTrial
    ? "trial"
    : isPaid
      ? "paid"
      : isExpired
        ? "expired"
        : isCancelled
          ? "cancelled"
          : "unsubscribed"

  return {
    kind,
    isActiveTrial,
    isPaid,
    isExpired,
    isCancelled,
    isUnsubscribed,
    planName: selectPlanName(overview),
    trialEndsAt: selectTrialEndsAt(overview),
    trialExpiryDate: selectTrialExpiryDate(overview),
    trialDurationDays: selectTrialDurationDays(overview),
    remainingTrialDays: selectRemainingTrialDays(overview, now),
    subscriptionStatus: overview.subscription_status,
    currentSubscription: overview.current_subscription,
  }
}
