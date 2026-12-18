import { z } from "zod"

import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import { checkVisitPayloadSchema, manualVisitPayloadSchema, visitListResponseSchema, visitMutationResponseSchema } from "./schema"
import type { CheckVisitInput, ManualVisitInput, VisitListResult } from "./schema"

const uuid = z.string().uuid()

function ensureConfigured() {
  if (!env.NEXT_PUBLIC_API_BASE_URL) throw new HttpError("API base URL is not configured.", { code: "CONFIG_ERROR" })
}

export async function listReceptionVisits(instituteId: string, query: { date: string; branchId: string; limit?: number; offset?: number }, options?: { signal?: AbortSignal }): Promise<VisitListResult> {
  ensureConfigured()
  const institute = uuid.parse(instituteId)
  const { data } = await http.get(`/institutes/${institute}/attendance/visits`, {
    params: { attendance_date: query.date, branch_id: uuid.parse(query.branchId), limit: query.limit ?? 100, offset: query.offset ?? 0 }, signal: options?.signal, instituteId: institute,
  })
  return visitListResponseSchema.parse(data)
}

export async function listOnPremises(instituteId: string, query: { branchId: string; limit?: number; offset?: number }, options?: { signal?: AbortSignal }): Promise<VisitListResult> {
  ensureConfigured()
  const institute = uuid.parse(instituteId)
  const { data } = await http.get(`/institutes/${institute}/attendance/on-premises`, {
    params: { branch_id: uuid.parse(query.branchId), limit: query.limit ?? 100, offset: query.offset ?? 0 }, signal: options?.signal, instituteId: institute,
  })
  return visitListResponseSchema.parse(data)
}

export async function checkInReceptionVisit(instituteId: string, input: CheckVisitInput) {
  ensureConfigured()
  const institute = uuid.parse(instituteId)
  const payload = checkVisitPayloadSchema.parse(input)
  const { data } = await http.post(`/institutes/${institute}/attendance/check-in`, payload, { instituteId: institute })
  return visitMutationResponseSchema.parse(data).data.visit
}

export async function checkOutReceptionVisit(instituteId: string, input: CheckVisitInput) {
  ensureConfigured()
  const institute = uuid.parse(instituteId)
  const payload = checkVisitPayloadSchema.parse(input)
  const { data } = await http.post(`/institutes/${institute}/attendance/check-out`, payload, { instituteId: institute })
  return visitMutationResponseSchema.parse(data).data.visit
}

export async function createManualReceptionVisit(instituteId: string, input: ManualVisitInput) {
  ensureConfigured()
  const institute = uuid.parse(instituteId)
  const payload = manualVisitPayloadSchema.parse(input)
  const { data } = await http.post(`/institutes/${institute}/attendance/manual`, payload, { instituteId: institute })
  return visitMutationResponseSchema.parse(data).data.visit
}
