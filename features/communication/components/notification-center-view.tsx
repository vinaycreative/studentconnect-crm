"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowRightIcon,
  BellIcon,
  CheckCheckIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  Loader2Icon,
  RefreshCwIcon,
  Settings2Icon,
} from "lucide-react"
import { format, isValid, parseISO } from "date-fns"
import { toast } from "sonner"

import { PageHeader } from "@/components/shared/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

import { getCommunicationErrorMessage } from "../errors"
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationsList,
  useUnreadNotificationCount,
} from "../hooks/use-notifications"
import type {
  CrmNotification,
  NotificationReadStatus,
} from "../notifications.types"
import {
  formatNotificationTimestamp,
  formatUnreadNotificationBadge,
  getNotificationActionLabel,
  resolveNotificationDestination,
} from "../notifications.utils"
import { getNotificationVisual } from "./notification-visual"

const PAGE_LIMIT = 20

const READ_STATUS_TABS: ReadonlyArray<{
  value: NotificationReadStatus
  label: string
}> = [
  { value: "all", label: "All" },
  { value: "unread", label: "Unread" },
]

/** Verified backend `notification_type` values supported for server-side filtering. */
const NOTIFICATION_TYPE_FILTERS: ReadonlyArray<{
  value: string
  label: string
}> = [
  { value: "all", label: "All types" },
  { value: "enquiry.created", label: "New enquiries" },
  { value: "enquiry.assigned", label: "Assigned enquiries" },
  { value: "enquiry.follow_up_due", label: "Follow-up reminders" },
  { value: "website.publication_changed", label: "Website updates" },
  { value: "subscription.trial_started", label: "Trial started" },
  { value: "subscription.expiring", label: "Subscription expiring" },
  { value: "subscription.expired", label: "Subscription expired" },
  { value: "subscription.renewed", label: "Subscription renewed" },
  { value: "communication.purchase_confirmed", label: "Credit purchases" },
  { value: "communication.credits_low", label: "Low credits" },
  { value: "communication.credits_depleted", label: "Credits depleted" },
  { value: "communication.manual_credit_adjusted", label: "Credit adjustments" },
  {
    value: "communication.provider_config_status_changed",
    label: "Provider issues",
  },
  {
    value: "communication.delivery_terminal_failure",
    label: "Delivery failures",
  },
  { value: "member_invitation_issued", label: "Invitations" },
]

function formatFullTimestamp(value: string): string | undefined {
  const parsed = parseISO(value)
  return isValid(parsed) ? format(parsed, "PPpp") : undefined
}

export function NotificationCenterView() {
  const router = useRouter()
  const [readStatus, setReadStatus] = useState<NotificationReadStatus>("all")
  const [notificationType, setNotificationType] = useState<string>("all")
  const [offset, setOffset] = useState(0)
  const [pendingId, setPendingId] = useState<string | null>(null)

  const unreadQuery = useUnreadNotificationCount()
  const listQuery = useNotificationsList({
    limit: PAGE_LIMIT,
    offset,
    read_status: readStatus,
    ...(notificationType !== "all"
      ? { notification_type: notificationType }
      : {}),
  })
  const markReadMutation = useMarkNotificationRead()
  const markAllReadMutation = useMarkAllNotificationsRead()

  const unreadCount = unreadQuery.data?.unread_count ?? 0
  const unreadBadge = formatUnreadNotificationBadge(unreadCount)
  const notifications = listQuery.data?.notifications ?? []
  const pagination = listQuery.data?.pagination

  const handleStatusChange = (nextStatus: NotificationReadStatus) => {
    if (nextStatus === readStatus) {
      return
    }
    setReadStatus(nextStatus)
    setOffset(0)
  }

  const handleMarkAsRead = async (notification: CrmNotification) => {
    if (notification.read_at !== null || pendingId === notification.id) {
      return false
    }
    setPendingId(notification.id)
    try {
      await markReadMutation.mutateAsync(notification.id)
      return true
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(
          error,
          "Could not mark notification as read."
        )
      )
      return false
    } finally {
      setPendingId(null)
    }
  }

  const handleOpenNotification = async (notification: CrmNotification) => {
    const destination = resolveNotificationDestination(
      notification.action_data,
      notification.notification_type
    )
    if (notification.read_at === null) {
      const ok = await handleMarkAsRead(notification)
      if (!ok) {
        return
      }
    }
    if (destination) {
      router.push(destination)
    }
  }

  const handleMarkAllAsRead = async () => {
    if (unreadCount === 0 || markAllReadMutation.isPending) {
      return
    }
    try {
      await markAllReadMutation.mutateAsync()
      if (readStatus === "unread") {
        setOffset(0)
      }
      toast.success("All notifications marked as read.")
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(
          error,
          "Could not mark all notifications as read."
        )
      )
    }
  }

  const rangeStart = pagination && pagination.total > 0 ? pagination.offset + 1 : 0
  const rangeEnd = pagination
    ? pagination.offset + notifications.length
    : 0
  const canGoPrev = offset > 0
  const canGoNext = Boolean(pagination?.has_more)

  const emptyState =
    readStatus === "unread"
      ? {
          title: "No unread notifications",
          description: "You're all caught up.",
        }
      : readStatus === "read"
        ? {
            title: "No read notifications",
            description: "Notifications you mark as read will appear here.",
          }
        : {
            title: "No notifications yet",
            description:
              "Updates relevant to your institute account will appear here.",
          }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Browse your notification history, manage read states, and open related CRM records."
        actions={
          <>
            <Button nativeButton={false}
              variant="outline"
              size="sm"
              render={<Link href="/communication/settings/notifications" />}
            >
              <Settings2Icon />
              Preferences
            </Button>
            <Button
              variant="default"
              size="sm"
              disabled={unreadCount === 0 || markAllReadMutation.isPending}
              onClick={() => void handleMarkAllAsRead()}
            >
              {markAllReadMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <CheckCheckIcon />
              )}
              Mark all as read
            </Button>
          </>
        }
      />

      {unreadQuery.isError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertTitle>Unread count unavailable</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getCommunicationErrorMessage(
                unreadQuery.error,
                "Could not refresh your unread notification count."
              )}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void unreadQuery.refetch()}
            >
              <RefreshCwIcon />
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filter notifications by read status"
          className="inline-flex items-center gap-1 rounded-lg border bg-muted/40 p-1"
        >
          {READ_STATUS_TABS.map((tab) => {
            const isActive = readStatus === tab.value
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleStatusChange(tab.value)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isActive
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span>{tab.label}</span>
                {tab.value === "unread" && unreadBadge ? (
                  <Badge variant="secondary" className="h-5 px-1.5 text-[11px] tabular-nums">
                    {unreadBadge}
                  </Badge>
                ) : null}
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={notificationType}
            onValueChange={(value) => {
              if (value) {
                setNotificationType(value)
                setOffset(0)
              }
            }}
          >
            <SelectTrigger
              aria-label="Filter notifications by type"
              className="w-48"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {NOTIFICATION_TYPE_FILTERS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="ghost"
            size="sm"
            disabled={listQuery.isFetching}
            onClick={() => {
              void listQuery.refetch()
              void unreadQuery.refetch()
            }}
          >
            <RefreshCwIcon className={cn(listQuery.isFetching && "animate-spin")} />
            Refresh
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden py-0">
        {listQuery.isPending ? (
          <CardContent className="divide-y p-0" aria-busy="true" aria-label="Loading notifications">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="flex items-start gap-3 p-4">
                <Skeleton className="size-9 shrink-0 rounded-lg" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-3.5 w-4/5" />
                  <Skeleton className="h-3 w-28" />
                </div>
              </div>
            ))}
          </CardContent>
        ) : listQuery.isError ? (
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <div className="flex size-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <CircleAlertIcon className="size-5" />
            </div>
            <div className="max-w-md space-y-1">
              <p className="text-sm font-semibold">Couldn&apos;t load notifications</p>
              <p className="text-sm text-muted-foreground">
                {getCommunicationErrorMessage(
                  listQuery.error,
                  "Check your connection and try again."
                )}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void listQuery.refetch()}
            >
              <RefreshCwIcon />
              Try again
            </Button>
          </CardContent>
        ) : notifications.length === 0 ? (
          <CardContent className="flex flex-col items-center justify-center gap-2 py-14 text-center">
            <div className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <BellIcon className="size-5" />
            </div>
            <p className="text-sm font-semibold">{emptyState.title}</p>
            <p className="text-sm text-muted-foreground">{emptyState.description}</p>
          </CardContent>
        ) : (
          <ul className="divide-y">
            {notifications.map((notification) => {
              const { icon: Icon, tile, categoryLabel } =
                getNotificationVisual(notification)
              const isUnread = notification.read_at === null
              const isSaving = pendingId === notification.id
              const destination = resolveNotificationDestination(
                notification.action_data,
                notification.notification_type
              )
              const actionLabel = getNotificationActionLabel(
                notification.action_data,
                notification.notification_type
              )
              const relativeTime = formatNotificationTimestamp(
                notification.created_at
              )
              const fullTime = formatFullTimestamp(notification.created_at)

              return (
                <li
                  key={notification.id}
                  className={cn(
                    "flex flex-col gap-3 p-4 transition-colors sm:flex-row sm:items-start sm:justify-between",
                    isUnread ? "bg-accent/35" : "bg-background"
                  )}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span
                      className={cn(
                        "flex size-9 shrink-0 items-center justify-center rounded-lg",
                        isUnread ? tile : "bg-muted text-muted-foreground"
                      )}
                    >
                      <Icon className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {isUnread ? (
                          <span
                            aria-label="Unread"
                            className="size-2 shrink-0 rounded-full bg-brand"
                          />
                        ) : null}
                        <p
                          className={cn(
                            "text-sm",
                            isUnread
                              ? "font-semibold text-foreground"
                              : "font-medium text-foreground/85"
                          )}
                        >
                          {notification.title}
                        </p>
                        {categoryLabel ? (
                          <Badge variant="outline" className="text-[11px] font-normal">
                            {categoryLabel}
                          </Badge>
                        ) : null}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {notification.message}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground/80">
                        {relativeTime ? (
                          <time dateTime={notification.created_at} title={fullTime}>
                            {relativeTime}
                          </time>
                        ) : null}
                        <span aria-hidden="true">·</span>
                        <span>{isUnread ? "Unread" : "Read"}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 sm:pl-4">
                    {isUnread ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={isSaving}
                        onClick={() => void handleMarkAsRead(notification)}
                      >
                        {isSaving ? (
                          <Loader2Icon className="animate-spin" />
                        ) : (
                          <CheckIcon />
                        )}
                        Mark read
                      </Button>
                    ) : null}
                    {destination ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isSaving}
                        onClick={() => void handleOpenNotification(notification)}
                      >
                        {actionLabel}
                        <ArrowRightIcon />
                      </Button>
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      {pagination && pagination.total > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
          <p className="tabular-nums">
            Showing {rangeStart}–{rangeEnd} of {pagination.total}
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!canGoPrev || listQuery.isFetching}
              onClick={() => setOffset((current) => Math.max(0, current - PAGE_LIMIT))}
            >
              <ChevronLeftIcon />
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!canGoNext || listQuery.isFetching}
              onClick={() => setOffset((current) => current + PAGE_LIMIT)}
            >
              Next
              <ChevronRightIcon />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
