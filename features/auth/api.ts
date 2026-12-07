import { env } from "@/lib/env"
import { http } from "@/lib/http"

import {
  mockActivateAccount,
  mockGetActivationInfo,
  mockLogin,
  mockRegisterInstitute,
  mockResendActivation,
} from "./mock-api"
import {
  activateAccountResponseSchema,
  activationInfoSchema,
  loginResponseSchema,
  normalizeIdentifier,
  registerInstituteResponseSchema,
  resendActivationResponseSchema,
} from "./schema"
import type {
  ActivateAccountRequest,
  ActivateAccountResponse,
  ActivationInfo,
  LoginRequest,
  LoginResponse,
  RegisterInstituteRequest,
  RegisterInstituteResponse,
  ResendActivationResponse,
} from "./types"

/**
 * Until the backend is connected (`NEXT_PUBLIC_API_BASE_URL` unset) every
 * call goes to the in-memory mock in `mock-api.ts`.
 *
 * PLACEHOLDER: endpoint paths and payloads below are assumptions. Update
 * them, and the response schemas in `schema.ts`, from the backend contract.
 */
const useMockApi = !env.NEXT_PUBLIC_API_BASE_URL

export async function login(request: LoginRequest): Promise<LoginResponse> {
  const payload = {
    identifier: normalizeIdentifier(request.identifier),
    password: request.password,
  }

  if (useMockApi) {
    return mockLogin(payload)
  }

  const { data } = await http.post("/auth/login", payload)
  return loginResponseSchema.parse(data)
}

export async function getActivationInfo(
  token: string
): Promise<ActivationInfo> {
  if (useMockApi) {
    return mockGetActivationInfo(token)
  }

  const { data } = await http.get(
    `/auth/activation/${encodeURIComponent(token)}`
  )
  return activationInfoSchema.parse(data)
}

export async function activateAccount(
  request: ActivateAccountRequest
): Promise<ActivateAccountResponse> {
  if (useMockApi) {
    return mockActivateAccount(request)
  }

  const { data } = await http.post("/auth/activation", request)
  return activateAccountResponseSchema.parse(data)
}

export async function resendActivationLink(
  token: string
): Promise<ResendActivationResponse> {
  if (useMockApi) {
    return mockResendActivation(token)
  }

  const { data } = await http.post("/auth/activation/resend", { token })
  return resendActivationResponseSchema.parse(data)
}

export async function registerInstitute(
  request: RegisterInstituteRequest
): Promise<RegisterInstituteResponse> {
  const payload = {
    ...request,
    email: request.email.trim().toLowerCase(),
    mobile: normalizeIdentifier(request.mobile),
  }

  if (useMockApi) {
    return mockRegisterInstitute(payload)
  }

  const { data } = await http.post("/institutes/register", payload)
  return registerInstituteResponseSchema.parse(data)
}
