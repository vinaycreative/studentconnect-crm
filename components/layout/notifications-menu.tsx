"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  BellIcon,
  CheckCheckIcon,
  CircleAlertIcon,
  Loader2Icon,
  RefreshCwIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"
import {
  formatNotificationTimestamp,
  formatUnreadNotificationBadge,
  getCommunicationErrorMessage,
  getNotificationVisual,
  resolveNotificationDestination,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationsList,
  useUnreadNotificationCount,
  type CrmNotification,
} from "@/features/communication"
import { cn } from "@/lib/utils"

const DROPDOWN_NOTIFICATION_LIMIT = 10

/** Global notification bell and compact dropdown in the CRM header. */
export function NotificationsMenu() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [pendingId, setPendingId] = useState<string | null>(null)

  const unreadQuery = useUnreadNotificationCount()
  const notificationsQuery = useNotificationsList(
    {
      limit: DROPDOWN_NOTIFICATION_LIMIT,
      offset: 0,
      read_status: "all",
    },
    { enabled: open }
  )
  const markReadMutation = useMarkNotificationRead()
  const markAllReadMutation = useMarkAllNotificationsRead()

  const unreadCount = unreadQuery.data?.unread_count ?? 0
  const badgeText = formatUnreadNotificationBadge(unreadCount)
  const notifications = notificationsQuery.data?.notifications ?? []

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen)
    if (nextOpen) {
      void unreadQuery.refetch()
      if (notificationsQuery.isFetched) {
        void notificationsQuery.refetch()
      }
    }
  }

  const handleNotificationSelect = async (notification: CrmNotification) => {
    const destination = resolveNotificationDestination(
      notification.action_data,
      notification.notification_type
    )

    if (notification.read_at === null) {
      if (pendingId === notification.id || markReadMutation.isPending) {
        return
      }
      setPendingId(notification.id)
      try {
        await markReadMutation.mutateAsync(notification.id)
      } catch (error) {
        toast.error(
          getCommunicationErrorMessage(
            error,
            "Could not mark notification as read."
          )
        )
        return
      } finally {
        setPendingId(null)
      }
    }

    setOpen(false)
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
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(
          error,
          "Could not mark all notifications as read."
        )
      )
    }
  }

  const triggerLabel =
    unreadCount > 0
      ? `Notifications, ${unreadCount} unread`
      : "Notifications"

  return (
    <DropdownMenu open={open} onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="group/bell relative"
            aria-label={triggerLabel}
          />
        }
      >
        <BellIcon className="transition-transform duration-300 group-hover/bell:-rotate-12 group-aria-expanded/bell:-rotate-12" />
        {badgeText ? (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 inline-flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 py-0.5 text-[10px] leading-none font-semibold text-white tabular-nums ring-2 ring-background"
          >
            {badgeText}
          </span>
        ) : null}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-[min(24rem,calc(100vw-1rem))] rounded-xl p-1.5"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center justify-between gap-2 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="text-sm font-semibold text-foreground">
                Notifications
              </span>
              {unreadCount > 0 ? (
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                  {badgeText} unread
                </span>
              ) : null}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
              disabled={unreadCount === 0 || markAllReadMutation.isPending}
              onClick={() => void handleMarkAllAsRead()}
            >
              {markAllReadMutation.isPending ? (
                <Loader2Icon className="size-3.5 animate-spin" />
              ) : (
                <CheckCheckIcon className="size-3.5" />
              )}
              Mark all as read
            </Button>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />

        {unreadQuery.isError ? (
          <div className="flex items-center justify-between gap-2 px-2.5 py-2 text-xs text-destructive">
            <span className="truncate">Unread count unavailable.</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs"
              onClick={() => void unreadQuery.refetch()}
            >
              Retry
            </Button>
          </div>
        ) : null}

        <div className="max-h-[min(24rem,65vh)] overflow-y-auto">
          {notificationsQuery.isPending ? (
            <div className="space-y-2 p-2" aria-busy="true" aria-label="Loading notifications">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="flex items-start gap-3 p-1.5">
                  <Skeleton className="size-8 shrink-0 rounded-lg" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-3/4" />
                    <Skeleton className="h-3 w-full" />
                    <Skeleton className="h-2.5 w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : notificationsQuery.isError ? (
            <div className="flex flex-col items-center gap-2 px-3 py-6 text-center">
              <CircleAlertIcon className="size-5 text-destructive" />
              <p className="text-sm font-medium text-foreground">
                Couldn&apos;t load notifications
              </p>
              <p className="text-xs text-muted-foreground">
                {getCommunicationErrorMessage(
                  notificationsQuery.error,
                  "Check your connection and try again."
                )}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-1"
                onClick={() => void notificationsQuery.refetch()}
              >
                <RefreshCwIcon className="size-3.5" />
                Try again
              </Button>
            </div>
          ) : notifications.length === 0 ? (
            <div className="px-3 py-8 text-center">
              <p className="text-sm font-medium text-foreground">
                No notifications yet
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                You&apos;re all caught up.
              </p>
            </div>
          ) : (
            <DropdownMenuGroup>
              {unreadCount === 0 && !unreadQuery.isError ? (
                <p className="px-2.5 py-1.5 text-xs text-muted-foreground">
                  No unread notifications
                </p>
              ) : null}
              {notifications.map((notification) => {
                const { icon: Icon, tile } = getNotificationVisual(notification)
                const isUnread = notification.read_at === null
                const isSaving = pendingId === notification.id
                const timestamp = formatNotificationTimestamp(
                  notification.created_at
                )

                return (
                  <DropdownMenuItem
                    key={notification.id}
                    closeOnClick={false}
                    disabled={isSaving}
                    onClick={() => void handleNotificationSelect(notification)}
                    className={cn(
                      "items-start gap-3 rounded-lg p-2.5",
                      isUnread && "bg-accent/50"
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-8 shrink-0 items-center justify-center rounded-lg",
                        isUnread ? tile : "bg-muted text-muted-foreground"
                      )}
                    >
                      {isSaving ? (
                        <Loader2Icon className="size-4 animate-spin" />
                      ) : (
                        <Icon className="size-4" />
                      )}
                    </span>
                    <span className="grid min-w-0 flex-1 gap-0.5">
                      <span className="flex items-start justify-between gap-2">
                        <span
                          className={cn(
                            "truncate text-sm",
                            isUnread
                              ? "font-semibold text-foreground"
                              : "font-medium text-foreground/85"
                          )}
                        >
                          {notification.title}
                        </span>
                        {isUnread ? (
                          <span
                            aria-label="Unread"
                            className="mt-1.5 size-2 shrink-0 rounded-full bg-brand"
                          />
                        ) : null}
                      </span>
                      <span className="line-clamp-2 text-xs text-muted-foreground">
                        {notification.message}
                      </span>
                      {timestamp ? (
                        <span className="mt-0.5 text-[11px] text-muted-foreground/80">
                          {timestamp}
                        </span>
                      ) : null}
                    </span>
                  </DropdownMenuItem>
                )
              })}
            </DropdownMenuGroup>
          )}
        </div>

        <DropdownMenuSeparator />
        <div className="flex items-center justify-between gap-1 px-1 py-0.5">
          <DropdownMenuItem
            render={<Link href="/communication/notifications" />}
            className="flex-1 justify-center rounded-lg py-2 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            View all notifications
          </DropdownMenuItem>
          <DropdownMenuItem
            render={<Link href="/communication/settings/notifications" />}
            className="justify-center rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Preferences
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
