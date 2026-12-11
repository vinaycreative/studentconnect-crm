import { z } from "zod"

import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import {
  assignProfessorSubjectPayloadSchema,
  assignProfessorSubjectResponseSchema,
  createProfessorPayloadSchema,
  getProfessorExpertiseResponseSchema,
  listProfessorSubjectsParamsSchema,
  listProfessorsParamsSchema,
  professorDetailResponseSchema,
  professorSubjectsListResponseSchema,
  professorsListResponseSchema,
  removeProfessorSubjectResponseSchema,
  updateProfessorPayloadSchema,
} from "./schema"
import type {
  AssignProfessorSubjectInput,
  AssignProfessorSubjectResult,
  CreateProfessorInput,
  GetProfessorExpertiseResult,
  InstituteProfessorDetail,
  ListProfessorSubjectsParams,
  ListProfessorsParams,
  ProfessorSubjectsListResult,
  ProfessorsListResult,
  RemoveProfessorSubjectResult,
  UpdateProfessorInput,
} from "./types"

const uuidSchema = z.string().uuid()

function assertApiConfigured(): void {
  if (!env.NEXT_PUBLIC_API_BASE_URL) {
    throw new HttpError(
      "API base URL is not configured (NEXT_PUBLIC_API_BASE_URL).",
      { code: "CONFIG_ERROR" },
    )
  }
}

export async function listProfessors(
  instituteId: string,
  params?: ListProfessorsParams,
  options?: { signal?: AbortSignal },
): Promise<ProfessorsListResult> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const sanitizedParams = params
    ? {
        ...params,
        search:
          params.search && params.search.trim().length > 0
            ? params.search.trim()
            : undefined,
      }
    : undefined

  const validatedParams = sanitizedParams
    ? listProfessorsParamsSchema.parse(sanitizedParams)
    : undefined

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/professors`,
    {
      params: validatedParams,
      signal: options?.signal,
      instituteId: validatedInstituteId,
    },
  )

  return professorsListResponseSchema.parse(data)
}

export async function getProfessorDetails(
  instituteId: string,
  professorId: string,
  options?: { signal?: AbortSignal },
): Promise<InstituteProfessorDetail> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedProfessorId = uuidSchema.parse(professorId)

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/professors/${validatedProfessorId}`,
    {
      signal: options?.signal,
      instituteId: validatedInstituteId,
    },
  )

  return professorDetailResponseSchema.parse(data).data.professor
}

export async function createProfessor(
  instituteId: string,
  input: CreateProfessorInput,
): Promise<InstituteProfessorDetail> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const payload = createProfessorPayloadSchema.parse(input)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/professors`,
    payload,
    { instituteId: validatedInstituteId },
  )

  return professorDetailResponseSchema.parse(data).data.professor
}

export async function updateProfessor(
  instituteId: string,
  professorId: string,
  input: UpdateProfessorInput,
): Promise<InstituteProfessorDetail> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedProfessorId = uuidSchema.parse(professorId)
  const payload = updateProfessorPayloadSchema.parse(input)

  const { data } = await http.patch(
    `/institutes/${validatedInstituteId}/professors/${validatedProfessorId}`,
    payload,
    { instituteId: validatedInstituteId },
  )

  return professorDetailResponseSchema.parse(data).data.professor
}

export async function deactivateProfessor(
  instituteId: string,
  professorId: string,
): Promise<InstituteProfessorDetail> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedProfessorId = uuidSchema.parse(professorId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/professors/${validatedProfessorId}/deactivate`,
    undefined,
    { instituteId: validatedInstituteId },
  )

  return professorDetailResponseSchema.parse(data).data.professor
}

export async function reactivateProfessor(
  instituteId: string,
  professorId: string,
): Promise<InstituteProfessorDetail> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedProfessorId = uuidSchema.parse(professorId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/professors/${validatedProfessorId}/reactivate`,
    undefined,
    { instituteId: validatedInstituteId },
  )

  return professorDetailResponseSchema.parse(data).data.professor
}

export async function archiveProfessor(
  instituteId: string,
  professorId: string,
): Promise<InstituteProfessorDetail> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedProfessorId = uuidSchema.parse(professorId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/professors/${validatedProfessorId}/archive`,
    undefined,
    { instituteId: validatedInstituteId },
  )

  return professorDetailResponseSchema.parse(data).data.professor
}

export async function listProfessorSubjects(
  instituteId: string,
  params?: ListProfessorSubjectsParams,
  options?: { signal?: AbortSignal },
): Promise<ProfessorSubjectsListResult> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedParams = params
    ? listProfessorSubjectsParamsSchema.parse(params)
    : undefined

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/professor-subjects`,
    {
      params: validatedParams,
      signal: options?.signal,
      instituteId: validatedInstituteId,
    },
  )

  return professorSubjectsListResponseSchema.parse(data)
}

export async function getProfessorSubjects(
  instituteId: string,
  professorId: string,
  options?: { signal?: AbortSignal },
): Promise<GetProfessorExpertiseResult> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedProfessorId = uuidSchema.parse(professorId)

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/professors/${validatedProfessorId}/subjects`,
    {
      signal: options?.signal,
      instituteId: validatedInstituteId,
    },
  )

  return getProfessorExpertiseResponseSchema.parse(data).data
}

export async function assignProfessorSubject(
  instituteId: string,
  professorId: string,
  input: AssignProfessorSubjectInput,
): Promise<AssignProfessorSubjectResult> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedProfessorId = uuidSchema.parse(professorId)
  const payload = assignProfessorSubjectPayloadSchema.parse(input)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/professors/${validatedProfessorId}/subjects`,
    payload,
    { instituteId: validatedInstituteId },
  )

  return assignProfessorSubjectResponseSchema.parse(data).data
}

export async function removeProfessorSubject(
  instituteId: string,
  professorId: string,
  subjectId: string,
): Promise<RemoveProfessorSubjectResult> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedProfessorId = uuidSchema.parse(professorId)
  const validatedSubjectId = uuidSchema.parse(subjectId)

  const { data } = await http.delete(
    `/institutes/${validatedInstituteId}/professors/${validatedProfessorId}/subjects/${validatedSubjectId}`,
    { instituteId: validatedInstituteId },
  )

  return removeProfessorSubjectResponseSchema.parse(data).data
}
