"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"

import { academicAttendanceKeys } from "@/features/attendance/keys"
import { lectureQueryKeys } from "@/features/lectures/keys"
import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import { createTimetable, generateTimetableLectures, transitionTimetable, updateTimetable } from "../api"
import { timetableQueryKeys } from "../keys"
import type { CreateTimetableInput, TimetableLifecycleAction, UpdateTimetableInput } from "../types"

export function useTimetableMutations() {
  const { instituteId } = useInstitute()
  const client = useQueryClient()

  const invalidate = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: timetableQueryKeys.root(instituteId) }),
      client.invalidateQueries({ queryKey: lectureQueryKeys.root(instituteId) }),
      client.invalidateQueries({ queryKey: academicAttendanceKeys.root(instituteId) }),
    ])
  }

  const requireInstitute = () => {
    if (!instituteId) throw new HttpError("Active institute UUID is required.", { code: "INSTITUTE_CONTEXT_MISSING" })
    return instituteId
  }

  const create = useMutation({
    mutationFn: (input: CreateTimetableInput) => createTimetable(requireInstitute(), input),
    onSuccess: invalidate,
  })
  const update = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateTimetableInput }) => updateTimetable(requireInstitute(), id, input),
    onSuccess: invalidate,
  })
  const transition = useMutation({
    mutationFn: ({ id, action }: { id: string; action: TimetableLifecycleAction }) => transitionTimetable(requireInstitute(), id, action),
    onSuccess: invalidate,
  })
  const generate = useMutation({
    mutationFn: (id: string) => generateTimetableLectures(requireInstitute(), id),
    onSuccess: invalidate,
  })

  return { create, update, transition, generate }
}
