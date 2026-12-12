import { instituteQueryKeys } from "@/features/institutes/keys"

import { BATCH_DEFAULT_PAGE_LIMIT } from "./schema"
import type { ListBatchesParams, ListBatchParticipantsParams } from "./types"

export const batchQueryKeys = {
  root: (instituteId: string | null | undefined) =>
    instituteQueryKeys.scoped(instituteId, "batches"),
  list: (
    instituteId: string | null | undefined,
    params?: ListBatchesParams
  ) =>
    instituteQueryKeys.scoped(instituteId, "batches", "list", {
      search: params?.search?.trim() || null,
      branch_id: params?.branch_id ?? null,
      course_id: params?.course_id ?? null,
      session_id: params?.session_id ?? null,
      status: params?.status ?? null,
      include_archived: params?.include_archived ?? false,
      limit: params?.limit ?? BATCH_DEFAULT_PAGE_LIMIT,
      offset: params?.offset ?? 0,
    }),
  detail: (
    instituteId: string | null | undefined,
    batchId: string | null | undefined
  ) =>
    instituteQueryKeys.scoped(
      instituteId,
      "batches",
      "detail",
      batchId ?? null
    ),
  participants: (instituteId: string | null | undefined, batchId: string | null | undefined, params?: ListBatchParticipantsParams) => instituteQueryKeys.scoped(instituteId, "batches", "participants", batchId ?? null, params ?? {}),
} as const
