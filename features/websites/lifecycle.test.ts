import assert from "node:assert/strict"
import { afterEach, describe, it } from "node:test"
import type { AxiosAdapter } from "axios"

import { configureHttpAuth, configureHttpInstitute, http } from "@/lib/http"

import { createWebsitePreviewSession, getWebsiteDraftPreview, publishWebsite, revokeWebsitePreviewSession, unpublishWebsite } from "./api"
import { isWebsiteDraftRevisionPublishable } from "./lifecycle-schema"

const instituteId = "11111111-1111-4111-8111-111111111111"
const websiteId = "22222222-2222-4222-8222-222222222222"
const website = {
  id: websiteId,
  slug: "northside-academy",
  status: "published",
  default_hostname: "northside-academy.studentconnect.com",
  default_website_url: "https://northside-academy.studentconnect.com",
  draft_revision: 7,
  published_revision: 6,
  first_published_at: "2026-01-01T00:00:00.000Z",
  published_at: "2026-01-02T00:00:00.000Z",
  unpublished_at: null,
  has_unpublished_changes: true,
}

const snapshot = {
  schema_version: 2,
  template: "modern",
  branding: { display_name: "Northside Academy", logo_asset_id: null },
  appearance: { primary_color: "#1f4b99" },
  header: { show_branding: true },
  navigation: [],
  pages: [],
  testimonials: [],
  footer: {},
  contact: {},
  lead_generation: {},
  privacy: {},
  seo: {},
  snapshot_schema_version: 1,
  draft_revision: 7,
  website_identity: { id: websiteId, slug: website.slug, display_name: "Northside Academy" },
  effective_navigation: [],
  content: { courses: [], faculty: [], branches: [], achievements: [], testimonials: [] },
  asset_references: [],
}

const originalAdapter = http.defaults.adapter

afterEach(() => {
  http.defaults.adapter = originalAdapter
  configureHttpAuth(null)
  configureHttpInstitute(null)
})

function setup(adapter: AxiosAdapter) {
  configureHttpAuth({ getAccessToken: () => "scoped-test-token", refreshAccessToken: async () => "scoped-test-token" })
  configureHttpInstitute({
    getActiveInstituteId: () => instituteId,
    isTransitioning: () => false,
    getInstituteEpoch: () => 1,
    getRequestSignal: () => undefined,
  })
  http.defaults.adapter = adapter
}

function response(config: Parameters<AxiosAdapter>[0], data: unknown) {
  return { data, status: 200, statusText: "OK", headers: {}, config }
}

describe("website preview and lifecycle API contracts", () => {
  it("issues a preview ticket for the saved institute revision and validates the configured website origin", async () => {
    const sessionId = "33333333-3333-4333-8333-333333333333"
    const ticket = "Q".repeat(43)
    const requests: Array<{ method: string; url: string; body: unknown; institute: unknown }> = []
    setup(async (config) => {
      requests.push({
        method: (config.method ?? "get").toUpperCase(),
        url: config.url ?? "",
        body: config.data ? JSON.parse(String(config.data)) : null,
        institute: config.headers?.get?.("X-Institute-Id"),
      })
      return response(config, { data: { session_id: sessionId, ticket, expires_in_seconds: 120, preview_origin: "http://localhost:3002" } })
    })

    const session = await createWebsitePreviewSession(instituteId, 7)
    assert.deepEqual(session, { sessionId, ticket, previewOrigin: "http://localhost:3002", expiresInSeconds: 120 })
    assert.deepEqual(requests, [{
      method: "POST",
      url: `/institutes/${instituteId}/website/preview-sessions`,
      body: { expected_revision: 7 },
      institute: instituteId,
    }])

    setup(async (config) => response(config, { data: { session_id: sessionId, ticket, expires_in_seconds: 120, preview_origin: "https://unexpected.example" } }))
    await assert.rejects(
      () => createWebsitePreviewSession(instituteId, 7),
      (error: unknown) => error instanceof Error && "code" in error && error.code === "WEBSITE_PREVIEW_ORIGIN_MISMATCH",
    )

    setup(async (config) => response(config, { data: { session_id: sessionId, ticket, expires_in_seconds: 120, preview_origin: "http://user@localhost:3002" } }))
    await assert.rejects(
      () => createWebsitePreviewSession(instituteId, 7),
      (error: unknown) => error instanceof Error && "code" in error && error.code === "WEBSITE_PREVIEW_ORIGIN_MISMATCH",
    )
  })

  it("revokes a preview session through the authenticated institute-scoped route", async () => {
    const sessionId = "33333333-3333-4333-8333-333333333333"
    const requests: Array<{ method: string; url: string; institute: unknown }> = []
    setup(async (config) => {
      requests.push({
        method: (config.method ?? "get").toUpperCase(),
        url: config.url ?? "",
        institute: config.headers?.get?.("X-Institute-Id"),
      })
      return { data: null, status: 204, statusText: "No Content", headers: {}, config }
    })

    await revokeWebsitePreviewSession(instituteId, sessionId)
    assert.deepEqual(requests, [{
      method: "DELETE",
      url: `/institutes/${instituteId}/website/preview-sessions/${sessionId}`,
      institute: instituteId,
    }])
  })


  it("permits publication preflight only for a publishable preview of the exact current revision", () => {
    const validPreview = {
      draft_revision: 7,
      validation: { can_publish: true },
    }
    const blockedPreview = { ...validPreview, validation: { can_publish: false } }
    const stalePreview = { ...validPreview, draft_revision: 6 }

    assert.equal(isWebsiteDraftRevisionPublishable(validPreview, 7), true)
    assert.equal(isWebsiteDraftRevisionPublishable(blockedPreview, 7), false)
    assert.equal(isWebsiteDraftRevisionPublishable(stalePreview, 7), false)
  })

  it("loads the institute-scoped private preview and retains backend validation and signed assets", async () => {
    const requests: Array<{ method: string; url: string; institute: unknown }> = []
    setup(async (config) => {
      requests.push({ method: (config.method ?? "get").toUpperCase(), url: config.url ?? "", institute: config.headers?.get?.("X-Institute-Id") })
      return response(config, { data: {
        website: { id: websiteId, slug: website.slug, status: website.status },
        draft_revision: 7,
        snapshot,
        validation: { can_publish: false, errors: [{ code: "MISSING_CONTENT", path: "pages.home", message: "Home content is incomplete." }], warnings: [], suppressed: [] },
        effective_availability: { available: true, reason: null },
        asset_previews: { "33333333-3333-4333-8333-333333333333": { url: "https://assets.example/signed", expires_in_seconds: 120 } },
      } })
    })

    const preview = await getWebsiteDraftPreview(instituteId)
    assert.equal(preview.draft_revision, 7)
    assert.equal(preview.validation.errors[0]?.code, "MISSING_CONTENT")
    assert.equal(preview.asset_previews["33333333-3333-4333-8333-333333333333"]?.expires_in_seconds, 120)
    assert.deepEqual(requests, [{ method: "GET", url: `/institutes/${instituteId}/website/preview`, institute: instituteId }])
  })

  it("publishes and unpublishes with exact expected revision bodies and institute scope", async () => {
    const requests: Array<{ method: string; url: string; body: unknown; institute: unknown }> = []
    setup(async (config) => {
      requests.push({ method: (config.method ?? "get").toUpperCase(), url: config.url ?? "", body: config.data ? JSON.parse(String(config.data)) : null, institute: config.headers?.get?.("X-Institute-Id") })
      const publishedWebsite = { website_id: websiteId, slug: website.slug, status: "published", draft_revision: 7, published_revision: 7, first_published_at: "2026-01-01T00:00:00.000Z", published_at: "2026-01-03T00:00:00.000Z", unpublished_at: null }
      const updated = config.url?.endsWith("/unpublish") ? { ...website, status: "unpublished", unpublished_at: "2026-01-03T00:00:00.000Z" } : publishedWebsite
      return response(config, { data: { website: updated, validation: { warnings: [], suppressed: [] } } })
    })

    const published = await publishWebsite(instituteId, 7)
    const unpublished = await unpublishWebsite(instituteId, 7)
    assert.equal(published.website.published_revision, 7)
    assert.equal(unpublished.website.status, "unpublished")
    assert.deepEqual(requests.map(({ method, url, body, institute }) => [method, url, body, institute]), [
      ["POST", `/institutes/${instituteId}/website/publish`, { expected_revision: 7 }, instituteId],
      ["POST", `/institutes/${instituteId}/website/unpublish`, { expected_revision: 7 }, instituteId],
    ])
    await assert.rejects(() => publishWebsite(instituteId, 0))
  })
})
