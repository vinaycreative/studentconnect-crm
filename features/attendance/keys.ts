import { instituteQueryKeys } from "@/features/institutes/keys"

export const receptionAttendanceKeys = {
  root: (instituteId: string | null | undefined) => instituteQueryKeys.scoped(instituteId, "reception-attendance"),
  visits: (instituteId: string | null | undefined, date: string, branchId: string | null, limit = 100, offset = 0) => instituteQueryKeys.scoped(instituteId, "reception-attendance", "visits", { date, branchId, limit, offset }),
  lectures: (instituteId: string | null | undefined, batchIds: string[], date: string) => instituteQueryKeys.scoped(instituteId, "reception-attendance", "lectures", { batchIds, date }),
}

export const academicAttendanceKeys = {
  root: (instituteId: string | null | undefined) => instituteQueryKeys.scoped(instituteId, "academic-attendance"),
  sessions: (instituteId: string | null | undefined, filters: Record<string, unknown>) => instituteQueryKeys.scoped(instituteId, "academic-attendance", "sessions", filters),
  session: (instituteId: string | null | undefined, sessionId: string | null) => instituteQueryKeys.scoped(instituteId, "academic-attendance", "session", sessionId),
  roster: (instituteId: string | null | undefined, sessionId: string | null) => instituteQueryKeys.scoped(instituteId, "academic-attendance", "roster", sessionId),
  events: (instituteId: string | null | undefined, sessionId: string | null) => instituteQueryKeys.scoped(instituteId, "academic-attendance", "events", sessionId),
  history: (instituteId: string | null | undefined, studentId: string | null, filters: Record<string, unknown>) => instituteQueryKeys.scoped(instituteId, "academic-attendance", "student-history", studentId, filters),
  summary: (instituteId: string | null | undefined, filters: Record<string, unknown>) => instituteQueryKeys.scoped(instituteId, "academic-attendance", "summary", filters),
  visitEvents: (instituteId: string | null | undefined, visitId: string | null) => instituteQueryKeys.scoped(instituteId, "reception-attendance", "visit-events", visitId),
}
