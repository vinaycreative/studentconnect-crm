"use client"

import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"

import { useInstituteStore } from "@/features/institutes/store"
import { subjectQueryKeys } from "@/features/subjects/keys"
import { HttpError } from "@/lib/http"

import {
  archiveCourse,
  assignCourseSubject,
  createCourse,
  deactivateCourse,
  reactivateCourse,
  removeCourseSubject,
  reorderCourseSubjects,
  setCourseBranchPricing,
  setCourseBranches,
  updateCourse,
} from "../api"
import { courseQueryKeys } from "../keys"
import type {
  AcademicCourseDetail,
  AssignCourseSubjectInput,
  CourseBranchesResponse,
  CourseSubjectsResponse,
  CreateCourseInput,
  ReorderCourseSubjectsInput,
  SetCourseBranchPricingInput,
  SetCourseBranchesInput,
  UpdateCourseInput,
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

export async function refreshCourseQueries(
  queryClient: QueryClient,
  instituteId: string,
  options?: {
    courseId?: string
    updatedCourse?: AcademicCourseDetail
    updatedBranches?: CourseBranchesResponse
    updatedSubjects?: CourseSubjectsResponse
    invalidateSubjects?: boolean
  }
): Promise<void> {
  if (options?.updatedCourse) {
    queryClient.setQueryData(
      courseQueryKeys.detail(instituteId, options.updatedCourse.id),
      options.updatedCourse
    )
    queryClient.setQueryData<CourseBranchesResponse>(
      courseQueryKeys.branches(instituteId, options.updatedCourse.id),
      {
        course_id: options.updatedCourse.id,
        branch_availability_type: options.updatedCourse.branch_availability_type,
        base_fee: options.updatedCourse.base_fee,
        branches: options.updatedCourse.branches,
      }
    )
    queryClient.setQueryData<CourseSubjectsResponse>(
      courseQueryKeys.subjects(instituteId, options.updatedCourse.id),
      {
        course_id: options.updatedCourse.id,
        subjects: options.updatedCourse.subjects,
      }
    )
  }

  if (options?.updatedBranches) {
    queryClient.setQueryData(
      courseQueryKeys.branches(instituteId, options.updatedBranches.course_id),
      options.updatedBranches
    )
  }

  if (options?.updatedSubjects) {
    queryClient.setQueryData(
      courseQueryKeys.subjects(instituteId, options.updatedSubjects.course_id),
      {
        course_id: options.updatedSubjects.course_id,
        subjects: options.updatedSubjects.subjects,
      }
    )
  }

  const invalidations: Array<Promise<void>> = [
    queryClient.invalidateQueries({
      queryKey: courseQueryKeys.root(instituteId),
    }),
  ]

  if (options?.invalidateSubjects) {
    invalidations.push(
      queryClient.invalidateQueries({
        queryKey: subjectQueryKeys.root(instituteId),
      })
    )
  }

  await Promise.all(invalidations)
}

export function useCreateCourse() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateCourseInput) => {
      const instituteId = requireActiveInstituteId()
      return createCourse(instituteId, input)
    },
    onSuccess: (course) =>
      refreshCourseQueries(queryClient, course.institute_id, {
        courseId: course.id,
        updatedCourse: course,
        invalidateSubjects: true,
      }),
  })
}

export function useUpdateCourse() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      courseId,
      input,
    }: {
      courseId: string
      input: UpdateCourseInput
    }) => {
      const instituteId = requireActiveInstituteId()
      return updateCourse(instituteId, courseId, input)
    },
    onSuccess: (course) =>
      refreshCourseQueries(queryClient, course.institute_id, {
        courseId: course.id,
        updatedCourse: course,
        invalidateSubjects: true,
      }),
  })
}

export function useDeactivateCourse() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (courseId: string) => {
      const instituteId = requireActiveInstituteId()
      return deactivateCourse(instituteId, courseId)
    },
    onSuccess: (course) =>
      refreshCourseQueries(queryClient, course.institute_id, {
        courseId: course.id,
        updatedCourse: course,
        invalidateSubjects: true,
      }),
  })
}

export function useReactivateCourse() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (courseId: string) => {
      const instituteId = requireActiveInstituteId()
      return reactivateCourse(instituteId, courseId)
    },
    onSuccess: (course) =>
      refreshCourseQueries(queryClient, course.institute_id, {
        courseId: course.id,
        updatedCourse: course,
        invalidateSubjects: true,
      }),
  })
}

export function useArchiveCourse() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (courseId: string) => {
      const instituteId = requireActiveInstituteId()
      return archiveCourse(instituteId, courseId)
    },
    onSuccess: (course) =>
      refreshCourseQueries(queryClient, course.institute_id, {
        courseId: course.id,
        updatedCourse: course,
        invalidateSubjects: true,
      }),
  })
}

export function useSetCourseBranches() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      courseId,
      input,
    }: {
      courseId: string
      input: SetCourseBranchesInput
    }) => {
      const instituteId = requireActiveInstituteId()
      return setCourseBranches(instituteId, courseId, input).then((result) => ({
        instituteId,
        result,
      }))
    },
    onSuccess: ({ instituteId, result }) =>
      refreshCourseQueries(queryClient, instituteId, {
        courseId: result.course_id,
        updatedBranches: result,
        invalidateSubjects: false,
      }),
  })
}

export function useSetCourseBranchPricing() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      courseId,
      branchId,
      input,
    }: {
      courseId: string
      branchId: string
      input: SetCourseBranchPricingInput
    }) => {
      const instituteId = requireActiveInstituteId()
      return setCourseBranchPricing(instituteId, courseId, branchId, input).then(
        (branch) => ({
          instituteId,
          courseId,
          branch,
        })
      )
    },
    onSuccess: ({ instituteId, courseId }) =>
      refreshCourseQueries(queryClient, instituteId, {
        courseId,
        invalidateSubjects: false,
      }),
  })
}

export function useAssignCourseSubject() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      courseId,
      input,
    }: {
      courseId: string
      input: AssignCourseSubjectInput
    }) => {
      const instituteId = requireActiveInstituteId()
      return assignCourseSubject(instituteId, courseId, input).then(
        (result) => ({
          instituteId,
          result,
        })
      )
    },
    onSuccess: ({ instituteId, result }) =>
      refreshCourseQueries(queryClient, instituteId, {
        courseId: result.course_id,
        updatedSubjects: {
          course_id: result.course_id,
          subjects: result.subjects,
        },
        invalidateSubjects: true,
      }),
  })
}

export function useReorderCourseSubjects() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      courseId,
      input,
    }: {
      courseId: string
      input: ReorderCourseSubjectsInput
    }) => {
      const instituteId = requireActiveInstituteId()
      return reorderCourseSubjects(instituteId, courseId, input).then(
        (result) => ({
          instituteId,
          result,
        })
      )
    },
    onSuccess: ({ instituteId, result }) =>
      refreshCourseQueries(queryClient, instituteId, {
        courseId: result.course_id,
        updatedSubjects: result,
        invalidateSubjects: true,
      }),
  })
}

export function useRemoveCourseSubject() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      courseId,
      subjectId,
    }: {
      courseId: string
      subjectId: string
    }) => {
      const instituteId = requireActiveInstituteId()
      return removeCourseSubject(instituteId, courseId, subjectId).then(
        (result) => ({
          instituteId,
          result,
        })
      )
    },
    onSuccess: ({ instituteId, result }) =>
      refreshCourseQueries(queryClient, instituteId, {
        courseId: result.course_id,
        updatedSubjects: {
          course_id: result.course_id,
          subjects: result.subjects,
        },
        invalidateSubjects: true,
      }),
  })
}
