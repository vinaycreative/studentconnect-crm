"use client"

import { useState } from "react"
import Link from "next/link"
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  InfoIcon,
  PlusIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
} from "lucide-react"

import { PageHeader } from "@/components/shared/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { useInstitute } from "@/features/institutes"
import { cn } from "@/lib/utils"

import type {
  AnnouncementDetail,
  AnnouncementPriority,
} from "../announcements.types"
import {
  getAnnouncementPriorityBadge,
  getAnnouncementStatusBadge,
} from "../announcements.utils"
import type { AnnouncementStatus } from "../communication.types"
import { COMMUNICATION_PERMISSIONS, COMMUNICATION_ROUTES } from "../constants"
import { getCommunicationErrorMessage } from "../errors"
import { useAnnouncementsList } from "../hooks/use-announcements"
import { useCommunicationSettings } from "../hooks/use-channel-settings"
import { useCommunicationAccess } from "../hooks/use-communication-access"
import { formatDateTimeInTimezone } from "../requests.utils"
import { AnnouncementDetailSheet } from "./announcement-detail-sheet"
import { AnnouncementEditorView } from "./announcement-editor-view"

const PAGE_LIMIT = 20

const CHANNEL_LABELS: Record<string, string> = {
  in_app: "In-app",
  email: "Email",
  sms: "SMS",
  whatsapp: "WhatsApp",
}

const STATUS_TABS: Array<{
  id: "all" | AnnouncementStatus
  label: string
}> = [
  { id: "all", label: "All" },
  { id: "published", label: "Published" },
  { id: "scheduled", label: "Scheduled" },
  { id: "draft", label: "Drafts" },
  { id: "withdrawn", label: "Withdrawn" },
  { id: "archived", label: "Archived" },
]

export function AnnouncementsManagementView() {
  const { activeInstitute } = useInstitute()
  const {
    authorization,
    hasPermissionAccess,
    isSubscriptionRestricted,
    isLoading,
    isError,
    error,
    refetchAuthorization,
  } = useCommunicationAccess(COMMUNICATION_ROUTES.announcements)

  const canRead =
    authorization.isReady &&
    authorization.hasPermission(COMMUNICATION_PERMISSIONS.announcementsRead)
  const canManage =
    authorization.isReady &&
    authorization.hasPermission(COMMUNICATION_PERMISSIONS.announcementsManage)
  const canPublish =
    authorization.isReady &&
    authorization.hasPermission(COMMUNICATION_PERMISSIONS.announcementsPublish)
  const canReadSettings =
    authorization.isReady &&
    authorization.hasPermission(COMMUNICATION_PERMISSIONS.settingsManage)

  const settingsQuery = useCommunicationSettings({ enabled: canReadSettings })
  const instituteTimezone = settingsQuery.data?.timezone || "Asia/Kolkata"

  const [mode, setMode] = useState<"list" | "editor">("list")
  const [editingDetail, setEditingDetail] = useState<AnnouncementDetail | null>(
    null
  )
  const [statusTab, setStatusTab] = useState<"all" | AnnouncementStatus>("all")
  const [priority, setPriority] = useState<"all" | AnnouncementPriority>("all")
  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")
  const [offset, setOffset] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const queryParams = {
    limit: PAGE_LIMIT,
    offset,
    ...(statusTab !== "all" ? { status: statusTab } : {}),
    ...(statusTab === "archived" ? { include_archived: "true" as const } : {}),
    ...(priority !== "all" ? { priority } : {}),
    ...(fromDate ? { from: `${fromDate}T00:00:00.000Z` } : {}),
    ...(toDate ? { to: `${toDate}T23:59:59.999Z` } : {}),
  }

  const listQuery = useAnnouncementsList(queryParams, {
    enabled: canRead && mode === "list",
  })

  if (authorization.isLoading || (!authorization.isReady && !isError)) {
    return (
      <div
        className="space-y-6"
        aria-busy="true"
        aria-label="Loading Announcements"
      >
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    )
  }

  if (isError) {
    return (
      <Alert
        variant="destructive"
        className="border-destructive/30 bg-destructive/5"
      >
        <CircleAlertIcon />
        <AlertTitle>Couldn&apos;t verify permissions</AlertTitle>
        <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
          <span>
            {error instanceof Error && error.message
              ? error.message
              : "Unable to verify your permissions for this institute."}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refetchAuthorization()}
          >
            <RefreshCwIcon />
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  if (!hasPermissionAccess) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <ShieldAlertIcon className="size-6" />
          </div>
          <div className="max-w-md space-y-1">
            <h2 className="text-base font-semibold">Access restricted</h2>
            <p className="text-sm text-muted-foreground">
              You don&apos;t have permission to access Announcements in{" "}
              {activeInstitute?.name ?? "this institute"}.
            </p>
          </div>
          <Button nativeButton={false}
            variant="outline"
            size="sm"
            render={<Link href="/dashboard" />}
          >
            Return to Dashboard
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (mode === "editor") {
    return (
      <AnnouncementEditorView
        existing={editingDetail}
        instituteTimezone={instituteTimezone}
        canPreviewAudience={canRead}
        onCancel={() => {
          setEditingDetail(null)
          setMode("list")
        }}
        onSaved={(savedId) => {
          setEditingDetail(null)
          setMode("list")
          setSelectedId(savedId)
          void listQuery.refetch()
        }}
      />
    )
  }

  const announcements = listQuery.data?.announcements ?? []
  const total = listQuery.data?.pagination.total ?? 0
  const hasFilters = priority !== "all" || Boolean(fromDate) || Boolean(toDate)

  const clearFilters = () => {
    setStatusTab("all")
    setPriority("all")
    setFromDate("")
    setToDate("")
    setOffset(0)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Announcements"
        description="Draft, schedule, publish, withdraw, and archive institute announcements."
        actions={
          <div className="flex flex-wrap gap-2">
            {canRead ? (
              <Button
                variant="outline"
                size="sm"
                disabled={listQuery.isFetching}
                onClick={() => void listQuery.refetch()}
              >
                <RefreshCwIcon />
                Refresh
              </Button>
            ) : null}
            {canManage ? (
              <Button
                size="sm"
                disabled={isSubscriptionRestricted}
                onClick={() => {
                  setEditingDetail(null)
                  setMode("editor")
                }}
              >
                <PlusIcon />
                New announcement
              </Button>
            ) : null}
          </div>
        }
      />

      {!isLoading && isSubscriptionRestricted ? (
        <Alert>
          <InfoIcon />
          <AlertTitle>Subscription required</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              An active subscription or trial is required to manage or publish
              announcements. Your role permissions remain unaffected.
            </span>
            <Button nativeButton={false}
              variant="outline"
              size="sm"
              render={<Link href="/settings/subscription" />}
            >
              View subscription
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <div
        className="flex items-center gap-5 overflow-x-auto border-b"
        role="tablist"
        aria-label="Announcement status views"
      >
        {STATUS_TABS.map((tab) => {
          const active = statusTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setStatusTab(tab.id)
                setOffset(0)
              }}
              className={cn(
                "-mb-px shrink-0 whitespace-nowrap border-b-2 pb-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                active
                  ? "border-foreground text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={priority}
          onValueChange={(value) => {
            setPriority((value ?? "all") as "all" | AnnouncementPriority)
            setOffset(0)
          }}
        >
          <SelectTrigger className="w-36">
            <SelectValue placeholder="Priority" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All priorities</SelectItem>
            <SelectItem value="normal">Normal</SelectItem>
            <SelectItem value="important">Important</SelectItem>
          </SelectContent>
        </Select>

        <Input
          type="date"
          className="w-38"
          aria-label="From date"
          value={fromDate}
          onChange={(event) => {
            setFromDate(event.target.value)
            setOffset(0)
          }}
        />
        <Input
          type="date"
          className="w-38"
          aria-label="To date"
          value={toDate}
          onChange={(event) => {
            setToDate(event.target.value)
            setOffset(0)
          }}
        />

        {hasFilters || statusTab !== "all" ? (
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            Clear
          </Button>
        ) : null}
      </div>

      {!canRead ? (
        <Alert>
          <InfoIcon />
          <AlertDescription className="text-xs">
            Viewing announcements requires{" "}
            <code className="font-mono">
              communication.announcements.read
            </code>
            .
          </AlertDescription>
        </Alert>
      ) : listQuery.isPending ? (
        <div className="space-y-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : listQuery.isError ? (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>Couldn&apos;t load announcements</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{getCommunicationErrorMessage(listQuery.error)}</span>
            <Button
              size="xs"
              variant="outline"
              onClick={() => void listQuery.refetch()}
            >
              <RefreshCwIcon />
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : announcements.length === 0 ? (
        <div className="rounded-lg border border-dashed p-10 text-center">
          <p className="font-medium">No announcements found</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {hasFilters || statusTab !== "all"
              ? "Try adjusting your filters."
              : "Create a draft announcement to get started."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs text-muted-foreground">
                <tr>
                  <th className="p-3 text-left font-medium">Title</th>
                  <th className="p-3 text-left font-medium">Priority</th>
                  <th className="p-3 text-left font-medium">Channels</th>
                  <th className="p-3 text-left font-medium">Targets</th>
                  <th className="p-3 text-left font-medium">Status</th>
                  <th className="p-3 text-left font-medium">
                    Scheduled / Published ({instituteTimezone})
                  </th>
                  <th className="p-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {announcements.map((row) => {
                  const statusBadge = getAnnouncementStatusBadge(row.status)
                  const priorityBadge = getAnnouncementPriorityBadge(
                    row.priority
                  )
                  const whenIso =
                    row.status === "scheduled" && row.scheduled_at
                      ? row.scheduled_at
                      : (row.published_at ?? row.updated_at)
                  return (
                    <tr
                      key={row.id}
                      className="cursor-pointer hover:bg-muted/30"
                      onClick={() => setSelectedId(row.id)}
                    >
                      <td className="p-3">
                        <div className="font-medium">{row.title}</div>
                        {row.expires_at ? (
                          <div className="text-xs text-muted-foreground">
                            Expires{" "}
                            {formatDateTimeInTimezone(
                              row.expires_at,
                              instituteTimezone
                            )}
                          </div>
                        ) : null}
                      </td>
                      <td className="p-3">
                        <Badge variant={priorityBadge.variant}>
                          {priorityBadge.label}
                        </Badge>
                      </td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1">
                          {row.channels.map((ch) => (
                            <Badge key={ch} variant="outline" className="text-xs">
                              {CHANNEL_LABELS[ch] ?? ch}
                            </Badge>
                          ))}
                        </div>
                      </td>
                      <td className="p-3 tabular-nums">
                        {row.target_summary?.count ?? 0}
                      </td>
                      <td className="p-3">
                        <Badge variant={statusBadge.variant}>
                          {statusBadge.label}
                        </Badge>
                      </td>
                      <td className="p-3 text-xs text-muted-foreground">
                        {formatDateTimeInTimezone(whenIso, instituteTimezone)}
                      </td>
                      <td
                        className="p-3 text-right"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <Button
                          size="xs"
                          variant="ghost"
                          onClick={() => setSelectedId(row.id)}
                        >
                          View
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              Showing {offset + 1}–
              {Math.min(offset + announcements.length, total)} of {total}
            </span>
            <div className="flex gap-1.5">
              <Button
                size="xs"
                variant="outline"
                disabled={offset === 0 || listQuery.isFetching}
                onClick={() => setOffset(Math.max(0, offset - PAGE_LIMIT))}
              >
                <ChevronLeftIcon />
                Prev
              </Button>
              <Button
                size="xs"
                variant="outline"
                disabled={
                  offset + PAGE_LIMIT >= total || listQuery.isFetching
                }
                onClick={() => setOffset(offset + PAGE_LIMIT)}
              >
                Next
                <ChevronRightIcon />
              </Button>
            </div>
          </div>
        </div>
      )}

      <AnnouncementDetailSheet
        announcementId={selectedId}
        open={Boolean(selectedId)}
        instituteTimezone={instituteTimezone}
        canManage={canManage && !isSubscriptionRestricted}
        canPublish={canPublish && !isSubscriptionRestricted}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null)
        }}
        onEdit={(detail) => {
          setEditingDetail(detail)
          setMode("editor")
        }}
      />
    </div>
  )
}
