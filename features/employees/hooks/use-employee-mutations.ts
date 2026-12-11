"use client"

import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"

import { instituteQueryKeys } from "@/features/institutes/keys"
import { useInstituteStore } from "@/features/institutes/store"
import { memberQueryKeys } from "@/features/members/keys"
import { subscriptionQueryKeys } from "@/features/subscriptions"
import { HttpError } from "@/lib/http"

import {
  archiveEmployee,
  createEmployee,
  deactivateEmployee,
  reactivateEmployee,
  terminateEmployee,
  updateEmployee,
} from "../api"
import { employeeQueryKeys } from "../keys"
import type {
  CreateEmployeeInput,
  InstituteEmployeeDetail,
  TerminateEmployeeInput,
  UpdateEmployeeInput,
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

export async function refreshEmployeeRelatedQueries(
  queryClient: QueryClient,
  instituteId: string,
  options?: {
    updatedEmployee?: InstituteEmployeeDetail
    refreshSubscriptions?: boolean
  },
): Promise<void> {
  if (options?.updatedEmployee) {
    queryClient.setQueryData(
      employeeQueryKeys.detail(instituteId, options.updatedEmployee.id),
      options.updatedEmployee,
    )
  }

  const invalidations: Array<Promise<void>> = [
    queryClient.invalidateQueries({
      queryKey: employeeQueryKeys.root(instituteId),
    }),
    queryClient.invalidateQueries({
      queryKey: memberQueryKeys.root(instituteId),
    }),
  ]

  if (options?.refreshSubscriptions ?? true) {
    invalidations.push(
      queryClient.invalidateQueries({
        queryKey: subscriptionQueryKeys.all,
      }),
    )
  }

  invalidations.push(
    queryClient.invalidateQueries({
      queryKey: instituteQueryKeys.scoped(instituteId, "professors"),
    }),
  )

  await Promise.all(invalidations)
}

export function useCreateEmployee() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: CreateEmployeeInput) => {
      const instituteId = requireActiveInstituteId()
      return createEmployee(instituteId, input)
    },
    onSuccess: (employee) =>
      refreshEmployeeRelatedQueries(queryClient, employee.institute_id, {
        updatedEmployee: employee,
        refreshSubscriptions: true,
      }),
  })
}

export function useUpdateEmployee() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      employeeId,
      input,
    }: {
      employeeId: string
      input: UpdateEmployeeInput
    }) => {
      const instituteId = requireActiveInstituteId()
      return updateEmployee(instituteId, employeeId, input)
    },
    onSuccess: (employee) =>
      refreshEmployeeRelatedQueries(queryClient, employee.institute_id, {
        updatedEmployee: employee,
        refreshSubscriptions: false,
      }),
  })
}

export function useDeactivateEmployee() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (employeeId: string) => {
      const instituteId = requireActiveInstituteId()
      return deactivateEmployee(instituteId, employeeId)
    },
    onSuccess: (employee) =>
      refreshEmployeeRelatedQueries(queryClient, employee.institute_id, {
        updatedEmployee: employee,
        refreshSubscriptions: true,
      }),
  })
}

export function useReactivateEmployee() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (employeeId: string) => {
      const instituteId = requireActiveInstituteId()
      return reactivateEmployee(instituteId, employeeId)
    },
    onSuccess: (employee) =>
      refreshEmployeeRelatedQueries(queryClient, employee.institute_id, {
        updatedEmployee: employee,
        refreshSubscriptions: true,
      }),
  })
}

export function useTerminateEmployee() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      employeeId,
      input,
    }: {
      employeeId: string
      input?: TerminateEmployeeInput
    }) => {
      const instituteId = requireActiveInstituteId()
      return terminateEmployee(instituteId, employeeId, input)
    },
    onSuccess: (employee) =>
      refreshEmployeeRelatedQueries(queryClient, employee.institute_id, {
        updatedEmployee: employee,
        refreshSubscriptions: true,
      }),
  })
}

export function useArchiveEmployee() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (employeeId: string) => {
      const instituteId = requireActiveInstituteId()
      return archiveEmployee(instituteId, employeeId)
    },
    onSuccess: (employee) =>
      refreshEmployeeRelatedQueries(queryClient, employee.institute_id, {
        updatedEmployee: employee,
        refreshSubscriptions: true,
      }),
  })
}
