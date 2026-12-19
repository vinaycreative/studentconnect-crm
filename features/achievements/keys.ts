export const achievementKeys = {
  all: ["student-achievements"] as const,
  list: (instituteId: string | null, filters: unknown) => [...achievementKeys.all, instituteId, "list", filters] as const,
  detail: (instituteId: string | null, achievementId: string | null) => [...achievementKeys.all, instituteId, "detail", achievementId] as const,
  student: (instituteId: string | null, studentId: string | null, filters: unknown) => [...achievementKeys.all, instituteId, "student", studentId, filters] as const,
  toppers: (instituteId: string | null, examId: string | null, filters: unknown) => [...achievementKeys.all, instituteId, "exam-toppers", examId, filters] as const,
  public: (identifier: string | null, featured: boolean, offset = 0) => ["public-achievements", identifier, featured, offset] as const,
}
