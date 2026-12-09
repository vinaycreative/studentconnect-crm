import type { z } from "zod"

import type {
  acceptInvitationExistingAccountResultSchema,
  acceptInvitationNewAccountResultSchema,
  acceptInvitationResultSchema,
  activateAccountSchema,
  activateInstituteResultSchema,
  activationStatusResultSchema,
  activationStatusSchema,
  authAccountSchema,
  authSessionSchema,
  forgotPasswordResultSchema,
  inspectInvitationResultSchema,
  instituteMemberDetailSchema,
  instituteMemberInvitationSchema,
  instituteMemberRoleSummarySchema,
  invitationFlowSchema,
  invitationStatusSchema,
  passwordResetStatusResultSchema,
  passwordResetStatusSchema,
  instituteAccessStateSchema,
  instituteBranchSchema,
  instituteMemberSchema,
  instituteRoleSchema,
  instituteSchema,
  instituteWithMembershipSchema,
  loginResultSchema,
  loginSchema,
  meResultSchema,
  membershipSummarySchema,
  registerInstituteResultSchema,
  forgotPasswordSchema,
  registerInstituteSchema,
  resendActivationResultSchema,
  resendActivationSchema,
  resetPasswordResultSchema,
  resetPasswordSchema,
  roleStatusSchema,
  tokenBundleSchema,
} from "./schema"

export type LoginValues = z.infer<typeof loginSchema>
export type ActivateAccountValues = z.infer<typeof activateAccountSchema>
export type RegisterInstituteValues = z.infer<typeof registerInstituteSchema>
export type ResendActivationValues = z.infer<typeof resendActivationSchema>
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>

export type RegisterInstituteRequest = RegisterInstituteValues
export type ResendActivationRequest = ResendActivationValues
export type ActivationStatusRequest = {
  token: string
}
export type ActivateInstituteRequest = {
  token: string
  password: string
}
export type ResetPasswordRequest = {
  token: string
  password: string
}

export type AuthAccount = z.infer<typeof authAccountSchema>
export type AuthSession = z.infer<typeof authSessionSchema>
export type TokenBundle = z.infer<typeof tokenBundleSchema>
export type LoginResult = z.infer<typeof loginResultSchema>
export type MeResult = z.infer<typeof meResultSchema>

export type InstituteAccessState = z.infer<typeof instituteAccessStateSchema>
export type Institute = z.infer<typeof instituteSchema>
export type MembershipSummary = z.infer<typeof membershipSummarySchema>
export type InstituteWithMembership = z.infer<
  typeof instituteWithMembershipSchema
>
export type InstituteMember = z.infer<typeof instituteMemberSchema>
export type InstituteBranch = z.infer<typeof instituteBranchSchema>
export type InstituteRole = z.infer<typeof instituteRoleSchema>

export type ActivationStatus = z.infer<typeof activationStatusSchema>
export type RegisterInstituteResult = z.infer<
  typeof registerInstituteResultSchema
>
export type ActivateInstituteResult = z.infer<
  typeof activateInstituteResultSchema
>
export type ActivationStatusResult = z.infer<
  typeof activationStatusResultSchema
>
export type ResendActivationResult = z.infer<
  typeof resendActivationResultSchema
>
export type ForgotPasswordResult = z.infer<typeof forgotPasswordResultSchema>
export type ResetPasswordResult = z.infer<typeof resetPasswordResultSchema>
export type PasswordResetStatus = z.infer<typeof passwordResetStatusSchema>
export type PasswordResetStatusResult = z.infer<typeof passwordResetStatusResultSchema>

export type RoleStatus = z.infer<typeof roleStatusSchema>
export type InvitationStatus = z.infer<typeof invitationStatusSchema>
export type InstituteMemberRoleSummary = z.infer<
  typeof instituteMemberRoleSummarySchema
>
export type InstituteMemberInvitation = z.infer<
  typeof instituteMemberInvitationSchema
>
export type InstituteMemberDetail = z.infer<typeof instituteMemberDetailSchema>
export type InvitationFlow = z.infer<typeof invitationFlowSchema>
export type InvitationInspectionResult = z.infer<
  typeof inspectInvitationResultSchema
>
export type AcceptInvitationNewAccountResult = z.infer<
  typeof acceptInvitationNewAccountResultSchema
>
export type AcceptInvitationExistingAccountResult = z.infer<
  typeof acceptInvitationExistingAccountResultSchema
>
export type AcceptInvitationResult = z.infer<typeof acceptInvitationResultSchema>

export type AcceptInvitationRequest =
  | {
      flow: "create_account"
      token: string
      password: string
    }
  | {
      flow: "link_existing_account"
      token: string
    }

export type LoginRequest = {
  identifier: string
  password: string
}

export type RefreshRequest = {
  institute_id?: string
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
  | "INVALID_ACTIVATION_TOKEN"
  | "ACTIVATION_TOKEN_EXPIRED"
  | "ACTIVATION_RESEND_COOLDOWN"
  | "INVALID_PASSWORD_RESET_TOKEN"
