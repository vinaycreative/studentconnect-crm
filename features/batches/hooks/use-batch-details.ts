"use client"

import { useQuery } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import { getBatchDetails } from "../api"
import { batchQueryKeys } from "../keys"
import { shouldRetryBatchQuery } from "./use-batches"

export function useBatchDetails(
  batchId: string | null | undefined,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()

  return useQuery({
    queryKey: batchQueryKeys.detail(instituteId, batchId),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute UUID is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      if (!batchId) {
        throw new HttpError("Batch UUID is required.", {
          code: "VALIDATION_ERROR",
        })
      }
      return getBatchDetails(instituteId, batchId, { signal })
    },
    enabled:
      Boolean(instituteId) &&
      Boolean(batchId) &&
      isReady &&
      !isSwitching &&
      (options?.enabled ?? true),
    staleTime: 30_000,
    retry: shouldRetryBatchQuery,
  })
}
