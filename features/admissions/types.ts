import type { z } from "zod"
import type { batchAssignmentSchema, createAdmissionPayloadSchema, enrollmentDetailSchema, enrollmentSchema, listEnrollmentsParamsSchema } from "./schema"
export type Enrollment = z.infer<typeof enrollmentSchema>
export type EnrollmentDetail = z.infer<typeof enrollmentDetailSchema>
export type ListEnrollmentsParams = z.infer<typeof listEnrollmentsParamsSchema>
export type CreateAdmissionInput = z.infer<typeof createAdmissionPayloadSchema>
export type BatchAssignment = z.infer<typeof batchAssignmentSchema>
export type BatchAssignmentInput = { batch_id: string; start_date?: string; roll_number?: string | null; change_reason?: string | null; branch_id?: string | null }
export type EnrollmentStatus = z.infer<typeof enrollmentSchema>["status"]
export type EnrollmentStatusInput = { status: EnrollmentStatus; effective_date?: string; cancellation_reason?: string | null }
export type EnrollmentsListResult = { data: { enrollments: Enrollment[] }; pagination: { total: number; limit: number; offset: number } }
