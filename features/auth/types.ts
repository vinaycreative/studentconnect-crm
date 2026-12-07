import type { z } from "zod"

import type {
  activateAccountResponseSchema,
  activateAccountSchema,
  activationInfoSchema,
  activationStatusSchema,
  authAccountSchema,
  authSessionSchema,
  loginResultSchema,
  loginSchema,
  meResultSchema,
  registerInstituteResponseSchema,
  registerInstituteSchema,
  resendActivationResponseSchema,
  tokenBundleSchema,
} from "./schema"

export type LoginValues = z.infer<typeof loginSchema>
export type ActivateAccountValues = z.infer<typeof activateAccountSchema>
export type RegisterInstituteValues = z.infer<typeof registerInstituteSchema>
export type RegisterInstituteResponse = z.infer<
  typeof registerInstituteResponseSchema
>
/** Request body is the form values (identifiers normalised by `api.ts`). */
export type RegisterInstituteRequest = RegisterInstituteValues

export type AuthAccount = z.infer<typeof authAccountSchema>
export type AuthSession = z.infer<typeof authSessionSchema>
export type TokenBundle = z.infer<typeof tokenBundleSchema>
export type LoginResult = z.infer<typeof loginResultSchema>
export type MeResult = z.infer<typeof meResultSchema>

export type ActivationStatus = z.infer<typeof activationStatusSchema>
export type ActivationInfo = z.infer<typeof activationInfoSchema>
export type ActivateAccountResponse = z.infer<
  typeof activateAccountResponseSchema
>
export type ResendActivationResponse = z.infer<
  typeof resendActivationResponseSchema
>

export type LoginRequest = {
  identifier: string
  password: string
}

export type RefreshRequest = {
  institute_id?: string
}

export type ActivateAccountRequest = {
  token: string
  password: string
  confirmPassword: string
}

export type AuthErrorCode =
  | "VALIDATION_ERROR"
  | "INVALID_CREDENTIALS"
  | "ACCOUNT_DISABLED"
  | "IDENTIFIER_NOT_VERIFIED"
  | "INVALID_REFRESH_TOKEN"
  | "REFRESH_TOKEN_REUSED"
  | "SESSION_REVOKED"
  | "SESSION_EXPIRED"
  | "INSTITUTE_ACCESS_DENIED"
  | "UNAUTHENTICATED"
  // Placeholder error codes for untouched activation/registration features
  | "MOBILE_NOT_VERIFIED"
  | "ACCOUNT_NOT_ACTIVATED"
  | "ACTIVATION_LINK_EXPIRED"
  | "ACTIVATION_LINK_INVALID"
  | "ACCOUNT_ALREADY_ACTIVATED"
  | "EMAIL_ALREADY_REGISTERED"
  | "MOBILE_ALREADY_REGISTERED"
