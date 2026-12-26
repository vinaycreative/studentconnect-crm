"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import { communicationQueryKeys } from "../keys"
import {
  getUnreadNotificationCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  markNotificationsRead,
} from "../notifications.api"
import type {
  ListNotificationsParams,
  ListNotificationsResult,
  UnreadNotificationCountResult,
} from "../notifications.types"

export const NOTIFICATION_UNREAD_POLL_INTERVAL_MS = 60_000
export const NOTIFICATION_STALE_TIME_MS = 30_000

export function useUnreadNotificationCount(options?: {
  notificationType?: string
  enabled?: boolean
}) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.notificationsUnreadCount(
      instituteId,
      options?.notificationType ?? null
    ),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return getUnreadNotificationCount(
        instituteId,
        options?.notificationType
          ? { notification_type: options.notificationType }
          : undefined,
        { signal }
      )
    },
    enabled,
    staleTime: NOTIFICATION_STALE_TIME_MS,
    refetchInterval: enabled ? NOTIFICATION_UNREAD_POLL_INTERVAL_MS : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    retry: 1,
  })
}

export function useNotificationsList(
  params?: ListNotificationsParams,
  options?: { enabled?: boolean }
) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const enabled =
    Boolean(instituteId) &&
    isReady &&
    !isSwitching &&
    (options?.enabled ?? true)

  return useQuery({
    queryKey: communicationQueryKeys.notificationsList(instituteId, params),
    queryFn: ({ signal }) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return listNotifications(instituteId, params, { signal })
    },
    enabled,
    staleTime: NOTIFICATION_STALE_TIME_MS,
    refetchOnWindowFocus: true,
    retry: 1,
  })
}

function patchReadNotificationsInCache(
  queryClient: ReturnType<typeof useQueryClient>,
  instituteId: string,
  readMap: ReadonlyMap<string, string>
): void {
  queryClient.setQueriesData<ListNotificationsResult>(
    {
      queryKey: [
        ...communicationQueryKeys.notifications(instituteId),
        "list",
      ],
    },
    (current) => {
      if (!current) {
        return current
      }
      let changed = false
      const notifications = current.notifications.map((item) => {
        const readAt = readMap.get(item.id)
        if (!readAt || item.read_at !== null) {
          return item
        }
        changed = true
        return { ...item, read_at: readAt }
      })
      return changed ? { ...current, notifications } : current
    }
  )
}

export function useMarkNotificationRead() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (notificationId: string) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return markNotificationRead(instituteId, notificationId)
    },
    onSuccess: async (result) => {
      if (!instituteId) {
        return
      }
      patchReadNotificationsInCache(
        queryClient,
        instituteId,
        new Map([[result.id, result.read_at]])
      )
      await queryClient.invalidateQueries({
        queryKey: communicationQueryKeys.notifications(instituteId),
      })
    },
    retry: false,
  })
}

export function useMarkNotificationsRead() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (notificationIds: readonly string[]) => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return markNotificationsRead(instituteId, notificationIds)
    },
    onSuccess: async (result) => {
      if (!instituteId) {
        return
      }
      const readMap = new Map(
        result.notifications.map((item) => [item.id, item.read_at])
      )
      patchReadNotificationsInCache(queryClient, instituteId, readMap)
      await queryClient.invalidateQueries({
        queryKey: communicationQueryKeys.notifications(instituteId),
      })
    },
    retry: false,
  })
}

export function useMarkAllNotificationsRead() {
  const { instituteId } = useInstitute()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => {
      if (!instituteId) {
        return Promise.reject(
          new HttpError("Active institute is required.", {
            code: "INSTITUTE_CONTEXT_MISSING",
          })
        )
      }
      return markAllNotificationsRead(instituteId)
    },
    onSuccess: async () => {
      if (!instituteId) {
        return
      }
      queryClient.setQueryData<UnreadNotificationCountResult>(
        communicationQueryKeys.notificationsUnreadCount(instituteId, null),
        { unread_count: 0 }
      )
      await queryClient.invalidateQueries({
        queryKey: communicationQueryKeys.notifications(instituteId),
      })
    },
    retry: false,
  })
}
