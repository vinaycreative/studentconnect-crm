import { z } from "zod"

const uuid = z.string().uuid()
const scopeType = z.enum(["batch", "branch", "institute"])
const rankingEntrySchema = z.object({ id: uuid, student_id: uuid, enrollment_id: uuid, batch_id: uuid.nullable(), branch_id: uuid.nullable(), rank: z.number().int().positive(), obtained_marks: z.number(), maximum_marks: z.number(), percentage: z.number(), students: z.object({ id: uuid, student_code: z.string(), first_name: z.string(), last_name: z.string().nullable(), photo_url: z.string().nullable() }), rewards: z.array(z.object({ ranking_entry_id: uuid, status: z.string(), academic_exam_rewards: z.object({ id: uuid, name: z.string(), description: z.string().nullable(), value_amount: z.number().nullable(), currency: z.string().nullable(), scope_type: scopeType, rank_from: z.number(), rank_through: z.number() }) })).default([]) }).passthrough()

export const leaderboardSchema = z.object({ data: z.object({ ranking: z.object({ scope_type: scopeType, scope_id: uuid.nullable(), version: z.number(), finalized_at: z.string(), participant_count: z.number() }), entries: z.array(rankingEntrySchema) }), pagination: z.object({ total: z.number(), limit: z.number(), offset: z.number() }) })

const rewardSchema = z.object({ id: uuid, scope_type: scopeType, batch_id: uuid.nullable().optional(), branch_id: uuid.nullable().optional(), rank_from: z.number(), rank_through: z.number(), name: z.string(), description: z.string().nullable(), value_amount: z.coerce.number().nullable(), currency: z.string().nullable(), status: z.string().optional() }).passthrough().transform((reward) => ({ ...reward, scope_id: reward.scope_type === "batch" ? reward.batch_id ?? null : reward.scope_type === "branch" ? reward.branch_id ?? null : null }))
export const rewardsSchema = z.object({ data: z.object({ rewards: z.array(rewardSchema) }) })
export type ExamReward = z.infer<typeof rewardsSchema>["data"]["rewards"][number]
export type ExamLeaderboard = z.infer<typeof leaderboardSchema>["data"] & { pagination: z.infer<typeof leaderboardSchema>["pagination"] }
