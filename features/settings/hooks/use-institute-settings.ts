"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useAuth } from "@/features/auth"
import { instituteQueryKeys } from "@/features/institutes/keys"
import { useInstituteStore } from "@/features/institutes/store"
import { HttpError, isRequestCanceledError } from "@/lib/http"

import { getInstituteSettings, updateInstituteSettings } from "../api"
import { settingsQueryKeys } from "../keys"
import type { InstituteUpdateInput } from "../types"

function canRetry(error: unknown, count: number) {
  if (isRequestCanceledError(error)) return false
  if (error instanceof HttpError && error.status !== null && [400, 401, 403, 404].includes(error.status)) return false
  return count < 1
}

export function useInstituteSettings(options?: { enabled?: boolean }) {
  const { isAuthenticated } = useAuth()
  const id = useInstituteStore((state) => state.activeInstituteId)
  const ready = useInstituteStore((state) => state.initStatus === "ready" && !state.isSwitching)
  return useQuery({
    queryKey: settingsQueryKeys.institute(id),
    queryFn: ({ signal }) => id ? getInstituteSettings(id, { signal }) : Promise.reject(new HttpError("Active institute UUID is required.", { code: "INSTITUTE_CONTEXT_MISSING" })),
    enabled: isAuthenticated && ready && Boolean(id) && (options?.enabled ?? true),
    retry: canRetry,
  })
}

export function useUpdateInstituteSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ instituteId, input }: { instituteId: string; input: InstituteUpdateInput }) => updateInstituteSettings(instituteId, input),
    onSuccess: async (institute) => {
      queryClient.setQueryData(settingsQueryKeys.institute(institute.id), institute)
      queryClient.setQueryData(instituteQueryKeys.scopedRoot(institute.id), institute)
      const state = useInstituteStore.getState()
      if (state.activeInstituteId === institute.id) {
        state.updateActiveInstitute(institute)
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: instituteQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: instituteQueryKeys.scoped(institute.id, "me", "authorization") }),
      ])
    },
  })
}
