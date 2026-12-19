import { z } from "zod"

const uuid = z.string().uuid()
export const questionAnalyticsResponseSchema = z.object({
  data: z.object({
    attempt_basis: z.enum(["all", "first", "latest"]),
    unique_participants: z.number().int().nonnegative(),
    participating_students: z.number().int().nonnegative(),
    completed_attempts: z.number().int().nonnegative(),
    questions: z.array(z.object({
      question_id: uuid,
      exam_subject_id: uuid.nullable(),
      question_order: z.number().int().nonnegative(),
      question_type: z.enum(["single_choice", "multiple_choice"]),
      question: z.record(z.string(), z.unknown()),
      attempts: z.number().int().nonnegative(),
      correct: z.number().int().nonnegative(),
      incorrect: z.number().int().nonnegative(),
      unanswered: z.number().int().nonnegative(),
      accuracy_percentage: z.number().min(0).max(100).nullable(),
      option_selection_counts: z.record(z.string(), z.number().int().nonnegative()),
    }).passthrough()),
  }).passthrough(),
})
export type QuestionAnalytics = z.infer<typeof questionAnalyticsResponseSchema>["data"]
