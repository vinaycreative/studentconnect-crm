import { z } from "zod"

export const examTypes = ["unit_test", "monthly_test", "mock_test", "midterm", "final", "other"] as const
export const examStatuses = ["draft", "scheduled", "in_progress", "completed", "cancelled"] as const
export const examPurposes = ["offline", "competitive", "practice"] as const
export type ExamType = typeof examTypes[number]
export type ExamStatus = typeof examStatuses[number]
export type ExamPurpose = typeof examPurposes[number]

const relationSchema = z.object({ id: z.string().uuid().optional(), name: z.string().optional() }).passthrough()
export const paperSchema = z.object({
  id: z.string().uuid(), subject_id: z.string().uuid().nullable().optional(), title: z.string(), max_marks: z.number(),
  passing_marks: z.number().nullable().optional(), starts_at: z.string().nullable().optional(), ends_at: z.string().nullable().optional(),
  instructions: z.string().nullable().optional(), sort_order: z.number().optional(),
}).passthrough()
export const examSchema = z.object({
  id: z.string().uuid(), name: z.string(), description: z.string().nullable().optional(), exam_type: z.enum(examTypes),
  status: z.enum(examStatuses), start_date: z.string(), end_date: z.string(), created_at: z.string().optional(),
  delivery_mode: z.enum(["offline", "online"]).optional(), purpose: z.enum(["official", "competitive", "practice"]).optional(),
  availability_starts_at: z.string().nullable().optional(), availability_ends_at: z.string().nullable().optional(),
  duration_minutes: z.number().nullable().optional(), max_attempts: z.number().optional(),
  shuffle_questions: z.boolean().optional(), shuffle_options: z.boolean().optional(),
  result_visibility: z.string().optional(), answer_visibility: z.string().optional(),
  rankings_enabled: z.boolean().optional(), ranking_scopes: z.array(z.enum(["batch", "branch", "institute"])).optional(), ranking_visibility: z.enum(["private", "own_rank", "full_leaderboard"]).optional(),
  batches: z.array(relationSchema).default([]), courses: z.array(relationSchema).default([]), papers: z.array(paperSchema).default([]),
  configuration: z.object({ purpose: z.enum(["competitive", "practice"]), availability_starts_at: z.string(), availability_ends_at: z.string(), duration_minutes: z.number().nullable(), max_attempts: z.number(), shuffle_questions: z.boolean(), shuffle_options: z.boolean(), result_visibility: z.string(), answer_visibility: z.string() }).passthrough().nullable().optional(),
}).passthrough().transform((exam) => ({
  ...exam,
  configuration: exam.configuration ?? (exam.delivery_mode === "online" && (exam.purpose === "competitive" || exam.purpose === "practice") && exam.availability_starts_at && exam.availability_ends_at && exam.max_attempts !== undefined
    ? { purpose: exam.purpose, availability_starts_at: exam.availability_starts_at, availability_ends_at: exam.availability_ends_at, duration_minutes: exam.duration_minutes ?? null, max_attempts: exam.max_attempts, shuffle_questions: exam.shuffle_questions ?? false, shuffle_options: exam.shuffle_options ?? false, result_visibility: exam.result_visibility ?? "immediate_score", answer_visibility: exam.answer_visibility ?? "after_submission" }
    : null),
}))
export type Exam = z.infer<typeof examSchema>
export type ExamPaperInput = { subject_id: string | null; title: string; max_marks: number; passing_marks: number | null; starts_at: string | null; ends_at: string | null; instructions: string | null; sort_order: number }
export type ExamCreateInput = { name: string; description?: string | null; exam_type: ExamType; start_date: string; end_date: string }
export type ExamConfigurationInput = { purpose: "competitive" | "practice"; availability_starts_at: string; availability_ends_at: string; duration_minutes: number | null; max_attempts: number; shuffle_questions: boolean; shuffle_options: boolean; result_visibility: "immediate_score" | "after_closing" | "after_publication"; answer_visibility: "after_submission" | "after_closing" | "after_publication" | "never" }
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const uuidSchema = z.string().uuid()
export const examListParamsSchema = z.object({ status: z.enum(examStatuses).optional(), exam_type: z.enum(examTypes).optional(), batch_id: uuidSchema.optional(), course_id: uuidSchema.optional(), start_from: dateSchema.optional(), start_through: dateSchema.optional(), search: z.string().trim().max(100).optional(), limit: z.number().int().min(1).max(100).default(50), offset: z.number().int().nonnegative().default(0) }).strict().refine((value) => !value.start_from || !value.start_through || value.start_through >= value.start_from, { message: "End date must be on or after start date" })
export type ExamListParams = z.infer<typeof examListParamsSchema>
const examCreateBaseSchema = z.object({ name: z.string().trim().min(1).max(200), description: z.string().trim().max(4000).nullable().optional(), exam_type: z.enum(examTypes), start_date: dateSchema, end_date: dateSchema }).strict()
export const examCreatePayloadSchema = examCreateBaseSchema.refine((value) => value.end_date >= value.start_date, { message: "End date must be on or after start date", path: ["end_date"] })
export const examUpdatePayloadSchema = examCreateBaseSchema.partial().strict().refine((value) => Object.keys(value).length > 0, { message: "At least one field is required" }).refine((value) => !value.start_date || !value.end_date || value.end_date >= value.start_date, { message: "End date must be on or after start date", path: ["end_date"] })
export const examBatchesPayloadSchema = z.object({ batches: z.array(uuidSchema).max(100).refine((values) => new Set(values).size === values.length, "Batch IDs must be unique") }).strict()
export const examPaperInputSchema = z.object({ subject_id: uuidSchema.nullable(), title: z.string().trim().min(1).max(200), max_marks: z.number().positive().max(999999.99), passing_marks: z.number().min(0).nullable(), starts_at: z.iso.datetime({ offset: true }).nullable(), ends_at: z.iso.datetime({ offset: true }).nullable(), instructions: z.string().max(4000).nullable(), sort_order: z.number().int().nonnegative() }).strict().refine((paper) => (paper.starts_at === null) === (paper.ends_at === null), { message: "Paper times must be supplied together" }).refine((paper) => !paper.passing_marks || paper.passing_marks <= paper.max_marks, { message: "Passing marks cannot exceed maximum marks" }).refine((paper) => !paper.starts_at || !paper.ends_at || paper.ends_at > paper.starts_at, { message: "Paper end must be after its start" })
export const examPapersPayloadSchema = z.object({ papers: z.array(examPaperInputSchema).max(100) }).strict()
export const examConfigurationPayloadSchema = z.object({ purpose: z.enum(["competitive", "practice"]), availability_starts_at: z.iso.datetime({ offset: true }), availability_ends_at: z.iso.datetime({ offset: true }), duration_minutes: z.number().int().positive().nullable(), max_attempts: z.number().int().nonnegative(), shuffle_questions: z.boolean(), shuffle_options: z.boolean(), result_visibility: z.enum(["immediate_score", "after_closing", "after_publication"]), answer_visibility: z.enum(["after_submission", "after_closing", "after_publication", "never"]) }).strict().refine((configuration) => configuration.availability_ends_at > configuration.availability_starts_at, { message: "Availability must end after it starts" }).refine((configuration) => configuration.purpose === "practice" || configuration.max_attempts === 1, { message: "Competitive examinations allow one attempt" })
