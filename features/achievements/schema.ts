import { z } from "zod"

const uuid = z.string().uuid()
export const achievementStatuses = ["verified", "approved", "published", "unpublished", "invalidated"] as const
export const achievementCategories = ["exam_rank", "reward_recognition"] as const
export const achievementScopes = ["batch", "branch", "institute"] as const
export const publicAchievementFields = ["name", "exam", "rank", "marks", "percentage", "achievement_date", "course", "batch", "reward", "headline"] as const

const consentSchema = z.object({
  id: uuid,
  consenting_party_type: z.enum(["student", "guardian"]),
  permitted_fields: z.array(z.string()),
  status: z.enum(["active", "withdrawn"]),
  granted_at: z.string(),
  withdrawn_at: z.string().nullable(),
}).passthrough()

export const achievementSchema = z.object({
  id: uuid,
  student_id: uuid,
  ranking_entry_id: uuid,
  category: z.enum(achievementCategories),
  reward_award_id: uuid.nullable(),
  status: z.enum(achievementStatuses),
  verified_at: z.string(),
  approved_by: uuid.nullable(),
  approved_at: z.string().nullable(),
  published_at: z.string().nullable(),
  unpublished_at: z.string().nullable(),
  invalidated_at: z.string().nullable(),
  invalidation_reason: z.string().nullable(),
  is_featured: z.boolean(),
  display_order: z.number().int(),
  publish_starts_at: z.string().nullable(),
  publish_ends_at: z.string().nullable(),
  public_display: z.record(z.string(), z.unknown()),
  created_at: z.string(),
  updated_at: z.string(),
  academic_exam_ranking_entries: z.object({
    rank: z.number().int(),
    obtained_marks: z.number(),
    maximum_marks: z.number(),
    percentage: z.number(),
    batch_id: uuid,
    branch_id: uuid,
    enrollment_id: uuid,
    academic_exam_rankings: z.object({
      id: uuid,
      exam_id: uuid,
      scope_type: z.enum(achievementScopes),
      version: z.number().int(),
      status: z.string(),
      finalized_at: z.string(),
      participant_count: z.number().int(),
      academic_exams: z.object({ name: z.string(), purpose: z.string(), results_published_at: z.string().nullable() }).passthrough(),
    }).passthrough(),
    student_enrollments: z.object({ course_id: uuid }).passthrough(),
  }).passthrough(),
  students: z.object({ first_name: z.string(), last_name: z.string().nullable(), student_code: z.string() }).passthrough(),
  student_achievement_consents: z.array(consentSchema).default([]),
}).passthrough()

const paginationSchema = z.object({ total: z.number().int().nonnegative(), limit: z.number().int().positive(), offset: z.number().int().nonnegative() })
export const achievementListResponseSchema = z.object({ data: z.object({ achievements: z.array(achievementSchema) }), pagination: paginationSchema })
export const achievementDetailResponseSchema = z.object({ data: z.object({ achievement: achievementSchema }) })
export const studentAchievementSchema = z.object({
  id: uuid,
  category: z.enum(achievementCategories),
  status: z.enum(achievementStatuses),
  verified_at: z.string(),
  approved_at: z.string().nullable(),
  published_at: z.string().nullable(),
  unpublished_at: z.string().nullable(),
  invalidated_at: z.string().nullable(),
  invalidation_reason: z.string().nullable(),
  public_display: z.record(z.string(), z.unknown()),
  created_at: z.string(),
  academic_exam_ranking_entries: z.object({
    rank: z.number().int(),
    obtained_marks: z.number(),
    maximum_marks: z.number(),
    percentage: z.number(),
    batch_id: uuid,
    branch_id: uuid,
    academic_exam_rankings: z.object({
      scope_type: z.enum(achievementScopes),
      version: z.number().int(),
      status: z.string(),
      finalized_at: z.string(),
      academic_exams: z.object({ id: uuid, name: z.string() }).passthrough(),
    }).passthrough(),
  }).passthrough(),
  student_achievement_consents: z.array(z.object({ status: z.enum(["active", "withdrawn"]), permitted_fields: z.array(z.string()), granted_at: z.string(), withdrawn_at: z.string().nullable() }).passthrough()).default([]),
}).passthrough()
export const studentAchievementListResponseSchema = z.object({ data: z.object({ achievements: z.array(studentAchievementSchema) }), pagination: paginationSchema })
export const publicAchievementsResponseSchema = z.object({ data: z.object({ achievements: z.array(z.record(z.string(), z.unknown())), total: z.number().int().nonnegative(), limit: z.number().int().positive(), offset: z.number().int().nonnegative() }) })

export const achievementFiltersSchema = z.object({
  limit: z.number().int().min(1).max(100).default(20),
  offset: z.number().int().nonnegative().default(0),
  exam_id: uuid.optional(),
  student_id: uuid.optional(),
  course_id: uuid.optional(),
  batch_id: uuid.optional(),
  branch_id: uuid.optional(),
  scope_type: z.enum(achievementScopes).optional(),
  rank: z.number().int().positive().optional(),
  status: z.enum(achievementStatuses).optional(),
  category: z.enum(achievementCategories).optional(),
  featured: z.boolean().optional(),
}).strict()

export const publishAchievementSchema = z.object({
  fields: z.array(z.enum([...publicAchievementFields, "photo"] as const)).min(3).max(11),
  headline: z.string().trim().max(200).optional(),
  is_featured: z.boolean().default(false),
  display_order: z.number().int().min(0).max(100000).default(0),
  publish_starts_at: z.iso.datetime({ offset: true }).nullable().optional(),
  publish_ends_at: z.iso.datetime({ offset: true }).nullable().optional(),
}).strict().refine((value) => !value.publish_starts_at || !value.publish_ends_at || value.publish_ends_at > value.publish_starts_at, { path: ["publish_ends_at"], message: "End time must be later than start time." }).refine((value) => new Set(value.fields).size === value.fields.length, { path: ["fields"], message: "Choose each public field only once." }).refine((value) => value.fields.includes("name") && value.fields.includes("exam") && value.fields.includes("rank"), { path: ["fields"], message: "Name, examination, and rank are required." }).refine((value) => !value.fields.includes("photo"), { path: ["fields"], message: "Student photo publishing is not available yet." })

export const guardianConsentSchema = z.object({
  guardian_name: z.string().trim().min(1).max(200),
  relationship: z.string().trim().min(1).max(80),
  document_id: uuid,
  fields: z.array(z.enum(publicAchievementFields)).min(1),
}).strict().refine((value) => new Set(value.fields).size === value.fields.length, { path: ["fields"], message: "Choose each consent field only once." })

export type Achievement = z.infer<typeof achievementSchema>
export type StudentAchievement = z.infer<typeof studentAchievementSchema>
export type AchievementFilters = z.input<typeof achievementFiltersSchema>
export type PublishAchievementInput = z.input<typeof publishAchievementSchema>
export type GuardianConsentInput = z.input<typeof guardianConsentSchema>
export type PublicAchievement = z.infer<typeof publicAchievementsResponseSchema>["data"]["achievements"][number]
