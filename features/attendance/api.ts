import { z } from "zod"

import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import { checkVisitPayloadSchema, feeDecisionPayloadSchema, feeDecisionResponseSchema, lectureListResponseSchema, manualVisitPayloadSchema, unifiedAttendanceResponseSchema, visitListResponseSchema } from "./schema"
import type { CheckVisitInput, FeeDecisionInput, ManualVisitInput, VisitListResult } from "./schema"

const uuid = z.string().uuid()

function ensureConfigured() {
  if (!env.NEXT_PUBLIC_API_BASE_URL) throw new HttpError("API base URL is not configured.", { code: "CONFIG_ERROR" })
}

export async function listReceptionVisits(instituteId: string, query: { date: string; branchId?: string | null; limit?: number; offset?: number }, options?: { signal?: AbortSignal }): Promise<VisitListResult> {
  ensureConfigured()
  const institute = uuid.parse(instituteId)
  const { data } = await http.get(`/institutes/${institute}/attendance/visits`, {
    params: { attendance_date: query.date, ...(query.branchId ? { branch_id: uuid.parse(query.branchId) } : {}), limit: query.limit ?? 100, offset: query.offset ?? 0 }, signal: options?.signal, instituteId: institute,
  })
  return visitListResponseSchema.parse(data)
}

export async function listLectures(instituteId: string, query: { batchId?: string; startsAfter: string; startsBefore: string; offset?: number }, options?: { signal?: AbortSignal }) {
  ensureConfigured()
  const institute = uuid.parse(instituteId)
  const { data } = await http.get(`/institutes/${institute}/lectures`, { params: { ...(query.batchId ? { batch_id: uuid.parse(query.batchId) } : {}), starts_after: query.startsAfter, starts_before: query.startsBefore, limit: 100, offset: query.offset ?? 0 }, signal: options?.signal, instituteId: institute })
  return lectureListResponseSchema.parse(data)
}

export async function checkInReceptionVisit(instituteId: string, input: CheckVisitInput) {
  ensureConfigured()
  const institute = uuid.parse(instituteId)
  const payload = checkVisitPayloadSchema.parse(input)
  const { data } = await http.post(`/institutes/${institute}/attendance/check-in`, payload, { instituteId: institute })
  return unifiedAttendanceResponseSchema.parse(data).data
}

export async function createManualReceptionVisit(instituteId: string, input: ManualVisitInput) {
  ensureConfigured()
  const institute = uuid.parse(instituteId)
  const payload = manualVisitPayloadSchema.parse(input)
  const { data } = await http.post(`/institutes/${institute}/attendance/manual`, payload, { instituteId: institute })
  return unifiedAttendanceResponseSchema.parse(data).data
}

export async function submitFeeDecision(instituteId: string, input: FeeDecisionInput) {
  ensureConfigured()
  const institute = uuid.parse(instituteId)
  const payload = feeDecisionPayloadSchema.parse(input)
  const { data } = await http.post(`/institutes/${institute}/attendance/fee-decisions`, payload, { instituteId: institute })
  return feeDecisionResponseSchema.parse(data).data
}
