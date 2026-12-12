import { z } from "zod"

import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import { feeAgreementListResponseSchema, feeAgreementResponseSchema, listFeeAgreementsParamsSchema } from "./schema"
import type { FeeAgreement, FeeAgreementsListResult, ListFeeAgreementsParams } from "./types"

const uuid = z.string().uuid()
function configured() { if (!env.NEXT_PUBLIC_API_BASE_URL) throw new HttpError("API base URL is not configured.", { code: "CONFIG_ERROR" }) }
function id(value: string, label: string) { try { return uuid.parse(value) } catch { throw new HttpError(`${label} must be a UUID.`, { code: "VALIDATION_ERROR" }) } }
function clean(params?: ListFeeAgreementsParams) { return params ? listFeeAgreementsParamsSchema.parse(Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined))) : undefined }

export async function listFeeAgreements(instituteId: string, params?: ListFeeAgreementsParams, options?: { signal?: AbortSignal }): Promise<FeeAgreementsListResult> {
  configured(); const institute = id(instituteId, "Institute ID")
  const { data } = await http.get(`/institutes/${institute}/fee-agreements`, { params: clean(params), signal: options?.signal, instituteId: institute })
  return feeAgreementListResponseSchema.parse(data)
}

export async function getFeeAgreement(instituteId: string, agreementId: string, options?: { signal?: AbortSignal }): Promise<FeeAgreement> {
  configured(); const institute = id(instituteId, "Institute ID"); const agreement = id(agreementId, "Fee agreement ID")
  const { data } = await http.get(`/institutes/${institute}/fee-agreements/${agreement}`, { signal: options?.signal, instituteId: institute })
  return feeAgreementResponseSchema.parse(data).data.agreement
}

export async function getFeeAgreementByEnrollment(instituteId: string, enrollmentId: string, options?: { signal?: AbortSignal }): Promise<FeeAgreement> {
  configured(); const institute = id(instituteId, "Institute ID"); const enrollment = id(enrollmentId, "Enrollment ID")
  const { data } = await http.get(`/institutes/${institute}/fee-agreements/enrollment/${enrollment}`, { signal: options?.signal, instituteId: institute })
  return feeAgreementResponseSchema.parse(data).data.agreement
}
