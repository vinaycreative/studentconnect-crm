import { z } from "zod"
import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"
import { assignmentDetailResponseSchema, assignmentListParamsSchema, assignmentListResponseSchema, assignmentMutationResponseSchema, assignmentPayloadSchema, evaluationPayloadSchema, evaluationResponseSchema, studentAcademicAssignmentsParamsSchema, studentAcademicAssignmentsResponseSchema, submissionDetailResponseSchema, submissionListResponseSchema, summaryResponseSchema, targetsPayloadSchema } from "./schema"
import type { AssignmentListParams, AssignmentPayload, AssignmentTargetInput, EvaluationPayload } from "./schema"

const uuid = z.string().uuid()
function configured() { if (!env.NEXT_PUBLIC_API_BASE_URL) throw new HttpError("API base URL is not configured.", { code: "CONFIG_ERROR" }) }
function path(instituteId: string, suffix = "") { return `/institutes/${uuid.parse(instituteId)}/academic-assignments${suffix}` }

export async function listAssignments(instituteId: string, params: AssignmentListParams, signal?: AbortSignal) {
  configured()
  const validated = assignmentListParamsSchema.parse(params)
  const { data } = await http.get(path(instituteId), { params: validated, signal, instituteId })
  return assignmentListResponseSchema.parse(data)
}
export async function getAssignment(instituteId: string, assignmentId: string, signal?: AbortSignal) {
  configured()
  const { data } = await http.get(path(instituteId, `/${uuid.parse(assignmentId)}`), { signal, instituteId })
  return assignmentDetailResponseSchema.parse(data).data.assignment
}
export async function createAssignment(instituteId: string, input: AssignmentPayload) {
  configured()
  const payload = assignmentPayloadSchema.parse(input)
  const { data } = await http.post(path(instituteId), payload, { instituteId })
  return assignmentMutationResponseSchema.parse(data).data.assignment
}
export async function updateAssignment(instituteId: string, assignmentId: string, input: Partial<AssignmentPayload>) {
  configured()
  const payload = assignmentPayloadSchema.partial().refine((value) => Object.keys(value).length > 0).parse(input)
  const { data } = await http.patch(path(instituteId, `/${uuid.parse(assignmentId)}`), payload, { instituteId })
  return assignmentMutationResponseSchema.parse(data).data.assignment
}
export async function setAssignmentTargets(instituteId: string, assignmentId: string, targets: AssignmentTargetInput[]) {
  configured()
  const payload = targetsPayloadSchema.parse({ targets })
  const { data } = await http.put(path(instituteId, `/${uuid.parse(assignmentId)}/targets`), payload, { instituteId })
  return assignmentMutationResponseSchema.parse(data).data.assignment
}
export async function transitionAssignment(instituteId: string, assignmentId: string, action: "publish" | "close" | "cancel" | "archive") {
  configured()
  const { data } = await http.post(path(instituteId, `/${uuid.parse(assignmentId)}/${action}`), undefined, { instituteId })
  return assignmentMutationResponseSchema.parse(data).data.assignment
}
export async function listSubmissions(instituteId: string, assignmentId: string, limit: number, offset: number, signal?: AbortSignal) {
  configured()
  const { data } = await http.get(path(instituteId, `/${uuid.parse(assignmentId)}/submissions`), { params: { limit, offset }, signal, instituteId })
  return submissionListResponseSchema.parse(data)
}
export async function getSubmission(instituteId: string, assignmentId: string, submissionId: string, signal?: AbortSignal) {
  configured()
  const { data } = await http.get(path(instituteId, `/${uuid.parse(assignmentId)}/submissions/${uuid.parse(submissionId)}`), { signal, instituteId })
  return submissionDetailResponseSchema.parse(data).data.submission
}
export async function getAssignmentSummary(instituteId: string, assignmentId: string, signal?: AbortSignal) {
  configured()
  const { data } = await http.get(path(instituteId, `/${uuid.parse(assignmentId)}/summary`), { signal, instituteId })
  return summaryResponseSchema.parse(data).data.summary
}
export async function evaluateSubmission(instituteId: string, assignmentId: string, submissionId: string, input: EvaluationPayload) {
  configured()
  const payload = evaluationPayloadSchema.parse(input)
  const { data } = await http.post(path(instituteId, `/${uuid.parse(assignmentId)}/submissions/${uuid.parse(submissionId)}/evaluation`), payload, { instituteId })
  return evaluationResponseSchema.parse(data).data
}
export async function listStudentAcademicAssignments(instituteId: string, studentId: string, params: { status?: "published" | "closed"; limit?: number; offset?: number }, signal?: AbortSignal) {
  configured()
  const validated = studentAcademicAssignmentsParamsSchema.parse(params)
  const { data } = await http.get(`/institutes/${uuid.parse(instituteId)}/students/${uuid.parse(studentId)}/academic-assignments`, { params: validated, signal, instituteId })
  return studentAcademicAssignmentsResponseSchema.parse(data)
}
