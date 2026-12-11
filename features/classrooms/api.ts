import { z } from "zod"

import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import {
  classroomDetailResponseSchema,
  classroomsListResponseSchema,
  createClassroomPayloadSchema,
  listClassroomsParamsSchema,
  updateClassroomPayloadSchema,
} from "./schema"
import type {
  ClassroomsListResult,
  CreateClassroomInput,
  InstituteClassroom,
  ListClassroomsParams,
  UpdateClassroomInput,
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

export async function listClassrooms(
  instituteId: string,
  params?: ListClassroomsParams,
  options?: { signal?: AbortSignal }
): Promise<ClassroomsListResult> {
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
    ? listClassroomsParamsSchema.parse(sanitizedParams)
    : undefined

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/classrooms`,
    {
      params: validatedParams,
      signal: options?.signal,
      instituteId: validatedInstituteId,
    }
  )

  return classroomsListResponseSchema.parse(data)
}

export async function getClassroomDetails(
  instituteId: string,
  classroomId: string,
  options?: { signal?: AbortSignal }
): Promise<InstituteClassroom> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedClassroomId = uuidSchema.parse(classroomId)

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/classrooms/${validatedClassroomId}`,
    {
      signal: options?.signal,
      instituteId: validatedInstituteId,
    }
  )

  return classroomDetailResponseSchema.parse(data).data.classroom
}

export async function createClassroom(
  instituteId: string,
  input: CreateClassroomInput
): Promise<InstituteClassroom> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const payload = createClassroomPayloadSchema.parse(input)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/classrooms`,
    payload,
    { instituteId: validatedInstituteId }
  )

  return classroomDetailResponseSchema.parse(data).data.classroom
}

export async function updateClassroom(
  instituteId: string,
  classroomId: string,
  input: UpdateClassroomInput
): Promise<InstituteClassroom> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedClassroomId = uuidSchema.parse(classroomId)
  const payload = updateClassroomPayloadSchema.parse(input)

  const { data } = await http.patch(
    `/institutes/${validatedInstituteId}/classrooms/${validatedClassroomId}`,
    payload,
    { instituteId: validatedInstituteId }
  )

  return classroomDetailResponseSchema.parse(data).data.classroom
}

export async function deactivateClassroom(
  instituteId: string,
  classroomId: string
): Promise<InstituteClassroom> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedClassroomId = uuidSchema.parse(classroomId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/classrooms/${validatedClassroomId}/deactivate`,
    undefined,
    { instituteId: validatedInstituteId }
  )

  return classroomDetailResponseSchema.parse(data).data.classroom
}

export async function reactivateClassroom(
  instituteId: string,
  classroomId: string
): Promise<InstituteClassroom> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedClassroomId = uuidSchema.parse(classroomId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/classrooms/${validatedClassroomId}/reactivate`,
    undefined,
    { instituteId: validatedInstituteId }
  )

  return classroomDetailResponseSchema.parse(data).data.classroom
}

export async function archiveClassroom(
  instituteId: string,
  classroomId: string
): Promise<InstituteClassroom> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedClassroomId = uuidSchema.parse(classroomId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/classrooms/${validatedClassroomId}/archive`,
    undefined,
    { instituteId: validatedInstituteId }
  )

  return classroomDetailResponseSchema.parse(data).data.classroom
}
