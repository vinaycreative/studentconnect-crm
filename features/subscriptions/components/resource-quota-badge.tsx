"use client"

import { Badge } from "@/components/ui/badge"
import { useInstituteEntitlements } from "@/features/institutes"

import { formatStorageBytes, selectIsQuotaExhausted } from "../selectors"

export type ResourceQuotaBadgeProps = {
  /** Backend entitlement `feature_key`, e.g. `"students.limit"`. */
  featureKey: string
  /** Optional short label prefix, e.g. `"Students"`. Defaults to `metric.feature_name`. */
  label?: string
  className?: string
}

/**
 * Compact, reusable capacity badge reading authoritative backend usage from
 * the active institute's entitlement snapshot. Never fabricates usage, never
 * shows zero as a loading placeholder, and never treats missing/untracked
 * metrics as exhausted.
 */
export function ResourceQuotaBadge({
  featureKey,
  label,
  className,
}: ResourceQuotaBadgeProps) {
  const { getUsageMetric, getEntitlement, hasResolved, isLoading, isError } =
    useInstituteEntitlements()

  if (!hasResolved || isLoading || isError) {
    return null
  }

  const metric = getUsageMetric(featureKey)
  const entitlement = getEntitlement(featureKey)

  if (!metric && !entitlement) {
    return null
  }

  const effectiveEnabled = metric ? metric.is_enabled : entitlement?.is_enabled ?? false
  if (!effectiveEnabled) {
    return null
  }

  const displayLabel = label ?? metric?.feature_name ?? entitlement?.feature_name ?? featureKey
  const isStorage = featureKey === "storage.bytes.limit"
  const fmt = (value: number) => (isStorage ? formatStorageBytes(value) : String(value))

  // Unlimited capacity
  if (metric?.unlimited || (!metric && entitlement?.unlimited)) {
    const text =
      metric && metric.used !== null
        ? `${displayLabel}: ${fmt(metric.used)} used`
        : `${displayLabel}: Unlimited`
    return (
      <Badge
        variant="secondary"
        title={`${displayLabel} · Unlimited capacity (${metric?.entitlement_scope ?? entitlement?.entitlement_scope ?? "institute"}-scoped)`}
        className={className}
      >
        {text}
      </Badge>
    )
  }

  // Untracked or missing usage (e.g. staff_accounts.limit)
  if (!metric || !metric.tracked || metric.used === null) {
    const limit = metric?.limit_value ?? entitlement?.limit_value ?? null
    const text =
      limit !== null
        ? `${displayLabel}: Limit ${fmt(limit)} · Usage not tracked`
        : `${displayLabel}: Usage not tracked`
    return (
      <Badge
        variant="outline"
        title={`${displayLabel} · Usage is not tracked by the server`}
        className={className}
      >
        {text}
      </Badge>
    )
  }

  const limit = metric.limit_value
  const scope = metric.entitlement_scope

  if (limit === null) {
    return (
      <Badge
        variant="secondary"
        title={`${displayLabel} · ${fmt(metric.used)} used (${scope}-scoped)`}
        className={className}
      >
        {displayLabel}: {fmt(metric.used)} used
      </Badge>
    )
  }

  const overBy = metric.used - limit
  if (overBy > 0) {
    return (
      <Badge
        title={`${displayLabel} · ${fmt(metric.used)} used of ${fmt(limit)} (${fmt(overBy)} above limit, ${scope}-scoped)`}
        className={`bg-red-50 text-red-700 tabular-nums dark:bg-red-950 dark:text-red-300 ${className ?? ""}`}
      >
        Over quota: {fmt(metric.used)} / {fmt(limit)}
      </Badge>
    )
  }

  if (selectIsQuotaExhausted(metric)) {
    return (
      <Badge
        title={`${displayLabel} · ${fmt(metric.used)} used of ${fmt(limit)} (0 remaining, ${scope}-scoped)`}
        className={`bg-red-50 text-red-700 tabular-nums dark:bg-red-950 dark:text-red-300 ${className ?? ""}`}
      >
        Limit reached: {fmt(metric.used)} / {fmt(limit)}
      </Badge>
    )
  }

  const remainingText =
    metric.remaining !== null ? `${fmt(metric.remaining)} remaining` : "available"

  return (
    <Badge
      variant="outline"
      title={`${displayLabel} · ${fmt(metric.used)} used of ${fmt(limit)} (${remainingText}, ${scope}-scoped)`}
      className={`tabular-nums ${className ?? ""}`}
    >
      {displayLabel}: {fmt(metric.used)} / {fmt(limit)}
    </Badge>
  )
}
