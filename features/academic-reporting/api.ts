import { z } from "zod"
import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"
import { batchReportResponseSchema, courseReportResponseSchema, dateFiltersSchema, overviewResponseSchema, studentReportResponseSchema, subjectReportResponseSchema } from "./schema"

const uuid = z.string().uuid()
function root(instituteId: string) { if (!env.NEXT_PUBLIC_API_BASE_URL) throw new HttpError("API base URL is not configured.", { code: "CONFIG_ERROR" }); return `/institutes/${uuid.parse(instituteId)}/academic-reports` }
export async function getAcademicOverview(instituteId: string, filters: { branch_id?: string; from_date?: string; to_date?: string }, signal?: AbortSignal) {
  const query = dateFiltersSchema.extend({ branch_id: uuid.optional() }).parse(filters)
  const { data } = await http.get(`${root(instituteId)}/overview`, { params: query, signal, instituteId }); return overviewResponseSchema.parse(data).data
}
export async function getBatchAcademicReport(instituteId: string, batchId: string, filters: { exam_id?: string; subject_id?: string; from_date?: string; to_date?: string; limit?: number; offset?: number }, signal?: AbortSignal) {
  const query = dateFiltersSchema.extend({ exam_id: uuid.optional(), subject_id: uuid.optional(), limit: z.number().int().min(1).max(100).default(50), offset: z.number().int().nonnegative().default(0) }).parse(filters)
  const { data } = await http.get(`${root(instituteId)}/batches/${uuid.parse(batchId)}`, { params: query, signal, instituteId }); return batchReportResponseSchema.parse(data)
}
export async function getCourseAcademicReport(instituteId: string, courseId: string, filters: { subject_id?: string; from_date?: string; to_date?: string }, signal?: AbortSignal) {
  const query = dateFiltersSchema.extend({ subject_id: uuid.optional() }).parse(filters)
  const { data } = await http.get(`${root(instituteId)}/courses/${uuid.parse(courseId)}`, { params: query, signal, instituteId }); return courseReportResponseSchema.parse(data).data
}
export async function getSubjectAcademicReport(instituteId: string, subjectId: string, filters: { course_id?: string; batch_id?: string; from_date?: string; to_date?: string }, signal?: AbortSignal) {
  const query = dateFiltersSchema.extend({ course_id: uuid.optional(), batch_id: uuid.optional() }).parse(filters)
  const { data } = await http.get(`${root(instituteId)}/subjects/${uuid.parse(subjectId)}`, { params: query, signal, instituteId }); return subjectReportResponseSchema.parse(data).data
}
export async function getStudentAcademicReport(instituteId: string, studentId: string, filters: { course_id?: string; batch_id?: string; subject_id?: string; from_date?: string; to_date?: string }, signal?: AbortSignal) {
  const query = dateFiltersSchema.extend({ course_id: uuid.optional(), batch_id: uuid.optional(), subject_id: uuid.optional() }).parse(filters)
  const { data } = await http.get(`${root(instituteId)}/students/${uuid.parse(studentId)}`, { params: query, signal, instituteId }); return studentReportResponseSchema.parse(data).data
}
