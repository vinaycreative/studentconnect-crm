import { z } from "zod"

export function apiDataEnvelopeSchema<T extends z.ZodTypeAny>(schema: T) {
  return z.object({ data: schema })
}

export const subscriptionStatusSchema = z.enum([
  "scheduled",
  "trial",
  "active",
  "past_due",
  "expired",
  "cancelled",
  "superseded",
])

export const ownerSubscriptionStatusSchema = z.enum([
  "unsubscribed",
  "active",
  "expired",
  "cancelled",
])

export const billingIntervalSchema = z.enum(["monthly", "annual"])

export const entitlementScopeSchema = z.enum(["owner", "institute"])

export const entitlementSourceSchema = z.enum([
  "plan",
  "override",
  "default_disabled",
])

export const planSummarySchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  version_number: z.number(),
})

export const subscriptionSchema = z.object({
  id: z.string(),
  owner_auth_id: z.string(),
  plan_version_id: z.string(),
  previous_subscription_id: z.string().nullable(),
  subscription_code: z.string(),
  agreed_price: z.string(),
  currency: z.string(),
  billing_interval: billingIntervalSchema,
  starts_at: z.string(),
  ends_at: z.string(),
  trial_ends_at: z.string().nullable(),
  grace_ends_at: z.string().nullable(),
  cancelled_at: z.string().nullable(),
  auto_renew: z.boolean(),
  status: subscriptionStatusSchema,
  effective_status: subscriptionStatusSchema,
  cancellation_reason: z.string().nullable(),
  created_by: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
  plan: planSummarySchema.optional(),
})

export const effectiveEntitlementSchema = z.object({
  feature_id: z.string(),
  feature_key: z.string(),
  feature_name: z.string(),
  feature_type: z.string(),
  entitlement_scope: entitlementScopeSchema,
  unit: z.string().nullable(),
  is_enabled: z.boolean(),
  limit_value: z.number().nullable(),
  unlimited: z.boolean(),
  source: entitlementSourceSchema,
})

export const resourceUsageMetricSchema = z.object({
  feature_key: z.string(),
  feature_name: z.string(),
  entitlement_scope: entitlementScopeSchema,
  unit: z.string().nullable(),
  is_enabled: z.boolean(),
  used: z.number().nullable(),
  limit_value: z.number().nullable(),
  remaining: z.number().nullable(),
  unlimited: z.boolean(),
  exceeded: z.boolean(),
  tracked: z.boolean(),
  source: entitlementSourceSchema,
})

export const instituteUsageBreakdownSchema = z.object({
  institute_id: z.string(),
  code: z.string(),
  name: z.string(),
  status: z.string(),
  limits: z.array(resourceUsageMetricSchema),
})

export const ownerUsageReportSchema = z.object({
  owner_auth_id: z.string(),
  subscription_status: ownerSubscriptionStatusSchema,
  owner_limits: z.array(resourceUsageMetricSchema),
  institutes: z.array(instituteUsageBreakdownSchema),
})

export const ownerSubscriptionOverviewSchema = z.object({
  owner_auth_id: z.string(),
  subscription_status: ownerSubscriptionStatusSchema,
  current_subscription: subscriptionSchema.nullable(),
  upcoming_subscriptions: z.array(subscriptionSchema),
  latest_subscription: subscriptionSchema.nullable(),
  overrides: z.array(z.unknown()),
  entitlements: z.array(effectiveEntitlementSchema),
  usage: ownerUsageReportSchema,
})

export const subscriptionPaginationSchema = z.object({
  total: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
  offset: z.number().int().nonnegative(),
})

export const subscriptionHistoryFiltersSchema = z.object({
  status: subscriptionStatusSchema.optional(),
  limit: z.number().int().min(1).max(100).optional(),
  offset: z.number().int().min(0).optional(),
})

export const subscriptionHistoryResultSchema = z.object({
  data: z.object({
    subscriptions: z.array(subscriptionSchema),
  }),
  pagination: subscriptionPaginationSchema,
})

export const effectiveEntitlementsResultSchema = z.object({
  owner_auth_id: z.string(),
  subscription_status: ownerSubscriptionStatusSchema,
  subscription_id: z.string().nullable(),
  entitlements: z.array(effectiveEntitlementSchema),
})
