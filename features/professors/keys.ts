import { instituteQueryKeys } from "@/features/institutes/keys"

import type {
  ListProfessorSubjectsParams,
  ListProfessorsParams,
} from "./types"

export const professorQueryKeys = {
  root: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "professors"),
  list: (
    instituteId: string | null | undefined,
    params?: ListProfessorsParams,
  ) =>
    instituteQueryKeys.scoped(instituteId, "professors", "list", {
      search: params?.search ?? null,
      status: params?.status ?? null,
      include_archived: params?.include_archived ?? false,
      member_id: params?.member_id ?? null,
      branch_id: params?.branch_id ?? null,
      is_employee:
        params?.is_employee === undefined ? null : params.is_employee,
      min_experience_months:
        params?.min_experience_months === undefined
          ? null
          : params.min_experience_months,
      limit: params?.limit ?? null,
      offset: params?.offset ?? null,
    }),
  detail: (
    instituteId: string | null | undefined,
    professorId: string | null | undefined,
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "professors",
      "detail",
      professorId ?? null,
    ),
  subjects: (
    instituteId: string | null | undefined,
    professorId: string | null | undefined,
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "professors",
      "subjects",
      professorId ?? null,
    ),
  expertiseRoot: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "professor-subjects"),
  expertiseList: (
    instituteId: string | null | undefined,
    params?: ListProfessorSubjectsParams,
  ) =>
    instituteQueryKeys.scoped(instituteId, "professor-subjects", "list", {
      professor_id: params?.professor_id ?? null,
      subject_id: params?.subject_id ?? null,
      limit: params?.limit ?? null,
      offset: params?.offset ?? null,
    }),
} as const
