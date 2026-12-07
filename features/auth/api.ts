import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import {
  mockActivateAccount,
  mockGetActivationInfo,
  mockRegisterInstitute,
  mockResendActivation,
} from "./mock-api"
import {
  activateAccountResponseSchema,
  activationInfoSchema,
  apiDataEnvelopeSchema,
  loginResultSchema,
  meResultSchema,
  normalizeIdentifier,
  normalizeLoginIdentifier,
  registerInstituteResponseSchema,
  resendActivationResponseSchema,
  tokenBundleSchema,
} from "./schema"
import type {
  ActivateAccountRequest,
  ActivateAccountResponse,
  ActivationInfo,
  AuthAccount,
  LoginRequest,
  LoginResult,
  RefreshRequest,
  RegisterInstituteRequest,
  RegisterInstituteResponse,
  ResendActivationResponse,
  TokenBundle,
} from "./types"

function assertApiConfigured(): void {
  if (!env.NEXT_PUBLIC_API_BASE_URL) {
    throw new HttpError(
      "API base URL is not configured (NEXT_PUBLIC_API_BASE_URL).",
      { code: "CONFIG_ERROR" }
    )
  }
}

export async function login(request: LoginRequest): Promise<LoginResult> {
  assertApiConfigured()

  const payload = {
    identifier: normalizeLoginIdentifier(request.identifier),
    password: request.password,
  }

  const { data } = await http.post("/auth/institute/login", payload, {
    skipAuth: true,
    skipAuthRefresh: true,
  })

  return apiDataEnvelopeSchema(loginResultSchema).parse(data).data
}

export async function refreshToken(
  instituteId?: string | null
): Promise<TokenBundle> {
  assertApiConfigured()

  const body: RefreshRequest = instituteId ? { institute_id: instituteId } : {}

  const { data } = await http.post("/auth/institute/refresh", body, {
    skipAuth: true,
    skipAuthRefresh: true,
  })

  return apiDataEnvelopeSchema(tokenBundleSchema).parse(data).data
}

export async function getCurrentAccount(): Promise<AuthAccount> {
  assertApiConfigured()

  const { data } = await http.get("/auth/institute/me")

  return apiDataEnvelopeSchema(meResultSchema).parse(data).data.account
}

export async function logout(): Promise<void> {
  assertApiConfigured()

  // Backend returns 204 No Content; do not parse response body as JSON.
  await http.post("/auth/institute/logout", undefined, {
    transformResponse: [(raw) => raw],
  })
}

// ---------------------------------------------------------------------------
// Untouched placeholder endpoints (out of scope for FE-02)
// ---------------------------------------------------------------------------

const useMockApi = !env.NEXT_PUBLIC_API_BASE_URL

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
