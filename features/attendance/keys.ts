import { instituteQueryKeys } from "@/features/institutes/keys"

export const receptionAttendanceKeys = {
  root: (instituteId: string | null | undefined) => instituteQueryKeys.scoped(instituteId, "reception-attendance"),
  visits: (instituteId: string | null | undefined, date: string, branchId: string | null) => instituteQueryKeys.scoped(instituteId, "reception-attendance", "visits", { date, branchId }),
  onPremises: (instituteId: string | null | undefined, branchId: string | null) => instituteQueryKeys.scoped(instituteId, "reception-attendance", "on-premises", { branchId }),
}
