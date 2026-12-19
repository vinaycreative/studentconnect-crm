import { z } from "zod"
import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"
import {
  achievementDetailResponseSchema,
  achievementFiltersSchema,
  achievementListResponseSchema,
  guardianConsentSchema,
  publicAchievementsResponseSchema,
  publishAchievementSchema,
  studentAchievementListResponseSchema,
  type AchievementFilters,
  type GuardianConsentInput,
  type PublishAchievementInput,
} from "./schema"

const uuid = z.string().uuid()
function root(instituteId: string) {
  if (!env.NEXT_PUBLIC_API_BASE_URL) throw new HttpError("API base URL is not configured.", { code: "CONFIG_ERROR" })
  return `/institutes/${uuid.parse(instituteId)}`
}
function item(instituteId: string, achievementId: string, suffix = "") { return `${root(instituteId)}/student-achievements/${uuid.parse(achievementId)}${suffix}` }

export async function listAchievements(instituteId: string, filters: AchievementFilters, signal?: AbortSignal) {
  const query = achievementFiltersSchema.parse(filters)
  const { data } = await http.get(`${root(instituteId)}/student-achievements`, { params: query, signal, instituteId })
  return achievementListResponseSchema.parse(data)
}
export async function getAchievement(instituteId: string, achievementId: string, signal?: AbortSignal) {
  const { data } = await http.get(item(instituteId, achievementId), { signal, instituteId })
  return achievementDetailResponseSchema.parse(data).data.achievement
}
export async function listStudentAchievements(instituteId: string, studentId: string, filters: Omit<AchievementFilters, "student_id"> = {}, signal?: AbortSignal) {
  const { limit, offset, ...query } = achievementFiltersSchema.omit({ student_id: true }).parse(filters)
  const { data } = await http.get(`${root(instituteId)}/students/${uuid.parse(studentId)}/achievements`, { params: { ...query, limit, offset }, signal, instituteId })
  return studentAchievementListResponseSchema.parse(data)
}
export async function listExamToppers(instituteId: string, examId: string, filters: Omit<AchievementFilters, "exam_id"> = {}, signal?: AbortSignal) {
  const { limit, offset, ...query } = achievementFiltersSchema.omit({ exam_id: true }).parse(filters)
  const { data } = await http.get(`${root(instituteId)}/academic-exams/${uuid.parse(examId)}/toppers`, { params: { ...query, limit, offset }, signal, instituteId })
  return achievementListResponseSchema.parse(data)
}
export async function generateExamAchievements(instituteId: string, examId: string) {
  const { data } = await http.post(`${root(instituteId)}/academic-exams/${uuid.parse(examId)}/achievements/generate`, {}, { instituteId })
  return data
}
export async function approveAchievement(instituteId: string, achievementId: string) {
  const { data } = await http.post(item(instituteId, achievementId, "/approve"), {}, { instituteId })
  return data
}
export async function publishAchievement(instituteId: string, achievementId: string, input: PublishAchievementInput) {
  const payload = publishAchievementSchema.parse(input)
  const { data } = await http.post(item(instituteId, achievementId, "/publish"), payload, { instituteId })
  return data
}
export async function unpublishAchievement(instituteId: string, achievementId: string, reason?: string) {
  const payload = z.object({ reason: z.string().trim().max(1000).optional() }).strict().parse(reason ? { reason } : {})
  const { data } = await http.post(item(instituteId, achievementId, "/unpublish"), payload, { instituteId })
  return data
}
export async function setAchievementFeatured(instituteId: string, achievementId: string, input: { is_featured: boolean; display_order?: number }) {
  const payload = z.object({ is_featured: z.boolean(), display_order: z.number().int().min(0).max(100000).default(0) }).strict().parse(input)
  const { data } = await http.patch(item(instituteId, achievementId, "/feature"), payload, { instituteId })
  return data
}
export async function recordGuardianConsent(instituteId: string, achievementId: string, input: GuardianConsentInput) {
  const payload = guardianConsentSchema.parse(input)
  const { data } = await http.post(item(instituteId, achievementId, "/guardian-consent"), payload, { instituteId })
  return data
}
export async function withdrawGuardianConsent(instituteId: string, achievementId: string, reason: string) {
  const payload = z.object({ reason: z.string().trim().min(1).max(1000) }).strict().parse({ reason })
  const { data } = await http.post(item(instituteId, achievementId, "/guardian-consent/withdraw"), payload, { instituteId })
  return data
}
export async function getPublicAchievements(identifier: string, options: { featured?: boolean; exam_id?: string; limit?: number; offset?: number } = {}, signal?: AbortSignal) {
  const query = z.object({ featured: z.boolean().optional(), exam_id: uuid.optional(), limit: z.number().int().min(1).max(50).default(10), offset: z.number().int().nonnegative().default(0) }).strict().parse(options)
  const { featured, ...params } = query
  const encoded = encodeURIComponent(z.string().trim().min(1).max(180).parse(identifier))
  const suffix = featured ? "/featured" : ""
  const { data } = await http.get(`/public/institutes/${encoded}/achievements${suffix}`, { params, signal, skipAuth: true, skipAuthRefresh: true, instituteScoped: false })
  return publicAchievementsResponseSchema.parse(data).data
}
