import { z } from "zod"

import {
  apiDataEnvelopeSchema,
  branchAccessTypeSchema,
  instituteMemberRoleSummarySchema,
  memberStatusSchema,
  roleStatusSchema,
} from "@/features/auth/schema"
import {
  createMemberPayloadSchema,
  memberFormSchema,
  toCreateMemberPayload,
} from "@/features/members/schema"

import type {
  CreateEmployeeInput,
  EmployeeEmploymentFormValues,
  EmployeeExistingMemberFormValues,
  EmployeeNewMemberFormValues,
  InstituteEmployeeDetail,
  TerminateEmployeeInput,
  UpdateEmployeeInput,
} from "./types"

export const EMPLOYEE_DEFAULT_PAGE_LIMIT = 20
export const EMPLOYEE_MAX_PAGE_LIMIT = 100
export const EMPLOYEE_SEARCH_MAX_LENGTH = 120
export const EMPLOYEE_DESIGNATION_MAX_LENGTH = 120

const DATE_ISO_PATTERN = /^\d{4}-\d{2}-\d{2}$/

/**
 * Validates a real calendar date in `YYYY-MM-DD` format (allows future employment dates).
 */
export function isValidCalendarDate(value: string): boolean {
  const trimmed = value.trim()
  if (!DATE_ISO_PATTERN.test(trimmed)) {
    return false
  }
  const [yearStr, monthStr, dayStr] = trimmed.split("-")
  const year = Number(yearStr)
  const month = Number(monthStr)
  const day = Number(dayStr)
  const utc = new Date(Date.UTC(year, month - 1, day))
  return (
    utc.getUTCFullYear() === year &&
    utc.getUTCMonth() === month - 1 &&
    utc.getUTCDate() === day
  )
}

export const employmentTypeSchema = z.enum([
  "full_time",
  "part_time",
  "contract",
  "temporary",
])

export const employeeStatusSchema = z.enum([
  "active",
  "inactive",
  "terminated",
  "archived",
])

export const professorStatusSchema = z.enum(["active", "inactive", "archived"])

export const staffMemberSummarySchema = z.object({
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
  status: memberStatusSchema,
  is_owner: z.boolean(),
  has_crm_access: z.boolean(),
  roles: z.array(instituteMemberRoleSummarySchema),
  assigned_branch_ids: z.array(z.string().uuid()),
})

export const linkedProfessorSummarySchema = z.object({
  id: z.string().uuid(),
  professor_code: z.string(),
  qualifications: z.string().nullable(),
  teaching_experience_months: z.number().int().nonnegative().nullable(),
  status: professorStatusSchema,
})

export const instituteEmployeeDetailSchema = z.object({
  id: z.string().uuid(),
  institute_id: z.string().uuid(),
  member_id: z.string().uuid(),
  employee_code: z.string(),
  designation: z.string(),
  employment_type: employmentTypeSchema,
  joining_date: z.string().nullable(),
  leaving_date: z.string().nullable(),
  status: employeeStatusSchema,
  created_at: z.string(),
  updated_at: z.string(),
  member: staffMemberSummarySchema,
  professor_profile: linkedProfessorSummarySchema.nullable(),
})

export const employeePaginationSchema = z.object({
  total: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
  offset: z.number().int().nonnegative(),
})

export const employeesListResponseSchema = z.object({
  data: z.object({
    employees: z.array(instituteEmployeeDetailSchema),
  }),
  pagination: employeePaginationSchema,
})

export const employeeDetailResponseSchema = apiDataEnvelopeSchema(
  z.object({
    employee: instituteEmployeeDetailSchema,
  }),
)

const calendarDateStringSchema = z
  .string()
  .trim()
  .refine(isValidCalendarDate, "Enter a valid YYYY-MM-DD calendar date")

export const listEmployeesParamsSchema = z
  .object({
    search: z
      .string()
      .trim()
      .max(EMPLOYEE_SEARCH_MAX_LENGTH)
      .optional(),
    status: employeeStatusSchema.optional(),
    include_archived: z.boolean().optional(),
    employment_type: employmentTypeSchema.optional(),
    member_id: z.string().uuid().optional(),
    branch_id: z.string().uuid().optional(),
    is_professor: z.boolean().optional(),
    joining_date_from: calendarDateStringSchema.optional(),
    joining_date_to: calendarDateStringSchema.optional(),
    limit: z.number().int().min(1).max(EMPLOYEE_MAX_PAGE_LIMIT).optional(),
    offset: z.number().int().min(0).optional(),
  })
  .strict()
  .superRefine((values, ctx) => {
    if (
      values.joining_date_from &&
      values.joining_date_to &&
      values.joining_date_to < values.joining_date_from
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["joining_date_to"],
        message: "End date cannot be earlier than start date",
      })
    }
  })

const designationPayloadSchema = z
  .string()
  .trim()
  .min(1, "Enter a designation")
  .max(
    EMPLOYEE_DESIGNATION_MAX_LENGTH,
    `Keep designation under ${EMPLOYEE_DESIGNATION_MAX_LENGTH} characters`,
  )

function validateEmploymentDatesOrder(
  joiningDate: string | null | undefined,
  leavingDate: string | null | undefined,
  ctx: z.RefinementCtx,
) {
  if (joiningDate && leavingDate && leavingDate < joiningDate) {
    ctx.addIssue({
      code: "custom",
      path: ["leaving_date"],
      message: "Leaving date cannot precede joining date",
    })
  }
}

export const createEmployeeWithExistingMemberPayloadSchema = z
  .object({
    member_id: z.string().uuid(),
    designation: designationPayloadSchema,
    employment_type: employmentTypeSchema,
    joining_date: calendarDateStringSchema.nullable().optional(),
    leaving_date: calendarDateStringSchema.nullable().optional(),
  })
  .strict()
  .superRefine((values, ctx) =>
    validateEmploymentDatesOrder(values.joining_date, values.leaving_date, ctx),
  )

export const createEmployeeWithNewMemberPayloadSchema = z
  .object({
    member: createMemberPayloadSchema,
    designation: designationPayloadSchema,
    employment_type: employmentTypeSchema,
    joining_date: calendarDateStringSchema.nullable().optional(),
    leaving_date: calendarDateStringSchema.nullable().optional(),
  })
  .strict()
  .superRefine((values, ctx) =>
    validateEmploymentDatesOrder(values.joining_date, values.leaving_date, ctx),
  )

export const createEmployeePayloadSchema = z.union([
  createEmployeeWithExistingMemberPayloadSchema,
  createEmployeeWithNewMemberPayloadSchema,
])

export const updateEmployeePayloadSchema = z
  .object({
    designation: designationPayloadSchema.optional(),
    employment_type: employmentTypeSchema.optional(),
    joining_date: calendarDateStringSchema.nullable().optional(),
    leaving_date: calendarDateStringSchema.nullable().optional(),
  })
  .strict()
  .refine((values) => Object.keys(values).length > 0, {
    message: "At least one employment field must be provided for update",
  })
  .superRefine((values, ctx) =>
    validateEmploymentDatesOrder(values.joining_date, values.leaving_date, ctx),
  )

export const terminateEmployeePayloadSchema = z
  .object({
    leaving_date: calendarDateStringSchema.optional(),
  })
  .strict()

// ---------------------------------------------------------------------------
// UI form schemas & strict payload builders
// ---------------------------------------------------------------------------

const optionalFormDateSchema = z
  .string()
  .trim()
  .refine(
    (value) => value === "" || isValidCalendarDate(value),
    "Enter a valid YYYY-MM-DD calendar date",
  )

const employmentFieldsShape = {
  designation: z
    .string()
    .trim()
    .min(1, "Enter designation")
    .max(
      EMPLOYEE_DESIGNATION_MAX_LENGTH,
      `Keep designation under ${EMPLOYEE_DESIGNATION_MAX_LENGTH} characters`,
    ),
  employment_type: employmentTypeSchema,
  joining_date: optionalFormDateSchema,
  leaving_date: optionalFormDateSchema,
}

export const employeeEmploymentFormSchema = z
  .object(employmentFieldsShape)
  .superRefine((values, ctx) =>
    validateEmploymentDatesOrder(
      values.joining_date.trim() || null,
      values.leaving_date.trim() || null,
      ctx,
    ),
  )

export const employeeExistingMemberFormSchema = z
  .object({
    member_id: z.string().uuid("Select an institute member"),
    ...employmentFieldsShape,
  })
  .superRefine((values, ctx) =>
    validateEmploymentDatesOrder(
      values.joining_date.trim() || null,
      values.leaving_date.trim() || null,
      ctx,
    ),
  )

export const employeeNewMemberFormSchema = memberFormSchema
  .extend(employmentFieldsShape)
  .superRefine((values, ctx) =>
    validateEmploymentDatesOrder(
      values.joining_date.trim() || null,
      values.leaving_date.trim() || null,
      ctx,
    ),
  )

export const terminateEmployeeFormSchema = z.object({
  leaving_date: optionalFormDateSchema,
})

export function toCreateEmployeeExistingMemberPayload(
  values: EmployeeExistingMemberFormValues,
): CreateEmployeeInput {
  const payload: CreateEmployeeInput = {
    member_id: values.member_id,
    designation: values.designation.trim(),
    employment_type: values.employment_type,
  }

  const joining = values.joining_date.trim()
  if (joining) {
    payload.joining_date = joining
  }

  const leaving = values.leaving_date.trim()
  if (leaving) {
    payload.leaving_date = leaving
  }

  return createEmployeeWithExistingMemberPayloadSchema.parse(payload)
}

export function toCreateEmployeeNewMemberPayload(
  values: EmployeeNewMemberFormValues,
  options?: { includeRoleIds?: boolean },
): CreateEmployeeInput {
  const memberPayload = toCreateMemberPayload(values, options)

  const payload: CreateEmployeeInput = {
    member: memberPayload,
    designation: values.designation.trim(),
    employment_type: values.employment_type,
  }

  const joining = values.joining_date.trim()
  if (joining) {
    payload.joining_date = joining
  }

  const leaving = values.leaving_date.trim()
  if (leaving) {
    payload.leaving_date = leaving
  }

  return createEmployeeWithNewMemberPayloadSchema.parse(payload)
}

export type UpdateEmployeeValidationResult =
  | { kind: "no_changes" }
  | { kind: "invalid_dates"; message: string }
  | { kind: "valid"; payload: UpdateEmployeeInput }

/**
 * Builds a strict `PATCH /employees/:employeeId` payload containing ONLY
 * changed employment fields (`designation`, `employment_type`, `joining_date`, `leaving_date`).
 * Never includes personal/member fields, `member_id`, `employee_code`, or `status`.
 */
export function buildUpdateEmployeePatch(
  values: EmployeeEmploymentFormValues,
  initial: InstituteEmployeeDetail,
): UpdateEmployeeValidationResult {
  const patch: UpdateEmployeeInput = {}

  const nextDesignation = values.designation.trim()
  if (nextDesignation !== initial.designation) {
    patch.designation = nextDesignation
  }

  if (values.employment_type !== initial.employment_type) {
    patch.employment_type = values.employment_type
  }

  const nextJoining = values.joining_date.trim() || null
  if (nextJoining !== (initial.joining_date ?? null)) {
    patch.joining_date = nextJoining
  }

  const nextLeaving = values.leaving_date.trim() || null
  if (nextLeaving !== (initial.leaving_date ?? null)) {
    patch.leaving_date = nextLeaving
  }

  if (Object.keys(patch).length === 0) {
    return { kind: "no_changes" }
  }

  // Validate against effective persisted + patched dates per docs/api/employees.md §4
  const effectiveJoining =
    "joining_date" in patch ? patch.joining_date : initial.joining_date
  const effectiveLeaving =
    "leaving_date" in patch ? patch.leaving_date : initial.leaving_date

  if (
    effectiveJoining &&
    effectiveLeaving &&
    effectiveLeaving < effectiveJoining
  ) {
    return {
      kind: "invalid_dates",
      message: "Leaving date cannot precede joining date.",
    }
  }

  return {
    kind: "valid",
    payload: updateEmployeePayloadSchema.parse(patch),
  }
}

export function toTerminateEmployeePayload(
  leavingDate: string,
): TerminateEmployeeInput {
  const trimmed = leavingDate.trim()
  if (!trimmed) {
    return {}
  }
  return terminateEmployeePayloadSchema.parse({ leaving_date: trimmed })
}

export {
  branchAccessTypeSchema,
  instituteMemberRoleSummarySchema,
  memberStatusSchema,
  roleStatusSchema,
}
