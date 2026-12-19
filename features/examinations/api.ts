import { z } from "zod"
import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"
import { examBatchesPayloadSchema, examConfigurationPayloadSchema, examCreatePayloadSchema, examListParamsSchema, examPapersPayloadSchema, examSchema, examUpdatePayloadSchema, type ExamConfigurationInput, type ExamCreateInput, type ExamListParams, type ExamPaperInput } from "./schema"

const uuid = z.string().uuid()
const examListSchema = z.object({ data: z.object({ exams: z.array(examSchema) }), pagination: z.object({ total: z.number(), limit: z.number(), offset: z.number() }) })
const examDetailSchema = z.object({ data: z.object({ exam: examSchema }) })
const onlineConfigurationResultSchema = z.object({ data: z.object({ exam_id: uuid, delivery_mode: z.literal("online"), purpose: z.enum(["competitive", "practice"]) }) })
function root(id: string) { if (!env.NEXT_PUBLIC_API_BASE_URL) throw new HttpError("API base URL is not configured.", { code: "CONFIG_ERROR" }); return `/institutes/${uuid.parse(id)}/academic-exams` }
function item(id: string, examId: string, suffix = "") { return `${root(id)}/${uuid.parse(examId)}${suffix}` }
export async function listExams(instituteId: string, params: ExamListParams, signal?: AbortSignal) {
  const query = examListParamsSchema.parse(params)
  const { data } = await http.get(root(instituteId), { params: query, signal, instituteId }); return examListSchema.parse(data)
}
export async function getExam(instituteId: string, examId: string, signal?: AbortSignal) {
  const { data } = await http.get(item(instituteId, examId), { signal, instituteId }); return examDetailSchema.parse(data).data.exam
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
  const { data } = await http.post(item(instituteId, examId, "/publish-online"), undefined, { instituteId }); return examDetailSchema.parse(data).data.exam
}
export type ExamRankingInput = { enabled: boolean; scopes: ("batch" | "branch" | "institute")[]; visibility: "private" | "own_rank" | "full_leaderboard" }
export type ExamRewardInput = { scope_type: "batch" | "branch" | "institute"; scope_id?: string; rank_from: number; rank_through: number; name: string; description?: string | null; value_amount?: number | null; currency?: string | null }
export async function setExamRankings(instituteId: string, examId: string, input: ExamRankingInput) {
  const { data } = await http.put(item(instituteId, examId, "/rankings"), input, { instituteId }); return data
}
export async function createExamReward(instituteId: string, examId: string, input: ExamRewardInput) {
  const { data } = await http.post(item(instituteId, examId, "/rewards"), input, { instituteId }); return data
}
