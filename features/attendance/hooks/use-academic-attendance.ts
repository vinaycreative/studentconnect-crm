"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useInstitute } from "@/features/institutes"
import { listBatchParticipants, listBatches } from "@/features/batches/api"
import type { AcademicBatch, BatchParticipant } from "@/features/batches/types"
import { HttpError } from "@/lib/http"
import { correctAcademicAttendance, correctReceptionVisit, createDailyAttendanceSession, createLectureAttendanceSession, finalizeAcademicSession, getAcademicEvents, getAcademicRoster, getAcademicSession, getAcademicSummary, getReceptionVisitEvents, getStudentAcademicHistory, listAcademicSessions, markAcademicAttendance, reopenAcademicSession } from "../academic-api"
import { academicAttendanceKeys, receptionAttendanceKeys } from "../keys"
import type { AttendanceStatus, AttendanceType, DailyBatchAttendanceOverview } from "../academic-api"

const PAGE_SIZE = 100

async function fetchAllBatches(instituteId: string, signal?: AbortSignal): Promise<AcademicBatch[]> {
  const batches: AcademicBatch[] = []
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const page = await listBatches(instituteId, { include_archived: true, limit: PAGE_SIZE, offset }, { signal })
    batches.push(...page.data.batches)
    if (!page.data.batches.length || batches.length >= page.pagination.total) return batches
  }
}

async function fetchAllBatchParticipants(instituteId: string, batchId: string, date: string, signal?: AbortSignal): Promise<BatchParticipant[]> {
  const participants: BatchParticipant[] = []
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const page = await listBatchParticipants(instituteId, batchId, { as_of: date, limit: PAGE_SIZE, offset }, { signal })
    participants.push(...page.data.students)
    if (!page.data.students.length || participants.length >= page.pagination.total) return participants
  }
}

async function fetchDailySessions(instituteId: string, date: string, signal?: AbortSignal) {
  const sessions = [] as Awaited<ReturnType<typeof listAcademicSessions>>["data"]["sessions"]
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const page = await listAcademicSessions(instituteId, { type: "daily", from: date, to: date, limit: PAGE_SIZE, offset }, signal)
    sessions.push(...page.data.sessions)
    if (!page.data.sessions.length || sessions.length >= page.pagination.total) return sessions
  }
}

async function mapWithConcurrency<T, R>(items: T[], concurrency: number, mapper: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length)
  let nextIndex = 0
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (nextIndex < items.length) {
      const index = nextIndex++
      results[index] = await mapper(items[index])
    }
  }))
  return results
}

async function fetchDailyAttendanceOverview(instituteId: string, date: string, branchId: string, batchId: string, signal?: AbortSignal): Promise<{ batches: AcademicBatch[]; rows: DailyBatchAttendanceOverview[] }> {
  const [allBatches, allSessions] = await Promise.all([
    fetchAllBatches(instituteId, signal),
    fetchDailySessions(instituteId, date, signal),
  ])
  const batches = allBatches.filter((batch) => (!branchId || batch.branch_id === branchId) && (!batchId || batch.id === batchId))
  const selectedBatchIds = new Set(batches.map((batch) => batch.id))
  const sessions = allSessions.filter((row) => selectedBatchIds.has(row.session.batch_id) && row.session.attendance_type === "daily" && row.session.status !== "cancelled")
  const sessionByBatch = new Map(sessions.map((row) => [row.session.batch_id, row.session]))
  const rosterEntries = await mapWithConcurrency(sessions, 6, async (row) => [row.session.id, await getAcademicRoster(instituteId, row.session.id, signal)] as const)
  const rosterBySession = new Map(rosterEntries)

  const rows = await mapWithConcurrency(batches, 6, async (batch) => {
    const session = sessionByBatch.get(batch.id) ?? null
    const roster = session ? rosterBySession.get(session.id) ?? [] : null
    const participants = roster ? null : await fetchAllBatchParticipants(instituteId, batch.id, date, signal)
    const marks = roster ?? []
    const counts = { present: 0, absent: 0, late: 0, excused: 0 }
    for (const entry of marks) if (entry.attendance) counts[entry.attendance.status] += 1
    const eligible = roster?.length ?? participants?.length ?? 0
    return {
      batch: { id: batch.id, name: batch.name, branch_id: batch.branch_id, branch_name: batch.branch.name },
      eligible, ...counts,
      unrecorded: Math.max(0, eligible - counts.present - counts.absent - counts.late - counts.excused),
      session,
    }
  })
  return { batches: allBatches, rows }
}

export function useDailyAttendanceOverview(date: string, branchId: string, batchId: string, enabled = true) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({
    queryKey: [...academicAttendanceKeys.root(instituteId), "daily-overview", date, branchId || null, batchId || null],
    queryFn: ({ signal }) => instituteId ? fetchDailyAttendanceOverview(instituteId, date, branchId, batchId, signal) : Promise.reject(new HttpError("Active institute is unavailable.", { code: "INSTITUTE_CONTEXT_MISSING" })),
    enabled: Boolean(instituteId && date) && isReady && !isSwitching && enabled,
    retry: false,
  })
}

export function useAcademicSessions(filters: { type: AttendanceType; from?: string; to?: string; batchId?: string; subjectId?: string; status?: string; limit?: number; offset?: number }, enabled = true) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({ queryKey: academicAttendanceKeys.sessions(instituteId, filters), queryFn: ({ signal }) => instituteId ? listAcademicSessions(instituteId, filters, signal) : Promise.reject(new HttpError("Active institute is unavailable.", { code: "INSTITUTE_CONTEXT_MISSING" })), enabled: Boolean(instituteId) && isReady && !isSwitching && enabled, retry: false })
}

export function useAcademicSession(sessionId: string | null) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({ queryKey: academicAttendanceKeys.session(instituteId, sessionId), queryFn: ({ signal }) => instituteId && sessionId ? getAcademicSession(instituteId, sessionId, signal) : Promise.reject(new HttpError("Attendance session is unavailable.", { code: "SESSION_REQUIRED" })), enabled: Boolean(instituteId && sessionId) && isReady && !isSwitching, retry: false })
}

export function useCreateDailyAttendanceSession() {
  const { instituteId } = useInstitute()
  const client = useQueryClient()
  return useMutation({ mutationFn: (input: { batchId: string; attendanceDate: string }) => instituteId ? createDailyAttendanceSession(instituteId, input.batchId, input.attendanceDate) : Promise.reject(new HttpError("Active institute is unavailable.", { code: "INSTITUTE_CONTEXT_MISSING" })), onSuccess: async () => { await client.invalidateQueries({ queryKey: academicAttendanceKeys.root(instituteId) }) }, retry: false })
}

export function useCreateLectureAttendanceSession() {
  const { instituteId } = useInstitute()
  const client = useQueryClient()
  return useMutation({ mutationFn: (lectureId: string) => instituteId ? createLectureAttendanceSession(instituteId, lectureId) : Promise.reject(new HttpError("Active institute is unavailable.", { code: "INSTITUTE_CONTEXT_MISSING" })), onSuccess: async () => { await client.invalidateQueries({ queryKey: academicAttendanceKeys.root(instituteId) }) }, retry: false })
}

export function useFinalizeAcademicSession() {
  const { instituteId } = useInstitute()
  const client = useQueryClient()
  return useMutation({ mutationFn: (sessionId: string) => instituteId ? finalizeAcademicSession(instituteId, sessionId) : Promise.reject(new HttpError("Active institute is unavailable.", { code: "INSTITUTE_CONTEXT_MISSING" })), onSuccess: async (_, sessionId) => { await Promise.all([client.invalidateQueries({ queryKey: academicAttendanceKeys.root(instituteId) }), client.invalidateQueries({ queryKey: academicAttendanceKeys.session(instituteId, sessionId) }), client.invalidateQueries({ queryKey: academicAttendanceKeys.roster(instituteId, sessionId) }), client.invalidateQueries({ queryKey: academicAttendanceKeys.events(instituteId, sessionId) })]) }, retry: false })
}

export function useAcademicRoster(sessionId: string | null, enabled = true) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({ queryKey: academicAttendanceKeys.roster(instituteId, sessionId), queryFn: ({ signal }) => instituteId && sessionId ? getAcademicRoster(instituteId, sessionId, signal) : Promise.reject(new HttpError("Attendance session is unavailable.", { code: "SESSION_REQUIRED" })), enabled: Boolean(instituteId && sessionId) && isReady && !isSwitching && enabled, retry: false })
}

export function useAcademicEvents(sessionId: string | null, enabled = true) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({ queryKey: academicAttendanceKeys.events(instituteId, sessionId), queryFn: ({ signal }) => instituteId && sessionId ? getAcademicEvents(instituteId, sessionId, signal) : Promise.reject(new HttpError("Attendance session is unavailable.", { code: "SESSION_REQUIRED" })), enabled: Boolean(instituteId && sessionId) && isReady && !isSwitching && enabled, retry: false })
}

export function useStudentAcademicHistory(studentId: string, filters: { type: AttendanceType; from?: string; to?: string; limit?: number; offset?: number }, enabled = true) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({ queryKey: academicAttendanceKeys.history(instituteId, studentId, filters), queryFn: ({ signal }) => instituteId ? getStudentAcademicHistory(instituteId, studentId, filters, signal) : Promise.reject(new HttpError("Active institute is unavailable.", { code: "INSTITUTE_CONTEXT_MISSING" })), enabled: Boolean(instituteId && studentId) && isReady && !isSwitching && enabled, retry: false })
}

export function useAcademicSummary(filters: { type: AttendanceType; from?: string; to?: string; batchId?: string; subjectId?: string }, enabled = true) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({ queryKey: academicAttendanceKeys.summary(instituteId, filters), queryFn: ({ signal }) => instituteId ? getAcademicSummary(instituteId, filters, signal) : Promise.reject(new HttpError("Active institute is unavailable.", { code: "INSTITUTE_CONTEXT_MISSING" })), enabled: Boolean(instituteId && (filters.batchId || filters.subjectId)) && isReady && !isSwitching && enabled, retry: false })
}

export function useReceptionVisitEvents(visitId: string | null, enabled = true) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({ queryKey: academicAttendanceKeys.visitEvents(instituteId, visitId), queryFn: ({ signal }) => instituteId && visitId ? getReceptionVisitEvents(instituteId, visitId, signal) : Promise.reject(new HttpError("Reception visit is unavailable.", { code: "VISIT_REQUIRED" })), enabled: Boolean(instituteId && visitId) && isReady && !isSwitching && enabled, retry: false })
}

export function useCorrectAcademicAttendance() {
  const { instituteId } = useInstitute()
  const client = useQueryClient()
  return useMutation({ mutationFn: (input: { sessionId: string; record_id: string; status: AttendanceStatus; remarks: string | null; reason: string }) => instituteId ? correctAcademicAttendance(instituteId, input.sessionId, input) : Promise.reject(new HttpError("Active institute is unavailable.", { code: "INSTITUTE_CONTEXT_MISSING" })), onSuccess: async (_, input) => { await Promise.all([client.invalidateQueries({ queryKey: academicAttendanceKeys.root(instituteId) }), client.invalidateQueries({ queryKey: academicAttendanceKeys.roster(instituteId, input.sessionId) }), client.invalidateQueries({ queryKey: academicAttendanceKeys.events(instituteId, input.sessionId) })]) }, retry: false })
}

export function useReopenAcademicSession() {
  const { instituteId } = useInstitute()
  const client = useQueryClient()
  return useMutation({ mutationFn: (input: { sessionId: string; reason: string }) => instituteId ? reopenAcademicSession(instituteId, input.sessionId, input.reason) : Promise.reject(new HttpError("Active institute is unavailable.", { code: "INSTITUTE_CONTEXT_MISSING" })), onSuccess: async (_, input) => { await Promise.all([client.invalidateQueries({ queryKey: academicAttendanceKeys.root(instituteId) }), client.invalidateQueries({ queryKey: academicAttendanceKeys.roster(instituteId, input.sessionId) }), client.invalidateQueries({ queryKey: academicAttendanceKeys.events(instituteId, input.sessionId) })]) }, retry: false })
}

export function useMarkAcademicAttendance() {
  const { instituteId } = useInstitute()
  const client = useQueryClient()
  return useMutation({ mutationFn: (input: { sessionId: string; batchAssignmentId: string; status: AttendanceStatus; remarks: string | null }) => instituteId ? markAcademicAttendance(instituteId, input.sessionId, input.batchAssignmentId, { status: input.status, remarks: input.remarks }) : Promise.reject(new HttpError("Active institute is unavailable.", { code: "INSTITUTE_CONTEXT_MISSING" })), onSuccess: async (_, input) => { await Promise.all([client.invalidateQueries({ queryKey: academicAttendanceKeys.root(instituteId) }), client.invalidateQueries({ queryKey: academicAttendanceKeys.roster(instituteId, input.sessionId) }), client.invalidateQueries({ queryKey: academicAttendanceKeys.events(instituteId, input.sessionId) })]) }, retry: false })
}

export function useCorrectReceptionVisit() {
  const { instituteId } = useInstitute()
  const client = useQueryClient()
  return useMutation({ mutationFn: (input: { visitId: string; checked_in_at?: string; checked_out_at?: string; void?: true; reason: string }) => instituteId ? correctReceptionVisit(instituteId, input.visitId, input) : Promise.reject(new HttpError("Active institute is unavailable.", { code: "INSTITUTE_CONTEXT_MISSING" })), onSuccess: async (_, input) => { await Promise.all([client.invalidateQueries({ queryKey: receptionAttendanceKeys.root(instituteId) }), client.invalidateQueries({ queryKey: academicAttendanceKeys.visitEvents(instituteId, input.visitId) })]) }, retry: false }
  )
}
