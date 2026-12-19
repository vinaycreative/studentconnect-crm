import { z } from "zod"

export const EXAM_TYPES = [
  "unit_test",
  "monthly_test",
  "mock_test",
  "midterm",
  "final",
  "other",
] as const

export const EXAM_STATUSES = [
  "draft",
  "scheduled",
  "in_progress",
  "completed",
  "cancelled",
] as const

export const EXAM_ATTENDANCE_STATUSES = [
  "pending",
  "present",
  "absent",
  "excused",
] as const

export const EXAM_DELIVERY_MODES = ["offline", "online"] as const
export const EXAM_PURPOSES = ["official", "competitive", "practice"] as const
export const ONLINE_EXAM_PURPOSES = ["competitive", "practice"] as const
export const EXAM_KINDS = [
  "offline",
  "online_competitive",
  "practice",
] as const

export const RESULT_VISIBILITIES = [
  "immediate_score",
  "after_closing",
  "after_publication",
] as const

export const ANSWER_VISIBILITIES = [
  "after_submission",
  "after_closing",
  "after_publication",
  "never",
] as const

export const RANKING_SCOPES = ["batch", "branch", "institute"] as const
export const RANKING_VISIBILITIES = [
  "private",
  "own_rank",
  "full_leaderboard",
] as const

export const REWARD_STATUSES = ["draft", "published", "cancelled"] as const
export const REWARD_AWARD_STATUSES = [
  "pending",
  "confirmed",
  "distributed",
  "cancelled",
] as const
export const REWARD_AWARD_ACTIONS = [
  "confirm",
  "distribute",
  "cancel",
] as const

export const QUESTION_TYPES = ["single_choice", "multiple_choice"] as const
export const ANALYTICS_ATTEMPT_MODES = ["all", "first", "latest"] as const

export const EXAM_NAME_MAX_LENGTH = 200
export const EXAM_DESCRIPTION_MAX_LENGTH = 4000
export const EXAM_PAPER_TITLE_MAX_LENGTH = 200
export const EXAM_PAPER_INSTRUCTIONS_MAX_LENGTH = 4000
export const EXAM_MAX_MARKS_LIMIT = 999999.99
export const EXAM_BATCHES_MAX_COUNT = 100
export const EXAM_PAPERS_MAX_COUNT = 100
export const EXAM_PAPER_QUESTIONS_MAX_COUNT = 300
export const EXAM_CANCEL_REASON_MAX_LENGTH = 1000
export const EXAM_REWARD_NAME_MAX_LENGTH = 160
export const EXAM_REWARD_DESCRIPTION_MAX_LENGTH = 2000
export const EXAM_SEARCH_MAX_LENGTH = 100
export const EXAM_DEFAULT_PAGE_LIMIT = 50
export const EXAM_MAX_PAGE_LIMIT = 100

const uuidSchema = z.string().uuid()
const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format.")
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number)
    const date = new Date(Date.UTC(year, month - 1, day))
    return (
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    )
  }, "Enter a valid calendar date.")

const offsetTimestampSchema = z
  .string()
  .datetime({ offset: true, message: "Timestamp must include a UTC offset." })

export const examTypeSchema = z.enum(EXAM_TYPES)
export const examStatusSchema = z.enum(EXAM_STATUSES)
export const examAttendanceStatusSchema = z.enum(EXAM_ATTENDANCE_STATUSES)
export const examDeliveryModeSchema = z.enum(EXAM_DELIVERY_MODES)
export const examPurposeSchema = z.enum(EXAM_PURPOSES)
export const onlineExamPurposeSchema = z.enum(ONLINE_EXAM_PURPOSES)
export const examKindSchema = z.enum(EXAM_KINDS)
export const resultVisibilitySchema = z.enum(RESULT_VISIBILITIES)
export const answerVisibilitySchema = z.enum(ANSWER_VISIBILITIES)
export const rankingScopeSchema = z.enum(RANKING_SCOPES)
export const rankingVisibilitySchema = z.enum(RANKING_VISIBILITIES)
export const rewardStatusSchema = z.enum(REWARD_STATUSES)
export const rewardAwardStatusSchema = z.enum(REWARD_AWARD_STATUSES)
export const rewardAwardActionSchema = z.enum(REWARD_AWARD_ACTIONS)
export const questionTypeSchema = z.enum(QUESTION_TYPES)
export const analyticsAttemptModeSchema = z.enum(ANALYTICS_ATTEMPT_MODES)

export const examBatchSummarySchema = z.object({
  id: uuidSchema,
  branch_id: uuidSchema,
  course_id: uuidSchema,
  code: z.string(),
  name: z.string(),
  status: z.string(),
})

export const examCourseSummarySchema = z.object({
  id: uuidSchema,
  code: z.string(),
  name: z.string(),
  status: z.string(),
})

export const examPaperSchema = z.object({
  id: uuidSchema,
  institute_id: uuidSchema,
  exam_id: uuidSchema,
  subject_id: uuidSchema.nullable(),
  title: z.string(),
  max_marks: z.coerce.number().positive(),
  passing_marks: z.coerce.number().min(0).nullable(),
  starts_at: z.string().nullable(),
  ends_at: z.string().nullable(),
  instructions: z.string().nullable(),
  sort_order: z.coerce.number().int().min(0),
  created_at: z.string(),
  updated_at: z.string(),
})

export const academicExamSchema = z.object({
  id: uuidSchema,
  institute_id: uuidSchema,
  name: z.string(),
  description: z.string().nullable(),
  exam_type: examTypeSchema,
  start_date: z.string(),
  end_date: z.string(),
  status: examStatusSchema,
  // BE-16 online configuration fields (optional/defaulted for BE-11/14 rows)
  delivery_mode: examDeliveryModeSchema.default("offline"),
  purpose: examPurposeSchema.default("official"),
  availability_starts_at: z.string().nullable().optional(),
  availability_ends_at: z.string().nullable().optional(),
  duration_minutes: z.coerce.number().int().positive().nullable().optional(),
  max_attempts: z.coerce.number().int().min(0).default(1),
  shuffle_questions: z.boolean().default(false),
  shuffle_options: z.boolean().default(false),
  result_visibility: resultVisibilitySchema.default("after_publication"),
  answer_visibility: answerVisibilitySchema.default("after_publication"),
  // BE-18 ranking configuration fields (optional/defaulted for BE-11/14 rows)
  rankings_enabled: z.boolean().default(false),
  ranking_scopes: z.array(rankingScopeSchema).default([]),
  ranking_visibility: rankingVisibilitySchema.default("private"),
  // BE-11/12 metadata & lifecycle
  results_published_at: z.string().nullable().optional(),
  results_published_by: uuidSchema.nullable().optional(),
  created_by: uuidSchema,
  scheduled_at: z.string().nullable(),
  scheduled_by: uuidSchema.nullable(),
  started_at: z.string().nullable(),
  started_by: uuidSchema.nullable(),
  completed_at: z.string().nullable(),
  completed_by: uuidSchema.nullable(),
  cancelled_at: z.string().nullable(),
  cancelled_by: uuidSchema.nullable(),
  cancellation_reason: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
  batches: z.array(examBatchSummarySchema).default([]),
  courses: z.array(examCourseSummarySchema).default([]),
  papers: z.array(examPaperSchema).default([]),
})

export const examPaginationSchema = z.object({
  total: z.coerce.number().int().min(0),
  limit: z.coerce.number().int().min(1).max(EXAM_MAX_PAGE_LIMIT),
  offset: z.coerce.number().int().min(0),
})

export const examListResponseSchema = z.object({
  data: z.object({
    exams: z.array(academicExamSchema),
  }),
  pagination: examPaginationSchema,
})

export const examDetailResponseSchema = z.object({
  data: z.object({
    exam: academicExamSchema,
  }),
})

export const examMutationResponseSchema = z.object({
  data: z
    .object({
      exam_id: uuidSchema.optional(),
      status: examStatusSchema.optional(),
      batch_count: z.coerce.number().int().min(0).optional(),
      paper_count: z.coerce.number().int().min(0).optional(),
      scheduled_at: z.string().optional(),
      eligible_students: z.coerce.number().int().min(0).optional(),
      published_question_count: z.coerce.number().int().min(0).optional(),
      exam: academicExamSchema,
    })
    .passthrough(),
})

export const publishOnlineResponseSchema = z.object({
  data: z
    .object({
      exam_id: uuidSchema.optional(),
      status: examStatusSchema.optional(),
      eligible_students: z.coerce.number().int().min(0).optional(),
      published_question_count: z.coerce.number().int().min(0).optional(),
      published_by: uuidSchema.nullable().optional(),
      exam: academicExamSchema.optional(),
    })
    .passthrough(),
})

export const examEligibilityRowSchema = z.object({
  exam_subject_id: uuidSchema,
  enrollment_id: uuidSchema,
  batch_assignment_id: uuidSchema,
  batch_id: uuidSchema,
  student_id: uuidSchema,
  enrollment_code: z.string(),
  first_name: z.string(),
  last_name: z.string(),
  attendance_status: examAttendanceStatusSchema.optional(),
})

export const examEligibilityResponseSchema = z.object({
  data: z.object({
    students: z.array(examEligibilityRowSchema),
    snapshot: z.boolean(),
  }),
  pagination: examPaginationSchema,
})

// BE-11 strict list query parameters (do NOT include unsupported keys like branch_id or purpose)
export const listExamsParamsSchema = z
  .object({
    status: examStatusSchema.optional(),
    exam_type: examTypeSchema.optional(),
    batch_id: uuidSchema.optional(),
    course_id: uuidSchema.optional(),
    start_from: isoDateSchema.optional(),
    start_through: isoDateSchema.optional(),
    search: z.string().trim().max(EXAM_SEARCH_MAX_LENGTH).optional(),
    limit: z.number().int().min(1).max(EXAM_MAX_PAGE_LIMIT).optional(),
    offset: z.number().int().min(0).optional(),
  })
  .strict()
  .refine(
    (value) =>
      !value.start_from ||
      !value.start_through ||
      value.start_through >= value.start_from,
    {
      path: ["start_through"],
      message: "End date filter must be on or after the start date filter.",
    }
  )

export const examEligibilityParamsSchema = z
  .object({
    limit: z.number().int().min(1).max(EXAM_MAX_PAGE_LIMIT).optional(),
    offset: z.number().int().min(0).optional(),
  })
  .strict()

export const createExamPayloadSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Examination name is required.")
      .max(
        EXAM_NAME_MAX_LENGTH,
        `Name must be at most ${EXAM_NAME_MAX_LENGTH} characters.`
      ),
    description: z
      .string()
      .trim()
      .max(
        EXAM_DESCRIPTION_MAX_LENGTH,
        `Description must be at most ${EXAM_DESCRIPTION_MAX_LENGTH} characters.`
      )
      .nullable()
      .optional(),
    exam_type: examTypeSchema,
    start_date: isoDateSchema,
    end_date: isoDateSchema,
  })
  .strict()
  .refine((value) => value.end_date >= value.start_date, {
    path: ["end_date"],
    message: "End date must be on or after the start date.",
  })

export const updateExamPayloadSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Examination name is required.")
      .max(
        EXAM_NAME_MAX_LENGTH,
        `Name must be at most ${EXAM_NAME_MAX_LENGTH} characters.`
      )
      .optional(),
    description: z
      .string()
      .trim()
      .max(
        EXAM_DESCRIPTION_MAX_LENGTH,
        `Description must be at most ${EXAM_DESCRIPTION_MAX_LENGTH} characters.`
      )
      .nullable()
      .optional(),
    exam_type: examTypeSchema.optional(),
    start_date: isoDateSchema.optional(),
    end_date: isoDateSchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be changed.",
  })

export const examFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Examination name is required.")
      .max(
        EXAM_NAME_MAX_LENGTH,
        `Name must be at most ${EXAM_NAME_MAX_LENGTH} characters.`
      ),
    description: z
      .string()
      .max(
        EXAM_DESCRIPTION_MAX_LENGTH,
        `Description must be at most ${EXAM_DESCRIPTION_MAX_LENGTH} characters.`
      ),
    exam_type: examTypeSchema,
    start_date: isoDateSchema,
    end_date: isoDateSchema,
  })
  .refine((value) => value.end_date >= value.start_date, {
    path: ["end_date"],
    message: "End date must be on or after the start date.",
  })

export const replaceExamBatchesPayloadSchema = z
  .object({
    batches: z
      .array(uuidSchema)
      .max(
        EXAM_BATCHES_MAX_COUNT,
        `At most ${EXAM_BATCHES_MAX_COUNT} participating batches can be assigned.`
      )
      .refine((ids) => new Set(ids).size === ids.length, {
        message: "Duplicate batches are not allowed.",
      }),
  })
  .strict()

export const examPaperInputSchema = z
  .object({
    subject_id: uuidSchema.nullable().optional(),
    title: z
      .string()
      .trim()
      .min(1, "Paper title is required.")
      .max(
        EXAM_PAPER_TITLE_MAX_LENGTH,
        `Paper title must be at most ${EXAM_PAPER_TITLE_MAX_LENGTH} characters.`
      ),
    max_marks: z
      .number()
      .positive("Max marks must be greater than zero.")
      .max(
        EXAM_MAX_MARKS_LIMIT,
        `Max marks cannot exceed ${EXAM_MAX_MARKS_LIMIT}.`
      ),
    passing_marks: z
      .number()
      .min(0, "Passing marks cannot be negative.")
      .max(
        EXAM_MAX_MARKS_LIMIT,
        `Passing marks cannot exceed ${EXAM_MAX_MARKS_LIMIT}.`
      )
      .nullable()
      .optional(),
    starts_at: offsetTimestampSchema.nullable().optional(),
    ends_at: offsetTimestampSchema.nullable().optional(),
    instructions: z
      .string()
      .trim()
      .max(
        EXAM_PAPER_INSTRUCTIONS_MAX_LENGTH,
        `Instructions must be at most ${EXAM_PAPER_INSTRUCTIONS_MAX_LENGTH} characters.`
      )
      .nullable()
      .optional(),
    sort_order: z.number().int().min(0).default(0),
  })
  .strict()
  .refine(
    (value) => value.passing_marks == null || value.passing_marks <= value.max_marks,
    {
      path: ["passing_marks"],
      message: "Passing marks cannot exceed max marks.",
    }
  )
  .refine((value) => (value.starts_at == null) === (value.ends_at == null), {
    path: ["ends_at"],
    message: "Start and end times must be provided together.",
  })
  .refine(
    (value) =>
      !value.starts_at ||
      !value.ends_at ||
      new Date(value.ends_at) > new Date(value.starts_at),
    {
      path: ["ends_at"],
      message: "End time must be after the start time.",
    }
  )

export const replaceExamPapersPayloadSchema = z
  .object({
    papers: z
      .array(examPaperInputSchema)
      .max(
        EXAM_PAPERS_MAX_COUNT,
        `At most ${EXAM_PAPERS_MAX_COUNT} papers can be added.`
      ),
  })
  .strict()

export const cancelExamPayloadSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .max(
        EXAM_CANCEL_REASON_MAX_LENGTH,
        `Cancellation reason must be at most ${EXAM_CANCEL_REASON_MAX_LENGTH} characters.`
      )
      .nullable()
      .optional(),
  })
  .strict()

// BE-16 Online Configuration
export const onlineExamConfigurationSchema = z
  .object({
    purpose: onlineExamPurposeSchema,
    availability_starts_at: offsetTimestampSchema,
    availability_ends_at: offsetTimestampSchema,
    duration_minutes: z.number().int().positive().nullable(),
    max_attempts: z.number().int().min(0).default(1),
    shuffle_questions: z.boolean().default(false),
    shuffle_options: z.boolean().default(false),
    result_visibility: resultVisibilitySchema,
    answer_visibility: answerVisibilitySchema,
  })
  .strict()
  .refine(
    (value) =>
      new Date(value.availability_ends_at) >
      new Date(value.availability_starts_at),
    {
      path: ["availability_ends_at"],
      message: "Availability end must be after availability start.",
    }
  )

export const configureOnlineExamResponseSchema = z.object({
  data: z
    .object({
      exam_id: uuidSchema.optional(),
      delivery_mode: examDeliveryModeSchema.optional(),
      purpose: onlineExamPurposeSchema.optional(),
    })
    .passthrough(),
})

// BE-16 Question Bank Read & Paper Selection
export const bankQuestionOptionSchema = z.object({
  id: uuidSchema,
  content: z.record(z.string(), z.unknown()),
})

export const bankQuestionSchema = z.object({
  id: uuidSchema,
  institute_id: uuidSchema,
  subject_id: uuidSchema,
  question_type: questionTypeSchema,
  content: z.record(z.string(), z.unknown()),
  options: z.array(bankQuestionOptionSchema),
  explanation: z.record(z.string(), z.unknown()).nullable().optional(),
  default_marks: z.coerce.number().positive(),
  default_negative_marks: z.coerce.number().min(0),
  status: z.string(),
  version: z.coerce.number().int().positive().optional(),
  created_at: z.string(),
  updated_at: z.string(),
})

export const bankQuestionResponseSchema = z.object({
  data: z.object({
    question: bankQuestionSchema,
  }),
})

export const createBankQuestionPayloadSchema = z
  .object({
    subject_id: uuidSchema,
    question_type: questionTypeSchema,
    content: z
      .object({
        text: z.string().trim().min(1, "Question text is required."),
      })
      .passthrough(),
    options: z
      .array(
        z
          .object({
            id: uuidSchema,
            content: z
              .object({
                text: z.string().trim().min(1, "Option text cannot be empty."),
              })
              .passthrough(),
          })
          .strict()
      )
      .min(2, "Provide at least 2 answer options.")
      .max(10, "At most 10 answer options are allowed."),
    correct_option_ids: z
      .array(uuidSchema)
      .min(1, "Select at least one correct answer option."),
    explanation: z.record(z.string(), z.unknown()).nullable().optional(),
    default_marks: z
      .number()
      .positive("Default marks must be greater than zero.")
      .max(EXAM_MAX_MARKS_LIMIT, `Marks cannot exceed ${EXAM_MAX_MARKS_LIMIT}.`)
      .default(1),
    default_negative_marks: z
      .number()
      .min(0, "Negative marks cannot be negative.")
      .max(EXAM_MAX_MARKS_LIMIT, `Negative marks cannot exceed ${EXAM_MAX_MARKS_LIMIT}.`)
      .default(0),
  })
  .strict()
  .superRefine((value, ctx) => {
    const optionIds = new Set(value.options.map((option) => option.id))
    if (optionIds.size !== value.options.length) {
      ctx.addIssue({
        code: "custom",
        path: ["options"],
        message: "Option identifiers must be unique.",
      })
    }
    if (value.correct_option_ids.some((id) => !optionIds.has(id))) {
      ctx.addIssue({
        code: "custom",
        path: ["correct_option_ids"],
        message: "Every correct answer must belong to the listed options.",
      })
    }
    if (new Set(value.correct_option_ids).size !== value.correct_option_ids.length) {
      ctx.addIssue({
        code: "custom",
        path: ["correct_option_ids"],
        message: "Duplicate correct answer IDs are not allowed.",
      })
    }
    if (
      value.question_type === "single_choice" &&
      value.correct_option_ids.length !== 1
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["correct_option_ids"],
        message: "Single-choice questions require exactly one correct option.",
      })
    }
  })

export const QUESTION_MIN_OPTIONS = 2
export const QUESTION_MAX_OPTIONS = 10

export function computeDraftQuestionSummary(
  items: Array<{
    question_type: "single_choice" | "multiple_choice"
    paper_id: string
    subject_id: string | null
    marks: number
    negative_marks: number
  }>
) {
  let singleCount = 0
  let multipleCount = 0
  let totalMaxMarks = 0
  let totalNegativeMarks = 0
  const byPaper: Record<
    string,
    { questions: number; maxMarks: number; negativeMarks: number; subjectId: string | null }
  > = {}
  const bySubject: Record<
    string,
    { questions: number; maxMarks: number; negativeMarks: number }
  > = {}

  for (const item of items) {
    if (item.question_type === "single_choice") singleCount += 1
    else multipleCount += 1

    const marks = Number.isFinite(item.marks) && item.marks > 0 ? item.marks : 0
    const neg =
      Number.isFinite(item.negative_marks) && item.negative_marks >= 0
        ? item.negative_marks
        : 0

    totalMaxMarks += marks
    totalNegativeMarks += neg

    const paperEntry = byPaper[item.paper_id] ?? {
      questions: 0,
      maxMarks: 0,
      negativeMarks: 0,
      subjectId: item.subject_id,
    }
    paperEntry.questions += 1
    paperEntry.maxMarks += marks
    paperEntry.negativeMarks += neg
    byPaper[item.paper_id] = paperEntry

    const subjectKey = item.subject_id ?? "__general__"
    const subjectEntry = bySubject[subjectKey] ?? {
      questions: 0,
      maxMarks: 0,
      negativeMarks: 0,
    }
    subjectEntry.questions += 1
    subjectEntry.maxMarks += marks
    subjectEntry.negativeMarks += neg
    bySubject[subjectKey] = subjectEntry
  }

  return {
    totalQuestions: items.length,
    singleChoiceCount: singleCount,
    multipleChoiceCount: multipleCount,
    totalMaxMarks: Math.round(totalMaxMarks * 100) / 100,
    totalNegativeMarks: Math.round(totalNegativeMarks * 100) / 100,
    byPaper,
    bySubject,
  }
}

export const bankQuestionsListResponseSchema = z.object({
  data: z.object({
    questions: z.array(bankQuestionSchema),
  }),
})

export const paperQuestionLinkInputSchema = z
  .object({
    question_id: uuidSchema,
    question_order: z.number().int().min(0),
    marks: z.number().positive("Marks must be greater than zero."),
    negative_marks: z
      .number()
      .min(0, "Negative marks cannot be negative.")
      .default(0),
  })
  .strict()

export const setPaperQuestionsPayloadSchema = z
  .object({
    questions: z
      .array(paperQuestionLinkInputSchema)
      .min(1, "Select at least one question for this paper.")
      .max(
        EXAM_PAPER_QUESTIONS_MAX_COUNT,
        `At most ${EXAM_PAPER_QUESTIONS_MAX_COUNT} questions can be attached to a paper.`
      ),
  })
  .strict()

export const setPaperQuestionsResponseSchema = z.object({
  data: z
    .object({
      exam_id: uuidSchema.optional(),
      paper_id: uuidSchema.optional(),
      question_count: z.coerce.number().int().min(0).optional(),
    })
    .passthrough(),
})

// BE-17 Question Analytics
export const questionAnalyticsItemSchema = z.object({
  question_id: uuidSchema,
  exam_subject_id: uuidSchema,
  question_order: z.coerce.number().int().min(0),
  question_type: questionTypeSchema,
  question: z.record(z.string(), z.unknown()),
  attempts: z.coerce.number().int().min(0),
  correct: z.coerce.number().int().min(0),
  incorrect: z.coerce.number().int().min(0),
  unanswered: z.coerce.number().int().min(0),
  accuracy_percentage: z.coerce.number().nullable(),
  option_selection_counts: z.record(z.string(), z.coerce.number().int().min(0)),
})

export const questionAnalyticsResponseSchema = z.object({
  data: z.object({
    attempt_basis: analyticsAttemptModeSchema,
    unique_participants: z.coerce.number().int().min(0),
    participating_students: z.coerce.number().int().min(0),
    completed_attempts: z.coerce.number().int().min(0),
    questions: z.array(questionAnalyticsItemSchema),
  }),
})

// BE-18 Rankings & Rewards
export const rankingConfigPayloadSchema = z
  .object({
    enabled: z.boolean(),
    scopes: z
      .array(rankingScopeSchema)
      .max(3, "At most 3 ranking scopes can be enabled.")
      .refine((scopes) => new Set(scopes).size === scopes.length, {
        message: "Duplicate ranking scopes are not allowed.",
      }),
    visibility: rankingVisibilitySchema.default("private"),
  })
  .strict()
  .refine((value) => (value.enabled ? value.scopes.length > 0 : value.scopes.length === 0), {
    path: ["scopes"],
    message: "Select at least one ranking scope when rankings are enabled.",
  })

export const finalizeRankingsPayloadSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(1, "Reason cannot be empty.")
      .max(EXAM_CANCEL_REASON_MAX_LENGTH)
      .optional(),
  })
  .strict()

export const leaderboardParamsSchema = z
  .object({
    scope_type: rankingScopeSchema,
    scope_id: uuidSchema.optional(),
    search: z.string().trim().max(EXAM_SEARCH_MAX_LENGTH).optional(),
    student_id: uuidSchema.optional(),
    limit: z.number().int().min(1).max(EXAM_MAX_PAGE_LIMIT).optional(),
    offset: z.number().int().min(0).optional(),
  })
  .strict()
  .refine(
    (value) => (value.scope_type === "institute") === (value.scope_id === undefined),
    {
      path: ["scope_id"],
      message: "Select a target batch or branch for non-institute scopes.",
    }
  )

export const examRewardSchema = z.object({
  id: uuidSchema,
  institute_id: uuidSchema,
  exam_id: uuidSchema,
  scope_type: rankingScopeSchema,
  batch_id: uuidSchema.nullable(),
  branch_id: uuidSchema.nullable(),
  rank_from: z.coerce.number().int().positive(),
  rank_through: z.coerce.number().int().positive(),
  name: z.string(),
  description: z.string().nullable(),
  value_amount: z.coerce.number().min(0).nullable(),
  currency: z.string().nullable(),
  status: rewardStatusSchema,
  created_by: uuidSchema,
  created_at: z.string(),
  published_at: z.string().nullable().optional(),
  cancelled_at: z.string().nullable().optional(),
  cancelled_by: uuidSchema.nullable().optional(),
  cancellation_reason: z.string().nullable().optional(),
})

export const examRewardsListResponseSchema = z.object({
  data: z.object({
    rewards: z.array(examRewardSchema),
  }),
})

export const examRewardResponseSchema = z.object({
  data: z.object({
    reward: examRewardSchema,
  }),
})

const currencySchema = z
  .string()
  .regex(/^[A-Z]{3}$/, "Use a 3-letter uppercase ISO currency code (e.g. INR).")

export const createExamRewardPayloadSchema = z
  .object({
    scope_type: rankingScopeSchema,
    scope_id: uuidSchema.optional(),
    rank_from: z.number().int().positive("Starting rank must be at least 1."),
    rank_through: z.number().int().positive("Ending rank must be at least 1."),
    name: z
      .string()
      .trim()
      .min(1, "Reward name is required.")
      .max(EXAM_REWARD_NAME_MAX_LENGTH),
    description: z
      .string()
      .trim()
      .max(EXAM_REWARD_DESCRIPTION_MAX_LENGTH)
      .nullable()
      .optional(),
    value_amount: z.number().min(0, "Value cannot be negative.").nullable().optional(),
    currency: currencySchema.nullable().optional(),
  })
  .strict()
  .refine(
    (value) => (value.scope_type === "institute") === (value.scope_id === undefined),
    {
      path: ["scope_id"],
      message: "Select a batch or branch for non-institute rewards.",
    }
  )
  .refine((value) => value.rank_through >= value.rank_from, {
    path: ["rank_through"],
    message: "Ending rank must be greater than or equal to starting rank.",
  })
  .refine(
    (value) => (value.value_amount == null) === (value.currency == null),
    {
      path: ["currency"],
      message: "Provide both reward value and currency, or leave both blank.",
    }
  )

export const updateExamRewardPayloadSchema = z
  .object({
    rank_from: z.number().int().positive("Starting rank must be at least 1."),
    rank_through: z.number().int().positive("Ending rank must be at least 1."),
    name: z
      .string()
      .trim()
      .min(1, "Reward name is required.")
      .max(EXAM_REWARD_NAME_MAX_LENGTH),
    description: z
      .string()
      .trim()
      .max(EXAM_REWARD_DESCRIPTION_MAX_LENGTH)
      .nullable()
      .optional(),
    value_amount: z.number().min(0, "Value cannot be negative.").nullable().optional(),
    currency: currencySchema.nullable().optional(),
  })
  .strict()
  .refine((value) => value.rank_through >= value.rank_from, {
    path: ["rank_through"],
    message: "Ending rank must be greater than or equal to starting rank.",
  })
  .refine(
    (value) => (value.value_amount == null) === (value.currency == null),
    {
      path: ["currency"],
      message: "Provide both reward value and currency, or leave both blank.",
    }
  )

export const cancelRewardPayloadSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(1, "Cancellation reason is required.")
      .max(EXAM_CANCEL_REASON_MAX_LENGTH),
  })
  .strict()

export const leaderboardEntryRewardSchema = z.object({
  id: uuidSchema.optional(),
  ranking_entry_id: uuidSchema,
  status: rewardAwardStatusSchema,
  academic_exam_rewards: z.object({
    id: uuidSchema,
    name: z.string(),
    description: z.string().nullable(),
    value_amount: z.coerce.number().nullable(),
    currency: z.string().nullable(),
    scope_type: rankingScopeSchema,
    rank_from: z.coerce.number().int().positive(),
    rank_through: z.coerce.number().int().positive(),
  }),
})

export const leaderboardEntrySchema = z.object({
  id: uuidSchema,
  student_id: uuidSchema,
  enrollment_id: uuidSchema,
  batch_id: uuidSchema,
  branch_id: uuidSchema,
  rank: z.coerce.number().int().positive(),
  obtained_marks: z.coerce.number(),
  maximum_marks: z.coerce.number().positive(),
  percentage: z.coerce.number(),
  students: z.object({
    id: uuidSchema,
    student_code: z.string().nullable().optional(),
    first_name: z.string(),
    last_name: z.string(),
    photo_url: z.string().nullable().optional(),
  }),
  rewards: z.array(leaderboardEntryRewardSchema).default([]),
})

export const leaderboardResponseSchema = z.object({
  data: z.object({
    ranking: z.object({
      scope_type: rankingScopeSchema,
      scope_id: uuidSchema.nullable(),
      version: z.coerce.number().int().positive(),
      finalized_at: z.string(),
      participant_count: z.coerce.number().int().min(0),
    }),
    entries: z.array(leaderboardEntrySchema),
  }),
  pagination: examPaginationSchema,
})

export function getExamKind(
  exam: Pick<z.infer<typeof academicExamSchema>, "delivery_mode" | "purpose">
): z.infer<typeof examKindSchema> {
  if (exam.delivery_mode === "online") {
    return exam.purpose === "practice" ? "practice" : "online_competitive"
  }
  return "offline"
}

export function getLifecycleActionsForExam(
  exam: Pick<z.infer<typeof academicExamSchema>, "status" | "delivery_mode">
): Array<"schedule" | "publish_online" | "start" | "complete" | "cancel"> {
  switch (exam.status) {
    case "draft":
      return exam.delivery_mode === "online"
        ? ["publish_online", "cancel"]
        : ["schedule", "cancel"]
    case "scheduled":
      return ["start", "cancel"]
    case "in_progress":
      return ["complete", "cancel"]
    case "completed":
    case "cancelled":
      return []
  }
}

export function normalizeListExamsParams(params?: {
  status?: string
  exam_type?: string
  batch_id?: string
  course_id?: string
  start_from?: string
  start_through?: string
  search?: string
  limit?: number
  offset?: number
}) {
  const raw: Record<string, unknown> = {}
  if (params?.status) raw.status = params.status
  if (params?.exam_type) raw.exam_type = params.exam_type
  if (params?.batch_id) raw.batch_id = params.batch_id
  if (params?.course_id) raw.course_id = params.course_id
  if (params?.start_from) raw.start_from = params.start_from
  if (params?.start_through) raw.start_through = params.start_through
  const trimmedSearch = params?.search?.trim()
  if (trimmedSearch) raw.search = trimmedSearch
  if (params?.limit !== undefined) raw.limit = params.limit
  if (params?.offset !== undefined) raw.offset = params.offset
  return listExamsParamsSchema.parse(raw)
}

export function buildCreateExamPayload(values: z.infer<typeof examFormSchema>) {
  const description = values.description.trim()
  return createExamPayloadSchema.parse({
    name: values.name.trim(),
    description: description ? description : null,
    exam_type: values.exam_type,
    start_date: values.start_date,
    end_date: values.end_date,
  })
}

export function buildUpdateExamPatch(
  existing: Pick<
    z.infer<typeof academicExamSchema>,
    "name" | "description" | "exam_type" | "start_date" | "end_date"
  >,
  values: z.infer<typeof examFormSchema>
) {
  const patch: Record<string, unknown> = {}
  const trimmedName = values.name.trim()
  const trimmedDescription = values.description.trim()
  const nextDescription = trimmedDescription ? trimmedDescription : null

  if (trimmedName !== existing.name) patch.name = trimmedName
  if (nextDescription !== (existing.description ?? null)) {
    patch.description = nextDescription
  }
  if (values.exam_type !== existing.exam_type) patch.exam_type = values.exam_type
  if (values.start_date !== existing.start_date) patch.start_date = values.start_date
  if (values.end_date !== existing.end_date) patch.end_date = values.end_date

  return patch
}

export function getQuestionText(content: Record<string, unknown> | undefined): string {
  if (!content) return "Untitled question"
  const text = content.text
  if (typeof text === "string" && text.trim()) return text.trim()
  const prompt = content.prompt
  if (typeof prompt === "string" && prompt.trim()) return prompt.trim()
  return "Structured question"
}
