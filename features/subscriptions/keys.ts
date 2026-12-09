import type { SubscriptionHistoryFilters } from "./types"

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
} as const
