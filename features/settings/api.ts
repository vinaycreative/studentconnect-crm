import { z } from "zod"

import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import { instituteSettingsResponseSchema, instituteUpdateInputSchema } from "./schema"
import type { InstituteWithSettings, InstituteUpdateInput } from "./types"

function assertApiConfigured() {
  if (!env.NEXT_PUBLIC_API_BASE_URL) {
    throw new HttpError("API base URL is not configured (NEXT_PUBLIC_API_BASE_URL).", { code: "CONFIG_ERROR" })
  }
}

const uuidSchema = z.string().uuid()

export async function getInstituteSettings(instituteId: string, options?: { signal?: AbortSignal }): Promise<InstituteWithSettings> {
  assertApiConfigured()
  const id = uuidSchema.parse(instituteId)
  const { data } = await http.get(`/institutes/${id}`, { instituteId: id, signal: options?.signal })
  return instituteSettingsResponseSchema.parse(data).data.institute
}

export async function updateInstituteSettings(instituteId: string, input: InstituteUpdateInput): Promise<InstituteWithSettings> {
  assertApiConfigured()
  const id = uuidSchema.parse(instituteId)
  const body = instituteUpdateInputSchema.parse(input)
  const { data } = await http.patch(`/institutes/${id}`, body, { instituteId: id })
  return instituteSettingsResponseSchema.parse(data).data.institute
}
