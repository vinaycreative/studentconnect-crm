"use client"

import { useQuery } from "@tanstack/react-query"
import { useInstitute } from "@/features/institutes"
import { HttpError, isRequestCanceledError } from "@/lib/http"
import { listBatchParticipants } from "../api"
import { batchQueryKeys } from "../keys"
import type { ListBatchParticipantsParams } from "../types"

const retry = (count: number, error: unknown) => {
  if (isRequestCanceledError(error)) return false
  if (error instanceof HttpError && [400, 401, 403, 404].includes(error.status ?? 0)) return false
  return count < 1
}

export function useBatchParticipants(batchId: string | null, params: ListBatchParticipantsParams, options?: { enabled?: boolean }) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({
    queryKey: batchQueryKeys.participants(instituteId, batchId, params),
    queryFn: ({ signal }) => {
      if (!instituteId || !batchId) throw new HttpError("Batch context is required.", { code: "VALIDATION_ERROR" })
      return listBatchParticipants(instituteId, batchId, params, { signal })
    },
    enabled: Boolean(instituteId && batchId) && isReady && !isSwitching && (options?.enabled ?? true),
    retry,
  })
}
