import { z } from "zod"

import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import {
  websiteDomainsSummaryResponseSchema,
  websiteInitializePayloadSchema,
  websiteMutationResponseSchema,
  websiteOverviewResponseSchema,
  websiteSlugAvailabilityResponseSchema,
  websiteSlugSchema,
  websiteUpdateSlugPayloadSchema,
} from "./schema"
import {
  websiteDomainCreatePayloadSchema,
  websiteDomainCreateResponseSchema,
  websiteDomainDetailResponseSchema,
  websiteDomainDisconnectResponseSchema,
  websiteDomainVerifyResponseSchema,
  websitePrimaryDomainPayloadSchema,
  websitePrimaryDomainResponseSchema,
} from "./domain-schema"
import {
  websiteDraftPreviewResponseSchema,
  websiteLifecycleMutationPayloadSchema,
  websitePreviewSessionResponseSchema,
  websitePublishResponseSchema,
  websiteUnpublishResponseSchema,
} from "./lifecycle-schema"
import {
  websiteConfigurationResponseSchema,
  websiteEditorConfigurationSchema,
  websiteSaveConfigurationPayloadSchema,
  websiteSaveConfigurationResponseSchema,
  websiteTemplatesResponseSchema,
} from "./editor-schema"
import type {
  WebsiteDomainsSummary,
  WebsiteConfigurationResponse,
  WebsiteEditorConfiguration,
  WebsiteMutationResult,
  WebsiteOverviewResult,
  WebsiteSaveConfigurationResult,
  WebsiteSlugAvailability,
  WebsiteTemplate,
} from "./types"

const uuidSchema = z.string().uuid()

function assertApiConfigured(): void {
  if (!env.NEXT_PUBLIC_API_BASE_URL) {
    throw new HttpError(
      "API base URL is not configured (NEXT_PUBLIC_API_BASE_URL).",
      { code: "CONFIG_ERROR" }
    )
  }
}

function validateInstituteId(instituteId: string): string {
  assertApiConfigured()
  return uuidSchema.parse(instituteId)
}

export async function getWebsiteOverview(
  instituteId: string,
  options?: { signal?: AbortSignal }
): Promise<WebsiteOverviewResult["data"]> {
  const id = validateInstituteId(instituteId)
  const { data } = await http.get(`/institutes/${id}/website`, {
    instituteId: id,
    signal: options?.signal,
  })
  return websiteOverviewResponseSchema.parse(data).data
}

export async function getWebsiteDomainsSummary(
  instituteId: string,
  options?: { signal?: AbortSignal }
): Promise<WebsiteDomainsSummary> {
  const id = validateInstituteId(instituteId)
  const { data } = await http.get(`/institutes/${id}/website/domains`, {
    instituteId: id,
    signal: options?.signal,
  })
  return websiteDomainsSummaryResponseSchema.parse(data).data
}

export async function getWebsiteDomain(instituteId: string, domainId: string, options?: { signal?: AbortSignal }) {
  const id = validateInstituteId(instituteId)
  const domain = uuidSchema.parse(domainId)
  const { data } = await http.get(`/institutes/${id}/website/domains/${domain}`, { instituteId: id, signal: options?.signal })
  return websiteDomainDetailResponseSchema.parse(data).data.domain
}

export async function getWebsiteDraftPreview(instituteId: string, options?: { signal?: AbortSignal }) {
  const id = validateInstituteId(instituteId)
  const { data } = await http.get(`/institutes/${id}/website/preview`, { instituteId: id, signal: options?.signal })
  return websiteDraftPreviewResponseSchema.parse(data).data
}

export async function createWebsitePreviewSession(instituteId: string, expectedRevision: number) {
  const id = validateInstituteId(instituteId)
  if (!env.NEXT_PUBLIC_WEBSITE_PREVIEW_ORIGIN) {
    throw new HttpError("Website preview origin is not configured for this CRM environment.", {
      code: "WEBSITE_PREVIEW_ORIGIN_NOT_CONFIGURED",
    })
  }
  const payload = websiteLifecycleMutationPayloadSchema.parse({ expected_revision: expectedRevision })
  const { data } = await http.post(`/institutes/${id}/website/preview-sessions`, payload, { instituteId: id })
  const result = websitePreviewSessionResponseSchema.parse(data).data
  let origin: URL
  try {
    origin = new URL(result.preview_origin)
  } catch {
    throw new HttpError("The backend returned an invalid website preview origin.", { code: "WEBSITE_PREVIEW_ORIGIN_INVALID" })
  }
  if (origin.origin !== env.NEXT_PUBLIC_WEBSITE_PREVIEW_ORIGIN || origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash) {
    throw new HttpError("The backend website preview origin does not match this CRM environment's approved origin.", {
      code: "WEBSITE_PREVIEW_ORIGIN_MISMATCH",
    })
  }
  return { sessionId: result.session_id, ticket: result.ticket, previewOrigin: origin.origin, expiresInSeconds: result.expires_in_seconds }
}

export async function revokeWebsitePreviewSession(instituteId: string, sessionId: string): Promise<void> {
  const id = validateInstituteId(instituteId)
  const previewSessionId = z.string().uuid().parse(sessionId)
  await http.delete(`/institutes/${id}/website/preview-sessions/${previewSessionId}`, { instituteId: id })
}

export async function publishWebsite(instituteId: string, expectedRevision: number) {
  const id = validateInstituteId(instituteId)
  const payload = websiteLifecycleMutationPayloadSchema.parse({ expected_revision: expectedRevision })
  const { data } = await http.post(`/institutes/${id}/website/publish`, payload, { instituteId: id })
  return websitePublishResponseSchema.parse(data).data
}

export async function unpublishWebsite(instituteId: string, expectedRevision: number) {
  const id = validateInstituteId(instituteId)
  const payload = websiteLifecycleMutationPayloadSchema.parse({ expected_revision: expectedRevision })
  const { data } = await http.post(`/institutes/${id}/website/unpublish`, payload, { instituteId: id })
  return websiteUnpublishResponseSchema.parse(data).data
}

export async function createWebsiteDomain(instituteId: string, hostname: string) {
  const id = validateInstituteId(instituteId)
  const payload = websiteDomainCreatePayloadSchema.parse({ hostname })
  const { data } = await http.post(`/institutes/${id}/website/domains`, payload, { instituteId: id })
  return websiteDomainCreateResponseSchema.parse(data).data.domain
}

export async function verifyWebsiteDomain(instituteId: string, domainId: string) {
  const id = validateInstituteId(instituteId)
  const domain = uuidSchema.parse(domainId)
  const { data } = await http.post(`/institutes/${id}/website/domains/${domain}/verify`, {}, { instituteId: id })
  return websiteDomainVerifyResponseSchema.parse(data).data.domain
}

export async function selectWebsitePrimaryDomain(instituteId: string, domainId: string | null) {
  const id = validateInstituteId(instituteId)
  const payload = websitePrimaryDomainPayloadSchema.parse({ domain_id: domainId })
  const { data } = await http.put(`/institutes/${id}/website/domains/primary`, payload, { instituteId: id })
  return websitePrimaryDomainResponseSchema.parse(data).data
}

export async function disconnectWebsiteDomain(instituteId: string, domainId: string) {
  const id = validateInstituteId(instituteId)
  const domain = uuidSchema.parse(domainId)
  const { data } = await http.delete(`/institutes/${id}/website/domains/${domain}`, { instituteId: id })
  return websiteDomainDisconnectResponseSchema.parse(data).data.domain
}

export async function getWebsiteSlugAvailability(
  instituteId: string,
  slug: string,
  options?: { signal?: AbortSignal }
): Promise<WebsiteSlugAvailability> {
  const id = validateInstituteId(instituteId)
  const normalizedSlug = websiteSlugSchema.parse(slug)
  const { data } = await http.get(
    `/institutes/${id}/website/slug-availability`,
    {
      instituteId: id,
      params: { slug: normalizedSlug },
      signal: options?.signal,
    }
  )
  return websiteSlugAvailabilityResponseSchema.parse(data).data
}

export async function initializeWebsite(
  instituteId: string,
  input: { slug: string }
): Promise<WebsiteMutationResult> {
  const id = validateInstituteId(instituteId)
  const payload = websiteInitializePayloadSchema.parse(input)
  const { data } = await http.post(
    `/institutes/${id}/website/initialize`,
    payload,
    { instituteId: id }
  )
  return websiteMutationResponseSchema.parse(data).data
}

export async function updateWebsiteSlug(
  instituteId: string,
  slug: string
): Promise<WebsiteMutationResult> {
  const id = validateInstituteId(instituteId)
  const payload = websiteUpdateSlugPayloadSchema.parse({ slug })
  const { data } = await http.patch(
    `/institutes/${id}/website/slug`,
    payload,
    { instituteId: id }
  )
  return websiteMutationResponseSchema.parse(data).data
}

export async function getWebsiteTemplates(
  instituteId: string,
  options?: { signal?: AbortSignal }
): Promise<WebsiteTemplate[]> {
  const id = validateInstituteId(instituteId)
  const { data } = await http.get(`/institutes/${id}/website/templates`, {
    instituteId: id,
    signal: options?.signal,
  })
  return websiteTemplatesResponseSchema.parse(data).data.templates
}

export async function getWebsiteConfiguration(
  instituteId: string,
  options?: { signal?: AbortSignal }
): Promise<WebsiteConfigurationResponse["data"]> {
  const id = validateInstituteId(instituteId)
  const { data } = await http.get(`/institutes/${id}/website/configuration`, {
    instituteId: id,
    signal: options?.signal,
  })
  return websiteConfigurationResponseSchema.parse(data).data
}

export async function saveWebsiteConfiguration(
  instituteId: string,
  expectedRevision: number,
  configuration: WebsiteEditorConfiguration
): Promise<WebsiteSaveConfigurationResult["data"]> {
  const id = validateInstituteId(instituteId)
  const payload = websiteSaveConfigurationPayloadSchema.parse({
    expected_revision: expectedRevision,
    configuration: websiteEditorConfigurationSchema.parse(configuration),
  })
  const { data } = await http.put(
    `/institutes/${id}/website/configuration`,
    payload,
    { instituteId: id }
  )
  return websiteSaveConfigurationResponseSchema.parse(data).data
}
