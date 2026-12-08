import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import {
  apiDataEnvelopeSchema,
  effectiveEntitlementsResultSchema,
  ownerSubscriptionOverviewSchema,
  ownerUsageReportSchema,
  subscriptionHistoryFiltersSchema,
  subscriptionHistoryResultSchema,
} from "./schema"
import type {
  EffectiveEntitlementsResult,
  OwnerSubscriptionOverview,
  OwnerUsageReport,
  SubscriptionHistoryFilters,
  SubscriptionHistoryResult,
} from "./types"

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

export async function getCurrentSubscription(): Promise<OwnerSubscriptionOverview> {
  assertApiConfigured()

  const { data } = await http.get("/subscriptions/current")
  return apiDataEnvelopeSchema(ownerSubscriptionOverviewSchema).parse(data).data
}

export async function getSubscriptionHistory(
  filters?: SubscriptionHistoryFilters
): Promise<SubscriptionHistoryResult> {
  assertApiConfigured()

  const validatedFilters = filters
    ? subscriptionHistoryFiltersSchema.parse(filters)
    : undefined

  const { data } = await http.get("/subscriptions/history", {
    params: validatedFilters,
  })
  return subscriptionHistoryResultSchema.parse(data)
}

export async function getSubscriptionEntitlements(): Promise<EffectiveEntitlementsResult> {
  assertApiConfigured()

  const { data } = await http.get("/subscriptions/entitlements")
  return apiDataEnvelopeSchema(effectiveEntitlementsResultSchema).parse(data)
    .data
}

export async function getSubscriptionUsage(): Promise<OwnerUsageReport> {
  assertApiConfigured()

  const { data } = await http.get("/subscriptions/usage")
  return apiDataEnvelopeSchema(ownerUsageReportSchema).parse(data).data
}
