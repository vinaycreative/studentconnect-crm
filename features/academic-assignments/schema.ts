import { z } from "zod"

const uuid = z.string().uuid()

export const ASSIGNMENT_STATUSES = ["draft", "published", "closed", "cancelled", "archived"] as const
export const SUBMISSION_MODES = ["online", "offline", "either"] as const
export const SUBMISSION_STATUSES = ["submitted", "evaluated", "returned"] as const
export const ASSIGNMENT_PAGE_SIZE = 20
export const ASSIGNMENT_API_LIMIT = 100

export const assignmentAttachmentSchema = z.object({ file_id: uuid, name: z.string().trim().min(1).max(200) }).strict()
export const assignmentTargetSchema = z.object({
  id: uuid.optional(), institute_id: uuid.optional(), assignment_id: uuid.optional(),
  batch_id: uuid.nullable(), enrollment_id: uuid.nullable(),
}).passthrough().refine((target) => Boolean(target.batch_id) !== Boolean(target.enrollment_id), "Each target must be one batch or one enrollment.")
export const assignmentSchema = z.object({
  id: uuid, institute_id: uuid, title: z.string(), description: z.string().nullable(),
  attachments: z.array(assignmentAttachmentSchema), submission_mode: z.enum(SUBMISSION_MODES),
  subject_id: uuid.nullable(), max_marks: z.number().nullable(), due_at: z.string().nullable(),
  status: z.enum(ASSIGNMENT_STATUSES), published_at: z.string().nullable(), created_by: uuid,
  created_at: z.string(), updated_at: z.string(), targets: z.array(assignmentTargetSchema).optional(),
}).passthrough()
export const assignmentListResponseSchema = z.object({ data: z.object({ assignments: z.array(assignmentSchema) }), pagination: z.object({ total: z.number().int(), limit: z.number().int(), offset: z.number().int() }) }).passthrough()
export const assignmentDetailResponseSchema = z.object({ data: z.object({ assignment: assignmentSchema }) }).passthrough()
export const assignmentMutationResponseSchema = z.object({ data: z.object({ assignment: assignmentSchema, targets: z.array(assignmentTargetSchema).optional() }) }).passthrough()
export const submissionSchema = z.object({
  id: uuid, institute_id: uuid, assignment_id: uuid, enrollment_id: uuid,
  submission_type: z.enum(["online", "offline"]), submission_text: z.string().nullable(),
  attachments: z.array(assignmentAttachmentSchema), status: z.enum(SUBMISSION_STATUSES),
  submitted_at: z.string(), marks_obtained: z.number().nullable(), feedback: z.string().nullable(),
  evaluated_by: uuid.nullable(), evaluated_at: z.string().nullable(), is_late: z.boolean().optional(),
}).passthrough()
export const submissionListResponseSchema = z.object({ data: z.object({ submissions: z.array(submissionSchema) }), pagination: z.object({ total: z.number().int(), limit: z.number().int(), offset: z.number().int() }) }).passthrough()
export const submissionDetailResponseSchema = z.object({ data: z.object({ submission: submissionSchema }) }).passthrough()
export const summaryResponseSchema = z.object({ data: z.object({ summary: z.object({ total_submitted: z.number().int(), submitted: z.number().int(), evaluated: z.number().int(), returned: z.number().int(), late: z.number().int() }) }) }).passthrough()
export const evaluationPayloadSchema = z.object({ marks_obtained: z.number().min(0).max(999999.99).nullable().optional(), feedback: z.string().trim().min(1).max(4000).nullable().optional(), return_to_student: z.boolean().default(false) }).strict()
export const evaluationResponseSchema = z.object({ data: z.object({ submission: submissionSchema, late: z.boolean() }) }).passthrough()
export const studentAcademicAssignmentSchema = z.object({ assignment: assignmentSchema, targets: z.array(assignmentTargetSchema) }).passthrough()
export const studentAcademicAssignmentsResponseSchema = z.object({ data: z.object({ assignments: z.array(studentAcademicAssignmentSchema) }), pagination: z.object({ total: z.number().int(), limit: z.number().int(), offset: z.number().int() }) }).passthrough()
export const studentAcademicAssignmentsParamsSchema = z.object({ status: z.enum(["published", "closed"]).optional(), limit: z.number().int().min(1).max(ASSIGNMENT_API_LIMIT).optional(), offset: z.number().int().nonnegative().optional() }).strict()
export function validateEvaluationPayload(input: unknown, maxMarks: number | null) {
  const parsed = evaluationPayloadSchema.safeParse(input)
  if (!parsed.success) return { success: false as const, message: parsed.error.issues[0]?.message ?? "Review the evaluation." }
  if (parsed.data.marks_obtained !== null && parsed.data.marks_obtained !== undefined && maxMarks === null) return { success: false as const, message: "This assignment is ungraded. Clear marks and save feedback only." }
  if (parsed.data.marks_obtained !== null && parsed.data.marks_obtained !== undefined && maxMarks !== null && parsed.data.marks_obtained > maxMarks) return { success: false as const, message: `Marks cannot exceed ${maxMarks}.` }
  return { success: true as const, data: parsed.data }
}

export const assignmentListParamsSchema = z.object({
  status: z.enum(ASSIGNMENT_STATUSES).optional(), subject_id: uuid.optional(), batch_id: uuid.optional(), enrollment_id: uuid.optional(),
  search: z.string().trim().max(100).optional(), limit: z.number().int().min(1).max(ASSIGNMENT_API_LIMIT).optional(), offset: z.number().int().nonnegative().optional(),
}).strict()
export const assignmentPayloadSchema = z.object({
  title: z.string().trim().min(1, "Enter an assignment title.").max(200),
  description: z.string().trim().max(4000).nullable().optional(),
  attachments: z.array(assignmentAttachmentSchema).max(20).default([]),
  submission_mode: z.enum(SUBMISSION_MODES), subject_id: uuid.nullable().optional(),
  max_marks: z.number().positive().max(999999.99).nullable().optional(), due_at: z.string().datetime({ offset: true }).nullable().optional(),
}).strict()
export const targetsPayloadSchema = z.object({ targets: z.array(z.union([z.object({ batch_id: uuid }).strict(), z.object({ enrollment_id: uuid }).strict()])).max(500) }).strict()

export type AssignmentStatus = typeof ASSIGNMENT_STATUSES[number]
export type SubmissionMode = typeof SUBMISSION_MODES[number]
export type Assignment = z.infer<typeof assignmentSchema>
export type AssignmentTarget = z.infer<typeof assignmentTargetSchema>
export type AssignmentSubmission = z.infer<typeof submissionSchema>
export type AssignmentListParams = z.infer<typeof assignmentListParamsSchema>
export type AssignmentPayload = z.input<typeof assignmentPayloadSchema>
export type AssignmentTargetInput = z.infer<typeof targetsPayloadSchema>["targets"][number]
export type EvaluationPayload = z.input<typeof evaluationPayloadSchema>
export type StudentAcademicAssignment = z.infer<typeof studentAcademicAssignmentSchema>
