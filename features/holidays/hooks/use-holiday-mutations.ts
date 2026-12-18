"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"
import { createAcademicHoliday, deleteAcademicHoliday, updateAcademicHoliday } from "@/features/timetables/api"
import { timetableQueryKeys } from "@/features/timetables/keys"
import type { CreateHolidayInput, UpdateHolidayInput } from "@/features/timetables/types"

export function useHolidayMutations() {
  const { instituteId } = useInstitute()
  const client = useQueryClient()
  const invalidate = () => client.invalidateQueries({ queryKey: timetableQueryKeys.holidaysRoot(instituteId) })
  const requireInstitute = () => {
    if (!instituteId) throw new HttpError("Active institute UUID is required.", { code: "INSTITUTE_CONTEXT_MISSING" })
    return instituteId
  }
  const create = useMutation({ mutationFn: (input: CreateHolidayInput) => createAcademicHoliday(requireInstitute(), input), onSuccess: invalidate })
  const update = useMutation({ mutationFn: ({ id, input }: { id: string; input: UpdateHolidayInput }) => updateAcademicHoliday(requireInstitute(), id, input), onSuccess: invalidate })
  const remove = useMutation({ mutationFn: (id: string) => deleteAcademicHoliday(requireInstitute(), id), onSuccess: invalidate })
  return { create, update, remove }
}
