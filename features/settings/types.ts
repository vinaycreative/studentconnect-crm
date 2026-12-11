import type { z } from "zod"

import type { InstituteWithMembership } from "@/features/institutes"

import { instituteUpdateInputSchema } from "./schema"

export type InstituteWithSettings = InstituteWithMembership & {
  branding: Record<string, unknown>
  settings: Record<string, unknown>
}
export type InstituteUpdateInput = z.infer<typeof instituteUpdateInputSchema>
