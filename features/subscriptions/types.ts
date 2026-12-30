import type { z } from "zod"

import type {
  accessModeSchema,
  billingIntervalSchema,
  effectiveEntitlementSchema,
  effectiveEntitlementsResultSchema,
  entitlementScopeSchema,
  entitlementSourceSchema,
  featureTypeSchema,
  instituteEntitlementSnapshotSchema,
  instituteSnapshotSubscriptionSchema,
  instituteUsageBreakdownSchema,
  instituteUsageReportSchema,
  ownerSubscriptionOverviewSchema,
  ownerSubscriptionStatusSchema,
  ownerUsageReportSchema,
  planSummarySchema,
  platformSubscriptionOverrideSchema,
  publicPlanBillingIntervalSchema,
  publicPlanDetailResultSchema,
  publicPlanEntitlementSchema,
  publicPlanSchema,
  publicPlansQuerySchema,
  publicPlansResultSchema,
  publicPlanVersionSchema,
  resourceUsageMetricSchema,
  subscriptionHistoryFiltersSchema,
  subscriptionHistoryResultSchema,
  subscriptionPaginationSchema,
  subscriptionSchema,
  subscriptionStatusSchema,
  subscriptionTypeSchema,
} from "./schema"

export type AccessMode = z.infer<typeof accessModeSchema>
export type SubscriptionType = z.infer<typeof subscriptionTypeSchema>
export type SubscriptionStatus = z.infer<typeof subscriptionStatusSchema>
export type OwnerSubscriptionStatus = z.infer<typeof ownerSubscriptionStatusSchema>
export type BillingInterval = z.infer<typeof billingIntervalSchema>
export type PublicPlanBillingInterval = z.infer<
  typeof publicPlanBillingIntervalSchema
>
export type FeatureType = z.infer<typeof featureTypeSchema>
export type EntitlementScope = z.infer<typeof entitlementScopeSchema>
export type EntitlementSource = z.infer<typeof entitlementSourceSchema>

export type PlanSummary = z.infer<typeof planSummarySchema>
export type Subscription = z.infer<typeof subscriptionSchema>
export type PlatformSubscriptionOverride = z.infer<
  typeof platformSubscriptionOverrideSchema
>
export type EffectiveEntitlement = z.infer<typeof effectiveEntitlementSchema>
export type ResourceUsageMetric = z.infer<typeof resourceUsageMetricSchema>
export type InstituteUsageBreakdown = z.infer<typeof instituteUsageBreakdownSchema>
export type OwnerUsageReport = z.infer<typeof ownerUsageReportSchema>
export type OwnerSubscriptionOverview = z.infer<typeof ownerSubscriptionOverviewSchema>

export type SubscriptionPagination = z.infer<typeof subscriptionPaginationSchema>
export type SubscriptionHistoryFilters = z.infer<typeof subscriptionHistoryFiltersSchema>
export type SubscriptionHistoryResult = z.infer<typeof subscriptionHistoryResultSchema>
export type EffectiveEntitlementsResult = z.infer<typeof effectiveEntitlementsResultSchema>

export type InstituteSnapshotSubscription = z.infer<
  typeof instituteSnapshotSubscriptionSchema
>
export type InstituteEntitlementSnapshot = z.infer<
  typeof instituteEntitlementSnapshotSchema
>
export type InstituteUsageReport = z.infer<typeof instituteUsageReportSchema>

export type PublicPlanEntitlement = z.infer<typeof publicPlanEntitlementSchema>
export type PublicPlanVersion = z.infer<typeof publicPlanVersionSchema>
export type PublicPlan = z.infer<typeof publicPlanSchema>
export type PublicPlansQuery = z.input<typeof publicPlansQuerySchema>
export type PublicPlansResult = z.infer<typeof publicPlansResultSchema>
export type PublicPlanDetailResult = z.infer<typeof publicPlanDetailResultSchema>
