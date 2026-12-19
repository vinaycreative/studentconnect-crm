export const academicReportingKeys = {
  all: ["academic-reports"] as const,
  overview: (instituteId: string | null, filters: unknown) => [...academicReportingKeys.all, instituteId, "overview", filters] as const,
  batch: (instituteId: string | null, batchId: string, filters: unknown) => [...academicReportingKeys.all, instituteId, "batch", batchId, filters] as const,
  course: (instituteId: string | null, courseId: string, filters: unknown) => [...academicReportingKeys.all, instituteId, "course", courseId, filters] as const,
  subject: (instituteId: string | null, subjectId: string, filters: unknown) => [...academicReportingKeys.all, instituteId, "subject", subjectId, filters] as const,
  student: (instituteId: string | null, studentId: string, filters: unknown) => [...academicReportingKeys.all, instituteId, "student", studentId, filters] as const,
}
