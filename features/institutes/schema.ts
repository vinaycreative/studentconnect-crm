import { z } from "zod"

import {
  apiDataEnvelopeSchema,
  authAccountSchema,
  branchAccessTypeSchema,
  instituteAccessStateSchema,
  instituteBranchSchema,
  instituteMemberSchema,
  instituteRoleSchema,
  instituteSchema,
  instituteWithMembershipSchema,
} from "@/features/auth/schema"

export const institutePaginationSchema = z.object({
  total: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
  offset: z.number().int().nonnegative(),
})

export const listInstitutesResultSchema = z.object({
  data: z.object({
    institutes: z.array(instituteWithMembershipSchema),
  }),
  pagination: institutePaginationSchema,
})

export const switchInstituteMembershipSchema = z.object({
  id: z.string().uuid(),
  branch_access_type: branchAccessTypeSchema,
  is_owner: z.boolean(),
})

export const switchInstituteResultSchema = z.object({
  access_token: z.string().min(1),
  token_type: z.literal("Bearer"),
  expires_in: z.number().positive(),
  institute_id: z.string().uuid(),
  membership: switchInstituteMembershipSchema,
})

export const switchInstituteDataEnvelopeSchema = apiDataEnvelopeSchema(
  switchInstituteResultSchema
)

export const instituteUuidSchema = z.string().uuid()

export const institutePermissionSchema = z.object({
  id: z.string().uuid(),
  key: z.string(),
  module: z.string(),
  description: z.string().nullable(),
})

export const instituteRoleWithPermissionsSchema = instituteRoleSchema.extend({
  permissions: z.array(institutePermissionSchema),
})

export const branchSummarySchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  is_default: z.boolean(),
  status: z.enum(["active", "inactive", "archived"]),
})

export const selfAuthorizationResultSchema = z.object({
  institute_id: z.string().uuid(),
  member_id: z.string().uuid(),
  is_owner: z.boolean(),
  roles: z.array(instituteRoleWithPermissionsSchema),
  effective_permissions: z.array(z.string()),
  permissions: z.array(institutePermissionSchema),
  branch_access: z.object({
    branch_access_type: branchAccessTypeSchema,
    is_all_branches: z.boolean(),
    branch_ids: z.array(z.string().uuid()),
    branches: z.array(branchSummarySchema),
  }),
})

export const selfAuthorizationDataEnvelopeSchema = apiDataEnvelopeSchema(
  selfAuthorizationResultSchema
)

// ---------------------------------------------------------------------------
// Additional Institute Creation & Onboarding Status (docs/api/additional-institutes.md)
// ---------------------------------------------------------------------------

export const ADDITIONAL_INSTITUTE_NAME_MAX = 160
export const ADDITIONAL_INSTITUTE_SLUG_MIN = 2
export const ADDITIONAL_INSTITUTE_SLUG_MAX = 80
export const ADDITIONAL_INSTITUTE_LEGAL_NAME_MAX = 200
export const ADDITIONAL_INSTITUTE_DESCRIPTION_MAX = 1000
export const ADDITIONAL_INSTITUTE_EMAIL_MAX = 320
export const ADDITIONAL_INSTITUTE_GSTIN_MAX = 20
export const ADDITIONAL_INSTITUTE_ADDRESS_MAX = 500
export const ADDITIONAL_INSTITUTE_PLACE_MAX = 120
export const ADDITIONAL_INSTITUTE_POSTAL_CODE_MAX = 20
export const ADDITIONAL_INSTITUTE_TIMEZONE_MAX = 80
export const ADDITIONAL_INSTITUTE_OWNER_NAME_MAX = 100
export const ADDITIONAL_INSTITUTE_BRANCH_NAME_MAX = 160
export const ADDITIONAL_INSTITUTE_BRANCH_CODE_MAX = 32

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const E164_PHONE_PATTERN = /^\+[1-9]\d{6,14}$/
const COUNTRY_CODE_PATTERN = /^[A-Z]{2}$/
const CURRENCY_CODE_PATTERN = /^[A-Z]{3}$/
const BRANCH_CODE_PATTERN = /^[A-Z0-9_-]{1,32}$/

export function normalizeOptionalSlug(value: string): string {
  return value.trim().toLowerCase()
}

export function normalizeOptionalEmail(value: string): string {
  return value.trim().toLowerCase()
}

export function normalizeOptionalPhone(value: string): string {
  return value.trim().replace(/[\s\-()]/g, "")
}

export function isValidIanaTimezone(value: string): boolean {
  const trimmed = value.trim()
  if (!trimmed || trimmed.length > ADDITIONAL_INSTITUTE_TIMEZONE_MAX) {
    return false
  }
  try {
    Intl.DateTimeFormat(undefined, { timeZone: trimmed })
    return true
  } catch {
    return false
  }
}

export function isValidCurrencyCode(value: string): boolean {
  const normalized = value.trim().toUpperCase()
  if (!CURRENCY_CODE_PATTERN.test(normalized)) {
    return false
  }
  try {
    new Intl.NumberFormat("en", {
      style: "currency",
      currency: normalized,
    })
    return true
  } catch {
    return false
  }
}

export const onboardingStatusResultSchema = z.object({
  account: authAccountSchema,
  setup_required: z.boolean(),
  onboarding_completed: z.boolean(),
  pending_institute: instituteWithMembershipSchema.nullable(),
  can_create_additional_institute: z.boolean(),
  workspace_count: z.number().int().nonnegative(),
  workspaces: z.array(instituteWithMembershipSchema),
})

export const onboardingStatusDataEnvelopeSchema = apiDataEnvelopeSchema(
  onboardingStatusResultSchema
)

export const additionalInstituteResultSchema = z.object({
  institute: instituteSchema,
  owner_membership: instituteMemberSchema,
  default_branch: instituteBranchSchema,
  roles: z.array(instituteRoleSchema),
  workspace_state: instituteAccessStateSchema,
})

export const createAdditionalInstituteDataEnvelopeSchema = apiDataEnvelopeSchema(
  additionalInstituteResultSchema
)

export const createAdditionalInstituteInputSchema = z.object({
  name: z.string().trim().min(1).max(ADDITIONAL_INSTITUTE_NAME_MAX),
  slug: z
    .string()
    .trim()
    .transform((value) => value.toLowerCase())
    .pipe(
      z
        .string()
        .min(ADDITIONAL_INSTITUTE_SLUG_MIN)
        .max(ADDITIONAL_INSTITUTE_SLUG_MAX)
        .regex(SLUG_PATTERN)
    )
    .optional(),
  legal_name: z
    .string()
    .trim()
    .min(1)
    .max(ADDITIONAL_INSTITUTE_LEGAL_NAME_MAX)
    .optional(),
  description: z
    .string()
    .trim()
    .min(1)
    .max(ADDITIONAL_INSTITUTE_DESCRIPTION_MAX)
    .optional(),
  email: z
    .string()
    .trim()
    .transform((value) => value.toLowerCase())
    .pipe(z.string().email().max(ADDITIONAL_INSTITUTE_EMAIL_MAX))
    .optional(),
  phone: z
    .string()
    .transform(normalizeOptionalPhone)
    .pipe(z.string().regex(E164_PHONE_PATTERN))
    .optional(),
  gstin: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .pipe(z.string().min(1).max(ADDITIONAL_INSTITUTE_GSTIN_MAX))
    .optional(),
  address: z
    .string()
    .trim()
    .min(1)
    .max(ADDITIONAL_INSTITUTE_ADDRESS_MAX)
    .optional(),
  city: z
    .string()
    .trim()
    .min(1)
    .max(ADDITIONAL_INSTITUTE_PLACE_MAX)
    .optional(),
  state: z
    .string()
    .trim()
    .min(1)
    .max(ADDITIONAL_INSTITUTE_PLACE_MAX)
    .optional(),
  postal_code: z
    .string()
    .trim()
    .min(1)
    .max(ADDITIONAL_INSTITUTE_POSTAL_CODE_MAX)
    .optional(),
  country_code: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .pipe(z.string().regex(COUNTRY_CODE_PATTERN))
    .optional(),
  timezone: z
    .string()
    .trim()
    .min(1)
    .max(ADDITIONAL_INSTITUTE_TIMEZONE_MAX)
    .refine(isValidIanaTimezone, "Invalid IANA timezone")
    .optional(),
  currency: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .pipe(
      z
        .string()
        .regex(CURRENCY_CODE_PATTERN)
        .refine(isValidCurrencyCode, "Unsupported currency code")
    )
    .optional(),
  owner: z
    .object({
      first_name: z
        .string()
        .trim()
        .min(1)
        .max(ADDITIONAL_INSTITUTE_OWNER_NAME_MAX)
        .optional(),
      last_name: z
        .string()
        .trim()
        .min(1)
        .max(ADDITIONAL_INSTITUTE_OWNER_NAME_MAX)
        .optional(),
    })
    .optional(),
  default_branch: z
    .object({
      name: z
        .string()
        .trim()
        .min(1)
        .max(ADDITIONAL_INSTITUTE_BRANCH_NAME_MAX)
        .optional(),
      code: z
        .string()
        .trim()
        .transform((value) => value.toUpperCase())
        .pipe(z.string().regex(BRANCH_CODE_PATTERN))
        .optional(),
    })
    .optional(),
})

function optionalTrimmedField(
  max: number,
  label: string
) {
  return z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer`)
}

export const createAdditionalInstituteFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter an institute name")
    .max(
      ADDITIONAL_INSTITUTE_NAME_MAX,
      `Institute name must be ${ADDITIONAL_INSTITUTE_NAME_MAX} characters or fewer`
    ),
  slug: z
    .string()
    .trim()
    .refine(
      (value) =>
        value.length === 0 ||
        (value.length >= ADDITIONAL_INSTITUTE_SLUG_MIN &&
          value.length <= ADDITIONAL_INSTITUTE_SLUG_MAX &&
          SLUG_PATTERN.test(value.toLowerCase())),
      "Slug must be 2–80 characters using lowercase letters, numbers, and single hyphens"
    ),
  legal_name: optionalTrimmedField(
    ADDITIONAL_INSTITUTE_LEGAL_NAME_MAX,
    "Legal name"
  ),
  description: optionalTrimmedField(
    ADDITIONAL_INSTITUTE_DESCRIPTION_MAX,
    "Description"
  ),
  email: z
    .string()
    .trim()
    .max(
      ADDITIONAL_INSTITUTE_EMAIL_MAX,
      `Email must be ${ADDITIONAL_INSTITUTE_EMAIL_MAX} characters or fewer`
    )
    .refine(
      (value) => value.length === 0 || z.email().safeParse(value).success,
      "Enter a valid email address"
    ),
  phone: z
    .string()
    .refine(
      (value) =>
        value.trim().length === 0 ||
        E164_PHONE_PATTERN.test(normalizeOptionalPhone(value)),
      "Enter a valid E.164 phone number (e.g. +919876543210)"
    ),
  gstin: optionalTrimmedField(ADDITIONAL_INSTITUTE_GSTIN_MAX, "GSTIN"),
  address: optionalTrimmedField(ADDITIONAL_INSTITUTE_ADDRESS_MAX, "Address"),
  city: optionalTrimmedField(ADDITIONAL_INSTITUTE_PLACE_MAX, "City"),
  state: optionalTrimmedField(ADDITIONAL_INSTITUTE_PLACE_MAX, "State"),
  postal_code: optionalTrimmedField(
    ADDITIONAL_INSTITUTE_POSTAL_CODE_MAX,
    "Postal code"
  ),
  country_code: z
    .string()
    .trim()
    .refine(
      (value) =>
        value.length === 0 || COUNTRY_CODE_PATTERN.test(value.toUpperCase()),
      "Country code must be 2 letters (e.g. IN)"
    ),
  timezone: z
    .string()
    .trim()
    .max(
      ADDITIONAL_INSTITUTE_TIMEZONE_MAX,
      `Timezone must be ${ADDITIONAL_INSTITUTE_TIMEZONE_MAX} characters or fewer`
    )
    .refine(
      (value) => value.length === 0 || isValidIanaTimezone(value),
      "Enter a valid IANA timezone (e.g. Asia/Kolkata)"
    ),
  currency: z
    .string()
    .trim()
    .refine(
      (value) => value.length === 0 || isValidCurrencyCode(value),
      "Enter a valid 3-letter currency code (e.g. INR)"
    ),
  owner_first_name: optionalTrimmedField(
    ADDITIONAL_INSTITUTE_OWNER_NAME_MAX,
    "Owner first name"
  ),
  owner_last_name: optionalTrimmedField(
    ADDITIONAL_INSTITUTE_OWNER_NAME_MAX,
    "Owner last name"
  ),
  default_branch_name: optionalTrimmedField(
    ADDITIONAL_INSTITUTE_BRANCH_NAME_MAX,
    "Default branch name"
  ),
  default_branch_code: z
    .string()
    .trim()
    .refine(
      (value) =>
        value.length === 0 || BRANCH_CODE_PATTERN.test(value.toUpperCase()),
      "Branch code must be 1–32 characters (A–Z, 0–9, _ or -)"
    ),
})

export function toCreateAdditionalInstitutePayload(
  values: z.infer<typeof createAdditionalInstituteFormSchema>
): z.input<typeof createAdditionalInstituteInputSchema> {
  const payload: Record<string, unknown> = {
    name: values.name.trim(),
  }

  const optionalStrings: Array<[string, string, ((v: string) => string)?]> = [
    ["slug", values.slug, normalizeOptionalSlug],
    ["legal_name", values.legal_name],
    ["description", values.description],
    ["email", values.email, normalizeOptionalEmail],
    ["phone", values.phone, normalizeOptionalPhone],
    ["gstin", values.gstin, (v) => v.trim().toUpperCase()],
    ["address", values.address],
    ["city", values.city],
    ["state", values.state],
    ["postal_code", values.postal_code],
    ["country_code", values.country_code, (v) => v.trim().toUpperCase()],
    ["timezone", values.timezone],
    ["currency", values.currency, (v) => v.trim().toUpperCase()],
  ]

  for (const [key, raw, transform] of optionalStrings) {
    const normalized = transform ? transform(raw) : raw.trim()
    if (normalized.length > 0) {
      payload[key] = normalized
    }
  }

  const ownerFirstName = values.owner_first_name.trim()
  const ownerLastName = values.owner_last_name.trim()
  if (ownerFirstName || ownerLastName) {
    payload.owner = {
      ...(ownerFirstName ? { first_name: ownerFirstName } : {}),
      ...(ownerLastName ? { last_name: ownerLastName } : {}),
    }
  }

  const branchName = values.default_branch_name.trim()
  const branchCode = values.default_branch_code.trim().toUpperCase()
  if (branchName || branchCode) {
    payload.default_branch = {
      ...(branchName ? { name: branchName } : {}),
      ...(branchCode ? { code: branchCode } : {}),
    }
  }

  return createAdditionalInstituteInputSchema.parse(payload)
}
