import { z } from "zod"

import { apiDataEnvelopeSchema } from "@/features/auth/schema"
import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

import { STUDENT_STATUSES } from "./schema"

export const PORTAL_ACCOUNT_STATUSES = ["pending", "active", "disabled"] as const

const uuid = z.string().uuid()

export const studentPortalAuthSummarySchema = z.object({
  id: uuid,
  login_code: z.string(),
  email: z.string().nullable(),
  status: z.enum(PORTAL_ACCOUNT_STATUSES),
  email_verified_at: z.string().nullable(),
  last_login_at: z.string().nullable(),
})

export const studentPortalAccessSchema = z.object({
  id: uuid,
  auth_id: uuid.nullable(),
  status: z.enum(STUDENT_STATUSES),
  student_auth: studentPortalAuthSummarySchema.nullable(),
})

export const studentPortalAccessResponseSchema = apiDataEnvelopeSchema(
  studentPortalAccessSchema
)

export const activateStudentPortalSchema = z.object({
  account_status: z.literal("pending"),
  login_code: z.string(),
  activation_sent: z.boolean(),
  activation_token: z.string().optional(),
})

export const activateStudentPortalResponseSchema = apiDataEnvelopeSchema(
  activateStudentPortalSchema
)

export const regenerateStudentActivationSchema = z.object({
  sent: z.boolean(),
  expires_at: z.string(),
  activation_token: z.string().optional(),
})

export const regenerateStudentActivationResponseSchema = apiDataEnvelopeSchema(
  regenerateStudentActivationSchema
)

export const updateStudentPortalRestrictionPayloadSchema = z
  .object({
    restricted: z.boolean(),
  })
  .strict()

export const updateStudentPortalRestrictionSchema = z.object({
  student_id: uuid,
  restricted: z.boolean(),
})

export const updateStudentPortalRestrictionResponseSchema = apiDataEnvelopeSchema(
  updateStudentPortalRestrictionSchema
)

export const studentPasswordRecoverySchema = z.object({
  credential: z.string(),
  expires_at: z.string(),
  single_use: z.boolean(),
})

export const studentPasswordRecoveryResponseSchema = apiDataEnvelopeSchema(
  studentPasswordRecoverySchema
)

export type StudentPortalAccountStatus = (typeof PORTAL_ACCOUNT_STATUSES)[number]
export type StudentPortalAuthSummary = z.infer<typeof studentPortalAuthSummarySchema>
export type StudentPortalAccess = z.infer<typeof studentPortalAccessSchema>
export type ActivateStudentPortalResult = z.infer<typeof activateStudentPortalSchema>
export type RegenerateStudentActivationResult = z.infer<
  typeof regenerateStudentActivationSchema
>
export type UpdateStudentPortalRestrictionResult = z.infer<
  typeof updateStudentPortalRestrictionSchema
>
export type StudentPasswordRecoveryResult = z.infer<
  typeof studentPasswordRecoverySchema
>

export function getPortalAccessErrorMessage(error: unknown): string {
  if (error instanceof HttpError) {
    switch (error.code) {
      case "ACCOUNT_EXISTS":
        return "This student already has a linked Student Portal account."
      case "ACCOUNT_NOT_PENDING":
        return "Activation credentials can only be regenerated while the account is pending activation."
      case "ACCOUNT_INACTIVE":
        return "Password recovery is only available for active Student Portal accounts."
      case "USE_EMAIL_RECOVERY":
        return "This student has a verified email address and must reset their password through email recovery."
      case "SHARED_IDENTITY_RECOVERY_BLOCKED":
        return "Institute-assisted recovery is unavailable because this student identity is linked to more than one institute. The student must use verified email recovery or an approved verification channel."
      case "STUDENT_NOT_FOUND":
        return "This student profile or portal account is unavailable in the selected institute. Ensure the profile is active before enabling access."
      case "PERMISSION_DENIED":
        return "You need student.profiles.manage permission to manage Student Portal access."
      case "SUBSCRIPTION_REQUIRED":
        return error.message || "An active subscription is required to manage Student Portal access."
      case "UNAUTHENTICATED":
        return "Your session has expired. Sign in again to continue."
      case "CROSS_TENANT_ACCESS_DENIED":
      case "INSTITUTE_ACCESS_DENIED":
        return "You do not have active access to manage Student Portal accounts for this institute."
      case "CONFLICTING_INSTITUTE_CONTEXT":
      case "INSTITUTE_CONTEXT_REQUIRED":
        return "Active institute context is missing or out of sync. Refresh the page and try again."
      case "STUDENT_AUTH_FAILURE":
        return "Unable to complete the Student Portal account request. Please try again."
      default:
        return error.message || "Unable to complete the Student Portal account request."
    }
  }

  if (error instanceof Error && error.message) {
    return error.message
  }

  return "Unable to complete the Student Portal account request."
}

function ensureConfigured(): void {
  if (!env.NEXT_PUBLIC_API_BASE_URL) {
    throw new HttpError("API base URL is not configured.", { code: "CONFIG_ERROR" })
  }
}

function parseUuid(value: string, label: string): string {
  try {
    return uuid.parse(value)
  } catch {
    throw new HttpError(`${label} must be a UUID.`, { code: "VALIDATION_ERROR" })
  }
}

export function portalAccessBasePath(instituteId: string, studentId: string): {
  institute: string
  path: string
} {
  const institute = parseUuid(instituteId, "Institute ID")
  const student = parseUuid(studentId, "Student ID")
  return {
    institute,
    path: `/institutes/${institute}/students/${student}/access`,
  }
}

export async function getStudentPortalAccess(
  instituteId: string,
  studentId: string,
  options?: { signal?: AbortSignal }
): Promise<StudentPortalAccess> {
  ensureConfigured()
  const { institute, path } = portalAccessBasePath(instituteId, studentId)
  const { data } = await http.get(path, {
    signal: options?.signal,
    instituteId: institute,
  })
  return studentPortalAccessResponseSchema.parse(data).data
}

export async function activateStudentPortalAccess(
  instituteId: string,
  studentId: string
): Promise<ActivateStudentPortalResult> {
  ensureConfigured()
  const { institute, path } = portalAccessBasePath(instituteId, studentId)
  const { data } = await http.post(
    `${path}/activate`,
    undefined,
    { instituteId: institute }
  )
  return activateStudentPortalResponseSchema.parse(data).data
}

export async function regenerateStudentActivation(
  instituteId: string,
  studentId: string
): Promise<RegenerateStudentActivationResult> {
  ensureConfigured()
  const { institute, path } = portalAccessBasePath(instituteId, studentId)
  const { data } = await http.post(
    `${path}/activation/regenerate`,
    undefined,
    { instituteId: institute }
  )
  return regenerateStudentActivationResponseSchema.parse(data).data
}

export async function updateStudentPortalRestriction(
  instituteId: string,
  studentId: string,
  restricted: boolean
): Promise<UpdateStudentPortalRestrictionResult> {
  ensureConfigured()
  const { institute, path } = portalAccessBasePath(instituteId, studentId)
  const payload = updateStudentPortalRestrictionPayloadSchema.parse({ restricted })
  const { data } = await http.patch(
    `${path}/restriction`,
    payload,
    { instituteId: institute }
  )
  return updateStudentPortalRestrictionResponseSchema.parse(data).data
}

export async function issueStudentPasswordRecovery(
  instituteId: string,
  studentId: string
): Promise<StudentPasswordRecoveryResult> {
  ensureConfigured()
  const { institute, path } = portalAccessBasePath(instituteId, studentId)
  const { data } = await http.post(
    `${path}/recovery`,
    undefined,
    { instituteId: institute }
  )
  return studentPasswordRecoveryResponseSchema.parse(data).data
}
