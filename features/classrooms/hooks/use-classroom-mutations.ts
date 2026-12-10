"use client"

import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"

import { useInstituteStore } from "@/features/institutes/store"
import { HttpError } from "@/lib/http"

import {
  archiveClassroom,
  createClassroom,
  deactivateClassroom,
  reactivateClassroom,
  updateClassroom,
} from "../api"
import { classroomQueryKeys } from "../keys"
import type {
  CreateClassroomInput,
  InstituteClassroom,
  UpdateClassroomInput,
} from "../types"

function requireActiveInstituteId(): string {
  const state = useInstituteStore.getState()
  if (state.isSwitching) {
    throw new HttpError("Institute context is transitioning. Try again.", {
      code: "INSTITUTE_CONTEXT_TRANSITIONING",
    })
  }
  if (!state.activeInstituteId) {
    throw new HttpError("An active institute must be selected.", {
      code: "INSTITUTE_CONTEXT_MISSING",
    })
  }
  return state.activeInstituteId
}

export async function refreshClassroomQueries(
  queryClient: QueryClient,
  instituteId: string,
  options?: { updatedClassroom?: InstituteClassroom }
): Promise<void> {
  if (options?.updatedClassroom) {
    queryClient.setQueryData(
      classroomQueryKeys.detail(instituteId, options.updatedClassroom.id),
      options.updatedClassroom
    )
  }

  await queryClient.invalidateQueries({
    queryKey: classroomQueryKeys.root(instituteId),
  })
}

export function useCreateClassroom() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateClassroomInput) => {
      const instituteId = requireActiveInstituteId()
      return createClassroom(instituteId, input)
    },
    onSuccess: (classroom) =>
      refreshClassroomQueries(queryClient, classroom.institute_id, {
        updatedClassroom: classroom,
      }),
  })
}

export function useUpdateClassroom() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      classroomId,
      input,
    }: {
      classroomId: string
      input: UpdateClassroomInput
    }) => {
      const instituteId = requireActiveInstituteId()
      return updateClassroom(instituteId, classroomId, input)
    },
    onSuccess: (classroom) =>
      refreshClassroomQueries(queryClient, classroom.institute_id, {
        updatedClassroom: classroom,
      }),
  })
}

export function useDeactivateClassroom() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (classroomId: string) => {
      const instituteId = requireActiveInstituteId()
      return deactivateClassroom(instituteId, classroomId)
    },
    onSuccess: (classroom) =>
      refreshClassroomQueries(queryClient, classroom.institute_id, {
        updatedClassroom: classroom,
      }),
  })
}

export function useReactivateClassroom() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (classroomId: string) => {
      const instituteId = requireActiveInstituteId()
      return reactivateClassroom(instituteId, classroomId)
    },
    onSuccess: (classroom) =>
      refreshClassroomQueries(queryClient, classroom.institute_id, {
        updatedClassroom: classroom,
      }),
  })
}

export function useArchiveClassroom() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (classroomId: string) => {
      const instituteId = requireActiveInstituteId()
      return archiveClassroom(instituteId, classroomId)
    },
    onSuccess: (classroom) =>
      refreshClassroomQueries(queryClient, classroom.institute_id, {
        updatedClassroom: classroom,
      }),
  })
}
