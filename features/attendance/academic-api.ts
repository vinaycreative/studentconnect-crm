import { z } from "zod"

import { env } from "@/lib/env"
import { HttpError, http } from "@/lib/http"

const uuid = z.string().uuid()
const instituteId = (value: string) => {
  if (!env.NEXT_PUBLIC_API_BASE_URL) throw new HttpError("API base URL is not configured.", { code: "CONFIG_ERROR" })
  return uuid.parse(value)
}

export type AttendanceType = "daily" | "lecture"
export type AttendanceStatus = "present" | "absent" | "late" | "excused"
export type AcademicSession = {
  id: string; attendance_date: string; attendance_type: AttendanceType; status: "draft" | "finalized" | "cancelled"
  batch_id: string; lecture_id: string | null; marked_by: string; finalized_at: string | null
}
export type AcademicSessionRow = { session: AcademicSession; batch: { id: string; name: string }; lecture: Record<string, unknown> | null }
export type RosterEntry = {
  batch_assignment_id: string; enrollment_id: string; student_id: string; student_code: string
  first_name: string; last_name: string | null; gender?: string | null; photo_url: string | null; roll_number: string | null
  attendance: null | { id: string; status: AttendanceStatus; remarks: string | null; marked_by: string; marked_at: string; updated_at: string }
}

export type DailyBatchAttendanceOverview = {
  batch: { id: string; name: string; branch_id: string; branch_name: string }
  eligible: number
  present: number
  absent: number
  late: number
  excused: number
  unrecorded: number
  session: AcademicSession | null
}

export async function listAcademicSessions(institute: string, query: { type: AttendanceType; from?: string; to?: string; batchId?: string; subjectId?: string; status?: string; limit?: number; offset?: number }, signal?: AbortSignal) {
  const id = instituteId(institute)
  const { data } = await http.get(`/institutes/${id}/attendance-sessions`, { params: { attendance_type: query.type, from_date: query.from || undefined, to_date: query.to || undefined, batch_id: query.batchId || undefined, subject_id: query.type === "lecture" ? query.subjectId || undefined : undefined, status: query.status || undefined, limit: query.limit ?? 50, offset: query.offset ?? 0 }, signal, instituteId: id })
  return z.object({ data: z.object({ sessions: z.array(z.object({ session: z.object({ id: uuid, attendance_date: z.string(), attendance_type: z.enum(["daily", "lecture"]), status: z.enum(["draft", "finalized", "cancelled"]), batch_id: uuid, lecture_id: uuid.nullable(), marked_by: uuid, finalized_at: z.string().nullable() }).passthrough(), batch: z.object({ id: uuid, name: z.string() }), lecture: z.record(z.string(), z.unknown()).nullable() })) }), pagination: z.object({ total: z.number(), limit: z.number(), offset: z.number() }) }).parse(data)
}

export async function getAcademicSession(institute: string, sessionId: string, signal?: AbortSignal): Promise<AcademicSession> {
  const id = instituteId(institute)
  const { data } = await http.get(`/institutes/${id}/attendance-sessions/${uuid.parse(sessionId)}`, { signal, instituteId: id })
  return z.object({ data: z.object({ session: z.object({ id: uuid, attendance_date: z.string(), attendance_type: z.enum(["daily", "lecture"]), status: z.enum(["draft", "finalized", "cancelled"]), batch_id: uuid, lecture_id: uuid.nullable(), marked_by: uuid, finalized_at: z.string().nullable() }).passthrough() }) }).parse(data).data.session
}

export async function createDailyAttendanceSession(institute: string, batchId: string, attendanceDate: string): Promise<AcademicSession> {
  const id = instituteId(institute)
  const batch = uuid.parse(batchId)
  const body = z.object({ attendance_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).parse({ attendance_date: attendanceDate })
  const { data } = await http.post(`/institutes/${id}/batches/${batch}/daily-attendance-sessions`, body, { instituteId: id })
  return z.object({ data: z.object({ session: z.object({ id: uuid, attendance_date: z.string(), attendance_type: z.enum(["daily", "lecture"]), status: z.enum(["draft", "finalized", "cancelled"]), batch_id: uuid, lecture_id: uuid.nullable(), marked_by: uuid, finalized_at: z.string().nullable() }).passthrough() }) }).parse(data).data.session
}

export async function createLectureAttendanceSession(institute: string, lectureId: string): Promise<AcademicSession> {
  const id = instituteId(institute)
  const { data } = await http.post(`/institutes/${id}/lectures/${uuid.parse(lectureId)}/attendance-session`, undefined, { instituteId: id })
  return z.object({ data: z.object({ session: z.object({ id: uuid, attendance_date: z.string(), attendance_type: z.enum(["daily", "lecture"]), status: z.enum(["draft", "finalized", "cancelled"]), batch_id: uuid, lecture_id: uuid.nullable(), marked_by: uuid, finalized_at: z.string().nullable() }).passthrough() }) }).parse(data).data.session
}

export async function finalizeAcademicSession(institute: string, sessionId: string): Promise<AcademicSession> {
  const id = instituteId(institute)
  const { data } = await http.post(`/institutes/${id}/attendance-sessions/${uuid.parse(sessionId)}/finalize`, undefined, { instituteId: id })
  return z.object({ data: z.object({ session: z.object({ id: uuid, attendance_date: z.string(), attendance_type: z.enum(["daily", "lecture"]), status: z.enum(["draft", "finalized", "cancelled"]), batch_id: uuid, lecture_id: uuid.nullable(), marked_by: uuid, finalized_at: z.string().nullable() }).passthrough() }) }).parse(data).data.session
}

export async function getAcademicRoster(institute: string, sessionId: string, signal?: AbortSignal): Promise<RosterEntry[]> {
  const id = instituteId(institute)
  const { data } = await http.get(`/institutes/${id}/attendance-sessions/${uuid.parse(sessionId)}/roster`, { signal, instituteId: id })
  const parsed = z.object({ data: z.object({ roster: z.array(z.unknown()).optional() }).passthrough() }).passthrough().parse(data)
  const rows = parsed.data.roster ?? (Array.isArray(parsed.data) ? parsed.data : [])
  return z.array(z.object({ batch_assignment_id: uuid, enrollment_id: uuid, student_id: uuid, student_code: z.string(), first_name: z.string(), last_name: z.string().nullable(), photo_url: z.string().nullable(), roll_number: z.string().nullable(), attendance: z.object({ id: uuid, status: z.enum(["present", "absent", "late", "excused"]), remarks: z.string().nullable(), marked_by: uuid, marked_at: z.string(), updated_at: z.string() }).nullable() }).passthrough()).parse(rows)
}

export async function getAcademicEvents(institute: string, sessionId: string, signal?: AbortSignal) {
  const id = instituteId(institute)
  const { data } = await http.get(`/institutes/${id}/attendance-sessions/${uuid.parse(sessionId)}/events`, { signal, instituteId: id })
  return z.object({ data: z.object({ events: z.array(z.record(z.string(), z.unknown())) }) }).parse(data).data.events
}

export async function correctAcademicAttendance(institute: string, sessionId: string, input: { record_id: string; status: AttendanceStatus; remarks: string | null; reason: string }) {
  const id = instituteId(institute)
  const body = z.object({ record_id: uuid, status: z.enum(["present", "absent", "late", "excused"]), remarks: z.string().max(1000).nullable(), reason: z.string().trim().min(1).max(1000) }).parse(input)
  const { data } = await http.patch(`/institutes/${id}/attendance-sessions/${uuid.parse(sessionId)}/records/correction`, body, { instituteId: id })
  return data
}

export async function reopenAcademicSession(institute: string, sessionId: string, reason: string) {
  const id = instituteId(institute)
  const body = z.object({ reason: z.string().trim().min(1).max(1000) }).parse({ reason })
  const { data } = await http.post(`/institutes/${id}/attendance-sessions/${uuid.parse(sessionId)}/reopen`, body, { instituteId: id })
  return data
}

export async function markAcademicAttendance(institute: string, sessionId: string, batchAssignmentId: string, input: { status: AttendanceStatus; remarks: string | null }) {
  const id = instituteId(institute)
  const body = z.object({ status: z.enum(["present", "absent", "late", "excused"]), remarks: z.string().max(1000).nullable() }).parse(input)
  const { data } = await http.put(`/institutes/${id}/attendance-sessions/${uuid.parse(sessionId)}/records/${uuid.parse(batchAssignmentId)}`, body, { instituteId: id })
  return data
}

export async function getAcademicSummary(institute: string, query: { type: AttendanceType; from?: string; to?: string; batchId?: string; subjectId?: string }, signal?: AbortSignal) {
  const id = instituteId(institute)
  const path = query.batchId ? `/institutes/${id}/batches/${uuid.parse(query.batchId)}/attendance-summary` : query.type === "lecture" && query.subjectId ? `/institutes/${id}/subjects/${uuid.parse(query.subjectId)}/attendance-summary` : null
  if (!path) throw new HttpError("Select a batch or subject to load an attendance report.", { code: "ATTENDANCE_REPORT_SCOPE_REQUIRED" })
  const { data } = await http.get(path, { params: { attendance_type: query.type, from_date: query.from || undefined, to_date: query.to || undefined }, signal, instituteId: id })
  return data
}

export async function getStudentAcademicHistory(institute: string, studentId: string, query: { type: AttendanceType; from?: string; to?: string; limit?: number; offset?: number }, signal?: AbortSignal) {
  const id = instituteId(institute)
  const { data } = await http.get(`/institutes/${id}/students/${uuid.parse(studentId)}/attendance-history`, { params: { attendance_type: query.type, from_date: query.from || undefined, to_date: query.to || undefined, limit: query.limit ?? 50, offset: query.offset ?? 0 }, signal, instituteId: id })
  return data
}

export async function getReceptionVisitEvents(institute: string, visitId: string, signal?: AbortSignal) {
  const id = instituteId(institute)
  const { data } = await http.get(`/institutes/${id}/attendance/visits/${uuid.parse(visitId)}/events`, { signal, instituteId: id })
  return data
}

export async function correctReceptionVisit(institute: string, visitId: string, input: { checked_in_at?: string; checked_out_at?: string; void?: true; reason: string }) {
  const id = instituteId(institute)
  const body = z.object({ checked_in_at: z.string().datetime({ offset: true }).optional(), checked_out_at: z.string().datetime({ offset: true }).optional(), void: z.literal(true).optional(), reason: z.string().trim().min(1).max(1000) }).strict().parse(input)
  const { data } = await http.patch(`/institutes/${id}/attendance/visits/${uuid.parse(visitId)}/correction`, body, { instituteId: id })
  return data
}
