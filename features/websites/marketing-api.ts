import { z } from "zod"

import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import { eligibleWebsiteAchievementsResponseSchema, websiteTestimonialPayloadSchema, websiteTestimonialsResponseSchema } from "./marketing-schema"
import type { WebsiteTestimonialPayload } from "./marketing-schema"

const uuid = z.string().uuid()
function institute(value: string) {
  if (!env.NEXT_PUBLIC_API_BASE_URL) throw new HttpError("API base URL is not configured.", { code: "CONFIG_ERROR" })
  return uuid.parse(value)
}
function revision(value: number) { return z.number().int().positive().parse(value) }

export async function getEligibleWebsiteAchievements(instituteId: string, options: { limit?: number; offset?: number; signal?: AbortSignal } = {}) {
  const id = institute(instituteId)
  const { data } = await http.get(`/institutes/${id}/website/achievements/eligible`, { instituteId: id, params: { limit: options.limit ?? 50, offset: options.offset ?? 0 }, signal: options.signal })
  return eligibleWebsiteAchievementsResponseSchema.parse(data).data
}

export async function getWebsiteTestimonials(instituteId: string, signal?: AbortSignal) {
  const id = institute(instituteId)
  const { data } = await http.get(`/institutes/${id}/website/testimonials`, { instituteId: id, signal })
  return websiteTestimonialsResponseSchema.parse(data).data
}

export async function createWebsiteTestimonial(instituteId: string, expectedRevision: number, input: WebsiteTestimonialPayload) {
  const id = institute(instituteId)
  const payload = { expected_revision: revision(expectedRevision), ...websiteTestimonialPayloadSchema.parse(input) }
  const { data } = await http.post(`/institutes/${id}/website/testimonials`, payload, { instituteId: id })
  return data
}

export async function updateWebsiteTestimonial(instituteId: string, testimonialId: string, expectedRevision: number, input: WebsiteTestimonialPayload & { is_visible: boolean }) {
  const id = institute(instituteId); const itemId = uuid.parse(testimonialId)
  const { is_visible, ...testimonial } = input
  const payload = { expected_revision: revision(expectedRevision), ...websiteTestimonialPayloadSchema.parse(testimonial), is_visible: z.boolean().parse(is_visible) }
  const { data } = await http.patch(`/institutes/${id}/website/testimonials/${itemId}`, payload, { instituteId: id })
  return data
}

export async function removeWebsiteTestimonial(instituteId: string, testimonialId: string, expectedRevision: number) {
  const id = institute(instituteId); const itemId = uuid.parse(testimonialId)
  const { data } = await http.delete(`/institutes/${id}/website/testimonials/${itemId}`, { instituteId: id, params: { expected_revision: revision(expectedRevision) } })
  return data
}

export async function confirmWebsiteTestimonialConsent(instituteId: string, testimonialId: string, expectedRevision: number) {
  const id = institute(instituteId); const itemId = uuid.parse(testimonialId)
  const { data } = await http.post(`/institutes/${id}/website/testimonials/${itemId}/consent`, { expected_revision: revision(expectedRevision) }, { instituteId: id })
  return data
}

export async function withdrawWebsiteTestimonialConsent(instituteId: string, testimonialId: string, expectedRevision: number, reason: string) {
  const id = institute(instituteId); const itemId = uuid.parse(testimonialId)
  const payload = z.object({ expected_revision: z.number().int().positive(), reason: z.string().trim().min(1).max(1000) }).strict().parse({ expected_revision: revision(expectedRevision), reason })
  const { data } = await http.delete(`/institutes/${id}/website/testimonials/${itemId}/consent`, { instituteId: id, data: payload })
  return data
}
