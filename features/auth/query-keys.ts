export const authQueryKeys = {
  all: ["auth"] as const,
  me: ["auth", "me"] as const,
  activationStatus: (token: string) => ["auth", "activation-status", token] as const,
  invitationInspect: (token: string) => ["auth", "invitation-inspect", token] as const,
} as const
