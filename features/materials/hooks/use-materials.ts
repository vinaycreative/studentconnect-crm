"use client"

import { useQuery } from "@tanstack/react-query"
import { useInstitute } from "@/features/institutes"
import { HttpError, isRequestCanceledError } from "@/lib/http"
import { getMaterial, listMaterials } from "../api"
import { materialQueryKeys } from "../keys"
import type { MaterialListParams } from "../schema"

function retry(failureCount: number, error: unknown) {
  if (isRequestCanceledError(error)) return false
  if (error instanceof HttpError) {
    if (["CONFIG_ERROR", "INSTITUTE_CONTEXT_TRANSITIONING", "INSTITUTE_CONTEXT_MISSING", "INSTITUTE_CONTEXT_MISMATCH"].includes(error.code ?? "")) return false
    if (error.status !== null && [400, 401, 403, 404].includes(error.status)) return false
  }
  return failureCount < 1
}

export function useMaterialsList(params: MaterialListParams, options?: { enabled?: boolean }) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({
    queryKey: materialQueryKeys.list(instituteId, params),
    queryFn: async ({ signal }) => {
      if (!instituteId) throw new HttpError("Active institute UUID is required.", { code: "INSTITUTE_CONTEXT_MISSING" })
      const rows = []
      let offset = 0
      let total = 0
      do {
        const page = await listMaterials(instituteId, { ...params, limit: 100, offset }, signal)
        rows.push(...page.data.materials)
        total = page.pagination.total
        if (!page.data.materials.length) break
        offset += page.data.materials.length
      } while (offset < total)
      return rows
    },
    enabled: Boolean(instituteId) && isReady && !isSwitching && (options?.enabled ?? true),
    staleTime: 30_000,
    retry,
  })
}

export function useMaterialDetails(materialId: string | null) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({
    queryKey: materialQueryKeys.detail(instituteId, materialId),
    queryFn: () => {
      if (!instituteId || !materialId) throw new HttpError("Material UUID is required.", { code: "VALIDATION_ERROR" })
      return getMaterial(instituteId, materialId)
    },
    enabled: Boolean(instituteId && materialId) && isReady && !isSwitching,
    retry,
  })
}
