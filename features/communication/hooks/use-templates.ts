"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import { communicationQueryKeys } from "../keys"
import {
  activateTemplate,
  archiveTemplate,
  createTemplateApproval,
  createTemplateVersion,
  customizeTemplate,
  getTemplateDetail,
  listTemplateApprovals,
  listTemplateVariables,
  listTemplates,
  previewTemplate,
  restoreDefaultTemplate,
  simulateTemplateApprovalOutcome,
  updateDraftTemplate,
} from "../templates.api"
import type {
  CreateTemplateApprovalPayload,
  CreateTemplateVersionPayload,
  CustomizeTemplatePayload,
  ListTemplatesParams,
  PreviewTemplatePayload,
  RestoreDefaultTemplatePayload,
  SimulateTemplateApprovalPayload,
  UpdateDraftTemplatePayload,
} from "../templates.types"

export function useTemplateVariables(options?: { enabled?: boolean }) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.templateVariables(instituteId),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return listTemplateVariables(instituteId, { signal })
    },
    enabled,
    staleTime: 10 * 60_000,
    retry: 1,
  })
}

export function useTemplatesList(
  params?: ListTemplatesParams,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.templatesList(instituteId, params),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return listTemplates(instituteId, params, { signal })
    },
    enabled,
    staleTime: 60_000,
    retry: 1,
  })
}

export function useTemplateDetail(
  templateId: string | null | undefined,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId && templateId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.templateDetail(instituteId, templateId),
    queryFn: ({ signal }) => {
      if (!instituteId || !templateId) {
        return Promise.reject(
          new HttpError("Active institute and template are required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return getTemplateDetail(instituteId, templateId, { signal })
    },
    enabled,
    staleTime: 60_000,
    retry: 1,
  })
}

export function useTemplateApprovals(
  templateId?: string,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.templateApprovals(instituteId, templateId),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return listTemplateApprovals(instituteId, templateId, { signal })
    },
    enabled,
    staleTime: 30_000,
    retry: 1,
  })
}

async function invalidateTemplateQueries(
  queryClient: ReturnType<typeof useQueryClient>,
  instituteId: string | null
) {
  if (!instituteId) {
    return
  }
  await queryClient.invalidateQueries({
    queryKey: communicationQueryKeys.templates(instituteId),
  })
}

export function useCustomizeTemplate() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: CustomizeTemplatePayload) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return customizeTemplate(instituteId, payload)
    },
    onSuccess: () => invalidateTemplateQueries(queryClient, instituteId),
    retry: false,
  })
}

export function useUpdateDraftTemplate() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      templateId,
      payload,
    }: {
      templateId: string
      payload: UpdateDraftTemplatePayload
    }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return updateDraftTemplate(instituteId, templateId, payload)
    },
    onSuccess: () => invalidateTemplateQueries(queryClient, instituteId),
    retry: false,
  })
}

export function useCreateTemplateVersion() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      templateId,
      payload,
    }: {
      templateId: string
      payload: CreateTemplateVersionPayload
    }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return createTemplateVersion(instituteId, templateId, payload)
    },
    onSuccess: () => invalidateTemplateQueries(queryClient, instituteId),
    retry: false,
  })
}

export function useActivateTemplate() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      templateId,
      expectedRevision,
    }: {
      templateId: string
      expectedRevision: number
    }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return activateTemplate(instituteId, templateId, expectedRevision)
    },
    onSuccess: () => invalidateTemplateQueries(queryClient, instituteId),
    retry: false,
  })
}

export function useArchiveTemplate() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (templateId: string) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return archiveTemplate(instituteId, templateId)
    },
    onSuccess: () => invalidateTemplateQueries(queryClient, instituteId),
    retry: false,
  })
}

export function useRestoreDefaultTemplate() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: RestoreDefaultTemplatePayload) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return restoreDefaultTemplate(instituteId, payload)
    },
    onSuccess: () => invalidateTemplateQueries(queryClient, instituteId),
    retry: false,
  })
}

export function usePreviewTemplate() {
  const { instituteId } = useInstitute()

  return useMutation({
    mutationFn: ({
      templateId,
      payload,
    }: {
      templateId: string
      payload?: PreviewTemplatePayload
    }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return previewTemplate(instituteId, templateId, payload)
    },
    retry: false,
  })
}

export function useCreateTemplateApproval() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload: CreateTemplateApprovalPayload) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return createTemplateApproval(instituteId, payload)
    },
    onSuccess: () => invalidateTemplateQueries(queryClient, instituteId),
    retry: false,
  })
}

export function useSimulateTemplateApproval() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      approvalId,
      payload,
    }: {
      approvalId: string
      payload: SimulateTemplateApprovalPayload
    }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return simulateTemplateApprovalOutcome(instituteId, approvalId, payload)
    },
    onSuccess: () => invalidateTemplateQueries(queryClient, instituteId),
    retry: false,
  })
}
