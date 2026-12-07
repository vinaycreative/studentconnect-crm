import { z } from "zod"

// ---------------------------------------------------------------------------
// Password rules
// PLACEHOLDER: mirror the backend's password validation rules here once the
// account activation feature is integrated.
// ---------------------------------------------------------------------------

export const PASSWORD_MIN_LENGTH = 8

export const passwordRules = [
  {
    id: "length",
    label: `At least ${PASSWORD_MIN_LENGTH} characters`,
    test: (value: string) => value.length >= PASSWORD_MIN_LENGTH,
  },
  {
    id: "uppercase",
    label: "One uppercase letter",
    test: (value: string) => /[A-Z]/.test(value),
  },
  {
    id: "lowercase",
    label: "One lowercase letter",
    test: (value: string) => /[a-z]/.test(value),
  },
  {
    id: "number",
    label: "One number",
    test: (value: string) => /\d/.test(value),
  },
  {
    id: "symbol",
    label: "One special character",
    test: (value: string) => /[^A-Za-z0-9]/.test(value),
  },
] as const

const passwordSchema = z
  .string()
  .min(1, "Enter a new password")
  .refine((value) => passwordRules.every((rule) => rule.test(value)), {
    message: "Password does not meet all the requirements",
  })

// ---------------------------------------------------------------------------
// Login identifier (email or E.164 phone number) — docs/api/authentication.md
// ---------------------------------------------------------------------------

const E164_PHONE_PATTERN = /^\+[1-9]\d{6,14}$/
const MOBILE_PATTERN = /^(?:\+?91|0)?[6-9]\d{9}$/

/** Removes spaces, dashes and brackets people type inside phone numbers. */
function stripPhoneFormatting(value: string): string {
  return value.replace(/[\s\-()]/g, "")
}

export function isE164PhoneNumber(value: string): boolean {
  return E164_PHONE_PATTERN.test(stripPhoneFormatting(value.trim()))
}

export function isMobileNumber(value: string): boolean {
  return MOBILE_PATTERN.test(stripPhoneFormatting(value.trim()))
}

export function isEmailAddress(value: string): boolean {
  return z.email().safeParse(value.trim()).success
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

/** Normalises a mobile number to its last 10 digits; emails are lowercased (placeholder registration). */
export function normalizeIdentifier(value: string): string {
  const trimmed = value.trim()
  if (isMobileNumber(trimmed)) {
    return stripPhoneFormatting(trimmed).slice(-10)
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

// PLACEHOLDER: registration fields until the registration feature is integrated.
export const instituteTypes = [
  { value: "coaching", label: "Coaching" },
  { value: "tuition", label: "Tuition" },
  { value: "training", label: "Training" },
] as const

export const registerInstituteSchema = z.object({
  instituteName: z
    .string()
    .trim()
    .min(2, "Enter your institute's name")
    .max(120, "Keep the name under 120 characters"),
  instituteType: z.enum(["coaching", "tuition", "training"], {
    error: "Choose the type of institute",
  }),
  ownerName: z
    .string()
    .trim()
    .min(2, "Enter the owner's full name")
    .max(80, "Keep the name under 80 characters"),
  email: z
    .string()
    .trim()
    .min(1, "Enter an email address")
    .refine(isEmailAddress, { message: "Enter a valid email address" }),
  mobile: z
    .string()
    .trim()
    .min(1, "Enter a mobile number")
    .refine(isMobileNumber, { message: "Enter a valid 10-digit mobile number" }),
  city: z
    .string()
    .trim()
    .min(2, "Enter your city")
    .max(60, "Keep the city under 60 characters"),
})

// ---------------------------------------------------------------------------
// API response schemas (docs/api/authentication.md)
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

// PLACEHOLDER shapes for untouched activation & registration features.
export const activationStatusSchema = z.enum([
  "valid",
  "expired",
  "invalid",
  "activated",
])

export const activationInfoSchema = z.object({
  status: activationStatusSchema,
  email: z.string().nullable(),
})

export const activateAccountResponseSchema = z.object({
  email: z.string().nullable(),
})

export const resendActivationResponseSchema = z.object({
  email: z.string().nullable(),
})

export const registerInstituteResponseSchema = z.object({
  email: z.string(),
})
