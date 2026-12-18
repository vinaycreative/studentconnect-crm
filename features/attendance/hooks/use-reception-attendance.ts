"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"
import { checkInReceptionVisit, createManualReceptionVisit, listLectures, listReceptionVisits, submitFeeDecision } from "../api"
import { academicAttendanceKeys, receptionAttendanceKeys } from "../keys"
import type { CheckVisitInput, FeeDecisionInput, ManualVisitInput, UnifiedAttendanceData } from "../schema"

export function useReceptionVisits(date: string, branchId: string | null, enabled = true, limit = 100, offset = 0) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({ queryKey: receptionAttendanceKeys.visits(instituteId, date, branchId, limit, offset), queryFn: ({ signal }) => instituteId ? listReceptionVisits(instituteId, { date, branchId, limit, offset }, { signal }) : Promise.reject(new HttpError("Active institute is unavailable.", { code: "INSTITUTE_CONTEXT_MISSING" })), enabled: Boolean(instituteId) && isReady && !isSwitching && enabled, retry: false })
}

export function useBranchLectures(batchIds: string[], startsAfter: string, startsBefore: string, enabled = true) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({ queryKey: receptionAttendanceKeys.lectures(instituteId, batchIds, startsAfter), queryFn: async ({ signal }) => {
    if (!instituteId) throw new HttpError("Active institute is unavailable.", { code: "INSTITUTE_CONTEXT_MISSING" })
    const allowedBatches = new Set(batchIds)
    const lectures = []
    let offset = 0
    while (true) {
      const result = await listLectures(instituteId, { startsAfter, startsBefore, offset }, { signal })
      lectures.push(...result.data.lectures.filter((lecture) => allowedBatches.has(lecture.batch_id)))
      if (result.data.lectures.length < 100 || offset + result.data.lectures.length >= result.pagination.total) break
      offset += result.data.lectures.length
    }
    return lectures
  }, enabled: Boolean(instituteId && batchIds.length) && isReady && !isSwitching && enabled, retry: false, staleTime: 15_000 })
}

function useAttendanceMutation<T>(mutation: (instituteId: string, input: T) => Promise<UnifiedAttendanceData>) {
  const { instituteId } = useInstitute()
  const client = useQueryClient()
  return useMutation<UnifiedAttendanceData, unknown, T>({ mutationFn: (input: T) => instituteId ? mutation(instituteId, input) : Promise.reject(new HttpError("Active institute is unavailable.", { code: "INSTITUTE_CONTEXT_MISSING" })), onSuccess: async () => { await Promise.all([client.invalidateQueries({ queryKey: receptionAttendanceKeys.root(instituteId) }), client.invalidateQueries({ queryKey: academicAttendanceKeys.root(instituteId) })]) }, retry: false })
}

export const useCheckInReceptionVisit = () => useAttendanceMutation<CheckVisitInput>(checkInReceptionVisit)
export const useCreateManualReceptionVisit = () => useAttendanceMutation<ManualVisitInput>(createManualReceptionVisit)
export const useSubmitFeeDecision = () => useAttendanceMutation<FeeDecisionInput>(submitFeeDecision)
