import { z } from "zod"

import {
  apiDataEnvelopeSchema,
  instituteBranchSchema,
  isE164PhoneNumber,
  isEmailAddress,
  normalizeEmail,
  normalizePhoneNumber,
} from "@/features/auth/schema"

export { instituteBranchSchema }

export const BRANCH_STATUSES = ["active", "inactive", "archived"] as const
export const branchStatusSchema = z.enum(BRANCH_STATUSES)

export const BRANCH_NAME_MAX_LENGTH = 160
export const BRANCH_EMAIL_MAX_LENGTH = 320
export const BRANCH_ADDRESS_MAX_LENGTH = 500
export const BRANCH_CITY_MAX_LENGTH = 120
export const BRANCH_STATE_MAX_LENGTH = 120
export const BRANCH_POSTAL_CODE_MAX_LENGTH = 20

export const BRANCH_DEFAULT_PAGE_LIMIT = 50
export const BRANCH_MAX_PAGE_LIMIT = 100

export const branchPaginationSchema = z.object({
  total: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
  offset: z.number().int().nonnegative(),
})

export const listBranchesParamsSchema = z.object({
  status: branchStatusSchema.optional(),
  include_archived: z.boolean().optional(),
  limit: z.number().int().min(1).max(BRANCH_MAX_PAGE_LIMIT).optional(),
  offset: z.number().int().min(0).optional(),
})

export const listBranchesResponseSchema = z.object({
  data: z.object({
    branches: z.array(instituteBranchSchema),
  }),
  pagination: branchPaginationSchema,
})

export const branchDetailResponseSchema = apiDataEnvelopeSchema(
  z.object({
    branch: instituteBranchSchema,
  })
)

const branchIdSchema = z.string().uuid()

const branchNameApiSchema = z
  .string()
  .trim()
  .min(1, "Enter a branch name")
  .max(
    BRANCH_NAME_MAX_LENGTH,
    `Keep branch name under ${BRANCH_NAME_MAX_LENGTH} characters`
  )

const branchEmailApiSchema = z
  .string()
  .trim()
  .min(1)
  .max(BRANCH_EMAIL_MAX_LENGTH)
  .refine(isEmailAddress, "Enter a valid email address")
  .transform(normalizeEmail)
  .nullable()

const branchPhoneApiSchema = z
  .string()
  .trim()
  .min(1)
  .refine(isE164PhoneNumber, "Enter a valid E.164 phone number")
  .transform(normalizePhoneNumber)
  .nullable()

const branchAddressApiSchema = z
  .string()
  .trim()
  .min(1)
  .max(BRANCH_ADDRESS_MAX_LENGTH)
  .nullable()

const branchCityApiSchema = z
  .string()
  .trim()
  .min(1)
  .max(BRANCH_CITY_MAX_LENGTH)
  .nullable()

const branchStateApiSchema = z
  .string()
  .trim()
  .min(1)
  .max(BRANCH_STATE_MAX_LENGTH)
  .nullable()

const branchPostalCodeApiSchema = z
  .string()
  .trim()
  .min(1)
  .max(BRANCH_POSTAL_CODE_MAX_LENGTH)
  .nullable()

export const createBranchPayloadSchema = z
  .object({
    name: branchNameApiSchema,
    email: branchEmailApiSchema.optional(),
    phone: branchPhoneApiSchema.optional(),
    address: branchAddressApiSchema.optional(),
    city: branchCityApiSchema.optional(),
    state: branchStateApiSchema.optional(),
    postal_code: branchPostalCodeApiSchema.optional(),
  })
  .strict()

export const updateBranchPayloadSchema = z
  .object({
    name: branchNameApiSchema.optional(),
    email: branchEmailApiSchema.optional(),
    phone: branchPhoneApiSchema.optional(),
    address: branchAddressApiSchema.optional(),
    city: branchCityApiSchema.optional(),
    state: branchStateApiSchema.optional(),
    postal_code: branchPostalCodeApiSchema.optional(),
  })
  .strict()
  .refine((payload) => Object.keys(payload).length > 0, {
    message: "At least one field must be updated",
  })

export const branchLifecycleReplacementPayloadSchema = z
  .object({
    replacement_branch_id: branchIdSchema.optional(),
  })
  .strict()

export const branchFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter a branch name")
    .max(
      BRANCH_NAME_MAX_LENGTH,
      `Keep branch name under ${BRANCH_NAME_MAX_LENGTH} characters`
    ),
  email: z
    .string()
    .trim()
    .max(
      BRANCH_EMAIL_MAX_LENGTH,
      `Keep email under ${BRANCH_EMAIL_MAX_LENGTH} characters`
    )
    .refine((value) => value === "" || isEmailAddress(value), {
      message: "Enter a valid email address",
    }),
  phone: z
    .string()
    .trim()
    .refine((value) => value === "" || isE164PhoneNumber(value), {
      message: "Enter an E.164 phone number (e.g. +919876543210)",
    }),
  address: z
    .string()
    .trim()
    .max(
      BRANCH_ADDRESS_MAX_LENGTH,
      `Keep address under ${BRANCH_ADDRESS_MAX_LENGTH} characters`
    ),
  city: z
    .string()
    .trim()
    .max(
      BRANCH_CITY_MAX_LENGTH,
      `Keep city under ${BRANCH_CITY_MAX_LENGTH} characters`
    ),
  state: z
    .string()
    .trim()
    .max(
      BRANCH_STATE_MAX_LENGTH,
      `Keep state under ${BRANCH_STATE_MAX_LENGTH} characters`
    ),
  postal_code: z
    .string()
    .trim()
    .max(
      BRANCH_POSTAL_CODE_MAX_LENGTH,
      `Keep postal code under ${BRANCH_POSTAL_CODE_MAX_LENGTH} characters`
    ),
})

export type BranchFormSchemaValues = z.infer<typeof branchFormSchema>

function normalizeOptionalText(value: string): string | null {
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

function normalizeOptionalEmail(value: string): string | null {
  const trimmed = value.trim()
  return trimmed.length > 0 ? normalizeEmail(trimmed) : null
}

function normalizeOptionalPhone(value: string): string | null {
  const trimmed = value.trim()
  return trimmed.length > 0 ? normalizePhoneNumber(trimmed) : null
}

export function toCreateBranchPayload(values: BranchFormSchemaValues) {
  const candidate: Record<string, string | null | undefined> = {
    name: values.name.trim(),
  }

  const email = normalizeOptionalEmail(values.email)
  if (email !== null) candidate.email = email

  const phone = normalizeOptionalPhone(values.phone)
  if (phone !== null) candidate.phone = phone

  const address = normalizeOptionalText(values.address)
  if (address !== null) candidate.address = address

  const city = normalizeOptionalText(values.city)
  if (city !== null) candidate.city = city

  const state = normalizeOptionalText(values.state)
  if (state !== null) candidate.state = state

  const postalCode = normalizeOptionalText(values.postal_code)
  if (postalCode !== null) candidate.postal_code = postalCode

  return createBranchPayloadSchema.parse(candidate)
}

export function toUpdateBranchPayload(
  values: BranchFormSchemaValues,
  initial: z.infer<typeof instituteBranchSchema>
) {
  const patch: Record<string, string | null> = {}

  const nextName = values.name.trim()
  if (nextName !== initial.name.trim()) {
    patch.name = nextName
  }

  const nextEmail = normalizeOptionalEmail(values.email)
  const prevEmail = initial.email ? normalizeEmail(initial.email) : null
  if (nextEmail !== prevEmail) {
    patch.email = nextEmail
  }

  const nextPhone = normalizeOptionalPhone(values.phone)
  const prevPhone = initial.phone ? normalizePhoneNumber(initial.phone) : null
  if (nextPhone !== prevPhone) {
    patch.phone = nextPhone
  }

  const nextAddress = normalizeOptionalText(values.address)
  const prevAddress = initial.address ? initial.address.trim() || null : null
  if (nextAddress !== prevAddress) {
    patch.address = nextAddress
  }

  const nextCity = normalizeOptionalText(values.city)
  const prevCity = initial.city ? initial.city.trim() || null : null
  if (nextCity !== prevCity) {
    patch.city = nextCity
  }

  const nextState = normalizeOptionalText(values.state)
  const prevState = initial.state ? initial.state.trim() || null : null
  if (nextState !== prevState) {
    patch.state = nextState
  }

  const nextPostalCode = normalizeOptionalText(values.postal_code)
  const prevPostalCode = initial.postal_code
    ? initial.postal_code.trim() || null
    : null
  if (nextPostalCode !== prevPostalCode) {
    patch.postal_code = nextPostalCode
  }

  if (Object.keys(patch).length === 0) {
    return null
  }

  return updateBranchPayloadSchema.parse(patch)
}
