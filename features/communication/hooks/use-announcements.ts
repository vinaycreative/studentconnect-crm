"use client"

import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import {
  archiveAnnouncement,
  cancelAnnouncementSchedule,
  correctAnnouncement,
  createAnnouncement,
  deleteAnnouncementDraft,
  getAnnouncementDetail,
  listAnnouncements,
  publishAnnouncement,
  scheduleAnnouncement,
  updateAnnouncement,
  withdrawAnnouncement,
} from "../announcements.api"
import type {
  CancelAnnouncementSchedulePayload,
  CorrectAnnouncementPayload,
  CreateAnnouncementPayload,
  ListAnnouncementsParams,
  PublishAnnouncementPayload,
  ScheduleAnnouncementPayload,
  UpdateAnnouncementPayload,
  WithdrawAnnouncementPayload,
} from "../announcements.types"
import { communicationQueryKeys } from "../keys"

export function useAnnouncementsList(
  params?: ListAnnouncementsParams,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.announcementsList(instituteId, params),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        throw new HttpError("Active institute is required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return listAnnouncements(instituteId, params, { signal })
    },
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 15_000,
    retry: 1,
  })
}

export function useAnnouncementDetail(
  announcementId: string | null | undefined,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId && announcementId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.announcementDetail(
      instituteId,
      announcementId
    ),
    queryFn: ({ signal }) => {
      if (!instituteId || !announcementId) {
        throw new HttpError("Active institute and announcement ID are required.", {
          code: "INSTITUTE_CONTEXT_MISSING",
        })
      }
      return getAnnouncementDetail(instituteId, announcementId, { signal })
    },
    enabled,
    staleTime: 10_000,
    retry: 1,
  })
}

async function invalidateAnnouncements(
  queryClient: ReturnType<typeof useQueryClient>,
  instituteId: string | null,
  announcementId?: string,
  includeRequestsAndNotifications = false
) {
  if (!instituteId) return
  const tasks: Promise<unknown>[] = [
    queryClient.invalidateQueries({
      queryKey: communicationQueryKeys.announcements(instituteId),
    }),
  ]
  if (announcementId) {
    tasks.push(
      queryClient.invalidateQueries({
        queryKey: communicationQueryKeys.announcementDetail(
          instituteId,
          announcementId
        ),
      })
    )
  }
  if (includeRequestsAndNotifications) {
    tasks.push(
      queryClient.invalidateQueries({
        queryKey: communicationQueryKeys.requests(instituteId),
      }),
      queryClient.invalidateQueries({
        queryKey: communicationQueryKeys.notifications(instituteId),
      })
    )
  }
  await Promise.all(tasks)
}

export function useCreateAnnouncement() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateAnnouncementPayload) => {
      if (!instituteId) throw new HttpError("Active institute is required.", { code: "INSTITUTE_CONTEXT_MISSING" })
      return createAnnouncement(instituteId, payload)
    },
    onSuccess: async (created) => {
      await invalidateAnnouncements(queryClient, instituteId, created.id)
    },
    retry: false,
  })
}

export function useUpdateAnnouncement() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateAnnouncementPayload }) => {
      if (!instituteId) throw new HttpError("Active institute is required.", { code: "INSTITUTE_CONTEXT_MISSING" })
      return updateAnnouncement(instituteId, id, payload)
    },
    onSuccess: async (_data, vars) => {
      await invalidateAnnouncements(queryClient, instituteId, vars.id)
    },
    onError: async (_err, vars) => {
      await invalidateAnnouncements(queryClient, instituteId, vars.id)
    },
    retry: false,
  })
}

export function useDeleteAnnouncementDraft() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => {
      if (!instituteId) throw new HttpError("Active institute is required.", { code: "INSTITUTE_CONTEXT_MISSING" })
      return deleteAnnouncementDraft(instituteId, id)
    },
    onSuccess: async (_data, id) => {
      await invalidateAnnouncements(queryClient, instituteId, id)
    },
    retry: false,
  })
}

export function useScheduleAnnouncement() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ScheduleAnnouncementPayload }) => {
      if (!instituteId) throw new HttpError("Active institute is required.", { code: "INSTITUTE_CONTEXT_MISSING" })
      return scheduleAnnouncement(instituteId, id, payload)
    },
    onSuccess: async (_data, vars) => {
      await invalidateAnnouncements(queryClient, instituteId, vars.id)
    },
    onError: async (_err, vars) => {
      await invalidateAnnouncements(queryClient, instituteId, vars.id)
    },
    retry: false,
  })
}

export function useCancelAnnouncementSchedule() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload?: CancelAnnouncementSchedulePayload }) => {
      if (!instituteId) throw new HttpError("Active institute is required.", { code: "INSTITUTE_CONTEXT_MISSING" })
      return cancelAnnouncementSchedule(instituteId, id, payload)
    },
    onSuccess: async (_data, vars) => {
      await invalidateAnnouncements(queryClient, instituteId, vars.id)
    },
    retry: false,
  })
}

export function usePublishAnnouncement() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload?: PublishAnnouncementPayload }) => {
      if (!instituteId) throw new HttpError("Active institute is required.", { code: "INSTITUTE_CONTEXT_MISSING" })
      return publishAnnouncement(instituteId, id, payload)
    },
    onSuccess: async (_data, vars) => {
      await invalidateAnnouncements(queryClient, instituteId, vars.id, true)
    },
    retry: false,
  })
}

export function useWithdrawAnnouncement() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload?: WithdrawAnnouncementPayload }) => {
      if (!instituteId) throw new HttpError("Active institute is required.", { code: "INSTITUTE_CONTEXT_MISSING" })
      return withdrawAnnouncement(instituteId, id, payload)
    },
    onSuccess: async (_data, vars) => {
      await invalidateAnnouncements(queryClient, instituteId, vars.id, true)
    },
    retry: false,
  })
}

export function useCorrectAnnouncement() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload?: CorrectAnnouncementPayload }) => {
      if (!instituteId) throw new HttpError("Active institute is required.", { code: "INSTITUTE_CONTEXT_MISSING" })
      return correctAnnouncement(instituteId, id, payload)
    },
    onSuccess: async (created, vars) => {
      await invalidateAnnouncements(queryClient, instituteId, vars.id)
      await invalidateAnnouncements(queryClient, instituteId, created.id)
    },
    retry: false,
  })
}

export function useArchiveAnnouncement() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => {
      if (!instituteId) throw new HttpError("Active institute is required.", { code: "INSTITUTE_CONTEXT_MISSING" })
      return archiveAnnouncement(instituteId, id)
    },
    onSuccess: async (_data, id) => {
      await invalidateAnnouncements(queryClient, instituteId, id)
    },
    retry: false,
  })
}
