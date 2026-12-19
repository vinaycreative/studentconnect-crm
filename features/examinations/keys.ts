export const examinationKeys = {
  all: ["academic-exams"] as const,
  list: (instituteId: string | null, params: unknown) => [...examinationKeys.all, instituteId, params] as const,
  detail: (instituteId: string | null, examId: string) => [...examinationKeys.all, instituteId, examId] as const,
}
