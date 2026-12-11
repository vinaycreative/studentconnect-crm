import type { z } from "zod"

import type { InstituteMemberRoleSummary } from "@/features/auth/types"
import type {
  EmployeeStatus,
  EmploymentType,
  ProfessorStatus,
  StaffMemberSummary,
} from "@/features/employees/types"
import type {
  BranchAccessType,
  CreateMemberInput,
  MemberStatus,
} from "@/features/members/types"

import type {
  AcademicSubjectStatus,
} from "@/features/subjects/types"

import type {
  academicProfessorSummarySchema,
  assignProfessorSubjectPayloadSchema,
  assignProfessorSubjectResponseSchema,
  getProfessorExpertiseResponseSchema,
  instituteProfessorDetailSchema,
  linkedEmployeeSummarySchema,
  listProfessorSubjectsParamsSchema,
  listProfessorsParamsSchema,
  professorExistingMemberFormSchema,
  professorNewMemberFormSchema,
  professorPaginationSchema,
  professorProfileFormSchema,
  professorSubjectItemSchema,
  professorSubjectMappingSchema,
  professorSubjectsListResponseSchema,
  removeProfessorSubjectResponseSchema,
} from "./schema"

export type LinkedEmployeeSummary = z.infer<typeof linkedEmployeeSummarySchema>
export type InstituteProfessorDetail = z.infer<
  typeof instituteProfessorDetailSchema
>

export type ProfessorPagination = z.infer<typeof professorPaginationSchema>
export type ListProfessorsParams = z.infer<typeof listProfessorsParamsSchema>

export type ProfessorsListResult = {
  data: {
    professors: InstituteProfessorDetail[]
  }
  pagination: ProfessorPagination
}

export type ProfessorFieldsInput = {
  qualifications?: string | null
  teaching_experience_months?: number | null
  bio?: string | null
}

export type CreateProfessorInput = ProfessorFieldsInput &
  (
    | { member_id: string; member?: never }
    | { member: CreateMemberInput; member_id?: never }
  )

export type UpdateProfessorInput = Partial<ProfessorFieldsInput>

export type ProfessorProfileFormValues = z.infer<
  typeof professorProfileFormSchema
>
export type ProfessorExistingMemberFormValues = z.infer<
  typeof professorExistingMemberFormSchema
>
export type ProfessorNewMemberFormValues = z.infer<
  typeof professorNewMemberFormSchema
>

export type ProfessorLifecycleAction = "deactivate" | "reactivate" | "archive"

export type ProfessorStatusFilter =
  | "non_archived"
  | "active"
  | "inactive"
  | "archived"
  | "all"

export type ProfessorEmployeeFilter = "all" | "employees" | "external"

export type AcademicProfessorSummary = z.infer<
  typeof academicProfessorSummarySchema
>
export type ProfessorSubjectItem = z.infer<typeof professorSubjectItemSchema>
export type ProfessorSubjectMapping = z.infer<
  typeof professorSubjectMappingSchema
>
export type ListProfessorSubjectsParams = z.infer<
  typeof listProfessorSubjectsParamsSchema
>
export type ProfessorSubjectsListResult = z.infer<
  typeof professorSubjectsListResponseSchema
>
export type GetProfessorExpertiseResult = z.infer<
  typeof getProfessorExpertiseResponseSchema
>["data"]
export type AssignProfessorSubjectInput = z.infer<
  typeof assignProfessorSubjectPayloadSchema
>
export type AssignProfessorSubjectResult = z.infer<
  typeof assignProfessorSubjectResponseSchema
>["data"]
export type RemoveProfessorSubjectResult = z.infer<
  typeof removeProfessorSubjectResponseSchema
>["data"]

export type {
  AcademicSubjectStatus,
  BranchAccessType,
  EmployeeStatus,
  EmploymentType,
  InstituteMemberRoleSummary,
  MemberStatus,
  ProfessorStatus,
  StaffMemberSummary,
}
