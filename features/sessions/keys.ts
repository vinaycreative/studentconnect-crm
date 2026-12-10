import { instituteQueryKeys } from "@/features/institutes/keys"

import { SESSION_DEFAULT_PAGE_LIMIT } from "./schema"
import type { ListAcademicSessionsParams } from "./types"

export const academicSessionQueryKeys = {
  root: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "academic-sessions"),
  list: (
    instituteId: string | null | undefined,
    params?: ListAcademicSessionsParams
  ) =>
    instituteQueryKeys.scoped(instituteId, "academic-sessions", "list", {
      search: params?.search?.trim() || null,
      status: params?.status ?? null,
      include_archived: params?.include_archived ?? false,
      start_date_from: params?.start_date_from ?? null,
      start_date_to: params?.start_date_to ?? null,
      end_date_from: params?.end_date_from ?? null,
      end_date_to: params?.end_date_to ?? null,
      limit: params?.limit ?? SESSION_DEFAULT_PAGE_LIMIT,
      offset: params?.offset ?? 0,
    }),
  detail: (
    instituteId: string | null | undefined,
    sessionId: string | null | undefined
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "academic-sessions",
      "detail",
      sessionId ?? null
    ),
} as const
