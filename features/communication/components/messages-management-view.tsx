"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  InfoIcon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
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
  CommunicationCategory,
  CommunicationChannel,
  CommunicationRequestStatus,
} from "../communication.types"
import {
  COMMUNICATION_CATEGORIES,
  COMMUNICATION_CATEGORY_META,
  COMMUNICATION_CHANNELS,
  COMMUNICATION_PERMISSIONS,
  COMMUNICATION_ROUTES,
} from "../constants"
import { parseContextualComposerParams } from "../contextual.utils"
import { getCommunicationErrorMessage } from "../errors"
import { useCommunicationSettings } from "../hooks/use-channel-settings"
import { useCommunicationAccess } from "../hooks/use-communication-access"
import { useCommunicationRequestsList } from "../hooks/use-communication-requests"
import { ALL_REQUEST_TYPES } from "../requests.schema"
import type { AnyCommunicationRequestType } from "../requests.types"
import {
  formatDateTimeInTimezone,
  getRequestStatusBadge,
} from "../requests.utils"
import { MessageDetailSheet } from "./message-detail-sheet"
import { MessagesComposerWorkspace } from "./messages-composer-workspace"

const PAGE_LIMIT = 20

const CHANNEL_LABELS: Record<CommunicationChannel, string> = {
  in_app: "In-app",
  email: "Email",
  sms: "SMS",
  whatsapp: "WhatsApp",
}

const STATUS_TABS: Array<{
  id: "all" | CommunicationRequestStatus
  label: string
}> = [
  { id: "all", label: "All messages" },
  { id: "scheduled", label: "Scheduled" },
  { id: "processing", label: "Processing" },
  { id: "completed", label: "Completed" },
  { id: "failed", label: "Failed" },
  { id: "cancelled", label: "Cancelled" },
]

export function MessagesManagementView() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const contextualInit = useMemo(
    () => parseContextualComposerParams(searchParams),
    [searchParams]
  )
  const { activeInstitute } = useInstitute()
  const {
    authorization,
    hasPermissionAccess,
    isSubscriptionRestricted,
    isLoading,
    isError,
    error,
    refetchAuthorization,
  } = useCommunicationAccess(COMMUNICATION_ROUTES.messages)

  const canRead =
    authorization.isReady &&
    authorization.hasPermission(COMMUNICATION_PERMISSIONS.requestsRead)
  const canSend =
    authorization.isReady &&
    authorization.hasPermission(COMMUNICATION_PERMISSIONS.requestsSend)
  const canReadSettings =
    authorization.isReady &&
    authorization.hasPermission(COMMUNICATION_PERMISSIONS.settingsManage)

  const settingsQuery = useCommunicationSettings({ enabled: canReadSettings })
  const instituteTimezone = settingsQuery.data?.timezone || "Asia/Kolkata"

  const initialStatusParam = searchParams.get("status")
  const initialStatusTab: "all" | CommunicationRequestStatus =
    initialStatusParam &&
    STATUS_TABS.some((tab) => tab.id === initialStatusParam)
      ? (initialStatusParam as "all" | CommunicationRequestStatus)
      : "all"

  const [mode, setMode] = useState<"list" | "compose">("list")
  const [searchQuery, setSearchQuery] = useState("")
  const [statusTab, setStatusTab] = useState<"all" | CommunicationRequestStatus>(
    initialStatusTab
  )
  const [requestType, setRequestType] = useState<
    "all" | AnyCommunicationRequestType
  >("all")
  const [channel, setChannel] = useState<"all" | CommunicationChannel>("all")
  const [category, setCategory] = useState<"all" | CommunicationCategory>("all")
  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")
  const [offset, setOffset] = useState(0)
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(
    null
  )

  const queryParams = {
    ...(statusTab !== "all" ? { status: statusTab } : {}),
    ...(requestType !== "all" ? { request_type: requestType } : {}),
    ...(channel !== "all" ? { channel } : {}),
    ...(category !== "all" ? { category } : {}),
    ...(fromDate ? { from: `${fromDate}T00:00:00.000Z` } : {}),
    ...(toDate ? { to: `${toDate}T23:59:59.999Z` } : {}),
    limit: PAGE_LIMIT,
    offset,
  }

  const listQuery = useCommunicationRequestsList(queryParams, {
    enabled: canRead && mode === "list",
  })

  if (authorization.isLoading || (!authorization.isReady && !isError)) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading Messages">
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
              You don&apos;t have permission to access Messages in{" "}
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

  if (mode === "compose" || contextualInit) {
    return (
      <MessagesComposerWorkspace
        initialAudience={contextualInit?.initialAudience}
        initialCategory={contextualInit?.initialCategory}
        initialSourceReference={contextualInit?.initialSourceReference}
        returnTo={contextualInit?.returnTo}
        sourceLabel={contextualInit?.sourceLabel}
        onReturnToMessages={() => {
          setMode("list")
          if (contextualInit) {
            router.replace(COMMUNICATION_ROUTES.messages.href)
          }
          void listQuery.refetch()
        }}
      />
    )
  }

  const requests = listQuery.data?.requests ?? []
  const total = listQuery.data?.total ?? 0
  const needle = searchQuery.trim().toLowerCase()
  const visibleRequests = needle
    ? requests.filter((row) =>
        `${row.title} ${row.subject ?? ""} ${row.category} ${row.channels.join(" ")}`
          .toLowerCase()
          .includes(needle)
      )
    : requests
  const hasFilters =
    requestType !== "all" ||
    channel !== "all" ||
    category !== "all" ||
    Boolean(fromDate) ||
    Boolean(toDate) ||
    needle.length > 0

  const clearFilters = () => {
    setStatusTab("all")
    setRequestType("all")
    setChannel("all")
    setCategory("all")
    setSearchQuery("")
    setFromDate("")
    setToDate("")
    setOffset(0)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Messages"
        description="Send, schedule, and review individual and bulk communication requests."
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
            {canSend ? (
              <Button
                size="sm"
                disabled={isSubscriptionRestricted}
                onClick={() => setMode("compose")}
              >
                <PlusIcon />
                Send message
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
              An active subscription or trial is required to send or schedule
              messages. Your role permissions remain unaffected.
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
        aria-label="Message status views"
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
        <div className="relative min-w-52 flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search messages on this page…"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
          />
        </div>

        <Select
          value={requestType}
          onValueChange={(value) => {
            setRequestType((value ?? "all") as "all" | AnyCommunicationRequestType)
            setOffset(0)
          }}
        >
          <SelectTrigger className="w-36" aria-label="Filter by type">
            <SelectValue placeholder="All types" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            {ALL_REQUEST_TYPES.map((item) => (
              <SelectItem key={item} value={item}>
                {item.charAt(0).toUpperCase() + item.slice(1)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={channel}
          onValueChange={(value) => {
            setChannel((value ?? "all") as "all" | CommunicationChannel)
            setOffset(0)
          }}
        >
          <SelectTrigger className="w-36" aria-label="Filter by channel">
            <SelectValue placeholder="All channels" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All channels</SelectItem>
            {COMMUNICATION_CHANNELS.map((item) => (
              <SelectItem key={item} value={item}>
                {CHANNEL_LABELS[item]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={category}
          onValueChange={(value) => {
            setCategory((value ?? "all") as "all" | CommunicationCategory)
            setOffset(0)
          }}
        >
          <SelectTrigger className="w-40" aria-label="Filter by category">
            <SelectValue placeholder="All categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {COMMUNICATION_CATEGORIES.map((item) => (
              <SelectItem key={item} value={item}>
                {COMMUNICATION_CATEGORY_META[item].label}
              </SelectItem>
            ))}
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
            Viewing message history requires{" "}
            <code className="font-mono">communication.requests.read</code>.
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
          <AlertTitle>Couldn&apos;t load messages</AlertTitle>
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
      ) : visibleRequests.length === 0 ? (
        <div className="rounded-lg border border-dashed p-10 text-center">
          <p className="font-medium">
            {statusTab === "scheduled"
              ? "No scheduled messages"
              : "No communication records found"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {hasFilters || statusTab !== "all"
              ? "Try adjusting your filters."
              : "Send an individual or bulk message to get started."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs text-muted-foreground">
                <tr>
                  <th className="p-3 text-left font-medium">Message</th>
                  <th className="p-3 text-left font-medium">Audience</th>
                  <th className="p-3 text-left font-medium">Channel</th>
                  <th className="p-3 text-left font-medium">Status</th>
                  <th className="p-3 text-left font-medium">
                    When ({instituteTimezone})
                  </th>
                  <th className="p-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {visibleRequests.map((row) => {
                  const badge = getRequestStatusBadge(row.status)
                  const whenIso =
                    row.status === "scheduled" && row.scheduled_at
                      ? row.scheduled_at
                      : (row.submitted_at ?? row.created_at)
                  const audienceLabel =
                    row.status === "scheduled"
                      ? `Scheduled · ${row.request_type}`
                      : `${row.recipient_count} ${row.recipient_count === 1 ? "recipient" : "recipients"} · ${row.request_type}`
                  return (
                    <tr
                      key={row.id}
                      className="cursor-pointer hover:bg-muted/30"
                      onClick={() => setSelectedRequestId(row.id)}
                    >
                      <td className="p-3">
                        <div className="font-medium">{row.title}</div>
                        <div className="text-xs text-muted-foreground">
                          {row.subject ?? COMMUNICATION_CATEGORY_META[row.category].label}
                        </div>
                      </td>
                      <td className="p-3 text-xs capitalize text-muted-foreground tabular-nums">
                        {audienceLabel}
                      </td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1">
                          {row.channels.map((ch) => (
                            <Badge key={ch} variant="outline" className="text-xs">
                              {CHANNEL_LABELS[ch]}
                            </Badge>
                          ))}
                        </div>
                      </td>
                      <td className="p-3">
                        <Badge variant={badge.variant}>{badge.label}</Badge>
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
                          onClick={() => setSelectedRequestId(row.id)}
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
              Showing {offset + 1}–{Math.min(offset + requests.length, total)} of{" "}
              {total}
              {visibleRequests.length !== requests.length
                ? ` (${visibleRequests.length} matching on this page)`
                : ""}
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
                disabled={offset + PAGE_LIMIT >= total || listQuery.isFetching}
                onClick={() => setOffset(offset + PAGE_LIMIT)}
              >
                Next
                <ChevronRightIcon />
              </Button>
            </div>
          </div>
        </div>
      )}

      <MessageDetailSheet
        requestId={selectedRequestId}
        open={Boolean(selectedRequestId)}
        instituteTimezone={instituteTimezone}
        canSend={canSend}
        onOpenChange={(open) => {
          if (!open) setSelectedRequestId(null)
        }}
      />
    </div>
  )
}
