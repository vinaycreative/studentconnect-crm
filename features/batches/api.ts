import { z } from "zod"

import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import {
  batchDetailResponseSchema,
  batchesListResponseSchema,
  createBatchPayloadSchema,
  listBatchesParamsSchema,
  updateBatchPayloadSchema,
} from "./schema"
import type {
  AcademicBatch,
  BatchParticipantsResult,
  BatchesListResult,
  CreateBatchInput,
  ListBatchesParams,
  ListBatchParticipantsParams,
  UpdateBatchInput,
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

function trimOptionalString(value: string | undefined): string | undefined {
  if (!value) {
    return undefined
  }
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : undefined
}

export async function listBatches(
  instituteId: string,
  params?: ListBatchesParams,
  options?: { signal?: AbortSignal }
): Promise<BatchesListResult> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const sanitizedParams = params
    ? Object.fromEntries(
        Object.entries({
          ...params,
          search: trimOptionalString(params.search),
        }).filter(([, value]) => value !== undefined)
      )
    : undefined

  const validatedParams = sanitizedParams
    ? listBatchesParamsSchema.parse(sanitizedParams)
    : undefined

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/batches`,
    {
      params: validatedParams,
      signal: options?.signal,
      instituteId: validatedInstituteId,
    }
  )

  return batchesListResponseSchema.parse(data)
}

export async function getBatchDetails(
  instituteId: string,
  batchId: string,
  options?: { signal?: AbortSignal }
): Promise<AcademicBatch> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedBatchId = uuidSchema.parse(batchId)

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/batches/${validatedBatchId}`,
    {
      signal: options?.signal,
      instituteId: validatedInstituteId,
    }
  )

  return batchDetailResponseSchema.parse(data).data.batch
}

export async function createBatch(
  instituteId: string,
  input: CreateBatchInput
): Promise<AcademicBatch> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const payload = createBatchPayloadSchema.parse(input)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/batches`,
    payload,
    { instituteId: validatedInstituteId }
  )

  return batchDetailResponseSchema.parse(data).data.batch
}

export async function updateBatch(
  instituteId: string,
  batchId: string,
  input: UpdateBatchInput
): Promise<AcademicBatch> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedBatchId = uuidSchema.parse(batchId)
  const payload = updateBatchPayloadSchema.parse(input)

  const { data } = await http.patch(
    `/institutes/${validatedInstituteId}/batches/${validatedBatchId}`,
    payload,
    { instituteId: validatedInstituteId }
  )

  return batchDetailResponseSchema.parse(data).data.batch
}

export async function activateBatch(
  instituteId: string,
  batchId: string
): Promise<AcademicBatch> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedBatchId = uuidSchema.parse(batchId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/batches/${validatedBatchId}/activate`,
    undefined,
    { instituteId: validatedInstituteId }
  )

  return batchDetailResponseSchema.parse(data).data.batch
}

export async function completeBatch(
  instituteId: string,
  batchId: string
): Promise<AcademicBatch> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedBatchId = uuidSchema.parse(batchId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/batches/${validatedBatchId}/complete`,
    undefined,
    { instituteId: validatedInstituteId }
  )

  return batchDetailResponseSchema.parse(data).data.batch
}

export async function cancelBatch(
  instituteId: string,
  batchId: string
): Promise<AcademicBatch> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedBatchId = uuidSchema.parse(batchId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/batches/${validatedBatchId}/cancel`,
    undefined,
    { instituteId: validatedInstituteId }
  )

  return batchDetailResponseSchema.parse(data).data.batch
}

export async function archiveBatch(
  instituteId: string,
  batchId: string
): Promise<AcademicBatch> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedBatchId = uuidSchema.parse(batchId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/batches/${validatedBatchId}/archive`,
    undefined,
    { instituteId: validatedInstituteId }
  )

  return batchDetailResponseSchema.parse(data).data.batch
}

export async function listBatchParticipants(instituteId: string, batchId: string, params?: ListBatchParticipantsParams, options?: { signal?: AbortSignal }): Promise<BatchParticipantsResult> {
  assertApiConfigured()
  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedBatchId = uuidSchema.parse(batchId)
  const { data } = await http.get(`/institutes/${validatedInstituteId}/batches/${validatedBatchId}/students`, { params, signal: options?.signal, instituteId: validatedInstituteId })
  return z.object({ data: z.object({ students: z.array(z.unknown()) }), pagination: z.object({ total: z.number().int(), limit: z.number().int(), offset: z.number().int() }) }).parse(data) as BatchParticipantsResult
}
