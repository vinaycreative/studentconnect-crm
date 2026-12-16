import type { z } from "zod"
import type { documentSchema, listStudentsParamsSchema, studentOverviewSchema, studentSchema } from "./schema"
export type Student = z.infer<typeof studentSchema>
export type StudentDocument = z.infer<typeof documentSchema>
export type ListStudentsParams = z.infer<typeof listStudentsParamsSchema>
export type { StudentInput, StudentUpdateInput } from "./schema"
export type StudentListResult = { data: { students: Student[] }; pagination: { total: number; limit: number; offset: number } }
export type StudentOverview = z.infer<typeof studentOverviewSchema>
