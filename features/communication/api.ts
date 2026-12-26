import { z } from "zod"

import { env } from "@/lib/env"
import { HttpError } from "@/lib/http"

import {
  communicationPaginationParamsSchema,
  communicationUuidSchema,
} from "./communication.schema"
import type { CommunicationPaginationParams } from "./communication.types"

/**
 * Shared foundation utilities for institute-scoped communication API calls.
 * Feature tasks (COM-FE-03+) should call the existing `@/lib/http` client
 * directly using these helpers so tenant enforcement (`X-Institute-Id`),
 * abort signals, epoch checks, and single-flight auth refresh stay intact.
 */
export function assertCommunicationApiConfigured(): void {
  if (!env.NEXT_PUBLIC_API_BASE_URL) {
    throw new HttpError(
      "API base URL is not configured (NEXT_PUBLIC_API_BASE_URL).",
      { code: "CONFIG_ERROR" }
    )
  }
}

export function validateCommunicationInstituteId(instituteId: string): string {
  try {
    return communicationUuidSchema.parse(instituteId)
  } catch {
    throw new HttpError("Institute ID must be a valid UUID.", {
      code: "VALIDATION_ERROR",
    })
  }
}

export function communicationInstitutePath(
  instituteId: string,
  suffix: `/${string}`
): string {
  const validId = validateCommunicationInstituteId(instituteId)
  return `/institutes/${validId}${suffix}`
}

export function buildCommunicationQueryParams<
  T extends Record<string, unknown>,
>(
  params?: T & CommunicationPaginationParams
): Record<string, string | number | boolean> | undefined {
  if (!params) {
    return undefined
  }

  const cleaned: Record<string, string | number | boolean> = {}

  if (params.limit !== undefined || params.offset !== undefined) {
    const paging = communicationPaginationParamsSchema.parse({
      limit: params.limit,
      offset: params.offset,
    })
    cleaned.limit = paging.limit
    cleaned.offset = paging.offset
  }

  for (const [key, value] of Object.entries(params)) {
    if (key === "limit" || key === "offset" || value === undefined || value === null) {
      continue
    }
    if (typeof value === "string") {
      const trimmed = value.trim()
      if (trimmed.length > 0) {
        cleaned[key] = trimmed
      }
      continue
    }
    if (typeof value === "number" || typeof value === "boolean") {
      cleaned[key] = value
    }
  }

  return Object.keys(cleaned).length > 0 ? cleaned : undefined
}

export function parseCommunicationDataEnvelope<T extends z.ZodType>(
  dataSchema: T,
  payload: unknown
): z.output<T> {
  const envelope = z.object({ data: z.unknown() }).parse(payload)
  return dataSchema.parse(envelope.data)
}
