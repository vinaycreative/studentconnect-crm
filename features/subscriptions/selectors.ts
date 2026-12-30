import type {
  AccessMode,
  EffectiveEntitlement,
  EffectiveEntitlementsResult,
  InstituteEntitlementSnapshot,
  InstituteUsageReport,
  OwnerSubscriptionOverview,
  OwnerSubscriptionStatus,
  OwnerUsageReport,
  ResourceUsageMetric,
  Subscription,
  SubscriptionType,
} from "./types"

const MS_PER_DAY = 86_400_000
export const DECIMAL_BYTES_PER_GB = 1_000_000_000
const DECIMAL_BYTES_PER_MB = 1_000_000

/**
 * Formats a byte count using decimal GB (1 GB = 1,000,000,000 bytes)
 * per the synchronized SUB-BE-16 storage contract.
 */
export function formatStorageBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes)) {
    return "Unavailable"
  }
  const safeBytes = Math.max(0, bytes)
  if (safeBytes === 0) {
    return "0 GB"
  }
  if (safeBytes >= DECIMAL_BYTES_PER_GB) {
    const gb = safeBytes / DECIMAL_BYTES_PER_GB
    const formatted = Number.isInteger(gb) ? String(gb) : gb.toFixed(1).replace(/\.0$/, "")
    return `${formatted} GB`
  }
  const mb = safeBytes / DECIMAL_BYTES_PER_MB
  const formatted = mb >= 10 ? Math.round(mb).toString() : mb.toFixed(1).replace(/\.0$/, "")
  return `${formatted} MB`
}

export function formatSubscriptionAccessModeLabel(
  accessMode: AccessMode | null | undefined
): string {
  switch (accessMode) {
    case "full":
      return "Full access"
    case "read_only":
      return "Read-only access"
    case "denied":
      return "Access restricted"
    default:
      return "Unavailable"
  }
}

/**
 * Returns a clamped [0, 100] usage percentage for tracked finite metrics
 * with a positive limit. Returns null for unlimited, untracked, disabled,
 * zero-limit, or missing metrics.
 */
export function formatUsageMetricProgressPercent(
  metric: ResourceUsageMetric | null | undefined
): number | null {
  if (
    !metric ||
    !metric.is_enabled ||
    metric.unlimited ||
    !metric.tracked ||
    metric.used === null ||
    metric.limit_value === null ||
    metric.limit_value <= 0
  ) {
    return null
  }
  const raw = (Math.max(0, metric.used) / metric.limit_value) * 100
  const clamped = Math.min(100, Math.max(0, raw))
  return Math.round(clamped * 10) / 10
}

/** Maps a backend `feature_key` into one of the 6 approved display categories. */
export function getEntitlementCategory(featureKey: string): string {
  if (
    featureKey.startsWith("institutes.") ||
    featureKey.startsWith("branches.") ||
    featureKey.startsWith("employees.") ||
    featureKey.startsWith("staff_accounts.") ||
    featureKey.startsWith("professors.") ||
    featureKey.startsWith("custom_roles.")
  ) {
    return "Institute and people"
  }
  if (
    featureKey.startsWith("students.") ||
    featureKey.startsWith("enquiries.") ||
    featureKey.startsWith("enrollments.") ||
    featureKey.startsWith("fees.") ||
    featureKey.startsWith("student_portal.")
  ) {
    return "Student management"
  }
  if (
    featureKey.startsWith("academic.") ||
    featureKey.startsWith("academic_sessions.") ||
    featureKey.startsWith("courses.") ||
    featureKey.startsWith("subjects.") ||
    featureKey.startsWith("batches.") ||
    featureKey.startsWith("classrooms.") ||
    featureKey.startsWith("assignments.") ||
    featureKey.startsWith("examinations.")
  ) {
    return "Academic operations"
  }
  if (featureKey.startsWith("website.")) {
    return "Website"
  }
  if (featureKey.startsWith("communication.")) {
    return "Communication"
  }
  if (featureKey.startsWith("storage.")) {
    return "File storage"
  }
  return "Other"
}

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

function isTrialSubscription(
  subscription: Subscription | null | undefined
): boolean {
  if (!subscription) {
    return false
  }
  return subscription.is_trial === true || subscription.subscription_type === "trial"
}

function isPaidSubscriptionRecord(
  subscription: Subscription | null | undefined
): boolean {
  if (!subscription) {
    return false
  }
  return (
    !isTrialSubscription(subscription) &&
    subscription.subscription_type === "paid"
  )
}

function resolveTrialEndDate(
  overview: OwnerSubscriptionOverview | null | undefined
): Date | null {
  if (!overview) {
    return null
  }

  const current = overview.current_subscription
  if (current && isTrialSubscription(current)) {
    const currentTrialEnd = parseValidDate(current.trial_ends_at)
    if (currentTrialEnd) {
      return currentTrialEnd
    }
    return parseValidDate(current.ends_at)
  }

  const latest = overview.latest_subscription
  if (latest && isTrialSubscription(latest)) {
    return parseValidDate(latest.trial_ends_at) ?? parseValidDate(latest.ends_at)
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
  if (overview.access_mode !== "full") {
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
  if (!subscription || !isTrialSubscription(subscription)) {
    return false
  }

  const effectiveStatus = getEffectiveStatus(subscription)
  if (effectiveStatus !== "trial" && effectiveStatus !== "active") {
    return false
  }

  if (
    typeof subscription.remaining_days === "number" &&
    Number.isFinite(subscription.remaining_days)
  ) {
    if (subscription.remaining_days > 0) {
      return true
    }
    const trialEnd =
      parseValidDate(subscription.trial_ends_at) ??
      parseValidDate(subscription.ends_at)
    return trialEnd !== null && trialEnd.getTime() > now.getTime()
  }

  const trialEnd =
    parseValidDate(subscription.trial_ends_at) ??
    parseValidDate(subscription.ends_at)
  return trialEnd !== null && trialEnd.getTime() > now.getTime()
}

/**
 * Returns true when the owner has an active or past-due paid subscription.
 * Never classifies a trial subscription (even when `effective_status` or
 * stored `status` is `"active"`) or a scheduled future paid plan as active paid.
 */
export function selectIsPaidSubscription(
  overview: OwnerSubscriptionOverview | null | undefined
): boolean {
  if (!overview || overview.access_mode !== "full") {
    return false
  }
  if (overview.subscription_status !== "active") {
    return false
  }

  const subscription = overview.current_subscription
  if (!subscription || !isPaidSubscriptionRecord(subscription)) {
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
 * to `trial_ends_at` / `ends_at`), or null when unavailable or non-trial.
 */
export function selectTrialDurationDays(
  overview: OwnerSubscriptionOverview | null | undefined
): number | null {
  const subscription =
    overview?.current_subscription ?? overview?.latest_subscription ?? null
  if (!subscription || !isTrialSubscription(subscription)) {
    return null
  }

  const start = parseValidDate(subscription.starts_at)
  const end =
    parseValidDate(subscription.trial_ends_at) ??
    parseValidDate(subscription.ends_at)
  if (!start || !end || end.getTime() <= start.getTime()) {
    return null
  }

  return Math.max(1, Math.round((end.getTime() - start.getTime()) / MS_PER_DAY))
}

/**
 * Returns remaining days in the trial, preferring the authoritative
 * server-returned `remaining_days` integer. Never returns negative values.
 */
export function selectRemainingTrialDays(
  overview: OwnerSubscriptionOverview | null | undefined,
  now: Date = new Date()
): number | null {
  if (!overview) {
    return null
  }

  const subscription =
    overview.current_subscription ?? overview.latest_subscription ?? null
  if (!subscription || !isTrialSubscription(subscription)) {
    return null
  }

  if (
    typeof subscription.remaining_days === "number" &&
    Number.isFinite(subscription.remaining_days)
  ) {
    return Math.max(0, Math.floor(subscription.remaining_days))
  }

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

export function formatRemainingTrialDays(
  days: number | null,
  options?: { isActive?: boolean }
): string | null {
  if (days === null || !Number.isFinite(days)) {
    return null
  }
  const safeDays = Math.max(0, Math.floor(days))
  if (safeDays <= 0) {
    return options?.isActive ? "Less than a day left" : "Trial ended"
  }
  return safeDays === 1 ? "1 day left" : `${safeDays} days left`
}

/**
 * Returns remaining trial progress as a percentage clamped to [0, 100],
 * rounded to one decimal place. Returns null when total duration or
 * remaining days is unavailable or invalid (avoids division by zero).
 */
export function selectTrialRemainingProgressPercent(
  overview: OwnerSubscriptionOverview | null | undefined,
  now: Date = new Date()
): number | null {
  const totalDays = selectTrialDurationDays(overview)
  const remainingDays = selectRemainingTrialDays(overview, now)
  if (
    totalDays === null ||
    totalDays <= 0 ||
    remainingDays === null ||
    !Number.isFinite(remainingDays)
  ) {
    return null
  }
  const rawPercent = (Math.max(0, remainingDays) / totalDays) * 100
  const clamped = Math.min(100, Math.max(0, rawPercent))
  return Math.round(clamped * 10) / 10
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
  isTrial: boolean
  subscriptionType: SubscriptionType | null
  accessMode: AccessMode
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

  const referenceSubscription =
    overview.current_subscription ?? overview.latest_subscription ?? null

  return {
    kind,
    isActiveTrial,
    isPaid,
    isExpired,
    isCancelled,
    isUnsubscribed,
    isTrial: isTrialSubscription(referenceSubscription),
    subscriptionType: referenceSubscription?.subscription_type ?? null,
    accessMode: overview.access_mode,
    planName: selectPlanName(overview),
    trialEndsAt: selectTrialEndsAt(overview),
    trialExpiryDate: selectTrialExpiryDate(overview),
    trialDurationDays: selectTrialDurationDays(overview),
    remainingTrialDays: selectRemainingTrialDays(overview, now),
    subscriptionStatus: overview.subscription_status,
    currentSubscription: overview.current_subscription,
  }
}
