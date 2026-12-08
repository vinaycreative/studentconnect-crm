import { z } from "zod"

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
  .max(
    PASSWORD_MAX_LENGTH,
    `Password must be ${PASSWORD_MAX_LENGTH} characters or fewer`
  )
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
// Form schemas
// ---------------------------------------------------------------------------

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, "Enter your email or mobile number")
    .max(320, "Keep your email or mobile number under 320 characters")
    .refine((value) => isEmailAddress(value) || isE164PhoneNumber(value), {
      message:
        "Enter a valid email address or phone number with country code (e.g. +919876543210)",
    }),
  password: z
    .string()
    .min(1, "Enter your password")
    .max(128, "Password must be 128 characters or fewer"),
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

export const registerInstituteSchema = z.object({
  first_name: z
    .string()
    .trim()
    .min(1, "Enter the owner's first name")
    .max(100, "Keep first name under 100 characters"),
  last_name: z
    .string()
    .trim()
    .min(1, "Enter the owner's last name")
    .max(100, "Keep last name under 100 characters"),
  email: z
    .string()
    .trim()
    .min(1, "Enter an email address")
    .max(320, "Keep email under 320 characters")
    .refine(isEmailAddress, { message: "Enter a valid email address" }),
  phone: z
    .string()
    .trim()
    .min(1, "Enter a mobile number")
    .refine(isE164PhoneNumber, {
      message:
        "Enter a valid mobile number with country code (e.g. +919876543210)",
    }),
  institute_name: z
    .string()
    .trim()
    .min(1, "Enter your institute's name")
    .max(160, "Keep institute name under 160 characters"),
  city: z
    .string()
    .trim()
    .min(1, "Enter your city")
    .max(120, "Keep city under 120 characters"),
  state: z
    .string()
    .trim()
    .min(1, "Enter your state")
    .max(120, "Keep state under 120 characters"),
})

export const resendActivationSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Enter your email address")
    .max(320, "Keep email under 320 characters")
    .refine(isEmailAddress, { message: "Enter a valid email address" }),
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
  subscription_status: z.enum([
    "unsubscribed",
    "active",
    "expired",
    "cancelled",
  ]),
  crm_dashboard_access: z.boolean(),
  business_operations_enabled: z.boolean(),
})

export const instituteStatusSchema = z.enum([
  "pending",
  "active",
  "suspended",
  "deactivated",
])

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
  account: authAccountSchema,
  institute: instituteSchema,
  owner_membership: instituteMemberSchema,
  default_branch: instituteBranchSchema,
  roles: z.array(instituteRoleSchema),
  workspace_state: instituteAccessStateSchema,
  activation_required: z.literal(true),
})

export const activateInstituteResultSchema = loginResultSchema.extend({
  setup_required: z.boolean(),
  institutes: z.array(instituteWithMembershipSchema),
})

export const resendActivationResultSchema = z.object({
  sent: z.boolean(),
})
