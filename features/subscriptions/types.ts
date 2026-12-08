import type { z } from "zod"

import type {
  billingIntervalSchema,
  effectiveEntitlementSchema,
  effectiveEntitlementsResultSchema,
  entitlementScopeSchema,
  entitlementSourceSchema,
  instituteUsageBreakdownSchema,
  ownerSubscriptionOverviewSchema,
  ownerSubscriptionStatusSchema,
  ownerUsageReportSchema,
  planSummarySchema,
  resourceUsageMetricSchema,
  subscriptionHistoryFiltersSchema,
  subscriptionHistoryResultSchema,
  subscriptionPaginationSchema,
  subscriptionSchema,
  subscriptionStatusSchema,
} from "./schema"

export type SubscriptionStatus = z.infer<typeof subscriptionStatusSchema>
export type OwnerSubscriptionStatus = z.infer<typeof ownerSubscriptionStatusSchema>
export type BillingInterval = z.infer<typeof billingIntervalSchema>
export type EntitlementScope = z.infer<typeof entitlementScopeSchema>
export type EntitlementSource = z.infer<typeof entitlementSourceSchema>

export type PlanSummary = z.infer<typeof planSummarySchema>
export type Subscription = z.infer<typeof subscriptionSchema>
export type EffectiveEntitlement = z.infer<typeof effectiveEntitlementSchema>
export type ResourceUsageMetric = z.infer<typeof resourceUsageMetricSchema>
export type InstituteUsageBreakdown = z.infer<typeof instituteUsageBreakdownSchema>
export type OwnerUsageReport = z.infer<typeof ownerUsageReportSchema>
export type OwnerSubscriptionOverview = z.infer<typeof ownerSubscriptionOverviewSchema>

export type SubscriptionPagination = z.infer<typeof subscriptionPaginationSchema>
export type SubscriptionHistoryFilters = z.infer<typeof subscriptionHistoryFiltersSchema>
export type SubscriptionHistoryResult = z.infer<typeof subscriptionHistoryResultSchema>
export type EffectiveEntitlementsResult = z.infer<typeof effectiveEntitlementsResultSchema>
