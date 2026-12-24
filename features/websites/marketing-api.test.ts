import assert from "node:assert/strict"
import { afterEach, describe, it } from "node:test"
import type { AxiosAdapter, AxiosResponse } from "axios"

import { configureHttpAuth, configureHttpInstitute, http } from "@/lib/http"

import { confirmWebsiteTestimonialConsent, createWebsiteTestimonial, getEligibleWebsiteAchievements, getWebsiteTestimonials, removeWebsiteTestimonial, updateWebsiteTestimonial, withdrawWebsiteTestimonialConsent } from "./marketing-api"

const instituteId = "11111111-1111-4111-8111-111111111111"
const testimonialId = "22222222-2222-4222-8222-222222222222"
const originalAdapter = http.defaults.adapter

function response(config: Parameters<AxiosAdapter>[0], data: unknown): AxiosResponse {
  return { status: 200, statusText: "OK", headers: {}, config, data } as AxiosResponse
}

describe("WEB-CRM-05 marketing API", () => {
  afterEach(() => {
    http.defaults.adapter = originalAdapter
    configureHttpAuth(null)
    configureHttpInstitute(null)
  })

  it("uses the eligible website projection and scoped testimonials read routes", async () => {
    const calls: Array<{ url?: string; method?: string; params?: unknown }> = []
    http.defaults.adapter = async (config) => {
      calls.push({ url: config.url, method: config.method, params: config.params })
      if (config.url?.endsWith("/achievements/eligible")) return response(config, { data: { achievements: [], limit: 25, offset: 10 } })
      return response(config, { data: { testimonials: [], revision: 4 } })
    }
    assert.deepEqual(await getEligibleWebsiteAchievements(instituteId, { limit: 25, offset: 10 }), { achievements: [], limit: 25, offset: 10 })
    assert.deepEqual(await getWebsiteTestimonials(instituteId), { testimonials: [], revision: 4 })
    assert.deepEqual(calls.map((call) => [call.method, call.url]), [["get", `/institutes/${instituteId}/website/achievements/eligible`], ["get", `/institutes/${instituteId}/website/testimonials`]])
    assert.deepEqual(calls[0].params, { limit: 25, offset: 10 })
  })

  it("uses expected revisions for testimonial CRUD, consent, and withdrawal body", async () => {
    const calls: Array<{ url?: string; method?: string; params?: unknown; data?: unknown }> = []
    http.defaults.adapter = async (config) => {
      calls.push({ url: config.url, method: config.method, params: config.params, data: typeof config.data === "string" ? JSON.parse(config.data) : config.data })
      return response(config, { data: {} })
    }
    const payload = { author_name: "Parent", author_type: "parent" as const, text: "Helpful teachers.", course_or_designation: null, rating: null, photo_asset_id: null, display_order: 2 }
    await createWebsiteTestimonial(instituteId, 4, payload)
    await updateWebsiteTestimonial(instituteId, testimonialId, 5, { ...payload, is_visible: true })
    await removeWebsiteTestimonial(instituteId, testimonialId, 6)
    await confirmWebsiteTestimonialConsent(instituteId, testimonialId, 7)
    await withdrawWebsiteTestimonialConsent(instituteId, testimonialId, 8, "Author requested removal")
    assert.deepEqual(calls.map((call) => `${call.method} ${call.url}`), [
      `post /institutes/${instituteId}/website/testimonials`,
      `patch /institutes/${instituteId}/website/testimonials/${testimonialId}`,
      `delete /institutes/${instituteId}/website/testimonials/${testimonialId}`,
      `post /institutes/${instituteId}/website/testimonials/${testimonialId}/consent`,
      `delete /institutes/${instituteId}/website/testimonials/${testimonialId}/consent`,
    ])
    assert.equal(calls[0].data && (calls[0].data as Record<string, unknown>).expected_revision, 4)
    assert.deepEqual(calls[2].params, { expected_revision: 6 })
    assert.deepEqual(calls[4].data, { expected_revision: 8, reason: "Author requested removal" })
  })
})
