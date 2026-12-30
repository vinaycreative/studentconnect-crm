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

export const publicPlanBillingIntervalSchema = z.enum([
  "monthly",
  "annual",
  "trial",
])

export const subscriptionTypeSchema = z.enum(["trial", "paid"])

export const accessModeSchema = z.enum(["full", "read_only", "denied"])

export const featureTypeSchema = z.enum(["boolean", "limit"])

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
  subscription_type: subscriptionTypeSchema,
  is_trial: z.boolean(),
  agreed_price: z.string(),
  currency: z.string(),
  billing_interval: billingIntervalSchema,
  starts_at: z.string(),
  ends_at: z.string(),
  remaining_days: z.number().int().nonnegative(),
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

export const platformSubscriptionOverrideSchema = z.object({
  subscription_id: z.string(),
  owner_auth_id: z.string(),
  feature_id: z.string(),
  feature_key: z.string().optional(),
  feature_name: z.string().optional(),
  feature_type: featureTypeSchema.optional(),
  entitlement_scope: entitlementScopeSchema.optional(),
  unit: z.string().nullable().optional(),
  is_enabled: z.boolean(),
  limit_value: z.number().nullable(),
  reason: z.string(),
  created_by: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
})

export const effectiveEntitlementSchema = z.object({
  feature_id: z.string(),
  feature_key: z.string(),
  feature_name: z.string(),
  feature_type: featureTypeSchema,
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
  access_mode: accessModeSchema,
  owner_limits: z.array(resourceUsageMetricSchema),
  institutes: z.array(instituteUsageBreakdownSchema),
})

export const ownerSubscriptionOverviewSchema = z.object({
  owner_auth_id: z.string(),
  subscription_status: ownerSubscriptionStatusSchema,
  access_mode: accessModeSchema,
  current_subscription: subscriptionSchema.nullable(),
  upcoming_subscriptions: z.array(subscriptionSchema),
  latest_subscription: subscriptionSchema.nullable(),
  overrides: z.array(platformSubscriptionOverrideSchema),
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
  access_mode: accessModeSchema,
  subscription_id: z.string().nullable(),
  entitlements: z.array(effectiveEntitlementSchema),
})

export const instituteSnapshotSubscriptionSchema = z.object({
  id: z.string(),
  billing_interval: billingIntervalSchema,
  starts_at: z.string(),
  ends_at: z.string(),
  status: z.string(),
  plan: z.object({
    code: z.string(),
    name: z.string(),
  }),
})

export const instituteEntitlementSnapshotSchema = z.object({
  institute_id: z.string(),
  institute_status: z.string(),
  subscription_status: ownerSubscriptionStatusSchema,
  access_mode: accessModeSchema,
  is_effective: z.boolean(),
  business_operations_enabled: z.boolean(),
  subscription: instituteSnapshotSubscriptionSchema.nullable(),
  entitlements: z.array(effectiveEntitlementSchema),
  usage: z.array(resourceUsageMetricSchema),
})

export const instituteUsageReportSchema = z.object({
  institute_id: z.string(),
  subscription_status: ownerSubscriptionStatusSchema,
  access_mode: accessModeSchema,
  business_operations_enabled: z.boolean(),
  limits: z.array(resourceUsageMetricSchema),
})

export const publicPlanEntitlementSchema = z.object({
  feature_key: z.string(),
  feature_name: z.string(),
  feature_type: featureTypeSchema,
  entitlement_scope: entitlementScopeSchema,
  unit: z.string().nullable(),
  is_enabled: z.boolean(),
  limit_value: z.number().nullable(),
})

export const publicPlanVersionSchema = z.object({
  id: z.string(),
  version_number: z.number(),
  plan_type: subscriptionTypeSchema,
  billing_interval: publicPlanBillingIntervalSchema,
  price: z.string(),
  currency: z.string(),
  price_includes_gst: z.boolean(),
  trial_days: z.number(),
  effective_from: z.string(),
  entitlements: z.array(publicPlanEntitlementSchema),
})

export const publicPlanSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  sort_order: z.number(),
  versions: z.array(publicPlanVersionSchema),
})

export const publicPlansQuerySchema = z.object({
  billing_interval: billingIntervalSchema.optional(),
  currency: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .pipe(z.string().regex(/^[A-Z]{3}$/))
    .optional(),
})

export const publicPlanCodeSchema = z.string().trim().min(1).max(64)

export const publicPlansResultSchema = z.object({
  plans: z.array(publicPlanSchema),
})

export const publicPlanDetailResultSchema = z.object({
  plan: publicPlanSchema,
})
