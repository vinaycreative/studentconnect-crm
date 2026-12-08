import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import {
  activateInstituteResultSchema,
  apiDataEnvelopeSchema,
  loginResultSchema,
  meResultSchema,
  normalizeEmail,
  normalizeLoginIdentifier,
  normalizePhoneNumber,
  registerInstituteResultSchema,
  resendActivationResultSchema,
  tokenBundleSchema,
} from "./schema"
import type {
  ActivateInstituteRequest,
  ActivateInstituteResult,
  AuthAccount,
  LoginRequest,
  LoginResult,
  RefreshRequest,
  RegisterInstituteRequest,
  RegisterInstituteResult,
  ResendActivationRequest,
  ResendActivationResult,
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

export async function registerInstitute(
  request: RegisterInstituteRequest
): Promise<RegisterInstituteResult> {
  assertApiConfigured()

  const payload: RegisterInstituteRequest = {
    first_name: request.first_name.trim(),
    last_name: request.last_name.trim(),
    email: normalizeEmail(request.email),
    phone: normalizePhoneNumber(request.phone),
    institute_name: request.institute_name.trim(),
    city: request.city.trim(),
    state: request.state.trim(),
  }

  const { data } = await http.post("/institutes/register", payload, {
    skipAuth: true,
    skipAuthRefresh: true,
  })

  return apiDataEnvelopeSchema(registerInstituteResultSchema).parse(data).data
}

export async function activateAccount(
  request: ActivateInstituteRequest
): Promise<ActivateInstituteResult> {
  assertApiConfigured()

  const payload: ActivateInstituteRequest = {
    token: request.token.trim(),
    password: request.password,
  }

  const { data } = await http.post("/institutes/activate", payload, {
    skipAuth: true,
    skipAuthRefresh: true,
  })

  return apiDataEnvelopeSchema(activateInstituteResultSchema).parse(data).data
}

export async function resendActivationLink(
  request: ResendActivationRequest
): Promise<ResendActivationResult> {
  assertApiConfigured()

  const payload: ResendActivationRequest = {
    email: normalizeEmail(request.email),
  }

  const { data } = await http.post("/institutes/resend-activation", payload, {
    skipAuth: true,
    skipAuthRefresh: true,
  })

  return apiDataEnvelopeSchema(resendActivationResultSchema).parse(data).data
}
