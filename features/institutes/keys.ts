export const instituteQueryKeys = {
  all: ["institutes"] as const,
  discovery: (accountId: string | null | undefined) =>
    ["institutes", "discovery", accountId ?? null] as const,
  onboardingStatus: (accountId: string | null | undefined) =>
    ["institutes", "onboarding-status", accountId ?? null] as const,
  scopedRoot: (instituteId: string) => ["institute", instituteId] as const,
  scoped: (
    instituteId: string | null | undefined,
    ...parts: readonly unknown[]
  ) => ["institute", instituteId ?? null, ...parts] as const,
} as const
