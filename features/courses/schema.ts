import { z } from "zod"

import { apiDataEnvelopeSchema } from "@/features/auth/schema"

import type {
  AcademicCourse,
  CourseBranchInput,
  CreateCourseInput,
  CourseFormValues,
  UpdateCourseInput,
} from "./types"

export const COURSE_STATUSES = ["active", "inactive", "archived"] as const
export const COURSE_DURATION_UNITS = [
  "days",
  "weeks",
  "months",
  "years",
] as const
export const COURSE_BRANCH_AVAILABILITY_TYPES = ["all", "selected"] as const

export const academicCourseStatusSchema = z.enum(COURSE_STATUSES)
export const courseDurationUnitSchema = z.enum(COURSE_DURATION_UNITS)
export const courseBranchAvailabilityTypeSchema = z.enum(
  COURSE_BRANCH_AVAILABILITY_TYPES
)

export const COURSE_NAME_MAX_LENGTH = 160
export const COURSE_DESCRIPTION_MAX_LENGTH = 4000
export const COURSE_SEARCH_MAX_LENGTH = 120
export const COURSE_DEFAULT_PAGE_LIMIT = 50
export const COURSE_MAX_PAGE_LIMIT = 100

const DECIMAL_FEE_STRING_REGEX = /^\d+(?:\.\d{1,2})?$/

export function isValidFeeNumber(value: number): boolean {
  if (!Number.isFinite(value) || value < 0) {
    return false
  }
  return Math.abs(value * 100 - Math.round(value * 100)) < 1e-9
}

export function isValidFeeString(value: string): boolean {
  const trimmed = value.trim()
  if (trimmed.length === 0) {
    return false
  }
  return DECIMAL_FEE_STRING_REGEX.test(trimmed)
}

export const feeInputSchema = z.union([
  z
    .number()
    .refine(
      isValidFeeNumber,
      "Enter a valid non-negative amount with at most 2 decimal places"
    ),
  z
    .string()
    .trim()
    .min(1, "Enter a fee amount")
    .refine(
      isValidFeeString,
      "Enter a valid non-negative amount with at most 2 decimal places"
    ),
])

const courseNamePayloadSchema = z
  .string()
  .trim()
  .min(1, "Enter a course name")
  .max(
    COURSE_NAME_MAX_LENGTH,
    `Keep course name under ${COURSE_NAME_MAX_LENGTH} characters`
  )

const courseDescriptionPayloadSchema = z
  .string()
  .trim()
  .min(1, "Description cannot be blank; omit or pass null instead")
  .max(
    COURSE_DESCRIPTION_MAX_LENGTH,
    `Keep description under ${COURSE_DESCRIPTION_MAX_LENGTH} characters`
  )
  .nullable()

export const courseBranchPricingSchema = z.object({
  branch_id: z.string().uuid(),
  fee_override: z.string().nullable(),
  effective_fee: z.string(),
  is_fee_overridden: z.boolean(),
})

export const courseBranchAvailabilitySchema = courseBranchPricingSchema.extend({
  branch_code: z.string(),
  branch_name: z.string(),
  is_default: z.boolean(),
  branch_status: z.enum(["active", "inactive", "archived"]),
})

export const courseSubjectItemSchema = z.object({
  subject_id: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  status: z.enum(["active", "inactive", "archived"]),
  sort_order: z.number().int().nonnegative(),
})

export const academicCourseSchema = z.object({
  id: z.string().uuid(),
  institute_id: z.string().uuid(),
  code: z.string().min(1),
  name: z.string(),
  description: z.string().nullable(),
  duration_value: z.number().int().positive().nullable(),
  duration_unit: courseDurationUnitSchema.nullable(),
  base_fee: z.string(),
  branch_availability_type: courseBranchAvailabilityTypeSchema,
  status: academicCourseStatusSchema,
  created_at: z.string(),
  updated_at: z.string(),
  branch_pricing: courseBranchPricingSchema.optional(),
})

export const academicCourseDetailSchema = academicCourseSchema.extend({
  branches: z.array(courseBranchAvailabilitySchema),
  subjects: z.array(courseSubjectItemSchema),
})

export const coursePaginationSchema = z.object({
  total: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
  offset: z.number().int().nonnegative(),
})

export const coursesListResponseSchema = z.object({
  data: z.object({
    courses: z.array(academicCourseSchema),
  }),
  pagination: coursePaginationSchema,
})

export const courseDetailResponseSchema = apiDataEnvelopeSchema(
  z.object({
    course: academicCourseDetailSchema,
  })
)

export const courseBranchesResponseDataSchema = z.object({
  course_id: z.string().uuid(),
  branch_availability_type: courseBranchAvailabilityTypeSchema,
  base_fee: z.string(),
  branches: z.array(courseBranchAvailabilitySchema),
})

export const courseBranchesResponseSchema = apiDataEnvelopeSchema(
  courseBranchesResponseDataSchema
)

export const courseBranchPricingUpdateResponseSchema = apiDataEnvelopeSchema(
  z.object({
    branch: courseBranchAvailabilitySchema,
  })
)

export const courseSubjectsResponseDataSchema = z.object({
  course_id: z.string().uuid(),
  subjects: z.array(courseSubjectItemSchema),
})

export const courseSubjectsResponseSchema = apiDataEnvelopeSchema(
  courseSubjectsResponseDataSchema
)

export const assignCourseSubjectResponseSchema = apiDataEnvelopeSchema(
  courseSubjectsResponseDataSchema.extend({
    subject: courseSubjectItemSchema,
  })
)

export const removeCourseSubjectResponseSchema = apiDataEnvelopeSchema(
  courseSubjectsResponseDataSchema.extend({
    removed_subject_id: z.string().uuid(),
  })
)

export const listCoursesParamsSchema = z
  .object({
    search: z.string().trim().max(COURSE_SEARCH_MAX_LENGTH).optional(),
    status: academicCourseStatusSchema.optional(),
    include_archived: z.boolean().optional(),
    branch_availability_type: courseBranchAvailabilityTypeSchema.optional(),
    branch_id: z.string().uuid().optional(),
    subject_id: z.string().uuid().optional(),
    limit: z.number().int().min(1).max(COURSE_MAX_PAGE_LIMIT).optional(),
    offset: z.number().int().min(0).optional(),
  })
  .strict()

export const courseBranchInputSchema = z
  .object({
    branch_id: z.string().uuid(),
    fee_override: feeInputSchema.nullable().optional(),
  })
  .strict()

export const courseSubjectInputSchema = z
  .object({
    subject_id: z.string().uuid(),
    sort_order: z.number().int().nonnegative().optional(),
  })
  .strict()

function hasUniqueIds(ids: readonly string[]): boolean {
  return new Set(ids).size === ids.length
}

function validateBranchesArray(
  branches: readonly { branch_id: string }[] | undefined,
  mode: "all" | "selected" | undefined,
  ctx: z.RefinementCtx
) {
  if (branches && !hasUniqueIds(branches.map((b) => b.branch_id))) {
    ctx.addIssue({
      code: "custom",
      path: ["branches"],
      message: "Branch entries must contain unique branch IDs",
    })
  }
  if (mode === "selected" && (!branches || branches.length === 0)) {
    ctx.addIssue({
      code: "custom",
      path: ["branches"],
      message: "Select at least one branch when availability is set to selected",
    })
  }
}

export const createCoursePayloadSchema = z
  .object({
    name: courseNamePayloadSchema,
    description: courseDescriptionPayloadSchema.optional(),
    duration_value: z.number().int().positive().nullable().optional(),
    duration_unit: courseDurationUnitSchema.nullable().optional(),
    base_fee: feeInputSchema,
    branch_availability_type: courseBranchAvailabilityTypeSchema.optional(),
    branches: z.array(courseBranchInputSchema).optional(),
    subjects: z.array(courseSubjectInputSchema).optional(),
  })
  .strict()
  .superRefine((values, ctx) => {
    const hasDurationValue =
      values.duration_value !== undefined && values.duration_value !== null
    const hasDurationUnit =
      values.duration_unit !== undefined && values.duration_unit !== null
    if (hasDurationValue !== hasDurationUnit) {
      ctx.addIssue({
        code: "custom",
        path: ["duration_value"],
        message: "Duration value and unit must be supplied together or omitted",
      })
    }

    validateBranchesArray(
      values.branches,
      values.branch_availability_type,
      ctx
    )

    if (
      values.subjects &&
      !hasUniqueIds(values.subjects.map((s) => s.subject_id))
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["subjects"],
        message: "Subject entries must contain unique subject IDs",
      })
    }
  })

export const updateCoursePayloadSchema = z
  .object({
    name: courseNamePayloadSchema.optional(),
    description: courseDescriptionPayloadSchema.optional(),
    duration_value: z.number().int().positive().nullable().optional(),
    duration_unit: courseDurationUnitSchema.nullable().optional(),
    base_fee: feeInputSchema.optional(),
    branch_availability_type: courseBranchAvailabilityTypeSchema.optional(),
    branches: z.array(courseBranchInputSchema).optional(),
  })
  .strict()
  .superRefine((values, ctx) => {
    if (Object.keys(values).length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "At least one field must be updated",
      })
    }

    const hasValueKey = Object.prototype.hasOwnProperty.call(
      values,
      "duration_value"
    )
    const hasUnitKey = Object.prototype.hasOwnProperty.call(
      values,
      "duration_unit"
    )
    if (hasValueKey || hasUnitKey) {
      if (!hasValueKey || !hasUnitKey) {
        ctx.addIssue({
          code: "custom",
          path: ["duration_value"],
          message:
            "Supply both duration_value and duration_unit when updating duration",
        })
      } else {
        const valuePresent = values.duration_value !== null
        const unitPresent = values.duration_unit !== null
        if (valuePresent !== unitPresent) {
          ctx.addIssue({
            code: "custom",
            path: ["duration_value"],
            message:
              "Duration value and unit must both be valid values or both null",
          })
        }
      }
    }

    validateBranchesArray(
      values.branches,
      values.branch_availability_type,
      ctx
    )
  })

export const setCourseBranchesPayloadSchema = z
  .object({
    branch_availability_type: courseBranchAvailabilityTypeSchema,
    branches: z.array(courseBranchInputSchema).optional(),
  })
  .strict()
  .superRefine((values, ctx) => {
    validateBranchesArray(
      values.branches,
      values.branch_availability_type,
      ctx
    )
  })

export const setCourseBranchPricingPayloadSchema = z
  .object({
    fee_override: feeInputSchema.nullable(),
  })
  .strict()

export const assignCourseSubjectPayloadSchema = z
  .object({
    subject_id: z.string().uuid(),
    sort_order: z.number().int().nonnegative().optional(),
  })
  .strict()

export const reorderCourseSubjectsPayloadSchema = z
  .object({
    subjects: z
      .array(
        z
          .object({
            subject_id: z.string().uuid(),
            sort_order: z.number().int().nonnegative(),
          })
          .strict()
      )
      .min(1, "Provide at least one subject entry to reorder"),
  })
  .strict()
  .refine(
    (values) => hasUniqueIds(values.subjects.map((s) => s.subject_id)),
    {
      path: ["subjects"],
      message: "Reorder entries must contain unique subject IDs",
    }
  )

const courseFormBranchEntrySchema = z.object({
  branch_id: z.string().uuid(),
  included: z.boolean(),
  fee_override: z.string().trim(),
})

const courseFormSubjectEntrySchema = z.object({
  subject_id: z.string().uuid(),
  code: z.string(),
  name: z.string(),
})

export const courseFormSchema = z
  .object({
    name: courseNamePayloadSchema,
    description: z
      .string()
      .trim()
      .max(
        COURSE_DESCRIPTION_MAX_LENGTH,
        `Keep description under ${COURSE_DESCRIPTION_MAX_LENGTH} characters`
      ),
    duration_value: z.string().trim(),
    duration_unit: z.union([courseDurationUnitSchema, z.literal("")]),
    base_fee: z
      .string()
      .trim()
      .min(1, "Enter a base fee")
      .refine(
        isValidFeeString,
        "Enter a non-negative amount with at most 2 decimal places"
      ),
    branch_availability_type: courseBranchAvailabilityTypeSchema,
    branches: z.array(courseFormBranchEntrySchema),
    subjects: z.array(courseFormSubjectEntrySchema),
  })
  .superRefine((values, ctx) => {
    const hasDurationVal = values.duration_value.length > 0
    const hasDurationUnit = values.duration_unit !== ""

    if (hasDurationVal !== hasDurationUnit) {
      ctx.addIssue({
        code: "custom",
        path: [hasDurationVal ? "duration_unit" : "duration_value"],
        message: "Provide both duration value and unit, or leave both blank",
      })
    } else if (hasDurationVal) {
      if (!/^[1-9]\d*$/.test(values.duration_value)) {
        ctx.addIssue({
          code: "custom",
          path: ["duration_value"],
          message: "Duration must be a positive whole number",
        })
      }
    }

    if (values.branch_availability_type === "selected") {
      const selectedCount = values.branches.filter((b) => b.included).length
      if (selectedCount === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["branches"],
          message:
            "Select at least one active branch when course availability is set to selected branches",
        })
      }
    }

    values.branches.forEach((branch, index) => {
      if (
        (values.branch_availability_type === "all" || branch.included) &&
        branch.fee_override.length > 0 &&
        !isValidFeeString(branch.fee_override)
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["branches", index, "fee_override"],
          message:
            "Enter a valid non-negative override (at most 2 decimal places) or leave blank to inherit",
        })
      }
    })
  })

export function parseFeeInputValue(raw: string): number | string | null {
  const trimmed = raw.trim()
  if (trimmed.length === 0) {
    return null
  }
  if (!isValidFeeString(trimmed)) {
    throw new Error("Invalid fee format")
  }
  const numeric = Number(trimmed)
  if (numeric === 0) {
    return 0
  }
  return trimmed
}

export function normalizeFeeStringForComparison(
  value: string | number | null | undefined
): string | null {
  if (value === null || value === undefined) {
    return null
  }
  const trimmed = typeof value === "number" ? String(value) : value.trim()
  if (trimmed.length === 0) {
    return null
  }
  const num = Number(trimmed)
  if (!Number.isFinite(num)) {
    return trimmed
  }
  return num.toFixed(2)
}

function buildBranchPayloadEntries(
  values: CourseFormValues
): CourseBranchInput[] {
  if (values.branch_availability_type === "selected") {
    return values.branches
      .filter((branch) => branch.included)
      .map((branch) => ({
        branch_id: branch.branch_id,
        fee_override: parseFeeInputValue(branch.fee_override),
      }))
  }

  return values.branches
    .filter((branch) => branch.fee_override.trim().length > 0)
    .map((branch) => ({
      branch_id: branch.branch_id,
      fee_override: parseFeeInputValue(branch.fee_override),
    }))
}

export function toCreateCoursePayload(
  values: CourseFormValues
): CreateCourseInput {
  const trimmedDescription = values.description.trim()
  const hasDuration =
    values.duration_value.trim().length > 0 && values.duration_unit !== ""
  const branches = buildBranchPayloadEntries(values)

  return createCoursePayloadSchema.parse({
    name: values.name.trim(),
    ...(trimmedDescription.length > 0
      ? { description: trimmedDescription }
      : {}),
    ...(hasDuration
      ? {
          duration_value: Number(values.duration_value.trim()),
          duration_unit: values.duration_unit,
        }
      : {}),
    base_fee: parseFeeInputValue(values.base_fee) ?? 0,
    branch_availability_type: values.branch_availability_type,
    ...(branches.length > 0 ? { branches } : {}),
    ...(values.subjects.length > 0
      ? {
          subjects: values.subjects.map((subject, index) => ({
            subject_id: subject.subject_id,
            sort_order: index,
          })),
        }
      : {}),
  })
}

export type UpdateCoursePatchResult =
  | { kind: "no_changes" }
  | { kind: "valid"; payload: UpdateCourseInput }

function areBranchConfigsEqual(
  nextBranches: CourseBranchInput[],
  initialBranches: AcademicCourse & {
    branches: ReadonlyArray<{
      branch_id: string
      fee_override: string | null
    }>
  }
): boolean {
  const initialMap = new Map<string, string | null>()
  for (const branch of initialBranches.branches) {
    initialMap.set(
      branch.branch_id,
      normalizeFeeStringForComparison(branch.fee_override)
    )
  }

  if (initialBranches.branch_availability_type === "selected") {
    if (nextBranches.length !== initialBranches.branches.length) {
      return false
    }
    return nextBranches.every((next) => {
      if (!initialMap.has(next.branch_id)) {
        return false
      }
      return (
        normalizeFeeStringForComparison(next.fee_override) ===
        initialMap.get(next.branch_id)
      )
    })
  }

  const nextMap = new Map<string, string | null>()
  for (const branch of nextBranches) {
    const normalized = normalizeFeeStringForComparison(branch.fee_override)
    if (normalized !== null) {
      nextMap.set(branch.branch_id, normalized)
    }
  }

  const initialOverrideMap = new Map<string, string>()
  for (const [branchId, override] of initialMap.entries()) {
    if (override !== null) {
      initialOverrideMap.set(branchId, override)
    }
  }

  if (nextMap.size !== initialOverrideMap.size) {
    return false
  }
  for (const [branchId, override] of nextMap.entries()) {
    if (initialOverrideMap.get(branchId) !== override) {
      return false
    }
  }
  return true
}

export function buildUpdateCoursePatch(
  values: CourseFormValues,
  initial: AcademicCourse & {
    branches: ReadonlyArray<{
      branch_id: string
      fee_override: string | null
    }>
  }
): UpdateCoursePatchResult {
  const patch: UpdateCourseInput = {}

  const nextName = values.name.trim()
  if (nextName !== initial.name.trim()) {
    patch.name = nextName
  }

  const nextDescription = values.description.trim()
  const initialDescription = initial.description?.trim() ?? ""
  if (nextDescription !== initialDescription) {
    patch.description = nextDescription.length > 0 ? nextDescription : null
  }

  const nextDurationValue =
    values.duration_value.trim().length > 0
      ? Number(values.duration_value.trim())
      : null
  const nextDurationUnit =
    values.duration_unit !== "" ? values.duration_unit : null

  if (
    nextDurationValue !== initial.duration_value ||
    nextDurationUnit !== initial.duration_unit
  ) {
    patch.duration_value = nextDurationValue
    patch.duration_unit = nextDurationUnit
  }

  const nextBaseFee = parseFeeInputValue(values.base_fee)
  if (
    normalizeFeeStringForComparison(nextBaseFee) !==
    normalizeFeeStringForComparison(initial.base_fee)
  ) {
    patch.base_fee = nextBaseFee ?? 0
  }

  const nextBranches = buildBranchPayloadEntries(values)
  const availabilityModeChanged =
    values.branch_availability_type !== initial.branch_availability_type
  const branchOverridesChanged = !areBranchConfigsEqual(nextBranches, initial)

  if (availabilityModeChanged || branchOverridesChanged) {
    patch.branch_availability_type = values.branch_availability_type
    patch.branches = nextBranches
  }

  if (Object.keys(patch).length === 0) {
    return { kind: "no_changes" }
  }

  return {
    kind: "valid",
    payload: updateCoursePayloadSchema.parse(patch),
  }
}
