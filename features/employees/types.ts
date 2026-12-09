import type { z } from "zod"

import type { InstituteMemberRoleSummary } from "@/features/auth/types"
import type {
  BranchAccessType,
  CreateMemberInput,
  MemberStatus,
} from "@/features/members/types"

import type {
  employeeEmploymentFormSchema,
  employeeExistingMemberFormSchema,
  employeeNewMemberFormSchema,
  employeePaginationSchema,
  employeeStatusSchema,
  employmentTypeSchema,
  instituteEmployeeDetailSchema,
  linkedProfessorSummarySchema,
  listEmployeesParamsSchema,
  professorStatusSchema,
  staffMemberSummarySchema,
  terminateEmployeeFormSchema,
} from "./schema"

export type EmploymentType = z.infer<typeof employmentTypeSchema>
export type EmployeeStatus = z.infer<typeof employeeStatusSchema>
export type ProfessorStatus = z.infer<typeof professorStatusSchema>

export type StaffMemberSummary = z.infer<typeof staffMemberSummarySchema>
export type LinkedProfessorSummary = z.infer<typeof linkedProfessorSummarySchema>
export type InstituteEmployeeDetail = z.infer<
  typeof instituteEmployeeDetailSchema
>

export type EmployeePagination = z.infer<typeof employeePaginationSchema>
export type ListEmployeesParams = z.infer<typeof listEmployeesParamsSchema>

export type EmployeesListResult = {
  data: {
    employees: InstituteEmployeeDetail[]
  }
  pagination: EmployeePagination
}

export type EmployeeFieldsInput = {
  designation: string
  employment_type: EmploymentType
  joining_date?: string | null
  leaving_date?: string | null
}

export type CreateEmployeeInput = EmployeeFieldsInput &
  (
    | { member_id: string; member?: never }
    | { member: CreateMemberInput; member_id?: never }
  )

export type UpdateEmployeeInput = Partial<EmployeeFieldsInput>

export type TerminateEmployeeInput = {
  leaving_date?: string
}

export type EmployeeEmploymentFormValues = z.infer<
  typeof employeeEmploymentFormSchema
>
export type EmployeeExistingMemberFormValues = z.infer<
  typeof employeeExistingMemberFormSchema
>
export type EmployeeNewMemberFormValues = z.infer<
  typeof employeeNewMemberFormSchema
>
export type TerminateEmployeeFormValues = z.infer<
  typeof terminateEmployeeFormSchema
>

export type EmployeeLifecycleAction =
  | "deactivate"
  | "reactivate"
  | "terminate"
  | "archive"

export type EmployeeStatusFilter =
  | "non_archived"
  | "active"
  | "inactive"
  | "terminated"
  | "archived"
  | "all"

export type EmployeeTypeFilter = "all" | EmploymentType
export type EmployeeProfessorFilter = "all" | "professors" | "non_professors"

export type { BranchAccessType, InstituteMemberRoleSummary, MemberStatus }
