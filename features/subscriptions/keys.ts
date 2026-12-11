import type { PublicPlansQuery, SubscriptionHistoryFilters } from "./types"

export const subscriptionQueryKeys = {
  all: ["subscriptions"] as const,
  current: (
    ownerAuthId: string | null | undefined,
    instituteId?: string | null
  ) =>
    [
      "subscriptions",
      "current",
      ownerAuthId ?? null,
      instituteId ?? null,
    ] as const,
  history: (
    ownerAuthId: string | null | undefined,
    instituteId?: string | null,
    filters?: SubscriptionHistoryFilters
  ) =>
    [
      "subscriptions",
      "history",
      ownerAuthId ?? null,
      instituteId ?? null,
      filters ?? {},
    ] as const,
  entitlements: (
    ownerAuthId: string | null | undefined,
    instituteId?: string | null
  ) =>
    [
      "subscriptions",
      "entitlements",
      ownerAuthId ?? null,
      instituteId ?? null,
    ] as const,
  usage: (
    ownerAuthId: string | null | undefined,
    instituteId?: string | null
  ) =>
    [
      "subscriptions",
      "usage",
      ownerAuthId ?? null,
      instituteId ?? null,
    ] as const,
  instituteEntitlements: (
    accountId: string | null | undefined,
    instituteId: string | null | undefined
  ) =>
    [
      "subscriptions",
      "institute-entitlements",
      accountId ?? null,
      instituteId ?? null,
    ] as const,
  instituteUsage: (
    accountId: string | null | undefined,
    instituteId: string | null | undefined
  ) =>
    [
      "subscriptions",
      "institute-usage",
      accountId ?? null,
      instituteId ?? null,
    ] as const,
} as const

export const planQueryKeys = {
  all: ["plans"] as const,
  list: (filters?: PublicPlansQuery) => ["plans", "list", filters ?? {}] as const,
  detail: (planCode: string, filters?: PublicPlansQuery) =>
    ["plans", "detail", planCode, filters ?? {}] as const,
} as const
