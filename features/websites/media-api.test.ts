import assert from "node:assert/strict"
import { afterEach, describe, it } from "node:test"
import type { AxiosAdapter, AxiosResponse } from "axios"

import { configureHttpAuth, configureHttpInstitute, http } from "@/lib/http"

import { getWebsiteAssetPreview, getWebsiteAssets, removeWebsiteAsset, updateWebsiteAsset, uploadWebsiteAsset } from "./media-api"

const instituteId = "11111111-1111-4111-8111-111111111111"
const assetId = "22222222-2222-4222-8222-222222222222"
const websiteId = "33333333-3333-4333-8333-333333333333"
const originalAdapter = http.defaults.adapter

function response(config: Parameters<AxiosAdapter>[0], data: unknown): AxiosResponse {
  return { status: 200, statusText: "OK", headers: {}, config, data } as AxiosResponse
}

const assetRow = { id: assetId, website_id: websiteId, asset_type: "hero", alt_text: "Campus", status: "available", revoked_at: null, created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z", original_filename: "campus.webp", mime_type: "image/webp", size_bytes: 1024, draft_referenced: true, published_referenced: false, profile_referenced: false }

describe("WEB-CRM-06 website media API", () => {
  afterEach(() => {
    http.defaults.adapter = originalAdapter
    configureHttpAuth(null)
    configureHttpInstitute(null)
  })

  it("lists assets with backend filters and parses reference metadata", async () => {
    let call: { url?: string; params?: unknown } | undefined
    http.defaults.adapter = async (config) => {
      call = { url: config.url, params: config.params }
      return response(config, { data: { assets: [{ ...assetRow, file_id: "44444444-4444-4444-8444-444444444444" }], pagination: { limit: 50, offset: 0, total: 1 } } })
    }
    const result = await getWebsiteAssets(instituteId, { assetType: "hero", limit: 50 })
    assert.equal(call?.url, `/institutes/${instituteId}/website/assets`)
    assert.deepEqual(call?.params, { status: "available", limit: 50, offset: 0, asset_type: "hero" })
    assert.equal(result.assets[0].draft_referenced, true)
    assert.equal("file_id" in result.assets[0], false)
  })

  it("uploads raw bytes with the website metadata headers and parses issued dimensions", async () => {
    const file = new File([new Uint8Array([1, 2, 3])], "campus.webp", { type: "image/webp" })
    let request: { data?: unknown; headers?: Record<string, unknown>; url?: string } | undefined
    http.defaults.adapter = async (config) => {
      request = { data: config.data, headers: config.headers as Record<string, unknown>, url: config.url }
      return response(config, { data: { asset: { id: assetId, website_id: websiteId, asset_type: "hero", alt_text: "Campus entrance", status: "available", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z", original_filename: "campus.webp", mime_type: "image/webp", size_bytes: 3, width: 900, height: 600 } } })
    }
    const result = await uploadWebsiteAsset(instituteId, { file, assetType: "hero", altText: "Campus entrance" })
    assert.equal(request?.url, `/institutes/${instituteId}/website/assets`)
    assert.equal(request?.data, file)
    assert.equal(request?.headers?.["Content-Type"], "application/octet-stream")
    assert.equal(request?.headers?.["x-file-name"], "campus.webp")
    assert.equal(request?.headers?.["x-website-asset-type"], "hero")
    assert.equal(result.width, 900)
  })

  it("uses authenticated preview, metadata patch and separate remove/revoke modes", async () => {
    const calls: Array<{ method?: string; url?: string; params?: unknown; data?: unknown }> = []
    http.defaults.adapter = async (config) => {
      calls.push({ method: config.method, url: config.url, params: config.params, data: config.data })
      if (config.url?.endsWith("/preview")) return response(config, { data: { url: "https://storage.example.test/signed-image", expires_in_seconds: 60 } })
      if (config.method === "patch") return response(config, { data: { asset: { id: assetId, website_id: websiteId, asset_type: "hero", alt_text: "New alt", status: "available", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-02T00:00:00Z" }, draft_revision: 3, draft_revision_changed: true } })
      return response(config, { data: { status: "revoked", mode: (config.params as { mode: string }).mode, draft_revision: 4, storage_retained: true } })
    }
    assert.equal((await getWebsiteAssetPreview(instituteId, assetId)).expires_in_seconds, 60)
    assert.equal((await updateWebsiteAsset(instituteId, assetId, { alt_text: "New alt" })).draft_revision, 3)
    await removeWebsiteAsset(instituteId, assetId, "remove")
    await removeWebsiteAsset(instituteId, assetId, "revoke")
    assert.deepEqual(calls.map((call) => `${call.method} ${call.url}`), [
      `get /institutes/${instituteId}/website/assets/${assetId}/preview`,
      `patch /institutes/${instituteId}/website/assets/${assetId}`,
      `delete /institutes/${instituteId}/website/assets/${assetId}`,
      `delete /institutes/${instituteId}/website/assets/${assetId}`,
    ])
    assert.deepEqual(calls[2].params, { mode: "remove" })
    assert.deepEqual(calls[3].params, { mode: "revoke" })
  })
})
