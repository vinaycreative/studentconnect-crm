import type { SubscriptionHistoryFilters } from "./types"

export const subscriptionQueryKeys = {
  all: ["subscriptions"] as const,
  current: (ownerAuthId: string | null | undefined) =>
    ["subscriptions", "current", ownerAuthId ?? null] as const,
  history: (
    ownerAuthId: string | null | undefined,
    filters?: SubscriptionHistoryFilters
  ) =>
    [
      "subscriptions",
      "history",
      ownerAuthId ?? null,
      filters ?? {},
    ] as const,
  entitlements: (ownerAuthId: string | null | undefined) =>
    ["subscriptions", "entitlements", ownerAuthId ?? null] as const,
  usage: (ownerAuthId: string | null | undefined) =>
    ["subscriptions", "usage", ownerAuthId ?? null] as const,
} as const
