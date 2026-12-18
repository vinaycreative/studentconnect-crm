"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { academicAttendanceKeys } from "@/features/attendance/keys"
import { timetableQueryKeys } from "@/features/timetables/keys"
import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"
import { cancelLecture, completeLecture, createLecture, rescheduleLecture, startLecture, substituteLectureTeacher } from "../api"
import type { CreateLectureInput, RescheduleLectureInput } from "../schema"
import { lectureQueryKeys } from "../keys"

export function useLectureMutations() {
  const { instituteId } = useInstitute()
  const client = useQueryClient()
  const requireInstitute = () => {
    if (!instituteId) throw new HttpError("Active institute UUID is required.", { code: "INSTITUTE_CONTEXT_MISSING" })
    return instituteId
  }
  const invalidate = async () => Promise.all([
    client.invalidateQueries({ queryKey: lectureQueryKeys.root(instituteId) }),
    client.invalidateQueries({ queryKey: academicAttendanceKeys.root(instituteId) }),
    client.invalidateQueries({ queryKey: timetableQueryKeys.root(instituteId) }),
  ])
  const create = useMutation({ mutationFn: (input: CreateLectureInput) => createLecture(requireInstitute(), input), onSuccess: invalidate, retry: false })
  const reschedule = useMutation({ mutationFn: (input: { id: string; value: RescheduleLectureInput }) => rescheduleLecture(requireInstitute(), input.id, input.value), onSuccess: invalidate, retry: false })
  const substitute = useMutation({ mutationFn: (input: { id: string; professor_id: string; reason: string }) => substituteLectureTeacher(requireInstitute(), input.id, { professor_id: input.professor_id, reason: input.reason }), onSuccess: invalidate, retry: false })
  const cancel = useMutation({ mutationFn: (input: { id: string; reason: string }) => cancelLecture(requireInstitute(), input.id, input.reason), onSuccess: invalidate, retry: false })
  const start = useMutation({ mutationFn: (id: string) => startLecture(requireInstitute(), id), onSuccess: invalidate, retry: false })
  const complete = useMutation({ mutationFn: (id: string) => completeLecture(requireInstitute(), id), onSuccess: invalidate, retry: false })
  return { create, reschedule, substitute, cancel, start, complete }
}
