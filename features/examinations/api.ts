import { z } from "zod"
import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"
import { questionAnalyticsResponseSchema, type QuestionAnalytics } from "./analytics"
import { examBatchesPayloadSchema, examConfigurationPayloadSchema, examCreatePayloadSchema, examListParamsSchema, examPapersPayloadSchema, examSchema, examUpdatePayloadSchema, type ExamConfigurationInput, type ExamCreateInput, type ExamListParams, type ExamPaperInput } from "./schema"
import { examQuestionsPayloadSchema, questionCreatePayloadSchema, type AcademicQuestion, type ExamQuestionInput, type QuestionCreateInput } from "./questions"
import { examResultsResponseSchema, examResultsSummaryResponseSchema, examResultEventsResponseSchema, marksEntriesPayloadSchema, resultCorrectionPayloadSchema, studentExamResultsResponseSchema, type ExamResultFilters, type MarkEntry } from "./results-schema"
import { leaderboardSchema, rewardsSchema, type ExamReward } from "./rankings-schema"

const uuid = z.string().uuid()
const examListSchema = z.object({ data: z.object({ exams: z.array(examSchema) }), pagination: z.object({ total: z.number(), limit: z.number(), offset: z.number() }) })
const examDetailSchema = z.object({ data: z.object({ exam: examSchema }) })
const onlineConfigurationResultSchema = z.object({ data: z.object({ exam_id: uuid, delivery_mode: z.literal("online"), purpose: z.enum(["competitive", "practice"]) }) })
const onlinePublicationResultSchema = z.object({ data: z.object({ exam_id: uuid, status: z.literal("scheduled") }).passthrough() })
function root(id: string) { if (!env.NEXT_PUBLIC_API_BASE_URL) throw new HttpError("API base URL is not configured.", { code: "CONFIG_ERROR" }); return `/institutes/${uuid.parse(id)}/academic-exams` }
function item(id: string, examId: string, suffix = "") { return `${root(id)}/${uuid.parse(examId)}${suffix}` }
export async function listExams(instituteId: string, params: ExamListParams, signal?: AbortSignal) {
  const query = examListParamsSchema.parse(params)
  const { data } = await http.get(root(instituteId), { params: query, signal, instituteId }); return examListSchema.parse(data)
}
export async function getExam(instituteId: string, examId: string, signal?: AbortSignal) {
  const { data } = await http.get(item(instituteId, examId), { signal, instituteId }); return examDetailSchema.parse(data).data.exam
}
export async function getQuestionAnalytics(instituteId: string, examId: string, attempts: "all" | "first" | "latest", signal?: AbortSignal): Promise<QuestionAnalytics> {
  const { data } = await http.get(item(instituteId, examId, "/question-analytics"), { params: { attempts }, signal, instituteId })
  return questionAnalyticsResponseSchema.parse(data).data
}
export async function getExamResults(instituteId: string, examId: string, filters: ExamResultFilters, signal?: AbortSignal) {
  const { data } = await http.get(item(instituteId, examId, "/results"), { params: filters, signal, instituteId })
  return examResultsResponseSchema.parse(data)
}
export async function getExamResultsSummary(instituteId: string, examId: string, signal?: AbortSignal) {
  const { data } = await http.get(item(instituteId, examId, "/results/summary"), { signal, instituteId })
  return examResultsSummaryResponseSchema.parse(data).data.summary
}
export async function getExamResultEvents(instituteId: string, examId: string, resultId: string, signal?: AbortSignal) {
  const { data } = await http.get(item(instituteId, examId, "/results/events"), { params: { result_id: resultId, limit: 100, offset: 0 }, signal, instituteId })
  return examResultEventsResponseSchema.parse(data).data.events
}
export async function saveExamResultMarks(instituteId: string, examId: string, entries: MarkEntry[]) {
  const payload = marksEntriesPayloadSchema.parse({ entries })
  const { data } = await http.put(item(instituteId, examId, "/results/marks"), payload, { instituteId }); return data
}
export async function reviewExamResults(instituteId: string, examId: string) {
  const { data } = await http.post(item(instituteId, examId, "/results/review"), {}, { instituteId }); return data
}
export async function publishExamResults(instituteId: string, examId: string, reason?: string) {
  const { data } = await http.post(item(instituteId, examId, "/results/publish"), reason ? { reason } : {}, { instituteId }); return data
}
export async function correctExamResult(instituteId: string, examId: string, resultId: string, input: { attendance_status: "present" | "absent" | "excused"; marks_obtained?: number | null; remarks?: string | null; reason: string }) {
  const payload = resultCorrectionPayloadSchema.parse(input)
  const { data } = await http.post(item(instituteId, examId, `/results/${uuid.parse(resultId)}/correct`), payload, { instituteId }); return data
}
export async function getStudentPublishedExamResults(instituteId: string, studentId: string, signal?: AbortSignal) {
  const { data } = await http.get(`${root(instituteId).replace(/academic-exams$/, `students/${uuid.parse(studentId)}/exam-results`)}`, { params: { limit: 100, offset: 0 }, signal, instituteId })
  return studentExamResultsResponseSchema.parse(data)
}
export async function createExam(instituteId: string, input: ExamCreateInput) {
  const payload = examCreatePayloadSchema.parse(input)
  const { data } = await http.post(root(instituteId), payload, { instituteId }); return examDetailSchema.parse(data).data.exam
}
export async function updateExam(instituteId: string, examId: string, input: Partial<ExamCreateInput>) {
  const payload = examUpdatePayloadSchema.parse(input)
  const { data } = await http.patch(item(instituteId, examId), payload, { instituteId }); return examDetailSchema.parse(data).data.exam
}
export async function setExamBatches(instituteId: string, examId: string, batches: string[]) {
  const payload = examBatchesPayloadSchema.parse({ batches })
  const { data } = await http.put(item(instituteId, examId, "/batches"), payload, { instituteId }); return examDetailSchema.parse(data).data.exam
}
export async function setExamPapers(instituteId: string, examId: string, papers: ExamPaperInput[]) {
  const payload = examPapersPayloadSchema.parse({ papers })
  const { data } = await http.put(item(instituteId, examId, "/papers"), payload, { instituteId }); return examDetailSchema.parse(data).data.exam
}
export async function setExamConfiguration(instituteId: string, examId: string, configuration: ExamConfigurationInput) {
  const payload = examConfigurationPayloadSchema.parse(configuration)
  const { data } = await http.put(item(instituteId, examId, "/configuration"), payload, { instituteId }); return onlineConfigurationResultSchema.parse(data).data
}
export async function transitionExam(instituteId: string, examId: string, action: "schedule" | "start" | "complete" | "cancel") {
  const { data } = await http.post(item(instituteId, examId, `/${action}`), undefined, { instituteId }); return examDetailSchema.parse(data).data.exam
}
export async function publishOnlineExam(instituteId: string, examId: string) {
  const { data } = await http.post(item(instituteId, examId, "/publish-online"), undefined, { instituteId }); return onlinePublicationResultSchema.parse(data).data
}
const questionSchema = z.object({ id: uuid, subject_id: uuid, question_type: z.enum(["single_choice", "multiple_choice"]), content: z.record(z.string(), z.unknown()), options: z.array(z.object({ id: uuid, content: z.record(z.string(), z.unknown()) })), explanation: z.record(z.string(), z.unknown()).nullable().optional(), default_marks: z.number(), default_negative_marks: z.number(), status: z.string(), version: z.number(), created_at: z.string(), updated_at: z.string() }).passthrough()
const questionListSchema = z.object({ data: z.object({ questions: z.array(questionSchema) }) })
const questionCreateResponseSchema = z.object({ data: z.object({ question: questionSchema }) })
export async function listAcademicQuestions(instituteId: string, subjectId?: string, signal?: AbortSignal): Promise<AcademicQuestion[]> {
  const { data } = await http.get(`${root(instituteId).replace(/academic-exams$/, "academic-questions")}`, { params: subjectId ? { subject_id: uuid.parse(subjectId) } : undefined, signal, instituteId })
  return questionListSchema.parse(data).data.questions as AcademicQuestion[]
}
export async function createAcademicQuestion(instituteId: string, input: QuestionCreateInput): Promise<AcademicQuestion> {
  const payload = questionCreatePayloadSchema.parse(input)
  const { data } = await http.post(root(instituteId).replace(/academic-exams$/, "academic-questions"), payload, { instituteId })
  return questionCreateResponseSchema.parse(data).data.question as AcademicQuestion
}
export async function setPaperQuestions(instituteId: string, examId: string, paperId: string, questions: ExamQuestionInput[]) {
  const payload = examQuestionsPayloadSchema.parse({ questions })
  const { data } = await http.put(item(instituteId, examId, `/papers/${uuid.parse(paperId)}/questions`), payload, { instituteId })
  return data
}
export type ExamRankingInput = { enabled: boolean; scopes: ("batch" | "branch" | "institute")[]; visibility: "private" | "own_rank" | "full_leaderboard" }
export type ExamRewardInput = { scope_type: "batch" | "branch" | "institute"; scope_id?: string; rank_from: number; rank_through: number; name: string; description?: string | null; value_amount?: number | null; currency?: string | null }
export async function getExamLeaderboard(instituteId: string, examId: string, params: { scope_type: "batch" | "branch" | "institute"; scope_id?: string; search?: string; limit?: number; offset?: number }, signal?: AbortSignal) {
  const { data } = await http.get(item(instituteId, examId, "/leaderboard"), { params, signal, instituteId }); return leaderboardSchema.parse(data)
}
export async function finalizeExamRankings(instituteId: string, examId: string, reason?: string) {
  const { data } = await http.post(item(instituteId, examId, "/rankings/finalize"), reason ? { reason } : {}, { instituteId }); return data
}
export async function listExamRewards(instituteId: string, examId: string, signal?: AbortSignal): Promise<ExamReward[]> {
  const { data } = await http.get(item(instituteId, examId, "/rewards"), { signal, instituteId }); return rewardsSchema.parse(data).data.rewards
}
export async function setExamRankings(instituteId: string, examId: string, input: ExamRankingInput) {
  const { data } = await http.put(item(instituteId, examId, "/rankings"), input, { instituteId }); return data
}
export async function createExamReward(instituteId: string, examId: string, input: ExamRewardInput) {
  const payload = z.object({ scope_type: z.enum(["batch", "branch", "institute"]), scope_id: uuid.optional(), rank_from: z.number().int().positive(), rank_through: z.number().int().positive(), name: z.string().trim().min(1).max(160), description: z.string().trim().max(2000).nullable().optional(), value_amount: z.number().min(0).nullable().optional(), currency: z.string().regex(/^[A-Z]{3}$/).nullable().optional() }).strict().refine((v) => (v.scope_type === "institute") === (v.scope_id === undefined) && v.rank_through >= v.rank_from).parse(input)
  const { data } = await http.post(item(instituteId, examId, "/rewards"), payload, { instituteId }); return data
}
export async function updateExamReward(instituteId: string, examId: string, rewardId: string, input: Omit<ExamRewardInput, "scope_type" | "scope_id">) {
  const payload = z.object({ rank_from: z.number().int().positive(), rank_through: z.number().int().positive(), name: z.string().trim().min(1).max(160), description: z.string().trim().max(2000).nullable().optional(), value_amount: z.number().min(0).nullable().optional(), currency: z.string().regex(/^[A-Z]{3}$/).nullable().optional() }).strict().refine((v) => v.rank_through >= v.rank_from).parse(input)
  const { data } = await http.patch(item(instituteId, examId, `/rewards/${uuid.parse(rewardId)}`), payload, { instituteId }); return data
}
export async function deleteExamReward(instituteId: string, examId: string, rewardId: string) { const { data } = await http.delete(item(instituteId, examId, `/rewards/${uuid.parse(rewardId)}`), { instituteId }); return data }
export async function cancelExamReward(instituteId: string, examId: string, rewardId: string, reason: string) { const { data } = await http.post(item(instituteId, examId, `/rewards/${uuid.parse(rewardId)}/cancel`), { reason }, { instituteId }); return data }
