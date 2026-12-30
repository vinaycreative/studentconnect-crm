"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import {
  ArchiveIcon,
  ArmchairIcon,
  Building2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  DoorOpenIcon,
  EyeIcon,
  LayersIcon,
  MapPinIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  PowerIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  SearchIcon,
  ShieldAlertIcon,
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
import { useBranchesList } from "@/features/branches"
import {
  useAuthorization,
  useInstitute,
  useInstituteEntitlements,
  type BranchSummary,
} from "@/features/institutes"
import { useInstituteStore } from "@/features/institutes/store"

import { getClassroomErrorMessage, isClassroomPermissionError } from "../errors"
import { useClassroomsList } from "../hooks/use-classrooms"
import {
  ACADEMIC_ENABLED_FEATURE_KEY,
  resolveClassroomCapabilities,
} from "../permissions"
import {
  CLASSROOM_DEFAULT_PAGE_LIMIT,
  CLASSROOM_SEARCH_MAX_LENGTH,
} from "../schema"
import type {
  ClassroomLifecycleAction,
  ClassroomStatusFilter,
  InstituteClassroom,
  ListClassroomsParams,
} from "../types"
import { ClassroomDetailsSheet } from "./classroom-details-sheet"
import { ClassroomFormSheet } from "./classroom-form-sheet"
import { ClassroomLifecycleDialog } from "./classroom-lifecycle-dialog"
import {
  ClassroomCodeBadge,
  ClassroomStatusBadge,
  formatClassroomTimestamp,
  formatSeatingType,
  getClassroomAmenityHighlights,
} from "./classroom-status-badge"

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const

const CLASSROOM_STATUS_OPTIONS: ReadonlyArray<{
  value: ClassroomStatusFilter
  label: string
}> = [
  { value: "non_archived", label: "Non-archived" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "archived", label: "Archived only" },
  { value: "all", label: "All (incl. archived)" },
]

export function buildClassroomListParams(options: {
  search: string
  statusFilter: ClassroomStatusFilter
  branchId: string | null
  limit: number
  offset: number
}): ListClassroomsParams {
  const params: ListClassroomsParams = {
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

  if (options.statusFilter === "active") {
    params.status = "active"
  } else if (options.statusFilter === "inactive") {
    params.status = "inactive"
  } else if (options.statusFilter === "archived") {
    params.status = "archived"
  } else if (options.statusFilter === "all") {
    params.include_archived = true
  } else {
    params.include_archived = false
  }

  return params
}

function ClassroomsLoadingSkeleton() {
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
      <SectionCard title="Classrooms" description="Loading classrooms…">
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-8 w-44" />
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

export function ClassroomManagementView() {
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
  const [statusFilter, setStatusFilter] =
    useState<ClassroomStatusFilter>("non_archived")
  const [limit, setLimit] = useState<number>(CLASSROOM_DEFAULT_PAGE_LIMIT)
  const [offset, setOffset] = useState<number>(0)

  const [detailsClassroomId, setDetailsClassroomId] = useState<string | null>(
    null
  )
  const [formState, setFormState] = useState<{
    open: boolean
    mode: "create" | "edit"
    classroom: InstituteClassroom | null
  }>({ open: false, mode: "create", classroom: null })
  const [lifecycleState, setLifecycleState] = useState<{
    open: boolean
    classroom: InstituteClassroom | null
    action: ClassroomLifecycleAction | null
  }>({ open: false, classroom: null, action: null })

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
      resolveClassroomCapabilities({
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

  const listParams = useMemo(
    () =>
      buildClassroomListParams({
        search: appliedSearch,
        statusFilter,
        branchId: selectedBranchId,
        limit,
        offset,
      }),
    [appliedSearch, limit, offset, selectedBranchId, statusFilter]
  )

  const classroomsQuery = useClassroomsList(listParams, {
    enabled: isAuthReady && capabilities.canRead,
  })

  const classrooms = useMemo(
    () => classroomsQuery.data?.data.classrooms ?? [],
    [classroomsQuery.data?.data.classrooms]
  )
  const pagination = classroomsQuery.data?.pagination ?? {
    total: 0,
    limit,
    offset,
  }

  const totalSeatsOnPage = useMemo(
    () =>
      classrooms.reduce((sum, room) => sum + (room.capacity ?? 0), 0),
    [classrooms]
  )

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

  const hasActiveFilters =
    Boolean(appliedSearch) ||
    statusFilter !== "non_archived" ||
    Boolean(selectedBranchId)

  const selectedStatusLabel =
    CLASSROOM_STATUS_OPTIONS.find((item) => item.value === statusFilter)
      ?.label ?? "Non-archived"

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
    setStatusFilter("non_archived")
    useInstituteStore.getState().setSelectedBranchId(null)
    setOffset(0)
  }

  function openCreateForm() {
    setFormState({ open: true, mode: "create", classroom: null })
  }

  function openEditForm(classroom: InstituteClassroom) {
    setFormState({ open: true, mode: "edit", classroom })
  }

  function openLifecycleDialog(
    classroom: InstituteClassroom,
    action: ClassroomLifecycleAction
  ) {
    setLifecycleState({ open: true, classroom, action })
  }

  const rangeStart = pagination.total === 0 ? 0 : pagination.offset + 1
  const rangeEnd = Math.min(
    pagination.offset + classrooms.length,
    pagination.total
  )
  const hasPrevious = pagination.offset > 0
  const hasNext = pagination.offset + pagination.limit < pagination.total

  return (
    <>
      <PageHeader
        title="Classrooms"
        description="Manage physical teaching rooms, seating capacities, structured amenities, and room lifecycle per branch."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ResourceQuotaBadge featureKey="classrooms.limit" label="Classrooms" />
            {isAuthReady && capabilities.canManage ? (
              <Button
                disabled={!capabilities.canCreateClassroom}
                title={capabilities.createBlockedReason ?? undefined}
                onClick={openCreateForm}
              >
                <PlusIcon data-icon="inline-start" />
                Add classroom
              </Button>
            ) : null}
          </div>
        }
      />

      {isAuthLoading ? (
        <ClassroomsLoadingSkeleton />
      ) : isAuthError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertTitle>Couldn&apos;t verify classroom permissions</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getClassroomErrorMessage(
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
                Classrooms access restricted
              </h2>
              <p className="text-sm text-muted-foreground">
                Your current role in{" "}
                {activeInstitute?.name ?? "this institute"} does not include{" "}
                <code>academic.classrooms.read</code> or{" "}
                <code>academic.classrooms.manage</code> permission.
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
                  ? "Classroom creation unavailable"
                  : "Read-only classroom access"}
              </AlertTitle>
              <AlertDescription>
                {capabilities.createBlockedReason}
              </AlertDescription>
            </Alert>
          ) : null}

          <StatGrid
            stats={[
              {
                label: "Matching classrooms",
                value: classroomsQuery.isPending ? "—" : pagination.total,
                icon: DoorOpenIcon,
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
                label: "Listed capacity",
                value: classroomsQuery.isPending
                  ? "—"
                  : totalSeatsOnPage.toLocaleString(),
                icon: ArmchairIcon,
                hint: "Sum of specified seats on page",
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
            title="Classrooms directory"
            description="Ordered by name ascending, then code. Search matches code, name, and description."
            action={
              <Button
                variant="outline"
                size="sm"
                disabled={classroomsQuery.isFetching}
                onClick={() => void classroomsQuery.refetch()}
              >
                <RefreshCwIcon
                  className={
                    classroomsQuery.isFetching ? "animate-spin" : undefined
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
                    maxLength={CLASSROOM_SEARCH_MAX_LENGTH}
                    placeholder="Search code, name, or description…"
                    className="pl-8 pr-8"
                    aria-label="Search classrooms"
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
                    aria-label="Filter classrooms by branch"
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

                <Select
                  value={statusFilter}
                  onValueChange={(value) => {
                    if (value) {
                      setStatusFilter(value as ClassroomStatusFilter)
                      setOffset(0)
                    }
                  }}
                >
                  <SelectTrigger
                    aria-label="Filter classrooms by status"
                    className="w-48"
                  >
                    <SelectValue>{selectedStatusLabel}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {CLASSROOM_STATUS_OPTIONS.map((option) => (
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
                    aria-label="Classrooms per page"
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

              {classroomsQuery.isPending ? (
                <div className="space-y-2.5 overflow-hidden rounded-lg border p-3">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <Skeleton key={index} className="h-10 w-full" />
                  ))}
                </div>
              ) : classroomsQuery.isError ? (
                <Alert
                  variant="destructive"
                  className="border-destructive/30 bg-destructive/5"
                >
                  <CircleAlertIcon />
                  <AlertTitle>
                    {isClassroomPermissionError(classroomsQuery.error)
                      ? "Permission or branch scope denied"
                      : "Couldn't load classrooms"}
                  </AlertTitle>
                  <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                    <span>
                      {getClassroomErrorMessage(
                        classroomsQuery.error,
                        "Unable to fetch classrooms for this institute."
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
                        onClick={() => void classroomsQuery.refetch()}
                      >
                        <RefreshCwIcon />
                        Try again
                      </Button>
                    </div>
                  </AlertDescription>
                </Alert>
              ) : classrooms.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-4 py-12 text-center">
                  <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <DoorOpenIcon className="size-5" />
                  </div>
                  {pagination.total > 0 && offset > 0 ? (
                    <>
                      <div className="space-y-1">
                        <p className="text-sm font-medium">
                          No classrooms on this page
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {pagination.total} matching{" "}
                          {pagination.total === 1
                            ? "classroom exists"
                            : "classrooms exist"}{" "}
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
                            ? "No matching classrooms"
                            : "No classrooms yet"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {hasActiveFilters
                            ? "Try adjusting or resetting your search, branch, or status filters."
                            : "Create your first classroom in an accessible active branch."}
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
                        {capabilities.canCreateClassroom ? (
                          <Button size="sm" onClick={openCreateForm}>
                            <PlusIcon />
                            Add classroom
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
                          <TableHead>Classroom</TableHead>
                          <TableHead>Branch</TableHead>
                          <TableHead>Seating &amp; capacity</TableHead>
                          <TableHead>Amenities</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Updated</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {classrooms.map((classroom) => {
                          const canEdit =
                            capabilities.canEditClassroom(classroom)
                          const canDeactivate =
                            capabilities.canDeactivateClassroom(classroom)
                          const canReactivate =
                            capabilities.canReactivateClassroom(classroom)
                          const canArchive =
                            capabilities.canArchiveClassroom(classroom)
                          const rowBlockedReason =
                            capabilities.canManage
                              ? capabilities.getRowBlockedReason(classroom)
                              : null
                          const highlights = getClassroomAmenityHighlights(
                            classroom.amenities
                          )

                          return (
                            <TableRow key={classroom.id}>
                              <TableCell className="whitespace-nowrap">
                                <ClassroomCodeBadge code={classroom.code} />
                              </TableCell>
                              <TableCell className="max-w-xs">
                                <div className="space-y-0.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDetailsClassroomId(classroom.id)
                                    }
                                    className="rounded-xs text-left font-medium hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                  >
                                    {classroom.name}
                                  </button>
                                  {classroom.description ? (
                                    <p className="line-clamp-1 text-xs text-muted-foreground">
                                      {classroom.description}
                                    </p>
                                  ) : null}
                                </div>
                              </TableCell>
                              <TableCell className="whitespace-nowrap">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="inline-flex items-center gap-1 text-sm">
                                    <MapPinIcon className="size-3.5 text-muted-foreground" />
                                    {classroom.branch.name}
                                  </span>
                                  <Badge
                                    variant="outline"
                                    className="font-mono text-[11px]"
                                  >
                                    {classroom.branch.code}
                                  </Badge>
                                  {classroom.branch.status !== "active" ? (
                                    <ClassroomStatusBadge
                                      status={classroom.branch.status}
                                    />
                                  ) : null}
                                </div>
                              </TableCell>
                              <TableCell className="whitespace-nowrap">
                                <div className="space-y-0.5">
                                  <p className="text-sm font-medium tabular-nums">
                                    {classroom.capacity !== null
                                      ? `${classroom.capacity.toLocaleString()} seats`
                                      : "Unspecified"}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    {formatSeatingType(
                                      classroom.amenities.seating_type
                                    )}
                                  </p>
                                </div>
                              </TableCell>
                              <TableCell className="max-w-xs">
                                {highlights.enabledLabels.length > 0 ||
                                highlights.equipmentCount > 0 ? (
                                  <div className="flex flex-wrap items-center gap-1">
                                    {highlights.enabledLabels
                                      .slice(0, 3)
                                      .map((label) => (
                                        <Badge
                                          key={label}
                                          variant="secondary"
                                          className="text-[11px]"
                                        >
                                          {label}
                                        </Badge>
                                      ))}
                                    {highlights.enabledLabels.length > 3 ? (
                                      <Badge
                                        variant="outline"
                                        className="text-[11px]"
                                      >
                                        +{highlights.enabledLabels.length - 3}
                                      </Badge>
                                    ) : null}
                                    {highlights.equipmentCount > 0 ? (
                                      <Badge
                                        variant="outline"
                                        className="text-[11px] tabular-nums"
                                      >
                                        {highlights.equipmentCount} equip.
                                      </Badge>
                                    ) : null}
                                  </div>
                                ) : (
                                  <span className="text-xs text-muted-foreground">
                                    None listed
                                  </span>
                                )}
                              </TableCell>
                              <TableCell>
                                <ClassroomStatusBadge
                                  status={classroom.status}
                                />
                              </TableCell>
                              <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                                {formatClassroomTimestamp(
                                  classroom.updated_at
                                )}
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="inline-flex items-center justify-end gap-1">
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`View ${classroom.name} details`}
                                    onClick={() =>
                                      setDetailsClassroomId(classroom.id)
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
                                          aria-label={`Actions for ${classroom.name}`}
                                        />
                                      }
                                    >
                                      <MoreHorizontalIcon />
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent
                                      align="end"
                                      className="min-w-48"
                                    >
                                      <DropdownMenuGroup>
                                        <DropdownMenuItem
                                          onClick={() =>
                                            setDetailsClassroomId(classroom.id)
                                          }
                                        >
                                          <EyeIcon />
                                          View details
                                        </DropdownMenuItem>
                                        {canEdit ? (
                                          <DropdownMenuItem
                                            onClick={() =>
                                              openEditForm(classroom)
                                            }
                                          >
                                            <PencilIcon />
                                            Edit classroom
                                          </DropdownMenuItem>
                                        ) : null}
                                      </DropdownMenuGroup>

                                      {(canDeactivate ||
                                        canReactivate ||
                                        canArchive) && (
                                        <>
                                          <DropdownMenuSeparator />
                                          <DropdownMenuGroup>
                                            {canDeactivate ? (
                                              <DropdownMenuItem
                                                onClick={() =>
                                                  openLifecycleDialog(
                                                    classroom,
                                                    "deactivate"
                                                  )
                                                }
                                              >
                                                <PowerIcon />
                                                Deactivate classroom
                                              </DropdownMenuItem>
                                            ) : null}
                                            {canReactivate ? (
                                              <DropdownMenuItem
                                                onClick={() =>
                                                  openLifecycleDialog(
                                                    classroom,
                                                    "reactivate"
                                                  )
                                                }
                                              >
                                                <RotateCcwIcon />
                                                Reactivate classroom
                                              </DropdownMenuItem>
                                            ) : null}
                                            {canArchive ? (
                                              <DropdownMenuItem
                                                variant="destructive"
                                                onClick={() =>
                                                  openLifecycleDialog(
                                                    classroom,
                                                    "archive"
                                                  )
                                                }
                                              >
                                                <ArchiveIcon />
                                                Archive classroom
                                              </DropdownMenuItem>
                                            ) : null}
                                          </DropdownMenuGroup>
                                        </>
                                      )}

                                      {!canEdit &&
                                      !canDeactivate &&
                                      !canReactivate &&
                                      !canArchive &&
                                      rowBlockedReason ? (
                                        <>
                                          <DropdownMenuSeparator />
                                          <DropdownMenuItem disabled>
                                            <Badge variant="outline">
                                              {classroom.status === "archived"
                                                ? "Archived (read-only)"
                                                : classroom.branch.status !==
                                                    "active"
                                                  ? `Branch ${classroom.branch.status}`
                                                  : "Modifications blocked"}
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
                      {pagination.total === 1 ? "classroom" : "classrooms"}
                    </p>
                    <div className="flex items-center gap-2">
                      {classroomsQuery.isFetching &&
                      !classroomsQuery.isPending ? (
                        <span className="text-xs text-muted-foreground">
                          Updating…
                        </span>
                      ) : null}
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!hasPrevious || classroomsQuery.isFetching}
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
                        disabled={!hasNext || classroomsQuery.isFetching}
                        onClick={() => setOffset(pagination.offset + limit)}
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

      <ClassroomDetailsSheet
        classroomId={detailsClassroomId}
        open={Boolean(detailsClassroomId)}
        onOpenChange={(open) => {
          if (!open) {
            setDetailsClassroomId(null)
          }
        }}
        capabilities={capabilities}
        onEdit={openEditForm}
        onLifecycleAction={openLifecycleDialog}
      />

      <ClassroomFormSheet
        open={formState.open}
        onOpenChange={(open) =>
          setFormState((prev) => ({
            ...prev,
            open,
            classroom: open ? prev.classroom : null,
          }))
        }
        mode={formState.mode}
        classroom={formState.classroom}
        activeAccessibleBranches={activeAccessibleBranches}
        selectedBranchId={selectedBranchId}
      />

      <ClassroomLifecycleDialog
        open={lifecycleState.open}
        onOpenChange={(open) =>
          setLifecycleState((prev) => ({
            ...prev,
            open,
            classroom: open ? prev.classroom : null,
            action: open ? prev.action : null,
          }))
        }
        classroom={lifecycleState.classroom}
        action={lifecycleState.action}
      />
    </>
  )
}
