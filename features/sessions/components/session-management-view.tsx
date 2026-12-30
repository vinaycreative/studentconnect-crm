"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import {
  ArchiveIcon,
  Building2Icon,
  CalendarRangeIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  EyeIcon,
  LayersIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  XIcon,
} from "lucide-react"

import { ResourceQuotaBadge } from "@/features/subscriptions"
import { PageHeader } from "@/components/shared/page-header"
import { SectionCard } from "@/components/shared/section-card"
import { StatGrid } from "@/components/shared/stat-grid"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  useAuthorization,
  useInstitute,
  useInstituteEntitlements,
} from "@/features/institutes"

import {
  getAcademicSessionErrorMessage,
  isAcademicSessionPermissionError,
} from "../errors"
import { useAcademicSessionsList } from "../hooks/use-academic-sessions"
import {
  ACADEMIC_ENABLED_FEATURE_KEY,
  resolveAcademicSessionCapabilities,
} from "../permissions"
import {
  SESSION_DEFAULT_PAGE_LIMIT,
  SESSION_SEARCH_MAX_LENGTH,
  isValidCalendarDate,
} from "../schema"
import type {
  AcademicSession,
  AcademicSessionLifecycleAction,
  AcademicSessionStatusFilter,
  ListAcademicSessionsParams,
} from "../types"
import { AcademicSessionDetailsSheet } from "./session-details-sheet"
import { AcademicSessionFormSheet } from "./session-form-sheet"
import { AcademicSessionLifecycleDialog } from "./session-lifecycle-dialog"
import {
  AcademicSessionStatusBadge,
  formatAcademicSessionDate,
  formatAcademicSessionTimestamp,
} from "./session-status-badge"

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const

const SESSION_STATUS_OPTIONS: ReadonlyArray<{
  value: AcademicSessionStatusFilter
  label: string
}> = [
  { value: "non_archived", label: "Non-archived" },
  { value: "upcoming", label: "Upcoming" },
  { value: "active", label: "Active" },
  { value: "completed", label: "Completed" },
  { value: "archived", label: "Archived only" },
  { value: "all", label: "All (incl. archived)" },
]

function validateDateFilters(options: {
  startDateFrom: string
  startDateTo: string
  endDateFrom: string
  endDateTo: string
}): string | null {
  const { startDateFrom, startDateTo, endDateFrom, endDateTo } = options
  if (startDateFrom && !isValidCalendarDate(startDateFrom)) {
    return "Enter a valid start date lower bound (YYYY-MM-DD)."
  }
  if (startDateTo && !isValidCalendarDate(startDateTo)) {
    return "Enter a valid start date upper bound (YYYY-MM-DD)."
  }
  if (startDateFrom && startDateTo && startDateTo < startDateFrom) {
    return "Start date upper bound must be on or after the lower bound."
  }
  if (endDateFrom && !isValidCalendarDate(endDateFrom)) {
    return "Enter a valid end date lower bound (YYYY-MM-DD)."
  }
  if (endDateTo && !isValidCalendarDate(endDateTo)) {
    return "Enter a valid end date upper bound (YYYY-MM-DD)."
  }
  if (endDateFrom && endDateTo && endDateTo < endDateFrom) {
    return "End date upper bound must be on or after the lower bound."
  }
  return null
}

function buildListParams(options: {
  search: string
  statusFilter: AcademicSessionStatusFilter
  startDateFrom: string
  startDateTo: string
  endDateFrom: string
  endDateTo: string
  limit: number
  offset: number
}): ListAcademicSessionsParams {
  const params: ListAcademicSessionsParams = {
    limit: options.limit,
    offset: options.offset,
  }

  const trimmedSearch = options.search.trim()
  if (trimmedSearch.length > 0) {
    params.search = trimmedSearch
  }

  if (options.statusFilter === "upcoming") {
    params.status = "upcoming"
  } else if (options.statusFilter === "active") {
    params.status = "active"
  } else if (options.statusFilter === "completed") {
    params.status = "completed"
  } else if (options.statusFilter === "archived") {
    params.status = "archived"
  } else if (options.statusFilter === "all") {
    params.include_archived = true
  } else {
    params.include_archived = false
  }

  if (options.startDateFrom && isValidCalendarDate(options.startDateFrom)) {
    params.start_date_from = options.startDateFrom
  }
  if (options.startDateTo && isValidCalendarDate(options.startDateTo)) {
    params.start_date_to = options.startDateTo
  }
  if (options.endDateFrom && isValidCalendarDate(options.endDateFrom)) {
    params.end_date_from = options.endDateFrom
  }
  if (options.endDateTo && isValidCalendarDate(options.endDateTo)) {
    params.end_date_to = options.endDateTo
  }

  return params
}

function SessionsLoadingSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Card key={index} className="gap-0 py-0">
            <div className="border-b px-4 py-2.5">
              <Skeleton className="h-4 w-24" />
            </div>
            <div className="space-y-2 px-4 py-3.5">
              <Skeleton className="h-7 w-16" />
              <Skeleton className="h-3 w-32" />
            </div>
          </Card>
        ))}
      </div>
      <SectionCard
        title="Academic sessions"
        description="Loading academic sessions…"
      >
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-8 w-32" />
          </div>
          <div className="space-y-2.5 overflow-hidden rounded-lg border p-3">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        </div>
      </SectionCard>
    </div>
  )
}

export function AcademicSessionManagementView() {
  const { activeInstitute } = useInstitute()
  const {
    authorization,
    isLoading: isAuthLoading,
    isReady: isAuthReady,
    isError: isAuthError,
    error: authError,
    refetch: refetchAuth,
  } = useAuthorization()
  const {
    businessOperationsEnabled,
    getEntitlement,
    isLoading: isEntitlementsLoading,
    isError: isEntitlementsError,
  } = useInstituteEntitlements()

  const [searchInput, setSearchInput] = useState("")
  const [appliedSearch, setAppliedSearch] = useState("")
  const [statusFilter, setStatusFilter] =
    useState<AcademicSessionStatusFilter>("non_archived")
  const [startDateFrom, setStartDateFrom] = useState("")
  const [startDateTo, setStartDateTo] = useState("")
  const [endDateFrom, setEndDateFrom] = useState("")
  const [endDateTo, setEndDateTo] = useState("")
  const [limit, setLimit] = useState<number>(SESSION_DEFAULT_PAGE_LIMIT)
  const [offset, setOffset] = useState<number>(0)

  const [detailsSessionId, setDetailsSessionId] = useState<string | null>(null)
  const [formState, setFormState] = useState<{
    open: boolean
    mode: "create" | "edit"
    session: AcademicSession | null
  }>({ open: false, mode: "create", session: null })
  const [lifecycleState, setLifecycleState] = useState<{
    open: boolean
    session: AcademicSession | null
    action: AcademicSessionLifecycleAction | null
  }>({ open: false, session: null, action: null })

  const academicEntitlement = getEntitlement(ACADEMIC_ENABLED_FEATURE_KEY)
  const hasResolvedEntitlements =
    !isEntitlementsLoading && !isEntitlementsError

  const capabilities = useMemo(
    () =>
      resolveAcademicSessionCapabilities({
        auth: authorization,
        institute: activeInstitute,
        academicEntitlement,
        hasResolvedEntitlements,
        businessOperationsEnabled,
      }),
    [
      academicEntitlement,
      activeInstitute,
      authorization,
      businessOperationsEnabled,
      hasResolvedEntitlements,
    ]
  )

  const dateFilterError = useMemo(
    () =>
      validateDateFilters({
        startDateFrom,
        startDateTo,
        endDateFrom,
        endDateTo,
      }),
    [endDateFrom, endDateTo, startDateFrom, startDateTo]
  )

  const listParams = useMemo(
    () =>
      buildListParams({
        search: appliedSearch,
        statusFilter,
        startDateFrom,
        startDateTo,
        endDateFrom,
        endDateTo,
        limit,
        offset,
      }),
    [
      appliedSearch,
      endDateFrom,
      endDateTo,
      limit,
      offset,
      startDateFrom,
      startDateTo,
      statusFilter,
    ]
  )

  const sessionsQuery = useAcademicSessionsList(listParams, {
    enabled: isAuthReady && capabilities.canRead && !dateFilterError,
  })

  const sessions = useMemo(
    () => sessionsQuery.data?.data.sessions ?? [],
    [sessionsQuery.data?.data.sessions]
  )
  const pagination = sessionsQuery.data?.pagination ?? {
    total: 0,
    limit,
    offset,
  }

  const hasActiveFilters =
    Boolean(appliedSearch) ||
    statusFilter !== "non_archived" ||
    Boolean(startDateFrom) ||
    Boolean(startDateTo) ||
    Boolean(endDateFrom) ||
    Boolean(endDateTo)

  const selectedStatusLabel =
    SESSION_STATUS_OPTIONS.find((item) => item.value === statusFilter)?.label ??
    "Non-archived"

  function handleSearchSubmit() {
    setAppliedSearch(searchInput.trim())
    setOffset(0)
  }

  function resetAllFilters() {
    setSearchInput("")
    setAppliedSearch("")
    setStatusFilter("non_archived")
    setStartDateFrom("")
    setStartDateTo("")
    setEndDateFrom("")
    setEndDateTo("")
    setOffset(0)
  }

  function openCreateForm() {
    setFormState({ open: true, mode: "create", session: null })
  }

  function openEditForm(session: AcademicSession) {
    setFormState({ open: true, mode: "edit", session })
  }

  function openLifecycleDialog(
    session: AcademicSession,
    action: AcademicSessionLifecycleAction
  ) {
    setLifecycleState({ open: true, session, action })
  }

  const rangeStart = pagination.total === 0 ? 0 : pagination.offset + 1
  const rangeEnd = Math.min(
    pagination.offset + sessions.length,
    pagination.total
  )
  const hasPrevious = pagination.offset > 0
  const hasNext = pagination.offset + pagination.limit < pagination.total

  return (
    <>
      <PageHeader
        title="Sessions"
        description="Manage institute-wide academic sessions, date ranges, and lifecycle states."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ResourceQuotaBadge featureKey="academic_sessions.limit" label="Sessions" />
            {isAuthReady && capabilities.canManage ? (
              <Button
                disabled={!capabilities.canCreateSession}
                title={capabilities.mutationsBlockedReason ?? undefined}
                onClick={openCreateForm}
              >
                <PlusIcon data-icon="inline-start" />
                Add session
              </Button>
            ) : null}
          </div>
        }
      />

      {isAuthLoading ? (
        <SessionsLoadingSkeleton />
      ) : isAuthError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertTitle>Couldn&apos;t verify academic session permissions</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getAcademicSessionErrorMessage(
                authError,
                "Unable to load your authorization for this institute."
              )}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void refetchAuth()}
            >
              <RefreshCwIcon />
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : !capabilities.canRead ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <ShieldAlertIcon className="size-6" />
            </div>
            <div className="max-w-md space-y-1">
              <h2 className="text-base font-semibold">
                Academic sessions access restricted
              </h2>
              <p className="text-sm text-muted-foreground">
                Your current role in{" "}
                {activeInstitute?.name ?? "this institute"} does not include{" "}
                <code>academic.sessions.read</code> or{" "}
                <code>academic.sessions.manage</code> permission.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              render={<Link href="/dashboard" />}
            >
              Return to Dashboard
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {capabilities.mutationsBlockedReason ? (
            <Alert>
              <CircleAlertIcon />
              <AlertTitle>
                {capabilities.canManage
                  ? "Academic session changes unavailable"
                  : "Read-only academic session access"}
              </AlertTitle>
              <AlertDescription>
                {capabilities.mutationsBlockedReason}
              </AlertDescription>
            </Alert>
          ) : null}

          <StatGrid
            stats={[
              {
                label: "Matching sessions",
                value: sessionsQuery.isPending ? "—" : pagination.total,
                icon: CalendarRangeIcon,
                hint: selectedStatusLabel,
              },
              {
                label: "Scope",
                value: "Institute-wide",
                icon: Building2Icon,
                hint: "Not filtered by branch",
              },
              {
                label: "Management access",
                value: capabilities.canCreateSession
                  ? "Full access"
                  : capabilities.canManage
                    ? "Blocked"
                    : "Read only",
                icon: ShieldCheckIcon,
                hint: capabilities.hasAllBranchScope
                  ? "All-branch authority"
                  : "Selected-branch scope",
              },
              {
                label: "Academic entitlement",
                value: !hasResolvedEntitlements
                  ? "Server enforced"
                  : capabilities.isAcademicEntitlementEnabled
                    ? "Enabled"
                    : "Disabled",
                icon: LayersIcon,
                hint: "academic.enabled",
              },
            ]}
          />

          <SectionCard
            title="Academic sessions"
            description="Ordered by start date descending. Multiple sessions can overlap."
            action={
              <Button
                variant="outline"
                size="sm"
                disabled={sessionsQuery.isFetching || Boolean(dateFilterError)}
                onClick={() => void sessionsQuery.refetch()}
              >
                <RefreshCwIcon
                  className={
                    sessionsQuery.isFetching ? "animate-spin" : undefined
                  }
                />
                Refresh
              </Button>
            }
          >
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-56 flex-1 sm:max-w-xs">
                  <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={searchInput}
                    onChange={(event) => setSearchInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault()
                        handleSearchSubmit()
                      }
                    }}
                    maxLength={SESSION_SEARCH_MAX_LENGTH}
                    placeholder="Search session name…"
                    className="pl-8 pr-8"
                    aria-label="Search academic sessions"
                  />
                  {searchInput ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput("")
                        setAppliedSearch("")
                        setOffset(0)
                      }}
                      aria-label="Clear search"
                      className="absolute top-1/2 right-2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
                    >
                      <XIcon className="size-3.5" />
                    </button>
                  ) : null}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSearchSubmit}
                >
                  Search
                </Button>

                <Select
                  value={statusFilter}
                  onValueChange={(value) => {
                    if (value) {
                      setStatusFilter(value as AcademicSessionStatusFilter)
                      setOffset(0)
                    }
                  }}
                >
                  <SelectTrigger
                    aria-label="Filter academic sessions by status"
                    className="w-48"
                  >
                    <SelectValue>{selectedStatusLabel}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {SESSION_STATUS_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={String(limit)}
                  onValueChange={(value) => {
                    if (value) {
                      setLimit(Number(value))
                      setOffset(0)
                    }
                  }}
                >
                  <SelectTrigger
                    aria-label="Academic sessions per page"
                    className="w-32"
                  >
                    <SelectValue>{limit} per page</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {PAGE_SIZE_OPTIONS.map((size) => (
                      <SelectItem key={size} value={String(size)}>
                        {size} per page
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {hasActiveFilters ? (
                  <Button variant="ghost" size="sm" onClick={resetAllFilters}>
                    Reset filters
                  </Button>
                ) : null}
              </div>

              <div className="grid gap-3 rounded-lg border bg-muted/20 p-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1">
                  <label
                    htmlFor="filter-start-date-from"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Start date from
                  </label>
                  <Input
                    id="filter-start-date-from"
                    type="date"
                    value={startDateFrom}
                    onChange={(event) => {
                      setStartDateFrom(event.target.value)
                      setOffset(0)
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="filter-start-date-to"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Start date to
                  </label>
                  <Input
                    id="filter-start-date-to"
                    type="date"
                    value={startDateTo}
                    onChange={(event) => {
                      setStartDateTo(event.target.value)
                      setOffset(0)
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="filter-end-date-from"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    End date from
                  </label>
                  <Input
                    id="filter-end-date-from"
                    type="date"
                    value={endDateFrom}
                    onChange={(event) => {
                      setEndDateFrom(event.target.value)
                      setOffset(0)
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="filter-end-date-to"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    End date to
                  </label>
                  <Input
                    id="filter-end-date-to"
                    type="date"
                    value={endDateTo}
                    onChange={(event) => {
                      setEndDateTo(event.target.value)
                      setOffset(0)
                    }}
                  />
                </div>
              </div>

              {dateFilterError ? (
                <Alert
                  variant="destructive"
                  className="border-destructive/30 bg-destructive/5"
                >
                  <CircleAlertIcon />
                  <AlertDescription>{dateFilterError}</AlertDescription>
                </Alert>
              ) : null}

              {!dateFilterError && sessionsQuery.isPending ? (
                <div className="space-y-2.5 overflow-hidden rounded-lg border p-3">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <Skeleton key={index} className="h-10 w-full" />
                  ))}
                </div>
              ) : !dateFilterError && sessionsQuery.isError ? (
                <Alert
                  variant="destructive"
                  className="border-destructive/30 bg-destructive/5"
                >
                  <CircleAlertIcon />
                  <AlertTitle>
                    {isAcademicSessionPermissionError(sessionsQuery.error)
                      ? "Permission denied"
                      : "Couldn't load academic sessions"}
                  </AlertTitle>
                  <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                    <span>
                      {getAcademicSessionErrorMessage(
                        sessionsQuery.error,
                        "Unable to fetch academic sessions for this institute."
                      )}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void sessionsQuery.refetch()}
                    >
                      <RefreshCwIcon />
                      Try again
                    </Button>
                  </AlertDescription>
                </Alert>
              ) : !dateFilterError && sessions.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-4 py-12 text-center">
                  <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <CalendarRangeIcon className="size-5" />
                  </div>
                  {pagination.total > 0 && offset > 0 ? (
                    <>
                      <div className="space-y-1">
                        <p className="text-sm font-medium">
                          No sessions on this page
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {pagination.total} matching{" "}
                          {pagination.total === 1
                            ? "session exists"
                            : "sessions exist"}{" "}
                          on earlier pages.
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setOffset(0)}
                      >
                        Go to first page
                      </Button>
                    </>
                  ) : (
                    <>
                      <div className="space-y-1">
                        <p className="text-sm font-medium">
                          {hasActiveFilters
                            ? "No matching academic sessions"
                            : "No academic sessions yet"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {hasActiveFilters
                            ? "Try adjusting or resetting your search, status, or date filters."
                            : "Create your first academic session to organize batches and academic periods."}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        {hasActiveFilters ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={resetAllFilters}
                          >
                            Reset filters
                          </Button>
                        ) : null}
                        {capabilities.canCreateSession ? (
                          <Button size="sm" onClick={openCreateForm}>
                            <PlusIcon />
                            Add session
                          </Button>
                        ) : null}
                      </div>
                    </>
                  )}
                </div>
              ) : !dateFilterError ? (
                <>
                  <div className="overflow-x-auto rounded-lg border">
                    <Table>
                      <TableHeader className="bg-muted/50">
                        <TableRow>
                          <TableHead>Session</TableHead>
                          <TableHead>Start date</TableHead>
                          <TableHead>End date</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Updated</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {sessions.map((session) => {
                          const canEdit = capabilities.canEditSession(session)
                          const canActivate =
                            capabilities.canActivateSession(session)
                          const canComplete =
                            capabilities.canCompleteSession(session)
                          const canArchive =
                            capabilities.canArchiveSession(session)

                          return (
                            <TableRow key={session.id}>
                              <TableCell>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDetailsSessionId(session.id)
                                  }
                                  className="rounded-xs text-left font-medium hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                >
                                  {session.name}
                                </button>
                              </TableCell>
                              <TableCell className="tabular-nums text-muted-foreground">
                                {formatAcademicSessionDate(session.start_date)}
                              </TableCell>
                              <TableCell className="tabular-nums text-muted-foreground">
                                {formatAcademicSessionDate(session.end_date)}
                              </TableCell>
                              <TableCell>
                                <AcademicSessionStatusBadge
                                  status={session.status}
                                />
                              </TableCell>
                              <TableCell className="text-xs text-muted-foreground">
                                {formatAcademicSessionTimestamp(
                                  session.updated_at
                                )}
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="inline-flex items-center justify-end gap-1">
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`View ${session.name} details`}
                                    onClick={() =>
                                      setDetailsSessionId(session.id)
                                    }
                                  >
                                    <EyeIcon />
                                  </Button>

                                  <DropdownMenu>
                                    <DropdownMenuTrigger
                                      render={
                                        <Button
                                          variant="ghost"
                                          size="icon-sm"
                                          aria-label={`Actions for ${session.name}`}
                                        />
                                      }
                                    >
                                      <MoreHorizontalIcon />
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent
                                      align="end"
                                      className="min-w-44"
                                    >
                                      <DropdownMenuGroup>
                                        <DropdownMenuItem
                                          onClick={() =>
                                            setDetailsSessionId(session.id)
                                          }
                                        >
                                          <EyeIcon />
                                          View details
                                        </DropdownMenuItem>
                                        {canEdit ? (
                                          <DropdownMenuItem
                                            onClick={() =>
                                              openEditForm(session)
                                            }
                                          >
                                            <PencilIcon />
                                            Edit session
                                          </DropdownMenuItem>
                                        ) : null}
                                      </DropdownMenuGroup>

                                      {(canActivate ||
                                        canComplete ||
                                        canArchive) && (
                                        <>
                                          <DropdownMenuSeparator />
                                          <DropdownMenuGroup>
                                            {canActivate ? (
                                              <DropdownMenuItem
                                                onClick={() =>
                                                  openLifecycleDialog(
                                                    session,
                                                    "activate"
                                                  )
                                                }
                                              >
                                                <PlayIcon />
                                                Activate session
                                              </DropdownMenuItem>
                                            ) : null}
                                            {canComplete ? (
                                              <DropdownMenuItem
                                                onClick={() =>
                                                  openLifecycleDialog(
                                                    session,
                                                    "complete"
                                                  )
                                                }
                                              >
                                                <CheckCircle2Icon />
                                                Complete session
                                              </DropdownMenuItem>
                                            ) : null}
                                            {canArchive ? (
                                              <DropdownMenuItem
                                                variant="destructive"
                                                onClick={() =>
                                                  openLifecycleDialog(
                                                    session,
                                                    "archive"
                                                  )
                                                }
                                              >
                                                <ArchiveIcon />
                                                Archive session
                                              </DropdownMenuItem>
                                            ) : null}
                                          </DropdownMenuGroup>
                                        </>
                                      )}

                                      {!canEdit &&
                                      !canActivate &&
                                      !canComplete &&
                                      !canArchive &&
                                      session.status === "archived" ? (
                                        <>
                                          <DropdownMenuSeparator />
                                          <DropdownMenuItem disabled>
                                            <Badge variant="outline">
                                              Archived (read-only)
                                            </Badge>
                                          </DropdownMenuItem>
                                        </>
                                      ) : null}
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </div>
                              </TableCell>
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </Table>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <p className="text-xs text-muted-foreground tabular-nums">
                      Showing {rangeStart}–{rangeEnd} of {pagination.total}{" "}
                      {pagination.total === 1 ? "session" : "sessions"}
                    </p>
                    <div className="flex items-center gap-2">
                      {sessionsQuery.isFetching && !sessionsQuery.isPending ? (
                        <span className="text-xs text-muted-foreground">
                          Updating…
                        </span>
                      ) : null}
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!hasPrevious || sessionsQuery.isFetching}
                        onClick={() =>
                          setOffset(Math.max(0, pagination.offset - limit))
                        }
                      >
                        <ChevronLeftIcon />
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!hasNext || sessionsQuery.isFetching}
                        onClick={() => setOffset(pagination.offset + limit)}
                      >
                        Next
                        <ChevronRightIcon />
                      </Button>
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          </SectionCard>
        </>
      )}

      <AcademicSessionDetailsSheet
        sessionId={detailsSessionId}
        open={Boolean(detailsSessionId)}
        onOpenChange={(open) => {
          if (!open) {
            setDetailsSessionId(null)
          }
        }}
        capabilities={capabilities}
        onEdit={openEditForm}
        onLifecycleAction={openLifecycleDialog}
      />

      <AcademicSessionFormSheet
        open={formState.open}
        onOpenChange={(open) =>
          setFormState((prev) => ({
            ...prev,
            open,
            session: open ? prev.session : null,
          }))
        }
        mode={formState.mode}
        session={formState.session}
      />

      <AcademicSessionLifecycleDialog
        open={lifecycleState.open}
        onOpenChange={(open) =>
          setLifecycleState((prev) => ({
            ...prev,
            open,
            session: open ? prev.session : null,
            action: open ? prev.action : null,
          }))
        }
        session={lifecycleState.session}
        action={lifecycleState.action}
      />
    </>
  )
}
