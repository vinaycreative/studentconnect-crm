"use client"

import { useQuery } from "@tanstack/react-query"
import { useInstitute } from "@/features/institutes"
import { HttpError, isRequestCanceledError } from "@/lib/http"
import { getAssignment, getAssignmentSummary, getSubmission, listAssignments, listStudentAcademicAssignments, listSubmissions } from "../api"
import { ASSIGNMENT_API_LIMIT, type AssignmentListParams } from "../schema"
import { academicAssignmentKeys } from "../keys"

const retry = (count: number, error: unknown) => isRequestCanceledError(error) ? false : error instanceof HttpError && [400, 401, 403, 404].includes(error.status ?? 0) ? false : count < 1
export function useAssignments(params: AssignmentListParams, options?: { enabled?: boolean }) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({
    queryKey: academicAssignmentKeys.list(instituteId, params),
    queryFn: async ({ signal }) => {
      if (!instituteId) throw new HttpError("Active institute UUID is required.", { code: "INSTITUTE_CONTEXT_MISSING" })
      const rows = []
      let offset = 0
      let total = 0
      do {
        const page = await listAssignments(instituteId, { ...params, limit: ASSIGNMENT_API_LIMIT, offset }, signal)
        rows.push(...page.data.assignments)
        total = page.pagination.total
        if (!page.data.assignments.length) break
        offset += page.data.assignments.length
      } while (offset < total)
      return rows
    },
    enabled: Boolean(instituteId) && isReady && !isSwitching && (options?.enabled ?? true), staleTime: 30_000, retry,
  })
}
export function useAssignmentDetails(id: string | null, options?: { enabled?: boolean }) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({ queryKey: academicAssignmentKeys.detail(instituteId, id), queryFn: () => instituteId && id ? getAssignment(instituteId, id) : Promise.reject(new HttpError("Assignment ID is required.", { code: "VALIDATION_ERROR" })), enabled: Boolean(instituteId && id) && isReady && !isSwitching && (options?.enabled ?? true), retry })
}
export function useAssignmentSubmissions(id: string | null, options?: { enabled?: boolean }) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({ queryKey: academicAssignmentKeys.submissions(instituteId, id, 100, 0), queryFn: async ({ signal }) => {
    if (!instituteId || !id) throw new HttpError("Assignment ID is required.", { code: "VALIDATION_ERROR" })
    const all = []
    let offset = 0
    let total = 0
    do {
      const page = await listSubmissions(instituteId, id, 100, offset, signal)
      all.push(...page.data.submissions)
      total = page.pagination.total
      offset += page.data.submissions.length
      if (!page.data.submissions.length) break
    } while (offset < total)
    return { data: { submissions: all }, pagination: { total, limit: 100, offset: 0 } }
  }, enabled: Boolean(instituteId && id) && isReady && !isSwitching && (options?.enabled ?? true), retry })
}
export function useAssignmentSummary(id: string | null, options?: { enabled?: boolean }) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({ queryKey: academicAssignmentKeys.summary(instituteId, id), queryFn: ({ signal }) => instituteId && id ? getAssignmentSummary(instituteId, id, signal) : Promise.reject(new HttpError("Assignment ID is required.", { code: "VALIDATION_ERROR" })), enabled: Boolean(instituteId && id) && isReady && !isSwitching && (options?.enabled ?? true), retry })
}
export function useSubmissionDetails(assignmentId: string | null, submissionId: string | null, options?: { enabled?: boolean }) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({ queryKey: academicAssignmentKeys.submission(instituteId, assignmentId, submissionId), queryFn: ({ signal }) => instituteId && assignmentId && submissionId ? getSubmission(instituteId, assignmentId, submissionId, signal) : Promise.reject(new HttpError("Submission ID is required.", { code: "VALIDATION_ERROR" })), enabled: Boolean(instituteId && assignmentId && submissionId) && isReady && !isSwitching && (options?.enabled ?? true), retry })
}
export function useStudentAcademicAssignments(studentId: string | null, status?: "published" | "closed", options?: { enabled?: boolean }) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({ queryKey: academicAssignmentKeys.student(instituteId, studentId, status), queryFn: async ({ signal }) => {
    if (!instituteId || !studentId) throw new HttpError("Student ID is required.", { code: "VALIDATION_ERROR" })
    const assignments = []
    let offset = 0
    let total = 0
    do {
      const page = await listStudentAcademicAssignments(instituteId, studentId, { status, limit: ASSIGNMENT_API_LIMIT, offset }, signal)
      assignments.push(...page.data.assignments)
      total = page.pagination.total
      if (!page.data.assignments.length) break
      offset += page.data.assignments.length
    } while (offset < total)
    return { data: { assignments }, pagination: { total, limit: ASSIGNMENT_API_LIMIT, offset: 0 } }
  }, enabled: Boolean(instituteId && studentId) && isReady && !isSwitching && (options?.enabled ?? true), staleTime: 30_000, retry })
}
