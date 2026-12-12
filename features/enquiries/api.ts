import { z } from "zod"

import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import { createEnquiryPayloadSchema, createFollowupPayloadSchema, enquiriesListResponseSchema, enquiryResponseSchema, followupResponseSchema, followupsResponseSchema, listEnquiriesParamsSchema, updateEnquiryPayloadSchema, updateFollowupPayloadSchema } from "./schema"
import type { CreateEnquiryInput, CreateFollowupInput, EnquiriesListResult, Enquiry, EnquiryFollowup, ListEnquiriesParams, UpdateEnquiryInput, UpdateFollowupInput } from "./types"

const uuid = z.string().uuid()
function assertConfigured() { if (!env.NEXT_PUBLIC_API_BASE_URL) throw new HttpError("API base URL is not configured.", { code: "CONFIG_ERROR" }) }
function id(value: string, label: string) { try { return uuid.parse(value) } catch { throw new HttpError(`${label} must be a UUID.`, { code: "VALIDATION_ERROR" }) } }
function queryParams(params?: ListEnquiriesParams) { if (!params) return undefined; const clean = Object.fromEntries(Object.entries({ ...params, search: params.search?.trim() || undefined }).filter(([, value]) => value !== undefined)); return listEnquiriesParamsSchema.parse(clean) }

export async function listEnquiries(instituteId: string, params?: ListEnquiriesParams, options?: { signal?: AbortSignal }): Promise<EnquiriesListResult> {
  assertConfigured(); const institute = id(instituteId, "Institute ID")
  const { data } = await http.get(`/institutes/${institute}/enquiries`, { params: queryParams(params), signal: options?.signal, instituteId: institute })
  return enquiriesListResponseSchema.parse(data)
}
export async function getEnquiry(instituteId: string, enquiryId: string, options?: { signal?: AbortSignal }): Promise<Enquiry> {
  assertConfigured(); const institute = id(instituteId, "Institute ID"); const enquiry = id(enquiryId, "Enquiry ID")
  const { data } = await http.get(`/institutes/${institute}/enquiries/${enquiry}`, { signal: options?.signal, instituteId: institute })
  return enquiryResponseSchema.parse(data).data.enquiry
}
export async function createEnquiry(instituteId: string, input: CreateEnquiryInput): Promise<Enquiry> {
  assertConfigured(); const institute = id(instituteId, "Institute ID"); const payload = createEnquiryPayloadSchema.parse(input)
  const { data } = await http.post(`/institutes/${institute}/enquiries`, payload, { instituteId: institute }); return enquiryResponseSchema.parse(data).data.enquiry
}
export async function updateEnquiry(instituteId: string, enquiryId: string, input: UpdateEnquiryInput): Promise<Enquiry> {
  assertConfigured(); const institute = id(instituteId, "Institute ID"); const enquiry = id(enquiryId, "Enquiry ID"); const payload = updateEnquiryPayloadSchema.parse(input)
  const { data } = await http.patch(`/institutes/${institute}/enquiries/${enquiry}`, payload, { instituteId: institute }); return enquiryResponseSchema.parse(data).data.enquiry
}
export async function listFollowups(instituteId: string, enquiryId: string, options?: { signal?: AbortSignal }): Promise<EnquiryFollowup[]> {
  assertConfigured(); const institute = id(instituteId, "Institute ID"); const enquiry = id(enquiryId, "Enquiry ID")
  const { data } = await http.get(`/institutes/${institute}/enquiries/${enquiry}/followups`, { signal: options?.signal, instituteId: institute }); return followupsResponseSchema.parse(data).data.followups
}
export async function createFollowup(instituteId: string, enquiryId: string, input: CreateFollowupInput): Promise<EnquiryFollowup> {
  assertConfigured(); const institute = id(instituteId, "Institute ID"); const enquiry = id(enquiryId, "Enquiry ID"); const payload = createFollowupPayloadSchema.parse(input)
  const { data } = await http.post(`/institutes/${institute}/enquiries/${enquiry}/followups`, payload, { instituteId: institute }); return followupResponseSchema.parse(data).data.followup
}
export async function updateFollowup(instituteId: string, enquiryId: string, followupId: string, input: UpdateFollowupInput): Promise<EnquiryFollowup> {
  assertConfigured(); const institute = id(instituteId, "Institute ID"); const enquiry = id(enquiryId, "Enquiry ID"); const followup = id(followupId, "Follow-up ID"); const payload = updateFollowupPayloadSchema.parse(input)
  const { data } = await http.patch(`/institutes/${institute}/enquiries/${enquiry}/followups/${followup}`, payload, { instituteId: institute }); return followupResponseSchema.parse(data).data.followup
}
