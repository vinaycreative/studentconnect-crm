"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import {
  ArchiveIcon,
  BookOpenIcon,
  Building2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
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
import { useBranchesList } from "@/features/branches"
import {
  useAuthorization,
  useInstitute,
  useInstituteEntitlements,
  type BranchSummary,
} from "@/features/institutes"
import { useInstituteStore } from "@/features/institutes/store"
import { useSubjectsList } from "@/features/subjects"

import { getCourseErrorMessage, isCoursePermissionError } from "../errors"
import { useCoursesList } from "../hooks/use-courses"
import {
  ACADEMIC_ENABLED_FEATURE_KEY,
  resolveCourseCapabilities,
} from "../permissions"
import {
  COURSE_DEFAULT_PAGE_LIMIT,
  COURSE_SEARCH_MAX_LENGTH,
} from "../schema"
import type {
  AcademicCourse,
  CourseAvailabilityFilter,
  CourseLifecycleAction,
  CourseStatusFilter,
  ListCoursesParams,
} from "../types"
import {
  CourseDetailsSheet,
  type CourseDetailsTab,
} from "./course-details-sheet"
import { CourseFormSheet } from "./course-form-sheet"
import { CourseLifecycleDialog } from "./course-lifecycle-dialog"
import {
  CourseAvailabilityBadge,
  CourseCodeBadge,
  CourseStatusBadge,
  formatCourseDuration,
  formatCourseFee,
  formatCourseTimestamp,
} from "./course-status-badge"

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const

const COURSE_STATUS_OPTIONS: ReadonlyArray<{
  value: CourseStatusFilter
  label: string
}> = [
  { value: "non_archived", label: "Non-archived" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "archived", label: "Archived only" },
  { value: "all", label: "All (incl. archived)" },
]

const COURSE_AVAILABILITY_OPTIONS: ReadonlyArray<{
  value: CourseAvailabilityFilter
  label: string
}> = [
  { value: "all_modes", label: "All availability modes" },
  { value: "all", label: "All branches mode" },
  { value: "selected", label: "Selected branches mode" },
]

function buildCourseListParams(options: {
  search: string
  statusFilter: CourseStatusFilter
  availabilityFilter: CourseAvailabilityFilter
  branchId: string | null
  subjectId: string | null
  limit: number
  offset: number
}): ListCoursesParams {
  const params: ListCoursesParams = {
    limit: options.limit,
    offset: options.offset,
  }

  const trimmedSearch = options.search.trim()
  if (trimmedSearch.length > 0) {
    params.search = trimmedSearch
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

  if (
    options.availabilityFilter === "all" ||
    options.availabilityFilter === "selected"
  ) {
    params.branch_availability_type = options.availabilityFilter
  }

  if (options.branchId) {
    params.branch_id = options.branchId
  }

  if (options.subjectId) {
    params.subject_id = options.subjectId
  }

  return params
}

function CoursesLoadingSkeleton() {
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
      <SectionCard title="Course catalog" description="Loading courses…">
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-8 w-56" />
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-8 w-44" />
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

export function CourseManagementView() {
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
    useState<CourseStatusFilter>("non_archived")
  const [availabilityFilter, setAvailabilityFilter] =
    useState<CourseAvailabilityFilter>("all_modes")
  const [subjectFilter, setSubjectFilter] = useState<string>("all")
  const [limit, setLimit] = useState<number>(COURSE_DEFAULT_PAGE_LIMIT)
  const [offset, setOffset] = useState<number>(0)

  const [detailsState, setDetailsState] = useState<{
    courseId: string | null
    tab: CourseDetailsTab
  }>({ courseId: null, tab: "overview" })

  const [formState, setFormState] = useState<{
    open: boolean
    mode: "create" | "edit"
    courseId: string | null
  }>({ open: false, mode: "create", courseId: null })

  const [lifecycleState, setLifecycleState] = useState<{
    open: boolean
    course: AcademicCourse | null
    action: CourseLifecycleAction | null
  }>({ open: false, course: null, action: null })

  const academicEntitlement = getEntitlement(ACADEMIC_ENABLED_FEATURE_KEY)
  const hasResolvedEntitlements =
    !isEntitlementsLoading && !isEntitlementsError

  const capabilities = useMemo(
    () =>
      resolveCourseCapabilities({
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

  const branchesQuery = useBranchesList(
    { include_archived: false, limit: 100, offset: 0 },
    { enabled: isAuthReady && capabilities.canReadBranches }
  )

  const subjectsCatalogQuery = useSubjectsList(
    { include_archived: false, limit: 100, offset: 0 },
    { enabled: isAuthReady && capabilities.canReadSubjects }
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

  const activeBranches = useMemo(
    () => availableBranches.filter((branch) => branch.status === "active"),
    [availableBranches]
  )

  const filterSubjects = useMemo(
    () => subjectsCatalogQuery.data?.data.subjects ?? [],
    [subjectsCatalogQuery.data?.data.subjects]
  )

  const listParams = useMemo(
    () =>
      buildCourseListParams({
        search: appliedSearch,
        statusFilter,
        availabilityFilter,
        branchId: selectedBranchId,
        subjectId: subjectFilter === "all" ? null : subjectFilter,
        limit,
        offset,
      }),
    [
      appliedSearch,
      availabilityFilter,
      limit,
      offset,
      selectedBranchId,
      statusFilter,
      subjectFilter,
    ]
  )

  const coursesQuery = useCoursesList(listParams, {
    enabled: isAuthReady && capabilities.canRead,
  })

  const courses = useMemo(
    () => coursesQuery.data?.data.courses ?? [],
    [coursesQuery.data?.data.courses]
  )
  const pagination = coursesQuery.data?.pagination ?? {
    total: 0,
    limit,
    offset,
  }

  const currencyCode = activeInstitute?.currency ?? "INR"

  const activeBranchLabel = useMemo(() => {
    if (!selectedBranchId) {
      return capabilities.hasAllBranchScope
        ? "All branches"
        : `${activeBranches.length} active assigned`
    }
    const found = availableBranches.find((b) => b.id === selectedBranchId)
    return found ? `${found.name} (${found.code})` : "Selected branch"
  }, [
    activeBranches.length,
    availableBranches,
    capabilities.hasAllBranchScope,
    selectedBranchId,
  ])

  const hasActiveFilters =
    Boolean(appliedSearch) ||
    statusFilter !== "non_archived" ||
    availabilityFilter !== "all_modes" ||
    Boolean(selectedBranchId) ||
    subjectFilter !== "all"

  const selectedStatusLabel =
    COURSE_STATUS_OPTIONS.find((item) => item.value === statusFilter)?.label ??
    "Non-archived"

  const selectedAvailabilityLabel =
    COURSE_AVAILABILITY_OPTIONS.find(
      (item) => item.value === availabilityFilter
    )?.label ?? "All availability modes"

  const selectedSubjectLabel = useMemo(() => {
    if (subjectFilter === "all") {
      return "All subjects"
    }
    const found = filterSubjects.find((s) => s.id === subjectFilter)
    return found ? `${found.name} (${found.code})` : "Selected subject"
  }, [filterSubjects, subjectFilter])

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
    setAvailabilityFilter("all_modes")
    useInstituteStore.getState().setSelectedBranchId(null)
    setSubjectFilter("all")
    setOffset(0)
  }

  function openCreateForm() {
    setFormState({ open: true, mode: "create", courseId: null })
  }

  function openEditForm(courseId: string) {
    setFormState({ open: true, mode: "edit", courseId })
  }

  function openDetails(courseId: string, tab: CourseDetailsTab = "overview") {
    setDetailsState({ courseId, tab })
  }

  function openLifecycleDialog(
    course: AcademicCourse,
    action: CourseLifecycleAction
  ) {
    setLifecycleState({ open: true, course, action })
  }

  const rangeStart = pagination.total === 0 ? 0 : pagination.offset + 1
  const rangeEnd = Math.min(
    pagination.offset + courses.length,
    pagination.total
  )
  const hasPrevious = pagination.offset > 0
  const hasNext = pagination.offset + pagination.limit < pagination.total

  const infoAlertMessage = !capabilities.canManage
    ? capabilities.branchPricingBlockedReason
    : capabilities.globalMutationsBlockedReason

  return (
    <>
      <PageHeader
        title="Courses"
        description="Manage institute courses, duration, base fees, branch availability, branch-specific pricing, and subject mappings."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ResourceQuotaBadge featureKey="courses.limit" label="Courses" />
            {isAuthReady && capabilities.canManage ? (
              <Button
                disabled={!capabilities.canCreateCourse}
                title={capabilities.globalMutationsBlockedReason ?? undefined}
                onClick={openCreateForm}
              >
                <PlusIcon data-icon="inline-start" />
                Add course
              </Button>
            ) : null}
          </div>
        }
      />

      {isAuthLoading ? (
        <CoursesLoadingSkeleton />
      ) : isAuthError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertTitle>Couldn&apos;t verify course permissions</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getCourseErrorMessage(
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
                Courses access restricted
              </h2>
              <p className="text-sm text-muted-foreground">
                Your current role in{" "}
                {activeInstitute?.name ?? "this institute"} does not include{" "}
                <code>academic.courses.read</code> or{" "}
                <code>academic.courses.manage</code> permission.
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
          {infoAlertMessage ? (
            <Alert>
              <CircleAlertIcon />
              <AlertTitle>
                {capabilities.canManage && !capabilities.hasAllBranchScope
                  ? "Branch-scoped pricing access"
                  : capabilities.canManage
                    ? "Course changes unavailable"
                    : "Read-only course access"}
              </AlertTitle>
              <AlertDescription>{infoAlertMessage}</AlertDescription>
            </Alert>
          ) : null}

          <StatGrid
            stats={[
              {
                label: "Matching courses",
                value: coursesQuery.isPending ? "—" : pagination.total,
                icon: BookOpenIcon,
                hint: selectedStatusLabel,
              },
              {
                label: "Branch filter",
                value: selectedBranchId ? activeBranchLabel : "All branches",
                icon: Building2Icon,
                hint: selectedBranchId
                  ? "Showing effective branch pricing"
                  : "Showing base fees across institute",
              },
              {
                label: "Course access",
                value: capabilities.canMutateGlobal
                  ? "Full access"
                  : capabilities.canManageAnyBranchPricing
                    ? "Branch pricing"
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
            title="Course catalog"
            description="Ordered by name ascending, then code. Select a branch to filter availability and inspect effective branch pricing."
            action={
              <Button
                variant="outline"
                size="sm"
                disabled={coursesQuery.isFetching}
                onClick={() => void coursesQuery.refetch()}
              >
                <RefreshCwIcon
                  className={
                    coursesQuery.isFetching ? "animate-spin" : undefined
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
                    maxLength={COURSE_SEARCH_MAX_LENGTH}
                    placeholder="Search code, name, or description…"
                    className="pl-8 pr-8"
                    aria-label="Search courses"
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
                      setStatusFilter(value as CourseStatusFilter)
                      setOffset(0)
                    }
                  }}
                >
                  <SelectTrigger
                    aria-label="Filter courses by status"
                    className="w-44"
                  >
                    <SelectValue>{selectedStatusLabel}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {COURSE_STATUS_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={availabilityFilter}
                  onValueChange={(value) => {
                    if (value) {
                      setAvailabilityFilter(value as CourseAvailabilityFilter)
                      setOffset(0)
                    }
                  }}
                >
                  <SelectTrigger
                    aria-label="Filter courses by availability mode"
                    className="w-48"
                  >
                    <SelectValue>{selectedAvailabilityLabel}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {COURSE_AVAILABILITY_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={selectedBranchId ?? "all"}
                  onValueChange={handleBranchFilterChange}
                >
                  <SelectTrigger
                    aria-label="Filter courses by branch"
                    className="w-48"
                  >
                    <SelectValue>
                      {selectedBranchId
                        ? (availableBranches.find(
                            (b) => b.id === selectedBranchId
                          )?.name ?? "Selected branch")
                        : "All branches"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All branches</SelectItem>
                    {activeBranches.map((branch) => (
                      <SelectItem key={branch.id} value={branch.id}>
                        {branch.name} ({branch.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {capabilities.canReadSubjects ? (
                  <Select
                    value={subjectFilter}
                    onValueChange={(value) => {
                      if (value) {
                        setSubjectFilter(value)
                        setOffset(0)
                      }
                    }}
                  >
                    <SelectTrigger
                      aria-label="Filter courses by subject"
                      className="w-48"
                    >
                      <SelectValue>{selectedSubjectLabel}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All subjects</SelectItem>
                      {filterSubjects.map((subject) => (
                        <SelectItem key={subject.id} value={subject.id}>
                          {subject.name} ({subject.code})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : null}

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
                    aria-label="Courses per page"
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

              {coursesQuery.isPending ? (
                <div className="space-y-2.5 overflow-hidden rounded-lg border p-3">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <Skeleton key={index} className="h-10 w-full" />
                  ))}
                </div>
              ) : coursesQuery.isError ? (
                <Alert
                  variant="destructive"
                  className="border-destructive/30 bg-destructive/5"
                >
                  <CircleAlertIcon />
                  <AlertTitle>
                    {isCoursePermissionError(coursesQuery.error)
                      ? "Permission denied"
                      : "Couldn't load courses"}
                  </AlertTitle>
                  <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                    <span>
                      {getCourseErrorMessage(
                        coursesQuery.error,
                        "Unable to fetch courses for this institute."
                      )}
                    </span>
                    <div className="flex items-center gap-2">
                      {selectedBranchId ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleBranchFilterChange("all")}
                        >
                          Clear branch filter
                        </Button>
                      ) : null}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void coursesQuery.refetch()}
                      >
                        <RefreshCwIcon />
                        Try again
                      </Button>
                    </div>
                  </AlertDescription>
                </Alert>
              ) : courses.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-4 py-12 text-center">
                  <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <BookOpenIcon className="size-5" />
                  </div>
                  {pagination.total > 0 && offset > 0 ? (
                    <>
                      <div className="space-y-1">
                        <p className="text-sm font-medium">
                          No courses on this page
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {pagination.total} matching{" "}
                          {pagination.total === 1
                            ? "course exists"
                            : "courses exist"}{" "}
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
                            ? "No matching courses"
                            : "No courses yet"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {hasActiveFilters
                            ? "Try adjusting or resetting your search, status, branch, or subject filters."
                            : "Create your first course to define fees, branch availability, and subject mappings."}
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
                        {capabilities.canCreateCourse ? (
                          <Button size="sm" onClick={openCreateForm}>
                            <PlusIcon />
                            Add course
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
                          <TableHead>Course</TableHead>
                          <TableHead>Duration</TableHead>
                          <TableHead className="text-right">Base fee</TableHead>
                          <TableHead>
                            {selectedBranchId
                              ? "Branch pricing"
                              : "Availability"}
                          </TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Updated</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {courses.map((course) => {
                          const canEdit = capabilities.canEditCourse(course)
                          const canDeactivate =
                            capabilities.canDeactivateCourse(course)
                          const canReactivate =
                            capabilities.canReactivateCourse(course)
                          const canArchive =
                            capabilities.canArchiveCourse(course)
                          const canManagePricing =
                            capabilities.canManageBranchPricingForCourse(course)
                          const canManageSubjects =
                            capabilities.canManageCourseSubjects(course)

                          return (
                            <TableRow key={course.id}>
                              <TableCell className="whitespace-nowrap">
                                <CourseCodeBadge code={course.code} />
                              </TableCell>
                              <TableCell className="max-w-xs">
                                <div className="space-y-0.5">
                                  <button
                                    type="button"
                                    onClick={() => openDetails(course.id)}
                                    className="rounded-xs text-left font-medium hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                  >
                                    {course.name}
                                  </button>
                                  {course.description ? (
                                    <p className="line-clamp-1 text-xs text-muted-foreground">
                                      {course.description}
                                    </p>
                                  ) : null}
                                </div>
                              </TableCell>
                              <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                                {formatCourseDuration(
                                  course.duration_value,
                                  course.duration_unit
                                )}
                              </TableCell>
                              <TableCell className="text-right font-medium tabular-nums whitespace-nowrap">
                                {formatCourseFee(course.base_fee, currencyCode)}
                              </TableCell>
                              <TableCell className="whitespace-nowrap">
                                {selectedBranchId && course.branch_pricing ? (
                                  <div className="space-y-0.5">
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-sm font-semibold tabular-nums">
                                        {formatCourseFee(
                                          course.branch_pricing.effective_fee,
                                          currencyCode
                                        )}
                                      </span>
                                      <Badge
                                        variant={
                                          course.branch_pricing.is_fee_overridden
                                            ? "secondary"
                                            : "outline"
                                        }
                                        className="text-[10px]"
                                      >
                                        {course.branch_pricing.is_fee_overridden
                                          ? Number(
                                              course.branch_pricing.fee_override
                                            ) === 0
                                            ? "Zero override"
                                            : "Override"
                                          : "Inherited"}
                                      </Badge>
                                    </div>
                                    <CourseAvailabilityBadge
                                      type={course.branch_availability_type}
                                      className="text-[10px]"
                                    />
                                  </div>
                                ) : (
                                  <CourseAvailabilityBadge
                                    type={course.branch_availability_type}
                                  />
                                )}
                              </TableCell>
                              <TableCell>
                                <CourseStatusBadge status={course.status} />
                              </TableCell>
                              <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                                {formatCourseTimestamp(course.updated_at)}
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="inline-flex items-center justify-end gap-1">
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`View ${course.name} details`}
                                    onClick={() => openDetails(course.id)}
                                  >
                                    <EyeIcon />
                                  </Button>

                                  <DropdownMenu>
                                    <DropdownMenuTrigger
                                      render={
                                        <Button
                                          variant="ghost"
                                          size="icon-sm"
                                          aria-label={`Actions for ${course.name}`}
                                        />
                                      }
                                    >
                                      <MoreHorizontalIcon />
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent
                                      align="end"
                                      className="min-w-52"
                                    >
                                      <DropdownMenuGroup>
                                        <DropdownMenuItem
                                          onClick={() =>
                                            openDetails(course.id, "overview")
                                          }
                                        >
                                          <EyeIcon />
                                          View details
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                          onClick={() =>
                                            openDetails(course.id, "branches")
                                          }
                                        >
                                          <MapPinIcon />
                                          {canManagePricing
                                            ? "Manage branches & pricing"
                                            : "View branch pricing"}
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                          onClick={() =>
                                            openDetails(course.id, "subjects")
                                          }
                                        >
                                          <LayersIcon />
                                          {canManageSubjects
                                            ? "Manage subjects"
                                            : "View subjects"}
                                        </DropdownMenuItem>
                                        {canEdit ? (
                                          <DropdownMenuItem
                                            onClick={() =>
                                              openEditForm(course.id)
                                            }
                                          >
                                            <PencilIcon />
                                            Edit course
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
                                                    course,
                                                    "deactivate"
                                                  )
                                                }
                                              >
                                                <PowerIcon />
                                                Deactivate course
                                              </DropdownMenuItem>
                                            ) : null}
                                            {canReactivate ? (
                                              <DropdownMenuItem
                                                onClick={() =>
                                                  openLifecycleDialog(
                                                    course,
                                                    "reactivate"
                                                  )
                                                }
                                              >
                                                <RotateCcwIcon />
                                                Reactivate course
                                              </DropdownMenuItem>
                                            ) : null}
                                            {canArchive ? (
                                              <DropdownMenuItem
                                                variant="destructive"
                                                onClick={() =>
                                                  openLifecycleDialog(
                                                    course,
                                                    "archive"
                                                  )
                                                }
                                              >
                                                <ArchiveIcon />
                                                Archive course
                                              </DropdownMenuItem>
                                            ) : null}
                                          </DropdownMenuGroup>
                                        </>
                                      )}

                                      {course.status === "archived" ? (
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

                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
                    <span>
                      Showing{" "}
                      <span className="font-medium text-foreground tabular-nums">
                        {rangeStart}–{rangeEnd}
                      </span>{" "}
                      of{" "}
                      <span className="font-medium text-foreground tabular-nums">
                        {pagination.total}
                      </span>{" "}
                      {pagination.total === 1 ? "course" : "courses"}
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!hasPrevious || coursesQuery.isFetching}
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
                        disabled={!hasNext || coursesQuery.isFetching}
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

      <CourseDetailsSheet
        courseId={detailsState.courseId}
        open={Boolean(detailsState.courseId)}
        initialTab={detailsState.tab}
        currencyCode={currencyCode}
        onOpenChange={(open) => {
          if (!open) {
            setDetailsState({ courseId: null, tab: "overview" })
          }
        }}
        capabilities={capabilities}
        availableBranches={availableBranches}
        onEdit={openEditForm}
        onLifecycleAction={openLifecycleDialog}
      />

      <CourseFormSheet
        open={formState.open}
        onOpenChange={(open) =>
          setFormState((previous) => ({ ...previous, open }))
        }
        mode={formState.mode}
        courseId={formState.courseId}
        availableBranches={availableBranches}
        canReadSubjects={capabilities.canReadSubjects}
      />

      <CourseLifecycleDialog
        open={lifecycleState.open}
        onOpenChange={(open) =>
          setLifecycleState((previous) => ({ ...previous, open }))
        }
        course={lifecycleState.course}
        action={lifecycleState.action}
      />
    </>
  )
}
