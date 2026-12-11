import { z } from "zod"

import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import {
  createEmployeePayloadSchema,
  employeeDetailResponseSchema,
  employeesListResponseSchema,
  listEmployeesParamsSchema,
  terminateEmployeePayloadSchema,
  updateEmployeePayloadSchema,
} from "./schema"
import type {
  CreateEmployeeInput,
  EmployeesListResult,
  InstituteEmployeeDetail,
  ListEmployeesParams,
  TerminateEmployeeInput,
  UpdateEmployeeInput,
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

export async function listEmployees(
  instituteId: string,
  params?: ListEmployeesParams,
  options?: { signal?: AbortSignal },
): Promise<EmployeesListResult> {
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
    ? listEmployeesParamsSchema.parse(sanitizedParams)
    : undefined

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/employees`,
    {
      params: validatedParams,
      signal: options?.signal,
      instituteId: validatedInstituteId,
    },
  )

  return employeesListResponseSchema.parse(data)
}

export async function getEmployeeDetails(
  instituteId: string,
  employeeId: string,
  options?: { signal?: AbortSignal },
): Promise<InstituteEmployeeDetail> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedEmployeeId = uuidSchema.parse(employeeId)

  const { data } = await http.get(
    `/institutes/${validatedInstituteId}/employees/${validatedEmployeeId}`,
    {
      signal: options?.signal,
      instituteId: validatedInstituteId,
    },
  )

  return employeeDetailResponseSchema.parse(data).data.employee
}

export async function createEmployee(
  instituteId: string,
  input: CreateEmployeeInput,
): Promise<InstituteEmployeeDetail> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const payload = createEmployeePayloadSchema.parse(input)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/employees`,
    payload,
    { instituteId: validatedInstituteId },
  )

  return employeeDetailResponseSchema.parse(data).data.employee
}

export async function updateEmployee(
  instituteId: string,
  employeeId: string,
  input: UpdateEmployeeInput,
): Promise<InstituteEmployeeDetail> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedEmployeeId = uuidSchema.parse(employeeId)
  const payload = updateEmployeePayloadSchema.parse(input)

  const { data } = await http.patch(
    `/institutes/${validatedInstituteId}/employees/${validatedEmployeeId}`,
    payload,
    { instituteId: validatedInstituteId },
  )

  return employeeDetailResponseSchema.parse(data).data.employee
}

export async function deactivateEmployee(
  instituteId: string,
  employeeId: string,
): Promise<InstituteEmployeeDetail> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedEmployeeId = uuidSchema.parse(employeeId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/employees/${validatedEmployeeId}/deactivate`,
    undefined,
    { instituteId: validatedInstituteId },
  )

  return employeeDetailResponseSchema.parse(data).data.employee
}

export async function reactivateEmployee(
  instituteId: string,
  employeeId: string,
): Promise<InstituteEmployeeDetail> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedEmployeeId = uuidSchema.parse(employeeId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/employees/${validatedEmployeeId}/reactivate`,
    undefined,
    { instituteId: validatedInstituteId },
  )

  return employeeDetailResponseSchema.parse(data).data.employee
}

export async function terminateEmployee(
  instituteId: string,
  employeeId: string,
  input: TerminateEmployeeInput = {},
): Promise<InstituteEmployeeDetail> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedEmployeeId = uuidSchema.parse(employeeId)
  const payload = terminateEmployeePayloadSchema.parse(input)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/employees/${validatedEmployeeId}/terminate`,
    payload,
    { instituteId: validatedInstituteId },
  )

  return employeeDetailResponseSchema.parse(data).data.employee
}

export async function archiveEmployee(
  instituteId: string,
  employeeId: string,
): Promise<InstituteEmployeeDetail> {
  assertApiConfigured()

  const validatedInstituteId = uuidSchema.parse(instituteId)
  const validatedEmployeeId = uuidSchema.parse(employeeId)

  const { data } = await http.post(
    `/institutes/${validatedInstituteId}/employees/${validatedEmployeeId}/archive`,
    undefined,
    { instituteId: validatedInstituteId },
  )

  return employeeDetailResponseSchema.parse(data).data.employee
}
