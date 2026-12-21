import { instituteQueryKeys } from "@/features/institutes/keys"
import type { ListStudentsParams } from "./types"
export const studentQueryKeys = {
  root: (instituteId: string | null | undefined) => instituteQueryKeys.scoped(instituteId, "students"),
  list: (instituteId: string | null | undefined, params?: ListStudentsParams) => instituteQueryKeys.scoped(instituteId, "students", "list", { search: params?.search ?? null, status: params?.status ?? null, email: params?.email ?? null, phone: params?.phone ?? null, limit: params?.limit ?? 20, offset: params?.offset ?? 0 }),
  detail: (instituteId: string | null | undefined, id: string | null | undefined) => instituteQueryKeys.scoped(instituteId, "students", "detail", id ?? null),
  overview: (instituteId: string | null | undefined, id: string | null | undefined) => instituteQueryKeys.scoped(instituteId, "students", "overview", id ?? null),
  documents: (instituteId: string | null | undefined, id: string | null | undefined) => instituteQueryKeys.scoped(instituteId, "students", "documents", id ?? null),
  cards: (instituteId: string | null | undefined, id: string | null | undefined) => instituteQueryKeys.scoped(instituteId, "students", "id-cards", id ?? null),
  portalAccess: (instituteId: string | null | undefined, id: string | null | undefined) => instituteQueryKeys.scoped(instituteId, "students", "portal-access", id ?? null),
} as const
