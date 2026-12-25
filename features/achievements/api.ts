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
const externalAchievementInputSchema = z.object({
  student_id: uuid.nullable().optional(),
  category: z.enum(["external_exam", "external_award"]),
  title: z.string().trim().min(1).max(200).refine((value) => !/<\s*\/?\s*[a-z][^>]*>/i.test(value)),
  source_name: z.string().trim().min(1).max(200).refine((value) => !/<\s*\/?\s*[a-z][^>]*>/i.test(value)),
  description: z.string().trim().max(3000).refine((value) => !/<\s*\/?\s*[a-z][^>]*>/i.test(value)).nullable().optional(),
  year: z.number().int().min(1900).max(2200),
  marketing_description: z.string().trim().max(2000).refine((value) => !/<\s*\/?\s*[a-z][^>]*>/i.test(value)).nullable().optional(),
}).strict()
const externalAchievementListSchema = z.object({
  data: z.object({ achievements: z.array(z.object({
    id: uuid,
    source_type: z.literal("external"),
    category: z.enum(["external_exam", "external_award"]),
    status: z.string(),
    external_title: z.string().nullable().optional(),
    external_source_name: z.string().nullable().optional(),
    external_year: z.number().nullable().optional(),
    verified_at: z.string().nullable().optional(),
  })) }),
  pagination: z.object({ total: z.number(), limit: z.number(), offset: z.number() }),
})
export async function listExternalAchievements(instituteId: string, options: { status?: string; limit?: number; offset?: number } = {}, signal?: AbortSignal) {
  const params = z.object({ status: z.string().optional(), limit: z.number().int().min(1).max(100).default(50), offset: z.number().int().nonnegative().default(0) }).strict().parse(options)
  const { data } = await http.get(`${root(instituteId)}/student-achievements`, { params: { ...params, category: "external_exam" }, signal, instituteId })
  const exams = externalAchievementListSchema.parse(data)
  const awardsResponse = await http.get(`${root(instituteId)}/student-achievements`, { params: { ...params, category: "external_award" }, signal, instituteId })
  const awards = externalAchievementListSchema.parse(awardsResponse.data)
  return { achievements: [...exams.data.achievements, ...awards.data.achievements].sort((a,b)=>(b.verified_at??"").localeCompare(a.verified_at??"")), total: exams.pagination.total + awards.pagination.total, limit: params.limit, offset: params.offset }
}
export async function createExternalAchievement(instituteId: string, input: { student_id?: string | null; category: "external_exam" | "external_award"; title: string; source_name: string; description?: string | null; year: number; marketing_description?: string | null }) {
  const payload=externalAchievementInputSchema.parse(input)
  const {data}=await http.post(`${root(instituteId)}/student-achievements/external`,payload,{instituteId})
  return data
}
export async function verifyExternalAchievement(instituteId: string, achievementId: string) {
  const {data}=await http.post(item(instituteId,achievementId,"/verify"),{},{instituteId})
  return data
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
