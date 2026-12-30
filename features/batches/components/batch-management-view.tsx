"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import {
  ArchiveIcon,
  BanIcon,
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
  UsersIcon,
  XIcon,
} from "lucide-react"

import { ResourceQuotaBadge } from "@/features/subscriptions"
import { PageHeader } from "@/components/shared/page-header"
import { SectionCard } from "@/components/shared/section-card"
import { StatGrid } from "@/components/shared/stat-grid"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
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
import { useBranchesList } from "@/features/branches"
import { useCoursesList } from "@/features/courses"
import {
  useAuthorization,
  useInstitute,
  useInstituteEntitlements,
  type BranchSummary,
} from "@/features/institutes"
import { useInstituteStore } from "@/features/institutes/store"
import { useAcademicSessionsList } from "@/features/sessions"

import { getBatchErrorMessage, isBatchPermissionError } from "../errors"
import { useBatchesList } from "../hooks/use-batches"
import {
  ACADEMIC_ENABLED_FEATURE_KEY,
  resolveBatchCapabilities,
} from "../permissions"
import {
  BATCH_DEFAULT_PAGE_LIMIT,
  BATCH_SEARCH_MAX_LENGTH,
} from "../schema"
import type {
  AcademicBatch,
  BatchLifecycleAction,
  BatchStatusFilter,
  ListBatchesParams,
} from "../types"
import { BatchDetailsSheet } from "./batch-details-sheet"
import { BatchFormSheet } from "./batch-form-sheet"
import { BatchLifecycleDialog } from "./batch-lifecycle-dialog"
import {
  BatchCodeBadge,
  BatchStatusBadge,
  formatBatchDateRange,
  formatBatchStatus,
} from "./batch-status-badge"

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const

const BATCH_STATUS_OPTIONS: ReadonlyArray<{
  value: BatchStatusFilter
  label: string
}> = [
  { value: "non_archived", label: "Non-archived" },
  { value: "upcoming", label: "Upcoming" },
  { value: "active", label: "Active" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "archived", label: "Archived only" },
  { value: "all", label: "All (incl. archived)" },
]

export function buildBatchListParams(options: {
  search: string
  statusFilter: BatchStatusFilter
  branchId: string | null
  courseId: string | null
  sessionId: string | null
  limit: number
  offset: number
}): ListBatchesParams {
  const params: ListBatchesParams = {
    limit: options.limit,
    offset: options.offset,
  }

  const trimmedSearch = options.search.trim()
  if (trimmedSearch.length > 0) {
    params.search = trimmedSearch
  }

  if (options.branchId) {
    params.branch_id = options.branchId
  }

  if (options.courseId) {
    params.course_id = options.courseId
  }

  if (options.sessionId) {
    params.session_id = options.sessionId
  }

  if (
    options.statusFilter === "upcoming" ||
    options.statusFilter === "active" ||
    options.statusFilter === "completed" ||
    options.statusFilter === "cancelled" ||
    options.statusFilter === "archived"
  ) {
    params.status = options.statusFilter
  } else if (options.statusFilter === "all") {
    params.include_archived = true
  } else {
    params.include_archived = false
  }

  return params
}

function BatchesLoadingSkeleton() {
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
      <SectionCard title="Batches directory" description="Loading batches…">
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-8 w-44" />
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-8 w-40" />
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

export function BatchManagementView() {
  const { activeInstitute, selectedBranchId } = useInstitute()
  const {
    authorization,
    authorizedBranches,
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
  const [courseFilter, setCourseFilter] = useState<string>("all")
  const [sessionFilter, setSessionFilter] = useState<string>("all")
  const [statusFilter, setStatusFilter] =
    useState<BatchStatusFilter>("non_archived")
  const [limit, setLimit] = useState<number>(BATCH_DEFAULT_PAGE_LIMIT)
  const [offset, setOffset] = useState<number>(0)

  const [detailsBatchId, setDetailsBatchId] = useState<string | null>(null)
  const [formState, setFormState] = useState<{
    open: boolean
    mode: "create" | "edit"
    batch: AcademicBatch | null
  }>({ open: false, mode: "create", batch: null })
  const [lifecycleState, setLifecycleState] = useState<{
    open: boolean
    batch: AcademicBatch | null
    action: BatchLifecycleAction | null
  }>({ open: false, batch: null, action: null })

  const academicEntitlement = getEntitlement(ACADEMIC_ENABLED_FEATURE_KEY)
  const hasResolvedEntitlements =
    !isEntitlementsLoading && !isEntitlementsError

  const canReadBranches =
    isAuthReady &&
    (authorization?.is_owner === true ||
      Boolean(
        authorization?.effective_permissions.some(
          (perm) => perm === "branches.read" || perm === "branches.manage"
        )
      ))

  const branchesQuery = useBranchesList(
    { include_archived: false, limit: 100, offset: 0 },
    { enabled: canReadBranches }
  )

  const availableBranches = useMemo<readonly BranchSummary[]>(() => {
    const listed = branchesQuery.data?.data.branches
    if (listed && listed.length > 0) {
      return listed.map((branch) => ({
        id: branch.id,
        code: branch.code,
        name: branch.name,
        is_default: branch.is_default,
        status: branch.status,
      }))
    }
    return authorizedBranches
  }, [authorizedBranches, branchesQuery.data?.data.branches])

  const capabilities = useMemo(
    () =>
      resolveBatchCapabilities({
        auth: authorization,
        institute: activeInstitute,
        academicEntitlement,
        hasResolvedEntitlements,
        accessibleBranches: availableBranches,
        businessOperationsEnabled,
      }),
    [
      academicEntitlement,
      activeInstitute,
      authorization,
      availableBranches,
      businessOperationsEnabled,
      hasResolvedEntitlements,
    ]
  )

  const activeAccessibleBranches = useMemo(
    () =>
      availableBranches.filter(
        (branch) =>
          branch.status === "active" && capabilities.isBranchInScope(branch.id)
      ),
    [availableBranches, capabilities]
  )

  const coursesFilterQuery = useCoursesList(
    { include_archived: true, limit: 100, offset: 0 },
    { enabled: isAuthReady && capabilities.canRead && capabilities.canReadCourses }
  )
  const sessionsFilterQuery = useAcademicSessionsList(
    { include_archived: true, limit: 100, offset: 0 },
    {
      enabled:
        isAuthReady && capabilities.canRead && capabilities.canReadSessions,
    }
  )

  const filterCourses = useMemo(
    () => coursesFilterQuery.data?.data.courses ?? [],
    [coursesFilterQuery.data?.data.courses]
  )
  const filterSessions = useMemo(
    () => sessionsFilterQuery.data?.data.sessions ?? [],
    [sessionsFilterQuery.data?.data.sessions]
  )

  const listParams = useMemo(
    () =>
      buildBatchListParams({
        search: appliedSearch,
        statusFilter,
        branchId: selectedBranchId,
        courseId: courseFilter === "all" ? null : courseFilter,
        sessionId: sessionFilter === "all" ? null : sessionFilter,
        limit,
        offset,
      }),
    [
      appliedSearch,
      courseFilter,
      limit,
      offset,
      selectedBranchId,
      sessionFilter,
      statusFilter,
    ]
  )

  const batchesQuery = useBatchesList(listParams, {
    enabled: isAuthReady && capabilities.canRead,
  })

  const batches = useMemo(
    () => batchesQuery.data?.data.batches ?? [],
    [batchesQuery.data?.data.batches]
  )
  const pagination = batchesQuery.data?.pagination ?? {
    total: 0,
    limit,
    offset,
  }

  const pageStatusSummary = useMemo(() => {
    let activeCount = 0
    let upcomingCount = 0
    for (const batch of batches) {
      if (batch.status === "active") {
        activeCount += 1
      } else if (batch.status === "upcoming") {
        upcomingCount += 1
      }
    }
    return { activeCount, upcomingCount }
  }, [batches])

  const activeBranchLabel = useMemo(() => {
    if (!selectedBranchId) {
      return capabilities.hasAllBranchScope
        ? "All branches"
        : `${authorizedBranches.length} assigned`
    }
    const found = availableBranches.find((b) => b.id === selectedBranchId)
    return found ? `${found.name} (${found.code})` : "Selected branch"
  }, [
    authorizedBranches.length,
    availableBranches,
    capabilities.hasAllBranchScope,
    selectedBranchId,
  ])

  const selectedCourseFilterLabel = useMemo(() => {
    if (courseFilter === "all") {
      return "All courses"
    }
    const found = filterCourses.find((course) => course.id === courseFilter)
    return found ? `${found.name} (${found.code})` : "Selected course"
  }, [courseFilter, filterCourses])

  const selectedSessionFilterLabel = useMemo(() => {
    if (sessionFilter === "all") {
      return "All sessions"
    }
    const found = filterSessions.find(
      (session) => session.id === sessionFilter
    )
    return found ? found.name : "Selected session"
  }, [filterSessions, sessionFilter])

  const selectedStatusLabel =
    BATCH_STATUS_OPTIONS.find((item) => item.value === statusFilter)?.label ??
    "Non-archived"

  const hasActiveFilters =
    Boolean(appliedSearch) ||
    statusFilter !== "non_archived" ||
    Boolean(selectedBranchId) ||
    courseFilter !== "all" ||
    sessionFilter !== "all"

  function handleSearchSubmit() {
    setAppliedSearch(searchInput.trim())
    setOffset(0)
  }

  function handleBranchFilterChange(value: string | null) {
    useInstituteStore
      .getState()
      .setSelectedBranchId(!value || value === "all" ? null : value)
    setOffset(0)
  }

  function resetAllFilters() {
    setSearchInput("")
    setAppliedSearch("")
    setCourseFilter("all")
    setSessionFilter("all")
    setStatusFilter("non_archived")
    useInstituteStore.getState().setSelectedBranchId(null)
    setOffset(0)
  }

  function openCreateForm() {
    setFormState({ open: true, mode: "create", batch: null })
  }

  function openEditForm(batch: AcademicBatch) {
    setFormState({ open: true, mode: "edit", batch })
  }

  function openLifecycleDialog(
    batch: AcademicBatch,
    action: BatchLifecycleAction
  ) {
    setLifecycleState({ open: true, batch, action })
  }

  const rangeStart = pagination.total === 0 ? 0 : pagination.offset + 1
  const rangeEnd = Math.min(
    pagination.offset + batches.length,
    pagination.total
  )
  const hasPrevious = pagination.offset > 0
  const hasNext = pagination.offset + pagination.limit < pagination.total

  return (
    <>
      <PageHeader
        title="Batches"
        description="Organize student cohorts by branch, course, optional academic session, capacity, and lifecycle status."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ResourceQuotaBadge featureKey="batches.limit" label="Batches" />
            {isAuthReady && capabilities.canManage ? (
              <Button
                disabled={!capabilities.canCreateBatch}
                title={capabilities.createBlockedReason ?? undefined}
                onClick={openCreateForm}
              >
                <PlusIcon data-icon="inline-start" />
                Create batch
              </Button>
            ) : null}
          </div>
        }
      />

      {isAuthLoading ? (
        <BatchesLoadingSkeleton />
      ) : isAuthError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertTitle>Couldn&apos;t verify batch permissions</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getBatchErrorMessage(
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
                Batches access restricted
              </h2>
              <p className="text-sm text-muted-foreground">
                Your current role in{" "}
                {activeInstitute?.name ?? "this institute"} does not include{" "}
                <code>academic.batches.read</code> or{" "}
                <code>academic.batches.manage</code> permission.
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
          {capabilities.createBlockedReason ? (
            <Alert>
              <CircleAlertIcon />
              <AlertTitle>
                {capabilities.canManage
                  ? "Batch creation unavailable"
                  : "Read-only batch access"}
              </AlertTitle>
              <AlertDescription>
                {capabilities.createBlockedReason}
              </AlertDescription>
            </Alert>
          ) : null}

          <StatGrid
            stats={[
              {
                label: "Matching batches",
                value: batchesQuery.isPending ? "—" : pagination.total,
                icon: UsersIcon,
                hint: selectedStatusLabel,
              },
              {
                label: "Branch filter",
                value: activeBranchLabel,
                icon: Building2Icon,
                hint: capabilities.hasAllBranchScope
                  ? "All-branch scope"
                  : "Selected-branch scope",
              },
              {
                label: "Active / upcoming",
                value: batchesQuery.isPending
                  ? "—"
                  : `${pageStatusSummary.activeCount} / ${pageStatusSummary.upcomingCount}`,
                icon: CalendarRangeIcon,
                hint: "On current page",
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
            title="Batches directory"
            description="Ordered by created date descending, then generated code. Search matches code, name, and description."
            action={
              <Button
                variant="outline"
                size="sm"
                disabled={batchesQuery.isFetching}
                onClick={() => void batchesQuery.refetch()}
              >
                <RefreshCwIcon
                  className={
                    batchesQuery.isFetching ? "animate-spin" : undefined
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
                    maxLength={BATCH_SEARCH_MAX_LENGTH}
                    placeholder="Search code, name, or description…"
                    className="pl-8 pr-8"
                    aria-label="Search batches"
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
                  value={selectedBranchId ?? "all"}
                  onValueChange={handleBranchFilterChange}
                >
                  <SelectTrigger
                    aria-label="Filter batches by branch"
                    className="w-52"
                  >
                    <SelectValue>
                      {selectedBranchId
                        ? (availableBranches.find(
                            (b) => b.id === selectedBranchId
                          )?.name ?? "Selected branch")
                        : "All visible branches"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All visible branches</SelectItem>
                    {availableBranches.map((branch) => (
                      <SelectItem key={branch.id} value={branch.id}>
                        {branch.name} ({branch.code})
                        {branch.status !== "active"
                          ? ` · ${branch.status}`
                          : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {capabilities.canReadCourses ? (
                  <Select
                    value={courseFilter}
                    onValueChange={(value) => {
                      if (value) {
                        setCourseFilter(value)
                        setOffset(0)
                      }
                    }}
                  >
                    <SelectTrigger
                      aria-label="Filter batches by course"
                      className="w-52"
                    >
                      <SelectValue>{selectedCourseFilterLabel}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All courses</SelectItem>
                      {filterCourses.map((course) => (
                        <SelectItem key={course.id} value={course.id}>
                          {course.name} ({course.code})
                          {course.status !== "active"
                            ? ` · ${formatBatchStatus(course.status)}`
                            : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : null}

                {capabilities.canReadSessions ? (
                  <Select
                    value={sessionFilter}
                    onValueChange={(value) => {
                      if (value) {
                        setSessionFilter(value)
                        setOffset(0)
                      }
                    }}
                  >
                    <SelectTrigger
                      aria-label="Filter batches by academic session"
                      className="w-52"
                    >
                      <SelectValue>{selectedSessionFilterLabel}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All sessions</SelectItem>
                      {filterSessions.map((session) => (
                        <SelectItem key={session.id} value={session.id}>
                          {session.name} ({formatBatchStatus(session.status)})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : null}

                <Select
                  value={statusFilter}
                  onValueChange={(value) => {
                    if (value) {
                      setStatusFilter(value as BatchStatusFilter)
                      setOffset(0)
                    }
                  }}
                >
                  <SelectTrigger
                    aria-label="Filter batches by status"
                    className="w-48"
                  >
                    <SelectValue>{selectedStatusLabel}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {BATCH_STATUS_OPTIONS.map((option) => (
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
                    aria-label="Batches per page"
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

              {batchesQuery.isPending ? (
                <div className="space-y-2.5 overflow-hidden rounded-lg border p-3">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <Skeleton key={index} className="h-10 w-full" />
                  ))}
                </div>
              ) : batchesQuery.isError ? (
                <Alert
                  variant="destructive"
                  className="border-destructive/30 bg-destructive/5"
                >
                  <CircleAlertIcon />
                  <AlertTitle>
                    {isBatchPermissionError(batchesQuery.error)
                      ? "Permission or branch scope denied"
                      : "Couldn't load batches"}
                  </AlertTitle>
                  <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                    <span>
                      {getBatchErrorMessage(
                        batchesQuery.error,
                        "Unable to fetch batches for this institute."
                      )}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {hasActiveFilters ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={resetAllFilters}
                        >
                          Reset filters
                        </Button>
                      ) : null}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void batchesQuery.refetch()}
                      >
                        <RefreshCwIcon />
                        Try again
                      </Button>
                    </div>
                  </AlertDescription>
                </Alert>
              ) : batches.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-4 py-12 text-center">
                  <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <UsersIcon className="size-5" />
                  </div>
                  {pagination.total > 0 && offset > 0 ? (
                    <>
                      <div className="space-y-1">
                        <p className="text-sm font-medium">
                          No batches on this page
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {pagination.total} matching{" "}
                          {pagination.total === 1
                            ? "batch exists"
                            : "batches exist"}{" "}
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
                            ? "No matching batches"
                            : "No batches yet"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {hasActiveFilters
                            ? "Try adjusting or resetting your search, branch, course, session, or status filters."
                            : "Create your first batch in an accessible active branch for an active course."}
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
                        {capabilities.canCreateBatch ? (
                          <Button size="sm" onClick={openCreateForm}>
                            <PlusIcon />
                            Create batch
                          </Button>
                        ) : null}
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto rounded-lg border">
                    <Table>
                      <TableHeader className="bg-muted/50">
                        <TableRow>
                          <TableHead>Code</TableHead>
                          <TableHead>Batch</TableHead>
                          <TableHead>Branch</TableHead>
                          <TableHead>Course</TableHead>
                          <TableHead>Academic session</TableHead>
                          <TableHead>Dates &amp; capacity</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {batches.map((batch) => {
                          const canEdit = capabilities.canEditBatch(batch)
                          const canActivate =
                            capabilities.canActivateBatch(batch)
                          const canComplete =
                            capabilities.canCompleteBatch(batch)
                          const canCancel = capabilities.canCancelBatch(batch)
                          const canArchive = capabilities.canArchiveBatch(batch)
                          const rowBlockedReason = capabilities.canManage
                            ? capabilities.getRowBlockedReason(batch)
                            : null

                          return (
                            <TableRow key={batch.id}>
                              <TableCell className="whitespace-nowrap">
                                <BatchCodeBadge code={batch.code} />
                              </TableCell>
                              <TableCell className="max-w-xs">
                                <div className="space-y-0.5">
                                  <button
                                    type="button"
                                    onClick={() => setDetailsBatchId(batch.id)}
                                    className="rounded-xs text-left font-medium hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                  >
                                    {batch.name}
                                  </button>
                                  {batch.description ? (
                                    <p className="line-clamp-1 text-xs text-muted-foreground">
                                      {batch.description}
                                    </p>
                                  ) : null}
                                </div>
                              </TableCell>
                              <TableCell className="whitespace-nowrap">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-sm font-medium">
                                    {batch.branch.name}
                                  </span>
                                  <BatchCodeBadge code={batch.branch.code} />
                                  {batch.branch.status !== "active" ? (
                                    <BatchStatusBadge
                                      status={batch.branch.status}
                                    />
                                  ) : null}
                                </div>
                              </TableCell>
                              <TableCell>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-sm font-medium">
                                    {batch.course.name}
                                  </span>
                                  <BatchCodeBadge code={batch.course.code} />
                                  {batch.course.status !== "active" ? (
                                    <BatchStatusBadge
                                      status={batch.course.status}
                                    />
                                  ) : null}
                                </div>
                              </TableCell>
                              <TableCell>
                                {batch.session ? (
                                  <div className="space-y-0.5">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="text-sm">
                                        {batch.session.name}
                                      </span>
                                      {batch.session.status !== "active" ? (
                                        <BatchStatusBadge
                                          status={batch.session.status}
                                        />
                                      ) : null}
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                      {formatBatchDateRange(
                                        batch.session.start_date,
                                        batch.session.end_date
                                      )}
                                    </p>
                                  </div>
                                ) : (
                                  <span className="text-xs text-muted-foreground">
                                    No session
                                  </span>
                                )}
                              </TableCell>
                              <TableCell className="whitespace-nowrap">
                                <div className="space-y-0.5">
                                  <p className="text-sm">
                                    {formatBatchDateRange(
                                      batch.start_date,
                                      batch.end_date
                                    )}
                                  </p>
                                  <p className="text-xs text-muted-foreground tabular-nums">
                                    {batch.capacity !== null
                                      ? `${batch.capacity.toLocaleString()} seats`
                                      : "No capacity cap"}
                                  </p>
                                </div>
                              </TableCell>
                              <TableCell className="whitespace-nowrap">
                                <BatchStatusBadge status={batch.status} />
                              </TableCell>
                              <TableCell className="text-right whitespace-nowrap">
                                <DropdownMenu>
                                  <DropdownMenuTrigger
                                    render={
                                      <Button
                                        variant="ghost"
                                        size="icon-sm"
                                        aria-label={`Actions for ${batch.name}`}
                                      />
                                    }
                                  >
                                    <MoreHorizontalIcon />
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent
                                    align="end"
                                    className="w-52"
                                  >
                                    <DropdownMenuGroup>
                                      <DropdownMenuItem
                                        onClick={() =>
                                          setDetailsBatchId(batch.id)
                                        }
                                      >
                                        <EyeIcon />
                                        View details
                                      </DropdownMenuItem>
                                      {capabilities.canManage ? (
                                        <DropdownMenuItem
                                          disabled={!canEdit}
                                          title={rowBlockedReason ?? undefined}
                                          onClick={() => openEditForm(batch)}
                                        >
                                          <PencilIcon />
                                          Edit batch
                                        </DropdownMenuItem>
                                      ) : null}
                                    </DropdownMenuGroup>

                                    {capabilities.canManage &&
                                    (canActivate ||
                                      canComplete ||
                                      canCancel ||
                                      canArchive) ? (
                                      <>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuGroup>
                                          {canActivate ? (
                                            <DropdownMenuItem
                                              onClick={() =>
                                                openLifecycleDialog(
                                                  batch,
                                                  "activate"
                                                )
                                              }
                                            >
                                              <PlayIcon />
                                              Activate
                                            </DropdownMenuItem>
                                          ) : null}
                                          {canComplete ? (
                                            <DropdownMenuItem
                                              onClick={() =>
                                                openLifecycleDialog(
                                                  batch,
                                                  "complete"
                                                )
                                              }
                                            >
                                              <CheckCircle2Icon />
                                              Complete
                                            </DropdownMenuItem>
                                          ) : null}
                                          {canCancel ? (
                                            <DropdownMenuItem
                                              onClick={() =>
                                                openLifecycleDialog(
                                                  batch,
                                                  "cancel"
                                                )
                                              }
                                            >
                                              <BanIcon />
                                              Cancel
                                            </DropdownMenuItem>
                                          ) : null}
                                          {canArchive ? (
                                            <DropdownMenuItem
                                              variant="destructive"
                                              onClick={() =>
                                                openLifecycleDialog(
                                                  batch,
                                                  "archive"
                                                )
                                              }
                                            >
                                              <ArchiveIcon />
                                              Archive
                                            </DropdownMenuItem>
                                          ) : null}
                                        </DropdownMenuGroup>
                                      </>
                                    ) : null}
                                  </DropdownMenuContent>
                                </DropdownMenu>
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
                      {pagination.total === 1 ? "batch" : "batches"}
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!hasPrevious || batchesQuery.isFetching}
                        onClick={() =>
                          setOffset(
                            Math.max(0, pagination.offset - pagination.limit)
                          )
                        }
                      >
                        <ChevronLeftIcon />
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!hasNext || batchesQuery.isFetching}
                        onClick={() =>
                          setOffset(pagination.offset + pagination.limit)
                        }
                      >
                        Next
                        <ChevronRightIcon />
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </SectionCard>
        </>
      )}

      <BatchDetailsSheet
        batchId={detailsBatchId}
        open={Boolean(detailsBatchId)}
        onOpenChange={(open) => {
          if (!open) {
            setDetailsBatchId(null)
          }
        }}
        capabilities={capabilities}
        onEdit={(batch) => openEditForm(batch)}
        onLifecycleAction={(batch, action) =>
          openLifecycleDialog(batch, action)
        }
      />

      <BatchFormSheet
        open={formState.open}
        onOpenChange={(open) =>
          setFormState((prev) => ({
            ...prev,
            open,
            batch: open ? prev.batch : null,
          }))
        }
        mode={formState.mode}
        batch={formState.batch}
        activeAccessibleBranches={activeAccessibleBranches}
        selectedBranchId={selectedBranchId}
        canReadCourses={capabilities.canReadCourses}
        canReadSessions={capabilities.canReadSessions}
      />

      <BatchLifecycleDialog
        open={lifecycleState.open}
        onOpenChange={(open) =>
          setLifecycleState((prev) => ({
            ...prev,
            open,
            batch: open ? prev.batch : null,
            action: open ? prev.action : null,
          }))
        }
        batch={lifecycleState.batch}
        action={lifecycleState.action}
      />
    </>
  )
}
