import { z } from "zod"

import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import { branchProfilePayloadSchema, courseProfilePayloadSchema, facultyProfilePayloadSchema, revocationPayloadSchema, websiteBranchListSchema, websiteCourseListSchema, websiteFacultyListSchema, websiteProfileResponseSchema } from "./content-schema"

const uuid = z.string().uuid()
function institute(value: string) { if (!env.NEXT_PUBLIC_API_BASE_URL) throw new HttpError("API base URL is not configured.", { code:"CONFIG_ERROR" }); return uuid.parse(value) }
type ListParams = { search?: string; limit?: number; offset?: number; signal?: AbortSignal }
async function getList<T>(id: string, path: string, params: ListParams, schema: z.ZodType<T>) {
  const instituteId = institute(id)
  const { data } = await http.get(`/institutes/${instituteId}/website/${path}`, { instituteId, params: { search: params.search || undefined, limit: params.limit ?? 50, offset: params.offset ?? 0 }, signal: params.signal })
  return schema.parse(data)
}
export const getWebsiteCourses = (id: string, params: ListParams = {}) => getList(id, "courses", params, websiteCourseListSchema)
export const getWebsiteFaculty = (id: string, params: ListParams = {}) => getList(id, "faculty", params, websiteFacultyListSchema)
export const getWebsiteBranches = (id: string, params: ListParams = {}) => getList(id, "branches", params, websiteBranchListSchema)

async function saveProfile<T>(id: string, kind: "courses" | "faculty" | "branches", recordId: string, input: unknown, schema: z.ZodType<T>) {
  const instituteId = institute(id)
  const resourceId = uuid.parse(recordId)
  const payload = schema.parse(input)
  const { data } = await http.put(`/institutes/${instituteId}/website/${kind}/${resourceId}`, payload, { instituteId })
  return websiteProfileResponseSchema.parse(data).data
}
export const saveWebsiteCourseProfile = (id: string, recordId: string, input: unknown) => saveProfile(id, "courses", recordId, input, courseProfilePayloadSchema)
export const saveWebsiteFacultyProfile = (id: string, recordId: string, input: unknown) => saveProfile(id, "faculty", recordId, input, facultyProfilePayloadSchema)
export const saveWebsiteBranchProfile = (id: string, recordId: string, input: unknown) => saveProfile(id, "branches", recordId, input, branchProfilePayloadSchema)
export async function removeWebsiteProfile(id: string, kind: "courses" | "faculty" | "branches", recordId: string, expectedRevision: number) {
  const instituteId = institute(id); const resourceId = uuid.parse(recordId)
  const { data } = await http.delete(`/institutes/${instituteId}/website/${kind}/${resourceId}`, { instituteId, params: { expected_revision: z.number().int().positive().parse(expectedRevision) } })
  return data
}
export async function withdrawFacultyConsent(id: string, professorId: string) {
  const instituteId = institute(id); const resourceId = uuid.parse(professorId)
  const { data } = await http.delete(`/institutes/${instituteId}/website/faculty/${resourceId}/consent`, { instituteId })
  return data
}
export async function revokeWebsiteProfile(id: string, input: unknown) {
  const instituteId = institute(id); const payload = revocationPayloadSchema.parse(input)
  const { data } = await http.post(`/institutes/${instituteId}/website/revocations`, payload, { instituteId })
  return data
}
