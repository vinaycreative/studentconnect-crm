"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import { communicationQueryKeys } from "../keys"
import {
  activateInstituteProvider,
  createInstituteProvider,
  disableInstituteProvider,
  listInstituteProviders,
  listManagedProviders,
  replaceProviderCredentials,
  selectChannelProvider,
  updateInstituteProvider,
  validateInstituteProvider,
} from "../providers.api"
import type {
  CreateProviderConfigPayload,
  ListProvidersParams,
  ReplaceProviderCredentialsPayload,
  SelectChannelProviderPayload,
  UpdateProviderConfigPayload,
  ValidateProviderActionPayload,
} from "../providers.types"

export function useManagedProviders(
  params?: Omit<ListProvidersParams, "status">,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.managedProviders(instituteId, params),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return listManagedProviders(instituteId, params, { signal })
    },
    enabled,
    staleTime: 60_000,
    retry: 1,
  })
}

export function useInstituteProviders(
  params?: ListProvidersParams,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.instituteProviders(instituteId, params),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return listInstituteProviders(instituteId, params, { signal })
    },
    enabled,
    staleTime: 60_000,
    retry: 1,
  })
}

async function invalidateProviderAndAvailabilityQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  instituteId: string | null,
  includeSettings = false
) {
  if (!instituteId) {
    return
  }
  await Promise.all([
    queryClient.invalidateQueries({
      queryKey: communicationQueryKeys.providers(instituteId),
    }),
    queryClient.invalidateQueries({
      queryKey: communicationQueryKeys.entitlements(instituteId),
    }),
    ...(includeSettings
      ? [
          queryClient.invalidateQueries({
            queryKey: communicationQueryKeys.settings(instituteId),
          }),
        ]
      : []),
  ])
}

export function useCreateInstituteProvider() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: CreateProviderConfigPayload) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return createInstituteProvider(instituteId, payload)
    },
    onSuccess: () =>
      invalidateProviderAndAvailabilityQueries(queryClient, instituteId),
    retry: false,
  })
}

export function useUpdateInstituteProvider() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      providerConfigId,
      payload,
    }: {
      providerConfigId: string
      payload: UpdateProviderConfigPayload
    }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return updateInstituteProvider(instituteId, providerConfigId, payload)
    },
    onSuccess: () =>
      invalidateProviderAndAvailabilityQueries(queryClient, instituteId),
    retry: false,
  })
}

export function useReplaceProviderCredentials() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      providerConfigId,
      payload,
    }: {
      providerConfigId: string
      payload: ReplaceProviderCredentialsPayload
    }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return replaceProviderCredentials(instituteId, providerConfigId, payload)
    },
    onSuccess: () =>
      invalidateProviderAndAvailabilityQueries(queryClient, instituteId),
    retry: false,
  })
}

export function useValidateInstituteProvider() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      providerConfigId,
      payload,
    }: {
      providerConfigId: string
      payload?: ValidateProviderActionPayload
    }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return validateInstituteProvider(instituteId, providerConfigId, payload)
    },
    onSuccess: () =>
      invalidateProviderAndAvailabilityQueries(queryClient, instituteId),
    retry: false,
  })
}

export function useActivateInstituteProvider() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      providerConfigId,
      expectedVersion,
    }: {
      providerConfigId: string
      expectedVersion?: number
    }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return activateInstituteProvider(
        instituteId,
        providerConfigId,
        expectedVersion
      )
    },
    onSuccess: () =>
      invalidateProviderAndAvailabilityQueries(queryClient, instituteId),
    retry: false,
  })
}

export function useDisableInstituteProvider() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      providerConfigId,
      expectedVersion,
    }: {
      providerConfigId: string
      expectedVersion?: number
    }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return disableInstituteProvider(
        instituteId,
        providerConfigId,
        expectedVersion
      )
    },
    onSuccess: () =>
      invalidateProviderAndAvailabilityQueries(queryClient, instituteId),
    retry: false,
  })
}

export function useSelectChannelProvider() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: SelectChannelProviderPayload) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return selectChannelProvider(instituteId, payload)
    },
    onSuccess: () =>
      invalidateProviderAndAvailabilityQueries(queryClient, instituteId, true),
    retry: false,
  })
}
