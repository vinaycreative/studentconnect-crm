import { z } from "zod"

import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import {
  academicSessionDetailResponseSchema,
  academicSessionsListResponseSchema,
  createSessionPayloadSchema,
  listAcademicSessionsParamsSchema,
  updateSessionPayloadSchema,
} from "./schema"
import type {
  AcademicSession,
  AcademicSessionsListResult,
  CreateAcademicSessionInput,
  ListAcademicSessionsParams,
  UpdateAcademicSessionInput,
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

export async function listAcademicSessions(
  instituteId: string,
  params?: ListAcademicSessionsParams,
  options?: { signal?: AbortSignal }
): Promise<AcademicSessionsListResult> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const sanitizedParams = params
    ? Object.fromEntries(
        Object.entries({
          ...params,
          search: trimOptionalString(params.search),
          start_date_from: trimOptionalString(params.start_date_from),
          start_date_to: trimOptionalString(params.start_date_to),
          end_date_from: trimOptionalString(params.end_date_from),
          end_date_to: trimOptionalString(params.end_date_to),
        }).filter(([, value]) => value !== undefined)
      )
    : undefined

  const validatedParams = sanitizedParams
    ? listAcademicSessionsParamsSchema.parse(sanitizedParams)
    : undefined

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/academic-sessions`,
    {
      params: validatedParams,
      signal: options?.signal,
      instituteId: validatedInstituteId,
    }
  )

  return academicSessionsListResponseSchema.parse(data)
}

export async function getAcademicSessionDetails(
  instituteId: string,
  sessionId: string,
  options?: { signal?: AbortSignal }
): Promise<AcademicSession> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedSessionId = uuidSchema.parse(sessionId)

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/academic-sessions/${validatedSessionId}`,
    {
      signal: options?.signal,
      instituteId: validatedInstituteId,
    }
  )

  return academicSessionDetailResponseSchema.parse(data).data.session
}

export async function createAcademicSession(
  instituteId: string,
  input: CreateAcademicSessionInput
): Promise<AcademicSession> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const payload = createSessionPayloadSchema.parse(input)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/academic-sessions`,
    payload,
    { instituteId: validatedInstituteId }
  )

  return academicSessionDetailResponseSchema.parse(data).data.session
}

export async function updateAcademicSession(
  instituteId: string,
  sessionId: string,
  input: UpdateAcademicSessionInput
): Promise<AcademicSession> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedSessionId = uuidSchema.parse(sessionId)
  const payload = updateSessionPayloadSchema.parse(input)

  const { data } = await http.patch(
    `/institutes/${validatedInstituteId}/academic-sessions/${validatedSessionId}`,
    payload,
    { instituteId: validatedInstituteId }
  )

  return academicSessionDetailResponseSchema.parse(data).data.session
}

export async function activateAcademicSession(
  instituteId: string,
  sessionId: string
): Promise<AcademicSession> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedSessionId = uuidSchema.parse(sessionId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/academic-sessions/${validatedSessionId}/activate`,
    undefined,
    { instituteId: validatedInstituteId }
  )

  return academicSessionDetailResponseSchema.parse(data).data.session
}

export async function completeAcademicSession(
  instituteId: string,
  sessionId: string
): Promise<AcademicSession> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedSessionId = uuidSchema.parse(sessionId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/academic-sessions/${validatedSessionId}/complete`,
    undefined,
    { instituteId: validatedInstituteId }
  )

  return academicSessionDetailResponseSchema.parse(data).data.session
}

export async function archiveAcademicSession(
  instituteId: string,
  sessionId: string
): Promise<AcademicSession> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedSessionId = uuidSchema.parse(sessionId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/academic-sessions/${validatedSessionId}/archive`,
    undefined,
    { instituteId: validatedInstituteId }
  )

  return academicSessionDetailResponseSchema.parse(data).data.session
}
