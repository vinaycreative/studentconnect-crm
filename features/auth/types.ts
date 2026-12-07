import type { z } from "zod"

import type {
  activateAccountResponseSchema,
  activateAccountSchema,
  activationInfoSchema,
  activationStatusSchema,
  loginResponseSchema,
  loginSchema,
  registerInstituteResponseSchema,
  registerInstituteSchema,
  resendActivationResponseSchema,
} from "./schema"

export type LoginValues = z.infer<typeof loginSchema>
export type ActivateAccountValues = z.infer<typeof activateAccountSchema>
export type RegisterInstituteValues = z.infer<typeof registerInstituteSchema>
export type RegisterInstituteResponse = z.infer<
  typeof registerInstituteResponseSchema
>
/** Request body is the form values (identifiers normalised by `api.ts`). */
export type RegisterInstituteRequest = RegisterInstituteValues

export type ActivationStatus = z.infer<typeof activationStatusSchema>
export type ActivationInfo = z.infer<typeof activationInfoSchema>
export type LoginResponse = z.infer<typeof loginResponseSchema>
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

export type ActivateAccountRequest = {
  token: string
  password: string
  confirmPassword: string
}

/** Error codes the auth API can return (placeholder list). */
export type AuthErrorCode =
  | "INVALID_CREDENTIALS"
  | "MOBILE_NOT_VERIFIED"
  | "ACCOUNT_NOT_ACTIVATED"
  | "ACTIVATION_LINK_EXPIRED"
  | "ACTIVATION_LINK_INVALID"
  | "ACCOUNT_ALREADY_ACTIVATED"
  | "EMAIL_ALREADY_REGISTERED"
  | "MOBILE_ALREADY_REGISTERED"
