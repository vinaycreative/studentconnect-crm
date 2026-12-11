import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import {
  acceptInvitationExistingAccountResultSchema,
  acceptInvitationNewAccountResultSchema,
  activateInstituteResultSchema,
  activationStatusResultSchema,
  apiDataEnvelopeSchema,
  forgotPasswordResultSchema,
  inspectInvitationResultSchema,
  passwordResetStatusResultSchema,
  loginResultSchema,
  meResultSchema,
  normalizeEmail,
  normalizeLoginIdentifier,
  toE164MobileNumber,
  registerInstituteResultSchema,
  resendActivationResultSchema,
  resetPasswordResultSchema,
  tokenBundleSchema,
} from "./schema"
import type {
  AcceptInvitationRequest,
  AcceptInvitationResult,
  ActivateInstituteRequest,
  ActivateInstituteResult,
  ActivationStatusResult,
  ForgotPasswordResult,
  ForgotPasswordValues,
  AuthAccount,
  InvitationInspectionResult,
  LoginRequest,
  LoginResult,
  RefreshRequest,
  RegisterInstituteRequest,
  RegisterInstituteResult,
  ResendActivationRequest,
  ResendActivationResult,
  ResetPasswordRequest,
  ResetPasswordResult,
  PasswordResetStatusResult,
  TokenBundle,
} from "./types"

function assertApiConfigured(): void {
  if (!env.NEXT_PUBLIC_API_BASE_URL) {
    throw new HttpError("API base URL is not configured (NEXT_PUBLIC_API_BASE_URL).", {
      code: "CONFIG_ERROR",
    })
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

export async function refreshToken(instituteId?: string | null): Promise<TokenBundle> {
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

  const { data } = await http.get("/auth/institute/me", {
    instituteScoped: false,
  })

  return apiDataEnvelopeSchema(meResultSchema).parse(data).data.account
}

export async function logout(): Promise<void> {
  assertApiConfigured()

  // Backend returns 204 No Content; do not parse response body as JSON.
  await http.post("/auth/institute/logout", undefined, {
    instituteScoped: false,
    transformResponse: [(raw) => raw],
  })
}

export async function registerInstitute(
  request: RegisterInstituteRequest,
): Promise<RegisterInstituteResult> {
  assertApiConfigured()

  const payload: RegisterInstituteRequest = {
    first_name: request.first_name.trim(),
    last_name: request.last_name.trim(),
    email: normalizeEmail(request.email),
    phone: toE164MobileNumber(request.phone),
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
  request: ActivateInstituteRequest,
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

export async function getActivationStatus(
  token: string,
): Promise<ActivationStatusResult> {
  assertApiConfigured()

  const { data } = await http.post(
    "/auth/institute/activation/status",
    { token: token.trim() },
    { skipAuth: true, skipAuthRefresh: true },
  )

  return apiDataEnvelopeSchema(activationStatusResultSchema).parse(data).data
}

export async function resendActivationLink(
  request: ResendActivationRequest,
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

export async function requestPasswordReset(
  request: ForgotPasswordValues,
): Promise<ForgotPasswordResult> {
  assertApiConfigured()

  const payload = {
    email: normalizeEmail(request.email),
  }

  const { data } = await http.post("/auth/institute/forgot-password", payload, {
    skipAuth: true,
    skipAuthRefresh: true,
  })

  return apiDataEnvelopeSchema(forgotPasswordResultSchema).parse(data).data
}

export async function resetPassword(
  request: ResetPasswordRequest,
): Promise<ResetPasswordResult> {
  assertApiConfigured()

  const payload: ResetPasswordRequest = {
    token: request.token.trim(),
    password: request.password,
  }

  const { data } = await http.post("/auth/institute/reset-password", payload, {
    skipAuth: true,
    skipAuthRefresh: true,
  })

  return apiDataEnvelopeSchema(resetPasswordResultSchema).parse(data).data
}

export async function getPasswordResetStatus(
  token: string,
): Promise<PasswordResetStatusResult> {
  assertApiConfigured()

  const { data } = await http.post(
    "/auth/institute/password-reset/status",
    { token: token.trim() },
    { skipAuth: true, skipAuthRefresh: true },
  )

  return apiDataEnvelopeSchema(passwordResetStatusResultSchema).parse(data).data
}

export async function inspectInvitation(
  token: string,
): Promise<InvitationInspectionResult> {
  assertApiConfigured()

  const { data } = await http.post(
    "/institutes/invitations/inspect",
    { token: token.trim() },
    { skipAuth: true, skipAuthRefresh: true },
  )

  return apiDataEnvelopeSchema(inspectInvitationResultSchema).parse(data).data
}

export async function acceptInvitation(
  request: AcceptInvitationRequest,
): Promise<AcceptInvitationResult> {
  assertApiConfigured()

  const trimmedToken = request.token.trim()

  if (request.flow === "create_account") {
    const { data } = await http.post(
      "/institutes/invitations/accept",
      {
        token: trimmedToken,
        password: request.password,
      },
      { skipAuth: true, skipAuthRefresh: true },
    )

    return apiDataEnvelopeSchema(acceptInvitationNewAccountResultSchema).parse(
      data,
    ).data
  }

  const { data } = await http.post(
    "/institutes/invitations/accept",
    { token: trimmedToken },
    { instituteScoped: false },
  )

  return apiDataEnvelopeSchema(
    acceptInvitationExistingAccountResultSchema,
  ).parse(data).data
}
