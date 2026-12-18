"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"
import { checkInReceptionVisit, checkOutReceptionVisit, createManualReceptionVisit, listOnPremises, listReceptionVisits } from "../api"
import { receptionAttendanceKeys } from "../keys"
import type { CheckVisitInput, ManualVisitInput } from "../schema"

export function useReceptionVisits(date: string, branchId: string | null, enabled = true) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({
    queryKey: receptionAttendanceKeys.visits(instituteId, date, branchId),
    queryFn: ({ signal }) => instituteId && branchId ? listReceptionVisits(instituteId, { date, branchId }, { signal }) : Promise.reject(new HttpError("Choose an authorized branch.", { code: "BRANCH_REQUIRED" })),
    enabled: Boolean(instituteId && branchId) && isReady && !isSwitching && enabled,
    retry: false,
  })
}

export function useOnPremises(branchId: string | null, enabled = true) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({
    queryKey: receptionAttendanceKeys.onPremises(instituteId, branchId),
    queryFn: ({ signal }) => instituteId && branchId ? listOnPremises(instituteId, { branchId }, { signal }) : Promise.reject(new HttpError("Choose an authorized branch.", { code: "BRANCH_REQUIRED" })),
    enabled: Boolean(instituteId && branchId) && isReady && !isSwitching && enabled,
    retry: false,
  })
}

function useReceptionMutation<TInput extends CheckVisitInput | ManualVisitInput>(mutation: (instituteId: string, input: TInput) => Promise<unknown>) {
  const { instituteId } = useInstitute()
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: TInput) => instituteId ? mutation(instituteId, input) : Promise.reject(new HttpError("Active institute is unavailable.", { code: "INSTITUTE_CONTEXT_MISSING" })),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: receptionAttendanceKeys.root(instituteId) }) },
    retry: false,
  })
}

export function useCheckInReceptionVisit() { return useReceptionMutation(checkInReceptionVisit) }
export function useCheckOutReceptionVisit() { return useReceptionMutation(checkOutReceptionVisit) }
export function useCreateManualReceptionVisit() { return useReceptionMutation(createManualReceptionVisit) }
