import { z } from "zod"

import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import { websiteAssetListResponseSchema, websiteAssetMetadataResponseSchema, websiteAssetPreviewResponseSchema, websiteAssetResponseSchema, websiteAssetTypeSchema } from "./media-schema"
import type { WebsiteAssetType } from "./media-schema"

const uuid = z.string().uuid()
function institute(value: string) {
  if (!env.NEXT_PUBLIC_API_BASE_URL) throw new HttpError("API base URL is not configured.", { code: "CONFIG_ERROR" })
  return uuid.parse(value)
}

export async function getWebsiteAssets(instituteId: string, options: { assetType?: WebsiteAssetType; status?: "available" | "revoked"; limit?: number; offset?: number; signal?: AbortSignal } = {}) {
  const id = institute(instituteId)
  const { signal, ...filters } = options
  const params = z.object({ assetType: websiteAssetTypeSchema.optional(), status: z.enum(["available", "revoked"]).default("available"), limit: z.number().int().min(1).max(100).default(50), offset: z.number().int().nonnegative().default(0) }).strict().parse(filters)
  const { assetType, ...query } = params
  const { data } = await http.get(`/institutes/${id}/website/assets`, { instituteId: id, params: { ...query, asset_type: assetType }, signal })
  return websiteAssetListResponseSchema.parse(data).data
}

export async function uploadWebsiteAsset(instituteId: string, input: { file: File; assetType: WebsiteAssetType; altText: string; onUploadProgress?: (progress: number | null) => void }) {
  const id = institute(instituteId)
  const altText = z.string().trim().max(300).parse(input.altText)
  const { data } = await http.post(`/institutes/${id}/website/assets`, input.file, {
    instituteId: id,
    headers: {
      "Content-Type": "application/octet-stream",
      "x-file-name": input.file.name,
      "x-file-mime-type": input.file.type,
      "x-website-asset-type": websiteAssetTypeSchema.parse(input.assetType),
      "x-website-alt-text": altText,
    },
    onUploadProgress: (event) => input.onUploadProgress?.(event.total && event.total > 0 ? Math.min(100, Math.round((event.loaded / event.total) * 100)) : null),
  })
  return websiteAssetResponseSchema.parse(data).data.asset
}

export async function updateWebsiteAsset(instituteId: string, assetId: string, input: { alt_text?: string; asset_type?: WebsiteAssetType }) {
  const id = institute(instituteId)
  const asset = uuid.parse(assetId)
  const payload = z.object({ asset_type: websiteAssetTypeSchema.optional(), alt_text: z.string().trim().max(300).optional() }).strict().refine((value) => value.asset_type !== undefined || value.alt_text !== undefined).parse(input)
  const { data } = await http.patch(`/institutes/${id}/website/assets/${asset}`, payload, { instituteId: id })
  return websiteAssetMetadataResponseSchema.parse(data).data
}

export async function getWebsiteAssetPreview(instituteId: string, assetId: string, signal?: AbortSignal) {
  const id = institute(instituteId)
  const asset = uuid.parse(assetId)
  const { data } = await http.get(`/institutes/${id}/website/assets/${asset}/preview`, { instituteId: id, signal })
  return websiteAssetPreviewResponseSchema.parse(data).data
}

export async function removeWebsiteAsset(instituteId: string, assetId: string, mode: "remove" | "revoke") {
  const id = institute(instituteId)
  const asset = uuid.parse(assetId)
  const { data } = await http.delete(`/institutes/${id}/website/assets/${asset}`, { instituteId: id, params: { mode } })
  return data
}
