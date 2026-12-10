import { z } from "zod"

import { apiDataEnvelopeSchema } from "@/features/auth/schema"

import type {
  AcademicSubject,
  CreateSubjectInput,
  SubjectFormValues,
  UpdateSubjectInput,
} from "./types"

export const SUBJECT_STATUSES = ["active", "inactive", "archived"] as const

export const academicSubjectStatusSchema = z.enum(SUBJECT_STATUSES)

export const SUBJECT_NAME_MAX_LENGTH = 160
export const SUBJECT_DESCRIPTION_MAX_LENGTH = 2000
export const SUBJECT_SEARCH_MAX_LENGTH = 120
export const SUBJECT_DEFAULT_PAGE_LIMIT = 50
export const SUBJECT_MAX_PAGE_LIMIT = 100

const subjectNamePayloadSchema = z
  .string()
  .trim()
  .min(1, "Enter a subject name")
  .max(
    SUBJECT_NAME_MAX_LENGTH,
    `Keep subject name under ${SUBJECT_NAME_MAX_LENGTH} characters`
  )

const subjectDescriptionPayloadSchema = z
  .string()
  .trim()
  .min(1, "Description cannot be blank; omit or pass null instead")
  .max(
    SUBJECT_DESCRIPTION_MAX_LENGTH,
    `Keep description under ${SUBJECT_DESCRIPTION_MAX_LENGTH} characters`
  )
  .nullable()

export const academicSubjectSchema = z.object({
  id: z.string().uuid(),
  institute_id: z.string().uuid(),
  code: z.string().min(1),
  name: z.string(),
  description: z.string().nullable(),
  status: academicSubjectStatusSchema,
  created_at: z.string(),
  updated_at: z.string(),
})

export const subjectPaginationSchema = z.object({
  total: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
  offset: z.number().int().nonnegative(),
})

export const subjectsListResponseSchema = z.object({
  data: z.object({
    subjects: z.array(academicSubjectSchema),
  }),
  pagination: subjectPaginationSchema,
})

export const subjectDetailResponseSchema = apiDataEnvelopeSchema(
  z.object({
    subject: academicSubjectSchema,
  })
)

export const listSubjectsParamsSchema = z
  .object({
    search: z.string().trim().max(SUBJECT_SEARCH_MAX_LENGTH).optional(),
    status: academicSubjectStatusSchema.optional(),
    include_archived: z.boolean().optional(),
    course_id: z.string().uuid().optional(),
    limit: z.number().int().min(1).max(SUBJECT_MAX_PAGE_LIMIT).optional(),
    offset: z.number().int().min(0).optional(),
  })
  .strict()

export const createSubjectPayloadSchema = z
  .object({
    name: subjectNamePayloadSchema,
    description: subjectDescriptionPayloadSchema.optional(),
  })
  .strict()

export const updateSubjectPayloadSchema = z
  .object({
    name: subjectNamePayloadSchema.optional(),
    description: subjectDescriptionPayloadSchema.optional(),
  })
  .strict()
  .refine((values) => Object.keys(values).length > 0, {
    message: "At least one field must be updated",
  })

export const subjectFormSchema = z.object({
  name: subjectNamePayloadSchema,
  description: z
    .string()
    .trim()
    .max(
      SUBJECT_DESCRIPTION_MAX_LENGTH,
      `Keep description under ${SUBJECT_DESCRIPTION_MAX_LENGTH} characters`
    ),
})

export function toCreateSubjectPayload(
  values: SubjectFormValues
): CreateSubjectInput {
  const trimmedDescription = values.description.trim()
  return createSubjectPayloadSchema.parse({
    name: values.name.trim(),
    ...(trimmedDescription.length > 0
      ? { description: trimmedDescription }
      : {}),
  })
}

export type UpdateSubjectPatchResult =
  | { kind: "no_changes" }
  | { kind: "valid"; payload: UpdateSubjectInput }

export function buildUpdateSubjectPatch(
  values: SubjectFormValues,
  initial: AcademicSubject
): UpdateSubjectPatchResult {
  const patch: UpdateSubjectInput = {}

  const nextName = values.name.trim()
  if (nextName !== initial.name.trim()) {
    patch.name = nextName
  }

  const nextDescription = values.description.trim()
  const initialDescription = initial.description?.trim() ?? ""
  if (nextDescription !== initialDescription) {
    patch.description = nextDescription.length > 0 ? nextDescription : null
  }

  if (Object.keys(patch).length === 0) {
    return { kind: "no_changes" }
  }

  return {
    kind: "valid",
    payload: updateSubjectPayloadSchema.parse(patch),
  }
}
