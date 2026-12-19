export const examinationKeys = {
  all: ["academic-exams"] as const,
  list: (instituteId: string | null, params: unknown) => [...examinationKeys.all, instituteId, params] as const,
  detail: (instituteId: string | null, examId: string) => [...examinationKeys.all, instituteId, examId] as const,
  analytics: (instituteId: string | null, examId: string, attempts: "all" | "first" | "latest") => [...examinationKeys.all, instituteId, examId, "question-analytics", attempts] as const,
  leaderboard: (instituteId: string | null, examId: string, scope: string, scopeId: string, search: string, offset: number) => [...examinationKeys.all, instituteId, examId, "leaderboard", scope, scopeId, search, offset] as const,
  rewards: (instituteId: string | null, examId: string) => [...examinationKeys.all, instituteId, examId, "rewards"] as const,
}
