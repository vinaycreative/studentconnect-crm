import { z } from "zod"

import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import {
  branchDetailResponseSchema,
  branchLifecycleReplacementPayloadSchema,
  createBranchPayloadSchema,
  listBranchesParamsSchema,
  listBranchesResponseSchema,
  updateBranchPayloadSchema,
} from "./schema"
import type {
  BranchLifecycleReplacementInput,
  CreateBranchInput,
  InstituteBranch,
  ListBranchesParams,
  ListBranchesResult,
  UpdateBranchInput,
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

export async function listBranches(
  instituteId: string,
  params?: ListBranchesParams,
  options?: { signal?: AbortSignal }
): Promise<ListBranchesResult> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedParams = params
    ? listBranchesParamsSchema.parse(params)
    : undefined

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/branches`,
    {
      params: validatedParams,
      signal: options?.signal,
      instituteId: validatedInstituteId,
    }
  )

  return listBranchesResponseSchema.parse(data)
}

export async function getBranchDetails(
  instituteId: string,
  branchId: string,
  options?: { signal?: AbortSignal }
): Promise<InstituteBranch> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedBranchId = uuidSchema.parse(branchId)

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/branches/${validatedBranchId}`,
    {
      signal: options?.signal,
      instituteId: validatedInstituteId,
    }
  )

  return branchDetailResponseSchema.parse(data).data.branch
}

export async function createBranch(
  instituteId: string,
  input: CreateBranchInput
): Promise<InstituteBranch> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const payload = createBranchPayloadSchema.parse(input)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/branches`,
    payload,
    {
      instituteId: validatedInstituteId,
    }
  )

  return branchDetailResponseSchema.parse(data).data.branch
}

export async function updateBranch(
  instituteId: string,
  branchId: string,
  input: UpdateBranchInput
): Promise<InstituteBranch> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedBranchId = uuidSchema.parse(branchId)
  const payload = updateBranchPayloadSchema.parse(input)

  const { data } = await http.patch(
    `/institutes/${validatedInstituteId}/branches/${validatedBranchId}`,
    payload,
    {
      instituteId: validatedInstituteId,
    }
  )

  return branchDetailResponseSchema.parse(data).data.branch
}

export async function deactivateBranch(
  instituteId: string,
  branchId: string,
  body: BranchLifecycleReplacementInput = {}
): Promise<InstituteBranch> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedBranchId = uuidSchema.parse(branchId)
  const payload = branchLifecycleReplacementPayloadSchema.parse(body)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/branches/${validatedBranchId}/deactivate`,
    payload,
    {
      instituteId: validatedInstituteId,
    }
  )

  return branchDetailResponseSchema.parse(data).data.branch
}

export async function activateBranch(
  instituteId: string,
  branchId: string
): Promise<InstituteBranch> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedBranchId = uuidSchema.parse(branchId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/branches/${validatedBranchId}/activate`,
    undefined,
    {
      instituteId: validatedInstituteId,
    }
  )

  return branchDetailResponseSchema.parse(data).data.branch
}

export async function archiveBranch(
  instituteId: string,
  branchId: string,
  body: BranchLifecycleReplacementInput = {}
): Promise<InstituteBranch> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedBranchId = uuidSchema.parse(branchId)
  const payload = branchLifecycleReplacementPayloadSchema.parse(body)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/branches/${validatedBranchId}/archive`,
    payload,
    {
      instituteId: validatedInstituteId,
    }
  )

  return branchDetailResponseSchema.parse(data).data.branch
}

export async function setDefaultBranch(
  instituteId: string,
  branchId: string
): Promise<InstituteBranch> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedBranchId = uuidSchema.parse(branchId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/branches/${validatedBranchId}/set-default`,
    undefined,
    {
      instituteId: validatedInstituteId,
    }
  )

  return branchDetailResponseSchema.parse(data).data.branch
}
