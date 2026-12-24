import assert from "node:assert/strict"
import { describe, it } from "node:test"

import { getWebsiteImageDimensionValidation, getWebsiteImageValidation, websiteAssetListResponseSchema, websiteAssetTypesForUsage } from "./media-schema"

describe("WEB-CRM-06 website media contracts", () => {
  it("accepts supported image files and rejects MIME, extension, size, and filename mismatches", () => {
    assert.equal(getWebsiteImageValidation({ name: "hero.webp", type: "image/webp", size: 1024 }), null)
    assert.match(getWebsiteImageValidation({ name: "hero.svg", type: "image/svg+xml", size: 1024 }) ?? "", /JPEG, PNG, or WebP/)
    assert.match(getWebsiteImageValidation({ name: "hero.png", type: "image/jpeg", size: 1024 }) ?? "", /extension must match/)
    assert.match(getWebsiteImageValidation({ name: "hero.png", type: "image/png", size: 10 * 1024 * 1024 + 1 }) ?? "", /10 MiB/)
    assert.match(getWebsiteImageValidation({ name: "folder/hero.png", type: "image/png", size: 100 }) ?? "", /filename/)
  })

  it("enforces backend dimension constraints and favicon square size", () => {
    assert.equal(getWebsiteImageDimensionValidation("hero", 8192, 4000), null)
    assert.match(getWebsiteImageDimensionValidation("hero", 8193, 100) ?? "", /8192/)
    assert.match(getWebsiteImageDimensionValidation("hero", 7000, 7000) ?? "", /40 megapixels/)
    assert.match(getWebsiteImageDimensionValidation("favicon", 32, 24) ?? "", /Favicons must be square/)
    assert.equal(getWebsiteImageDimensionValidation("favicon", 32, 32), null)
  })

  it("uses backend-compatible classifications and strips storage identifiers from list data", () => {
    assert.deepEqual(websiteAssetTypesForUsage.logo, ["logo", "marketing"])
    assert.deepEqual(websiteAssetTypesForUsage.favicon, ["favicon"])
    assert.deepEqual(websiteAssetTypesForUsage.faculty_photo, ["faculty_photo", "marketing"])
    const parsed = websiteAssetListResponseSchema.parse({ data: { assets: [{ id: "11111111-1111-4111-8111-111111111111", website_id: "22222222-2222-4222-8222-222222222222", file_id: "33333333-3333-4333-8333-333333333333", asset_type: "hero", alt_text: "Campus", status: "available", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z", original_filename: "campus.webp", mime_type: "image/webp", size_bytes: 300, draft_referenced: true, published_referenced: false, profile_referenced: false }], pagination: { limit: 50, offset: 0, total: 1 } } })
    assert.equal("file_id" in parsed.data.assets[0], false)
  })
})
