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
