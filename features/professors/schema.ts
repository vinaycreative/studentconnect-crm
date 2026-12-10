import { z } from "zod"

import {
  branchAccessTypeSchema,
  instituteMemberRoleSummarySchema,
  memberStatusSchema,
  roleStatusSchema,
} from "@/features/auth/schema"
import {
  employeeStatusSchema,
  employmentTypeSchema,
  professorStatusSchema,
  staffMemberSummarySchema,
} from "@/features/employees/schema"
import {
  createMemberPayloadSchema,
  memberFormSchema,
  toCreateMemberPayload,
} from "@/features/members/schema"
import { academicSubjectStatusSchema } from "@/features/subjects/schema"

import type {
  CreateProfessorInput,
  InstituteProfessorDetail,
  ProfessorExistingMemberFormValues,
  ProfessorNewMemberFormValues,
  ProfessorProfileFormValues,
  UpdateProfessorInput,
} from "./types"

export const PROFESSOR_DEFAULT_PAGE_LIMIT = 20
export const PROFESSOR_MAX_PAGE_LIMIT = 100
export const PROFESSOR_SUBJECTS_DEFAULT_PAGE_LIMIT = 20
export const PROFESSOR_SUBJECTS_MAX_PAGE_LIMIT = 100
export const PROFESSOR_SEARCH_MAX_LENGTH = 120
export const PROFESSOR_QUALIFICATIONS_MAX_LENGTH = 500
export const PROFESSOR_BIO_MAX_LENGTH = 2000
export const PROFESSOR_MAX_EXPERIENCE_MONTHS = 1200

const NON_NEGATIVE_INTEGER_PATTERN = /^\d+$/

export function isValidExperienceMonthsString(value: string): boolean {
  const trimmed = value.trim()
  if (trimmed === "") {
    return true
  }
  if (!NON_NEGATIVE_INTEGER_PATTERN.test(trimmed)) {
    return false
  }
  const parsed = Number(trimmed)
  return (
    Number.isInteger(parsed) &&
    parsed >= 0 &&
    parsed <= PROFESSOR_MAX_EXPERIENCE_MONTHS
  )
}

export function parseTeachingExperienceMonthsInput(value: string): number | null {
  const trimmed = value.trim()
  if (trimmed === "") {
    return null
  }
  return Number(trimmed)
}

export const linkedEmployeeSummarySchema = z.object({
  id: z.string().uuid(),
  employee_code: z.string(),
  designation: z.string(),
  employment_type: employmentTypeSchema,
  joining_date: z.string().nullable(),
  leaving_date: z.string().nullable(),
  status: employeeStatusSchema,
})

export const instituteProfessorDetailSchema = z.object({
  id: z.string().uuid(),
  institute_id: z.string().uuid(),
  member_id: z.string().uuid(),
  professor_code: z.string(),
  qualifications: z.string().nullable(),
  teaching_experience_months: z.number().int().nonnegative().nullable(),
  bio: z.string().nullable(),
  status: professorStatusSchema,
  created_at: z.string(),
  updated_at: z.string(),
  member: staffMemberSummarySchema,
  employee_profile: linkedEmployeeSummarySchema.nullable(),
})

export const professorPaginationSchema = z.object({
  total: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
  offset: z.number().int().nonnegative(),
})

export const professorsListResponseSchema = z.object({
  data: z.object({
    professors: z.array(instituteProfessorDetailSchema),
  }),
  pagination: professorPaginationSchema,
})

export const professorDetailResponseSchema = z.object({
  data: z.object({
    professor: instituteProfessorDetailSchema,
  }),
})

export const listProfessorsParamsSchema = z
  .object({
    search: z
      .string()
      .trim()
      .max(PROFESSOR_SEARCH_MAX_LENGTH)
      .optional(),
    status: professorStatusSchema.optional(),
    include_archived: z.boolean().optional(),
    member_id: z.string().uuid().optional(),
    branch_id: z.string().uuid().optional(),
    is_employee: z.boolean().optional(),
    min_experience_months: z
      .number()
      .int()
      .min(0)
      .max(PROFESSOR_MAX_EXPERIENCE_MONTHS)
      .optional(),
    limit: z.number().int().min(1).max(PROFESSOR_MAX_PAGE_LIMIT).optional(),
    offset: z.number().int().min(0).optional(),
  })
  .strict()

const qualificationsPayloadSchema = z
  .string()
  .trim()
  .min(1, "Qualifications cannot be empty")
  .max(
    PROFESSOR_QUALIFICATIONS_MAX_LENGTH,
    `Keep qualifications under ${PROFESSOR_QUALIFICATIONS_MAX_LENGTH} characters`,
  )

const teachingExperienceMonthsPayloadSchema = z
  .number()
  .int("Teaching experience must be a whole number of months")
  .min(0, "Teaching experience cannot be negative")
  .max(
    PROFESSOR_MAX_EXPERIENCE_MONTHS,
    `Teaching experience cannot exceed ${PROFESSOR_MAX_EXPERIENCE_MONTHS} months`,
  )

const bioPayloadSchema = z
  .string()
  .trim()
  .min(1, "Biography cannot be empty")
  .max(
    PROFESSOR_BIO_MAX_LENGTH,
    `Keep biography under ${PROFESSOR_BIO_MAX_LENGTH} characters`,
  )

export const createProfessorWithExistingMemberPayloadSchema = z
  .object({
    member_id: z.string().uuid(),
    qualifications: qualificationsPayloadSchema.nullable().optional(),
    teaching_experience_months:
      teachingExperienceMonthsPayloadSchema.nullable().optional(),
    bio: bioPayloadSchema.nullable().optional(),
  })
  .strict()

export const createProfessorWithNewMemberPayloadSchema = z
  .object({
    member: createMemberPayloadSchema,
    qualifications: qualificationsPayloadSchema.nullable().optional(),
    teaching_experience_months:
      teachingExperienceMonthsPayloadSchema.nullable().optional(),
    bio: bioPayloadSchema.nullable().optional(),
  })
  .strict()

export const createProfessorPayloadSchema = z.union([
  createProfessorWithExistingMemberPayloadSchema,
  createProfessorWithNewMemberPayloadSchema,
])

export const updateProfessorPayloadSchema = z
  .object({
    qualifications: qualificationsPayloadSchema.nullable().optional(),
    teaching_experience_months:
      teachingExperienceMonthsPayloadSchema.nullable().optional(),
    bio: bioPayloadSchema.nullable().optional(),
  })
  .strict()
  .refine((values) => Object.keys(values).length > 0, {
    message: "At least one professor field must be provided for update",
  })

// ---------------------------------------------------------------------------
// UI form schemas & strict payload builders
// ---------------------------------------------------------------------------

const professorFieldsShape = {
  qualifications: z
    .string()
    .trim()
    .max(
      PROFESSOR_QUALIFICATIONS_MAX_LENGTH,
      `Keep qualifications under ${PROFESSOR_QUALIFICATIONS_MAX_LENGTH} characters`,
    ),
  teaching_experience_months: z
    .string()
    .trim()
    .refine(
      isValidExperienceMonthsString,
      `Enter a whole number of months between 0 and ${PROFESSOR_MAX_EXPERIENCE_MONTHS}`,
    ),
  bio: z
    .string()
    .trim()
    .max(
      PROFESSOR_BIO_MAX_LENGTH,
      `Keep biography under ${PROFESSOR_BIO_MAX_LENGTH} characters`,
    ),
}

export const professorProfileFormSchema = z.object(professorFieldsShape)

export const professorExistingMemberFormSchema = z.object({
  member_id: z.string().uuid("Select an institute member"),
  ...professorFieldsShape,
})

export const professorNewMemberFormSchema =
  memberFormSchema.extend(professorFieldsShape)

function attachProfessorCreateFields<T extends Record<string, unknown>>(
  base: T,
  values: ProfessorProfileFormValues,
): T {
  const payload: Record<string, unknown> = { ...base }

  const qualifications = values.qualifications.trim()
  if (qualifications) {
    payload.qualifications = qualifications
  }

  const experienceMonths = parseTeachingExperienceMonthsInput(
    values.teaching_experience_months,
  )
  if (experienceMonths !== null) {
    payload.teaching_experience_months = experienceMonths
  }

  const bio = values.bio.trim()
  if (bio) {
    payload.bio = bio
  }

  return payload as T
}

export function toCreateProfessorExistingMemberPayload(
  values: ProfessorExistingMemberFormValues,
): CreateProfessorInput {
  const payload = attachProfessorCreateFields(
    { member_id: values.member_id },
    values,
  )
  return createProfessorWithExistingMemberPayloadSchema.parse(payload)
}

export function toCreateProfessorNewMemberPayload(
  values: ProfessorNewMemberFormValues,
  options?: { includeRoleIds?: boolean },
): CreateProfessorInput {
  const memberPayload = toCreateMemberPayload(values, options)
  const payload = attachProfessorCreateFields({ member: memberPayload }, values)
  return createProfessorWithNewMemberPayloadSchema.parse(payload)
}

export type UpdateProfessorValidationResult =
  | { kind: "no_changes" }
  | { kind: "valid"; payload: UpdateProfessorInput }

/**
 * Builds a strict `PATCH /professors/:professorId` payload containing ONLY
 * changed professor fields (`qualifications`, `teaching_experience_months`, `bio`).
 * Explicit `null` clears nullable fields; unchanged fields are omitted.
 */
export function buildUpdateProfessorPatch(
  values: ProfessorProfileFormValues,
  initial: InstituteProfessorDetail,
): UpdateProfessorValidationResult {
  const patch: UpdateProfessorInput = {}

  const nextQualifications = values.qualifications.trim() || null
  if (nextQualifications !== (initial.qualifications ?? null)) {
    patch.qualifications = nextQualifications
  }

  const nextExperience = parseTeachingExperienceMonthsInput(
    values.teaching_experience_months,
  )
  if (nextExperience !== (initial.teaching_experience_months ?? null)) {
    patch.teaching_experience_months = nextExperience
  }

  const nextBio = values.bio.trim() || null
  if (nextBio !== (initial.bio ?? null)) {
    patch.bio = nextBio
  }

  if (Object.keys(patch).length === 0) {
    return { kind: "no_changes" }
  }

  return {
    kind: "valid",
    payload: updateProfessorPayloadSchema.parse(patch),
  }
}

// ---------------------------------------------------------------------------
// Professor subject expertise contracts
// ---------------------------------------------------------------------------

export const academicProfessorSummarySchema = z.object({
  id: z.string().uuid(),
  professor_code: z.string(),
  member_id: z.string().uuid(),
  first_name: z.string(),
  last_name: z.string().nullable(),
  status: professorStatusSchema,
})

export const professorSubjectItemSchema = z.object({
  subject_id: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  status: academicSubjectStatusSchema,
})

export const professorSubjectMappingSchema = z.object({
  institute_id: z.string().uuid(),
  professor_id: z.string().uuid(),
  subject_id: z.string().uuid(),
  professor: academicProfessorSummarySchema.nullable(),
  subject: z.object({
    id: z.string().uuid(),
    code: z.string(),
    name: z.string(),
    description: z.string().nullable(),
    status: academicSubjectStatusSchema,
  }),
})

export const listProfessorSubjectsParamsSchema = z
  .object({
    professor_id: z.string().uuid().optional(),
    subject_id: z.string().uuid().optional(),
    limit: z
      .number()
      .int()
      .min(1)
      .max(PROFESSOR_SUBJECTS_MAX_PAGE_LIMIT)
      .optional(),
    offset: z.number().int().min(0).optional(),
  })
  .strict()

export const professorSubjectsListResponseSchema = z.object({
  data: z.object({
    professor_subjects: z.array(professorSubjectMappingSchema),
  }),
  pagination: professorPaginationSchema,
})

export const getProfessorExpertiseResponseSchema = z.object({
  data: z.object({
    professor_id: z.string().uuid(),
    subjects: z.array(professorSubjectItemSchema),
  }),
})

export const assignProfessorSubjectPayloadSchema = z
  .object({
    subject_id: z.string().uuid(),
  })
  .strict()

export const assignProfessorSubjectResponseSchema = z.object({
  data: z.object({
    professor_id: z.string().uuid(),
    subject: professorSubjectItemSchema,
    subjects: z.array(professorSubjectItemSchema),
  }),
})

export const removeProfessorSubjectResponseSchema = z.object({
  data: z.object({
    professor_id: z.string().uuid(),
    removed_subject_id: z.string().uuid(),
    subjects: z.array(professorSubjectItemSchema),
  }),
})

export {
  academicSubjectStatusSchema,
  branchAccessTypeSchema,
  employeeStatusSchema,
  employmentTypeSchema,
  instituteMemberRoleSummarySchema,
  memberStatusSchema,
  professorStatusSchema,
  roleStatusSchema,
  staffMemberSummarySchema,
}
