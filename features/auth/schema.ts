import { z } from "zod"

// ---------------------------------------------------------------------------
// Password rules
// PLACEHOLDER: mirror the backend's password validation rules here once the
// backend contract is shared. The backend stays the authority; these only
// give early inline feedback.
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
// Login identifier (email or mobile number)
// PLACEHOLDER: Indian 10-digit mobile numbers, optional +91 / 0 prefix.
// ---------------------------------------------------------------------------

const MOBILE_PATTERN = /^(?:\+?91|0)?[6-9]\d{9}$/

/** Removes spaces, dashes and brackets people type inside phone numbers. */
function stripPhoneFormatting(value: string): string {
  return value.replace(/[\s\-()]/g, "")
}

export function isMobileNumber(value: string): boolean {
  return MOBILE_PATTERN.test(stripPhoneFormatting(value.trim()))
}

export function isEmailAddress(value: string): boolean {
  return z.email().safeParse(value.trim()).success
}

/** Normalises a mobile number to its last 10 digits; emails are lowercased. */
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
    .refine((value) => isEmailAddress(value) || isMobileNumber(value), {
      message: "Enter a valid email address or 10-digit mobile number",
    }),
  password: z.string().min(1, "Enter your password"),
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

// PLACEHOLDER: registration fields until the backend contract is shared.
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
// API response schemas (external contract → validated at runtime)
// PLACEHOLDER shapes until the backend contract is confirmed.
// ---------------------------------------------------------------------------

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

export const loginResponseSchema = z.object({
  requiresInstituteSetup: z.boolean(),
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
