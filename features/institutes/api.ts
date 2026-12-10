import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import { INSTITUTES_DISCOVERY_PAGE_LIMIT } from "./constants"
import {
  createAdditionalInstituteDataEnvelopeSchema,
  createAdditionalInstituteInputSchema,
  instituteUuidSchema,
  listInstitutesResultSchema,
  onboardingStatusDataEnvelopeSchema,
  selfAuthorizationDataEnvelopeSchema,
  switchInstituteDataEnvelopeSchema,
} from "./schema"
import type {
  AdditionalInstituteResult,
  CreateAdditionalInstituteInput,
  InstituteWithMembership,
  ListInstitutesParams,
  ListInstitutesResult,
  OnboardingStatusResult,
  SelfAuthorizationResult,
  SwitchInstituteResult,
} from "./types"

function assertApiConfigured(): void {
  if (!env.NEXT_PUBLIC_API_BASE_URL) {
    throw new HttpError(
      "API base URL is not configured (NEXT_PUBLIC_API_BASE_URL).",
      { code: "CONFIG_ERROR" }
    )
  }
}

export async function listInstitutes(
  params?: ListInstitutesParams,
  options?: { signal?: AbortSignal }
): Promise<ListInstitutesResult> {
  assertApiConfigured()

  const { data } = await http.get("/institutes", {
    params,
    signal: options?.signal,
    instituteScoped: false,
  })

  return listInstitutesResultSchema.parse(data)
}

/**
 * Discovers all accessible institutes using server limit/offset pagination.
 * Must be invoked with an unscoped access token so all accessible institutes are visible.
 */
export async function fetchAllAccessibleInstitutes(options?: {
  status?: ListInstitutesParams["status"]
  signal?: AbortSignal
}): Promise<InstituteWithMembership[]> {
  const limit = INSTITUTES_DISCOVERY_PAGE_LIMIT
  let offset = 0
  const collected: InstituteWithMembership[] = []
  const seenIds = new Set<string>()

  while (true) {
    const page = await listInstitutes(
      {
        status: options?.status,
        limit,
        offset,
      },
      { signal: options?.signal }
    )

    const batch = page.data.institutes
    for (const institute of batch) {
      if (!seenIds.has(institute.id)) {
        seenIds.add(institute.id)
        collected.push(institute)
      }
    }

    const total = page.pagination.total
    offset += batch.length

    if (batch.length === 0 || collected.length >= total || offset >= total) {
      break
    }
  }

  return collected
}

export async function switchInstituteApi(
  instituteId: string,
  options?: { signal?: AbortSignal }
): Promise<SwitchInstituteResult> {
  assertApiConfigured()

  const validatedId = instituteUuidSchema.parse(instituteId)
  const { data } = await http.post(
    "/auth/institute/switch",
    { institute_id: validatedId },
    {
      signal: options?.signal,
      instituteScoped: false,
    }
  )

  return switchInstituteDataEnvelopeSchema.parse(data).data
}

export async function getSelfAuthorization(
  instituteId: string,
  options?: { signal?: AbortSignal }
): Promise<SelfAuthorizationResult> {
  assertApiConfigured()

  const validatedId = instituteUuidSchema.parse(instituteId)
  const { data } = await http.get(
    `/institutes/${validatedId}/me/authorization`,
    {
      signal: options?.signal,
      instituteId: validatedId,
    }
  )

  return selfAuthorizationDataEnvelopeSchema.parse(data).data
}

export async function getOnboardingStatus(options?: {
  signal?: AbortSignal
}): Promise<OnboardingStatusResult> {
  assertApiConfigured()

  const { data } = await http.get("/institutes/onboarding/status", {
    signal: options?.signal,
    instituteScoped: false,
  })

  return onboardingStatusDataEnvelopeSchema.parse(data).data
}

export async function createAdditionalInstituteApi(
  input: CreateAdditionalInstituteInput,
  options?: { signal?: AbortSignal }
): Promise<AdditionalInstituteResult> {
  assertApiConfigured()

  const payload = createAdditionalInstituteInputSchema.parse(input)
  const { data } = await http.post("/institutes", payload, {
    signal: options?.signal,
    instituteScoped: false,
  })

  return createAdditionalInstituteDataEnvelopeSchema.parse(data).data
}
