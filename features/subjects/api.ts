import { z } from "zod"

import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import {
  createSubjectPayloadSchema,
  listSubjectsParamsSchema,
  subjectDetailResponseSchema,
  subjectsListResponseSchema,
  updateSubjectPayloadSchema,
} from "./schema"
import type {
  AcademicSubject,
  CreateSubjectInput,
  ListSubjectsParams,
  SubjectsListResult,
  UpdateSubjectInput,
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

export async function listSubjects(
  instituteId: string,
  params?: ListSubjectsParams,
  options?: { signal?: AbortSignal }
): Promise<SubjectsListResult> {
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
    ? listSubjectsParamsSchema.parse(sanitizedParams)
    : undefined

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/subjects`,
    {
      params: validatedParams,
      signal: options?.signal,
      instituteId: validatedInstituteId,
    }
  )

  return subjectsListResponseSchema.parse(data)
}

export async function getSubjectDetails(
  instituteId: string,
  subjectId: string,
  options?: { signal?: AbortSignal }
): Promise<AcademicSubject> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedSubjectId = uuidSchema.parse(subjectId)

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/subjects/${validatedSubjectId}`,
    {
      signal: options?.signal,
      instituteId: validatedInstituteId,
    }
  )

  return subjectDetailResponseSchema.parse(data).data.subject
}

export async function createSubject(
  instituteId: string,
  input: CreateSubjectInput
): Promise<AcademicSubject> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const payload = createSubjectPayloadSchema.parse(input)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/subjects`,
    payload,
    { instituteId: validatedInstituteId }
  )

  return subjectDetailResponseSchema.parse(data).data.subject
}

export async function updateSubject(
  instituteId: string,
  subjectId: string,
  input: UpdateSubjectInput
): Promise<AcademicSubject> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedSubjectId = uuidSchema.parse(subjectId)
  const payload = updateSubjectPayloadSchema.parse(input)

  const { data } = await http.patch(
    `/institutes/${validatedInstituteId}/subjects/${validatedSubjectId}`,
    payload,
    { instituteId: validatedInstituteId }
  )

  return subjectDetailResponseSchema.parse(data).data.subject
}

export async function deactivateSubject(
  instituteId: string,
  subjectId: string
): Promise<AcademicSubject> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedSubjectId = uuidSchema.parse(subjectId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/subjects/${validatedSubjectId}/deactivate`,
    undefined,
    { instituteId: validatedInstituteId }
  )

  return subjectDetailResponseSchema.parse(data).data.subject
}

export async function reactivateSubject(
  instituteId: string,
  subjectId: string
): Promise<AcademicSubject> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedSubjectId = uuidSchema.parse(subjectId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/subjects/${validatedSubjectId}/reactivate`,
    undefined,
    { instituteId: validatedInstituteId }
  )

  return subjectDetailResponseSchema.parse(data).data.subject
}

export async function archiveSubject(
  instituteId: string,
  subjectId: string
): Promise<AcademicSubject> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedSubjectId = uuidSchema.parse(subjectId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/subjects/${validatedSubjectId}/archive`,
    undefined,
    { instituteId: validatedInstituteId }
  )

  return subjectDetailResponseSchema.parse(data).data.subject
}
