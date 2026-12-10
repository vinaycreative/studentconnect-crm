import { z } from "zod"

import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import {
  apiDataEnvelopeSchema,
  effectiveEntitlementsResultSchema,
  instituteEntitlementSnapshotSchema,
  instituteUsageReportSchema,
  ownerSubscriptionOverviewSchema,
  ownerUsageReportSchema,
  publicPlanCodeSchema,
  publicPlanDetailResultSchema,
  publicPlansQuerySchema,
  publicPlansResultSchema,
  subscriptionHistoryFiltersSchema,
  subscriptionHistoryResultSchema,
} from "./schema"
import type {
  EffectiveEntitlementsResult,
  InstituteEntitlementSnapshot,
  InstituteUsageReport,
  OwnerSubscriptionOverview,
  OwnerUsageReport,
  PublicPlanDetailResult,
  PublicPlansQuery,
  PublicPlansResult,
  SubscriptionHistoryFilters,
  SubscriptionHistoryResult,
} from "./types"

const instituteUuidSchema = z.string().uuid()

function assertApiConfigured(): void {
  if (!env.NEXT_PUBLIC_API_BASE_URL) {
    throw new HttpError(
      "API base URL is not configured (NEXT_PUBLIC_API_BASE_URL).",
      {
        code: "CONFIG_ERROR",
      }
    )
  }
}

export async function getCurrentSubscription(options?: {
  signal?: AbortSignal
}): Promise<OwnerSubscriptionOverview> {
  assertApiConfigured()

  const { data } = await http.get("/subscriptions/current", {
    signal: options?.signal,
  })
  return apiDataEnvelopeSchema(ownerSubscriptionOverviewSchema).parse(data).data
}

export async function getSubscriptionHistory(
  filters?: SubscriptionHistoryFilters,
  options?: { signal?: AbortSignal }
): Promise<SubscriptionHistoryResult> {
  assertApiConfigured()

  const validatedFilters = filters
    ? subscriptionHistoryFiltersSchema.parse(filters)
    : undefined

  const { data } = await http.get("/subscriptions/history", {
    params: validatedFilters,
    signal: options?.signal,
  })
  return subscriptionHistoryResultSchema.parse(data)
}

export async function getSubscriptionEntitlements(options?: {
  signal?: AbortSignal
}): Promise<EffectiveEntitlementsResult> {
  assertApiConfigured()

  const { data } = await http.get("/subscriptions/entitlements", {
    signal: options?.signal,
  })
  return apiDataEnvelopeSchema(effectiveEntitlementsResultSchema).parse(data)
    .data
}

export async function getSubscriptionUsage(options?: {
  signal?: AbortSignal
}): Promise<OwnerUsageReport> {
  assertApiConfigured()

  const { data } = await http.get("/subscriptions/usage", {
    signal: options?.signal,
  })
  return apiDataEnvelopeSchema(ownerUsageReportSchema).parse(data).data
}

export async function getInstituteEntitlements(
  instituteId: string,
  options?: { signal?: AbortSignal }
): Promise<InstituteEntitlementSnapshot> {
  assertApiConfigured()

  const validatedId = instituteUuidSchema.parse(instituteId)
  const { data } = await http.get(`/institutes/${validatedId}/entitlements`, {
    instituteId: validatedId,
    signal: options?.signal,
  })
  return apiDataEnvelopeSchema(instituteEntitlementSnapshotSchema).parse(data)
    .data
}

export async function getInstituteUsage(
  instituteId: string,
  options?: { signal?: AbortSignal }
): Promise<InstituteUsageReport> {
  assertApiConfigured()

  const validatedId = instituteUuidSchema.parse(instituteId)
  const { data } = await http.get(`/institutes/${validatedId}/usage`, {
    instituteId: validatedId,
    signal: options?.signal,
  })
  return apiDataEnvelopeSchema(instituteUsageReportSchema).parse(data).data
}

export async function getPublicPlans(
  filters?: PublicPlansQuery,
  options?: { signal?: AbortSignal }
): Promise<PublicPlansResult> {
  assertApiConfigured()

  const validatedFilters = filters
    ? publicPlansQuerySchema.parse(filters)
    : undefined

  const { data } = await http.get("/plans", {
    params: validatedFilters,
    signal: options?.signal,
    skipAuth: true,
    instituteScoped: false,
  })
  return apiDataEnvelopeSchema(publicPlansResultSchema).parse(data).data
}

export async function getPublicPlan(
  planCode: string,
  filters?: PublicPlansQuery,
  options?: { signal?: AbortSignal }
): Promise<PublicPlanDetailResult> {
  assertApiConfigured()

  const validatedCode = publicPlanCodeSchema.parse(planCode)
  const validatedFilters = filters
    ? publicPlansQuerySchema.parse(filters)
    : undefined

  const { data } = await http.get(
    `/plans/${encodeURIComponent(validatedCode)}`,
    {
      params: validatedFilters,
      signal: options?.signal,
      skipAuth: true,
      instituteScoped: false,
    }
  )
  return apiDataEnvelopeSchema(publicPlanDetailResultSchema).parse(data).data
}
