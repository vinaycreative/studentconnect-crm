import { z } from "zod"

import { isIndianState } from "./india-locations"

// ---------------------------------------------------------------------------
// Password rules (docs/api/authentication.md §7)
// ---------------------------------------------------------------------------

export const PASSWORD_MIN_LENGTH = 8
export const PASSWORD_MAX_LENGTH = 128

export const passwordRules = [
  {
    id: "length",
    label: `${PASSWORD_MIN_LENGTH}–${PASSWORD_MAX_LENGTH} characters`,
    test: (value: string) =>
      value.length >= PASSWORD_MIN_LENGTH && value.length <= PASSWORD_MAX_LENGTH,
  },
  {
    id: "letter",
    label: "One ASCII letter (A–Z, a–z)",
    test: (value: string) => /[A-Za-z]/.test(value),
  },
  {
    id: "number",
    label: "One number (0–9)",
    test: (value: string) => /\d/.test(value),
  },
] as const

const passwordSchema = z
  .string()
  .min(1, "Enter a new password")
  .max(PASSWORD_MAX_LENGTH, `Password must be ${PASSWORD_MAX_LENGTH} characters or fewer`)
  .refine((value) => !value.includes("\0"), {
    message: "Password cannot contain a null character",
  })
  .refine((value) => passwordRules.every((rule) => rule.test(value)), {
    message: "Password does not meet all the requirements",
  })

// ---------------------------------------------------------------------------
// Identifiers & normalizers (docs/api/authentication.md & institutes.md)
// ---------------------------------------------------------------------------

const E164_PHONE_PATTERN = /^\+[1-9]\d{6,14}$/

/** Removes spaces, dashes and brackets people type inside phone numbers. */
function stripPhoneFormatting(value: string): string {
  return value.replace(/[\s\-()]/g, "")
}

export function isE164PhoneNumber(value: string): boolean {
  return E164_PHONE_PATTERN.test(stripPhoneFormatting(value.trim()))
}

export function isEmailAddress(value: string): boolean {
  return z.email().safeParse(value.trim()).success
}

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase()
}

export function normalizePhoneNumber(value: string): string {
  return stripPhoneFormatting(value.trim())
}

/**
 * Normalizes a login identifier per docs/api/authentication.md:
 * - Email: trimmed and lowercased
 * - Phone: spaces, hyphens and parentheses stripped (E.164 `+` + 7–15 digits)
 */
export function normalizeLoginIdentifier(value: string): string {
  const trimmed = value.trim()
  if (isE164PhoneNumber(trimmed)) {
    return stripPhoneFormatting(trimmed)
  }
  return trimmed.toLowerCase()
}

// ---------------------------------------------------------------------------
// Mobile numbers (Indian, 10 digits; sent to the API as E.164 `+91XXXXXXXXXX`)
// ---------------------------------------------------------------------------

export const MOBILE_COUNTRY_CODE = "+91"
export const MOBILE_NUMBER_LENGTH = 10
export const EMAIL_MAX_LENGTH = 320
export const PERSON_NAME_MAX_LENGTH = 100
export const PLACE_NAME_MAX_LENGTH = 120
export const INSTITUTE_NAME_MAX_LENGTH = 160

/**
 * Reduces whatever was typed or pasted into a mobile field to at most 10
 * digits: drops non-digits and a leading `91` / `0` prefix from pasted
 * numbers such as "+91 98765 43210" or "098765 43210".
 */
export function sanitizeMobileDigits(raw: string): string {
  let digits = raw.replace(/\D/g, "")
  if (digits.length > MOBILE_NUMBER_LENGTH) {
    if (digits.startsWith("91")) digits = digits.slice(2)
    else if (digits.startsWith("0")) digits = digits.slice(1)
  }
  return digits.slice(0, MOBILE_NUMBER_LENGTH)
}

/** `9876543210` → `+919876543210` */
export function toE164MobileNumber(digits: string): string {
  return `${MOBILE_COUNTRY_CODE}${sanitizeMobileDigits(digits)}`
}

// ---------------------------------------------------------------------------
// Reusable field schemas
// ---------------------------------------------------------------------------

export const emailSchema = z
  .string()
  .trim()
  .min(1, "Enter your email address")
  .max(EMAIL_MAX_LENGTH, `Keep email under ${EMAIL_MAX_LENGTH} characters`)
  .refine(isEmailAddress, { message: "Enter a valid email address" })

export const mobileNumberSchema = z
  .string()
  .trim()
  .min(1, "Enter your mobile number")
  .regex(/^\d+$/, "Mobile number can only contain digits")
  .length(MOBILE_NUMBER_LENGTH, "Enter a 10-digit mobile number")
  .regex(/^[6-9]/, "Mobile numbers start with 6, 7, 8 or 9")

/** Letters (any script), spaces, dots, apostrophes and hyphens. */
const PERSON_NAME_PATTERN = /^\p{L}[\p{L}\p{M}\s.'-]*$/u
/** Letters, digits and common punctuation found in institute names. */
const INSTITUTE_NAME_PATTERN = /^[\p{L}\p{N}][\p{L}\p{M}\p{N}\s&.,'()/-]*$/u

function nameSchema(
  label: string,
  max: number,
  pattern = PERSON_NAME_PATTERN,
  patternMessage = "can only contain letters",
) {
  const subject = label.replace(/^your\s+/i, "")
  const Subject = subject.charAt(0).toUpperCase() + subject.slice(1)
  return z
    .string()
    .trim()
    .min(1, `Enter ${label}`)
    .max(max, `Keep ${subject} under ${max} characters`)
    .regex(pattern, `${Subject} ${patternMessage}`)
}

const loginPasswordSchema = z
  .string()
  .min(1, "Enter your password")
  .max(PASSWORD_MAX_LENGTH, `Password must be ${PASSWORD_MAX_LENGTH} characters or fewer`)

// ---------------------------------------------------------------------------
// Form schemas
// ---------------------------------------------------------------------------

export const LOGIN_METHODS = ["email", "phone"] as const
export type LoginMethod = (typeof LOGIN_METHODS)[number]

/**
 * Login form: the user picks email or mobile; only the active one is
 * validated. Rules live in `superRefine` so every field reports its error
 * in the same pass.
 */
export const loginSchema = z
  .object({
    method: z.enum(LOGIN_METHODS),
    email: z.string(),
    phone: z.string(),
    password: z.string(),
  })
  .superRefine((values, ctx) => {
    const identifier =
      values.method === "email"
        ? emailSchema.safeParse(values.email)
        : mobileNumberSchema.safeParse(values.phone)
    if (!identifier.success) {
      ctx.addIssue({
        code: "custom",
        path: [values.method],
        message: identifier.error.issues[0]?.message ?? "Invalid value",
      })
    }

    const password = loginPasswordSchema.safeParse(values.password)
    if (!password.success) {
      ctx.addIssue({
        code: "custom",
        path: ["password"],
        message: password.error.issues[0]?.message ?? "Invalid password",
      })
    }
  })

export const forgotPasswordSchema = z.object({
  email: emailSchema,
})

export const activateAccountSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Confirm your new password"),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })

export const resetPasswordSchema = activateAccountSchema

/** `phone` holds the 10 local digits; `api.ts` sends it as `+91XXXXXXXXXX`. */
export const registerInstituteSchema = z.object({
  first_name: nameSchema("first name", PERSON_NAME_MAX_LENGTH),
  last_name: nameSchema("last name", PERSON_NAME_MAX_LENGTH),
  email: emailSchema,
  phone: mobileNumberSchema,
  institute_name: nameSchema(
    "your institute's name",
    INSTITUTE_NAME_MAX_LENGTH,
    INSTITUTE_NAME_PATTERN,
    "can only contain letters, numbers and & . , ' ( ) / -",
  ).refine((value) => /\p{L}/u.test(value), {
    message: "Institute name must include letters",
  }),
  city: nameSchema("your city", PLACE_NAME_MAX_LENGTH),
  state: z
    .string()
    .trim()
    .min(1, "Choose your state")
    .refine(isIndianState, { message: "Choose a state from the list" }),
})

export const resendActivationSchema = z.object({
  email: emailSchema,
})

// ---------------------------------------------------------------------------
// API response schemas (docs/api/authentication.md & docs/api/institutes.md)
// ---------------------------------------------------------------------------

export function apiDataEnvelopeSchema<T extends z.ZodTypeAny>(schema: T) {
  return z.object({ data: schema })
}

export const authAccountSchema = z.object({
  id: z.string().uuid(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  email_verified_at: z.string().nullable(),
  phone_verified_at: z.string().nullable(),
  status: z.enum(["pending", "active", "disabled"]),
  last_login_at: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
})

export const authSessionSchema = z.object({
  id: z.string().uuid(),
  auth_id: z.string().uuid(),
  ip_address: z.string().nullable(),
  user_agent: z.string().nullable(),
  created_at: z.string(),
  last_used_at: z.string(),
  expires_at: z.string(),
  revoked_at: z.string().nullable(),
})

export const tokenBundleSchema = z.object({
  access_token: z.string().min(1),
  token_type: z.literal("Bearer"),
  expires_in: z.number().positive(),
  refresh_token: z.string().min(1),
  session: authSessionSchema,
})

export const loginResultSchema = tokenBundleSchema.extend({
  account: authAccountSchema,
})

export const meResultSchema = z.object({
  account: authAccountSchema,
})

export const instituteAccessStateSchema = z.object({
  subscription_status: z.enum(["unsubscribed", "active", "expired", "cancelled"]),
  crm_dashboard_access: z.boolean(),
  business_operations_enabled: z.boolean(),
})

export const instituteStatusSchema = z.enum(["pending", "active", "suspended", "deactivated"])

export const memberStatusSchema = z.enum(["active", "inactive", "archived"])

export const branchAccessTypeSchema = z.enum(["all", "selected"])

export const instituteSchema = z.object({
  id: z.string().uuid(),
  owner_member_id: z.string().uuid(),
  code: z.string(),
  slug: z.string(),
  name: z.string(),
  legal_name: z.string().nullable(),
  description: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  gstin: z.string().nullable(),
  address: z.string().nullable(),
  city: z.string().nullable(),
  state: z.string().nullable(),
  postal_code: z.string().nullable(),
  country_code: z.string(),
  timezone: z.string(),
  currency: z.string(),
  branding: z.unknown(),
  settings: z.unknown(),
  status: instituteStatusSchema,
  created_at: z.string(),
  updated_at: z.string(),
})

export const membershipSummarySchema = z.object({
  id: z.string().uuid(),
  first_name: z.string(),
  last_name: z.string().nullable(),
  branch_access_type: branchAccessTypeSchema,
  status: memberStatusSchema,
  is_owner: z.boolean(),
})

export const instituteWithMembershipSchema = instituteSchema.extend({
  membership: membershipSummarySchema.nullable(),
  workspace_state: instituteAccessStateSchema,
})

export const instituteMemberSchema = z.object({
  id: z.string().uuid(),
  institute_id: z.string().uuid(),
  auth_id: z.string().uuid().nullable(),
  first_name: z.string(),
  last_name: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  avatar_url: z.string().nullable(),
  date_of_birth: z.string().nullable(),
  gender: z.string().nullable(),
  address: z.string().nullable(),
  branch_access_type: branchAccessTypeSchema,
  notification_preferences: z.unknown(),
  status: memberStatusSchema,
  created_at: z.string(),
  updated_at: z.string(),
})

export const instituteBranchSchema = z.object({
  id: z.string().uuid(),
  institute_id: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  address: z.string().nullable(),
  city: z.string().nullable(),
  state: z.string().nullable(),
  postal_code: z.string().nullable(),
  is_default: z.boolean(),
  status: z.enum(["active", "inactive", "archived"]),
  created_at: z.string(),
  updated_at: z.string(),
})

export const instituteRoleSchema = z.object({
  id: z.string().uuid(),
  institute_id: z.string().uuid(),
  name: z.string(),
  description: z.string().nullable(),
  system_key: z.string().nullable(),
  status: z.enum(["active", "inactive", "archived"]),
  created_at: z.string(),
  updated_at: z.string(),
})

export const registerInstituteResultSchema = z.object({
  message: z.string().min(1),
})

export const trialActivationSummarySchema = z.object({
  activated: z.boolean(),
  claim_id: z.string().uuid(),
  subscription_id: z.string().uuid(),
  claimed_at: z.string(),
  trial_ends_at: z.string(),
})

export const activateInstituteResultSchema = loginResultSchema.extend({
  trial: trialActivationSummarySchema.nullable(),
  setup_required: z.boolean(),
  institutes: z.array(instituteWithMembershipSchema),
})

export const resendActivationResultSchema = z.object({
  sent: z.boolean(),
})

export const activationStatusSchema = z.enum([
  "pending_activation",
  "expired",
  "already_activated",
  "invalid",
])

export const activationStatusResultSchema = z.object({
  status: activationStatusSchema,
})

export const forgotPasswordResultSchema = z.object({
  sent: z.boolean(),
})

export const resetPasswordResultSchema = z.object({
  message: z.string().min(1),
})

export const passwordResetStatusSchema = z.enum([
  "pending_reset",
  "expired",
  "already_used",
  "invalid",
])

export const passwordResetStatusResultSchema = z.object({
  status: passwordResetStatusSchema,
})

// ---------------------------------------------------------------------------
// Member & invitation DTO schemas (docs/api/members.md)
// ---------------------------------------------------------------------------

export const INVITATION_TOKEN_PREFIX = "sc_inv_"

export function isInvitationToken(token: string | null | undefined): boolean {
  return Boolean(token && token.trim().startsWith(INVITATION_TOKEN_PREFIX))
}

export const roleStatusSchema = z.enum(["active", "inactive", "archived"])

export const invitationStatusSchema = z.enum([
  "pending",
  "accepted",
  "revoked",
  "expired",
])

export const instituteMemberRoleSummarySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  system_key: z.string().nullable(),
  status: roleStatusSchema,
})

export const instituteMemberInvitationSchema = z.object({
  id: z.string().uuid(),
  institute_id: z.string().uuid(),
  member_id: z.string().uuid(),
  email: z.string(),
  status: invitationStatusSchema,
  invited_by_member_id: z.string().uuid(),
  sent_at: z.string(),
  expires_at: z.string(),
  accepted_at: z.string().nullable(),
  accepted_auth_id: z.string().uuid().nullable(),
  revoked_at: z.string().nullable(),
  revoked_by_member_id: z.string().uuid().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
})

export const instituteMemberDetailSchema = instituteMemberSchema.extend({
  is_owner: z.boolean(),
  has_crm_access: z.boolean(),
  roles: z.array(instituteMemberRoleSummarySchema),
  assigned_branch_ids: z.array(z.string().uuid()),
  latest_invitation: instituteMemberInvitationSchema.nullable(),
})

export const invitationFlowSchema = z.enum([
  "create_account",
  "link_existing_account",
])

export const inspectInvitationResultSchema = z.object({
  invitation: z.object({
    id: z.string().uuid(),
    institute_id: z.string().uuid(),
    institute_name: z.string(),
    member_id: z.string().uuid(),
    member_first_name: z.string(),
    member_last_name: z.string().nullable(),
    email: z.string(),
    status: z.literal("pending"),
    expires_at: z.string(),
  }),
  account_exists: z.boolean(),
  flow: invitationFlowSchema,
})

export const acceptInvitationNewAccountResultSchema = tokenBundleSchema.extend({
  flow: z.literal("create_account"),
  account: authAccountSchema,
  institute: instituteSchema,
  member: instituteMemberDetailSchema,
  invitation: instituteMemberInvitationSchema,
})

export const acceptInvitationExistingAccountResultSchema = z.object({
  flow: z.literal("link_existing_account"),
  account: authAccountSchema,
  institute: instituteSchema,
  member: instituteMemberDetailSchema,
  invitation: instituteMemberInvitationSchema,
})

export const acceptInvitationResultSchema = z.discriminatedUnion("flow", [
  acceptInvitationNewAccountResultSchema,
  acceptInvitationExistingAccountResultSchema,
])
