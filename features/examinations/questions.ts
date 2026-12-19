import { z } from "zod"

export const questionTypes = ["single_choice", "multiple_choice"] as const
export type QuestionType = typeof questionTypes[number]

export type AcademicQuestionOption = { id: string; content: { text: string } }
export type AcademicQuestion = {
  id: string
  subject_id: string
  question_type: QuestionType
  content: Record<string, unknown>
  options: AcademicQuestionOption[]
  explanation: Record<string, unknown> | null
  default_marks: number
  default_negative_marks: number
  status: string
  version: number
  created_at: string
  updated_at: string
}

export const questionCreatePayloadSchema = z.object({
  subject_id: z.string().uuid(),
  question_type: z.enum(questionTypes),
  content: z.object({ text: z.string().trim().min(1) }).strict(),
  options: z.array(z.object({ id: z.string().uuid(), content: z.object({ text: z.string().trim().min(1) }).strict() }).strict()).min(2).max(10),
  correct_option_ids: z.array(z.string().uuid()).min(1),
  explanation: z.object({ text: z.string() }).strict().nullable().optional(),
  default_marks: z.number().positive().max(999999.99),
  default_negative_marks: z.number().min(0).max(999999.99),
}).strict().superRefine((value, ctx) => {
  const optionIds = new Set(value.options.map((option) => option.id))
  if (optionIds.size !== value.options.length || value.correct_option_ids.some((id) => !optionIds.has(id))) {
    ctx.addIssue({ code: "custom", message: "Correct answers must match unique answer options." })
  }
  if (new Set(value.correct_option_ids).size !== value.correct_option_ids.length) {
    ctx.addIssue({ code: "custom", message: "Correct answers must be unique." })
  }
  if (value.question_type === "single_choice" && value.correct_option_ids.length !== 1) {
    ctx.addIssue({ code: "custom", message: "Choose exactly one correct answer." })
  }
})

export type QuestionCreateInput = z.infer<typeof questionCreatePayloadSchema>
export type ExamQuestionInput = { question_id: string; question_order: number; marks: number; negative_marks: number }
export const examQuestionsPayloadSchema = z.object({
  questions: z.array(z.object({ question_id: z.string().uuid(), question_order: z.number().int().nonnegative(), marks: z.number().positive(), negative_marks: z.number().min(0) }).strict()).min(1).max(300),
}).strict()

export function questionText(value: unknown): string {
  if (!value || typeof value !== "object" || Array.isArray(value)) return ""
  const text = (value as { text?: unknown }).text
  return typeof text === "string" ? text : ""
}
