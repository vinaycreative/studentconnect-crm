"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  BanIcon,
  CalendarCheck2Icon,
  CheckCircle2Icon,
  CircleAlertIcon,
  ClipboardListIcon,
  CopyIcon,
  EyeIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlayIcon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  XIcon,
} from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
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
import { useBatchesList } from "@/features/batches"
import { useBranchesList } from "@/features/branches"
import { useCoursesList } from "@/features/courses"
import {
  useAuthorization,
  useInstitute,
  useInstituteEntitlements,
} from "@/features/institutes"
import { cn } from "@/lib/utils"

import { getExamErrorMessage } from "../errors"
import { useExamsList } from "../hooks/use-exams"
import {
  ACADEMIC_ENABLED_FEATURE_KEY,
  resolveExamCapabilities,
} from "../permissions"
import {
  EXAM_SEARCH_MAX_LENGTH,
  EXAM_STATUSES,
  EXAM_TYPES,
  getExamKind,
  normalizeListExamsParams,
} from "../schema"
import {
  EXAM_KIND_LABELS,
  EXAM_STATUS_LABELS,
  EXAM_TYPE_LABELS,
  type AcademicExam,
  type ExamKind,
  type ExamLifecycleAction,
  type ExamStatus,
  type ExamType,
} from "../types"
import { ExamLifecycleDialog } from "./exam-lifecycle-dialog"
import {
  ExamKindBadge,
  ExamStatusBadge,
  ExamTypeBadge,
  formatAttempts,
  formatDuration,
  formatExamDateRange,
  formatExamTimestamp,
} from "./exam-status-badge"

const PAGE_LIMIT = 20

const KIND_TABS: Array<{ id: ExamKind | "all"; label: string }> = [
  { id: "all", label: "All examinations" },
  { id: "offline", label: "Offline" },
  { id: "online_competitive", label: "Online competitive" },
  { id: "practice", label: "Practice tests" },
]

export function ExamManagementView() {
  const router = useRouter()
  const { activeInstitute } = useInstitute()
  const auth = useAuthorization()
  const entitlements = useInstituteEntitlements()

  const timezone = activeInstitute?.timezone || "UTC"

  const capabilities = useMemo(
    () =>
      resolveExamCapabilities({
        auth: auth.authorization,
        institute: activeInstitute,
        academicEntitlement: entitlements.getEntitlement(
          ACADEMIC_ENABLED_FEATURE_KEY
        ),
        hasResolvedEntitlements: entitlements.hasResolved,
        businessOperationsEnabled: entitlements.businessOperationsEnabled,
      }),
    [activeInstitute, auth.authorization, entitlements]
  )

  const [kindFilter, setKindFilter] = useState<ExamKind | "all">("all")
  const [searchInput, setSearchInput] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<ExamStatus | "all">("all")
  const [typeFilter, setTypeFilter] = useState<ExamType | "all">("all")
  const [branchFilter, setBranchFilter] = useState<string>("all")
  const [courseFilter, setCourseFilter] = useState<string>("all")
  const [batchFilter, setBatchFilter] = useState<string>("all")
  const [startFrom, setStartFrom] = useState("")
  const [startThrough, setStartThrough] = useState("")
  const [offset, setOffset] = useState(0)

  const [lifecycleTarget, setLifecycleTarget] = useState<{
    exam: AcademicExam
    action: ExamLifecycleAction
  } | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim())
      setOffset(0)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const dateRangeInvalid = Boolean(
    startFrom && startThrough && startThrough < startFrom
  )

  // Only send backend-supported strict query keys!
  const listParams = useMemo(() => {
    if (dateRangeInvalid) return undefined
    return normalizeListExamsParams({
      status: statusFilter === "all" ? undefined : statusFilter,
      exam_type: typeFilter === "all" ? undefined : typeFilter,
      course_id: courseFilter === "all" ? undefined : courseFilter,
      batch_id: batchFilter === "all" ? undefined : batchFilter,
      start_from: startFrom || undefined,
      start_through: startThrough || undefined,
      search: debouncedSearch || undefined,
      limit: PAGE_LIMIT,
      offset,
    })
  }, [
    batchFilter,
    courseFilter,
    dateRangeInvalid,
    debouncedSearch,
    offset,
    startFrom,
    startThrough,
    statusFilter,
    typeFilter,
  ])

  const examsQuery = useExamsList(listParams, {
    enabled: capabilities.canRead && !dateRangeInvalid,
  })

  const branchesQuery = useBranchesList(
    { limit: 100 },
    { enabled: capabilities.canRead && capabilities.canReadBranches }
  )
  const coursesQuery = useCoursesList(
    { limit: 100 },
    { enabled: capabilities.canRead && capabilities.canReadCourses }
  )
  const batchesQuery = useBatchesList(
    {
      limit: 100,
      ...(branchFilter !== "all" ? { branch_id: branchFilter } : {}),
      ...(courseFilter !== "all" ? { course_id: courseFilter } : {}),
    },
    { enabled: capabilities.canRead && capabilities.canReadBatches }
  )

  const serverExams = useMemo(
    () => examsQuery.data?.exams ?? [],
    [examsQuery.data?.exams]
  )
  const total = examsQuery.data?.pagination.total ?? 0

  // Client-side filtering for exam kind and branch (not supported as strict backend query keys)
  const visibleExams = useMemo(() => {
    return serverExams.filter((exam) => {
      if (kindFilter !== "all" && getExamKind(exam) !== kindFilter) {
        return false
      }
      if (
        branchFilter !== "all" &&
        !exam.batches.some((batch) => batch.branch_id === branchFilter)
      ) {
        return false
      }
      return true
    })
  }, [branchFilter, kindFilter, serverExams])

  const hasClientFilter = kindFilter !== "all" || branchFilter !== "all"
  const hasFilters = Boolean(
    hasClientFilter ||
      debouncedSearch ||
      statusFilter !== "all" ||
      typeFilter !== "all" ||
      courseFilter !== "all" ||
      batchFilter !== "all" ||
      startFrom ||
      startThrough
  )

  function clearFilters() {
    setKindFilter("all")
    setSearchInput("")
    setDebouncedSearch("")
    setStatusFilter("all")
    setTypeFilter("all")
    setBranchFilter("all")
    setCourseFilter("all")
    setBatchFilter("all")
    setStartFrom("")
    setStartThrough("")
    setOffset(0)
  }

  if (auth.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (!capabilities.canRead) {
    return (
      <Alert variant="destructive">
        <CircleAlertIcon />
        <AlertDescription>
          You do not have permission to view examinations
          (`academic.exams.read` or `academic.exams.manage`).
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <div className="space-y-4">
      {/* Compact Workspace Toolbar + Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Examination mode"
          className="flex flex-wrap gap-1 rounded-lg border bg-muted/40 p-1"
        >
          {KIND_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={kindFilter === tab.id}
              onClick={() => setKindFilter(tab.id)}
              className={cn(
                "rounded-md px-3 py-1 text-sm font-medium transition-colors",
                kindFilter === tab.id
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <Button
          type="button"
          disabled={!capabilities.canMutate}
          render={<Link href={kindFilter === "all" ? "/exams/new" : `/exams/new?kind=${kindFilter}`} />}
        >
          <PlusIcon />
          New examination
        </Button>
      </div>

      {capabilities.mutationsBlockedReason ? (
        <Alert>
          <CircleAlertIcon />
          <AlertDescription>
            {capabilities.mutationsBlockedReason}
          </AlertDescription>
        </Alert>
      ) : null}

      {/* Filter Bar */}
      <div className="space-y-3 rounded-lg border bg-card p-3">
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
          <div className="relative xl:col-span-2">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Search examinations"
              placeholder="Search examinations by name"
              className="pl-9"
              maxLength={EXAM_SEARCH_MAX_LENGTH}
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </div>

          <Select
            value={statusFilter}
            onValueChange={(value) => {
              setStatusFilter((value ?? "all") as ExamStatus | "all")
              setOffset(0)
            }}
          >
            <SelectTrigger aria-label="Filter by status" className="w-full">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {EXAM_STATUSES.map((status) => (
                <SelectItem key={status} value={status}>
                  {EXAM_STATUS_LABELS[status]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={typeFilter}
            onValueChange={(value) => {
              setTypeFilter((value ?? "all") as ExamType | "all")
              setOffset(0)
            }}
          >
            <SelectTrigger aria-label="Filter by category" className="w-full">
              <SelectValue placeholder="All categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {EXAM_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {EXAM_TYPE_LABELS[type]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-5">
          {capabilities.canReadBranches ? (
            <Select
              value={branchFilter}
              onValueChange={(value) => {
                setBranchFilter(value ?? "all")
                setBatchFilter("all")
                setOffset(0)
              }}
            >
              <SelectTrigger aria-label="Filter by branch" className="w-full">
                <SelectValue placeholder="All branches" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All branches</SelectItem>
                {(branchesQuery.data?.data.branches ?? []).map((branch) => (
                  <SelectItem key={branch.id} value={branch.id}>
                    {branch.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}

          {capabilities.canReadCourses ? (
            <Select
              value={courseFilter}
              onValueChange={(value) => {
                setCourseFilter(value ?? "all")
                setBatchFilter("all")
                setOffset(0)
              }}
            >
              <SelectTrigger aria-label="Filter by course" className="w-full">
                <SelectValue placeholder="All courses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All courses</SelectItem>
                {(coursesQuery.data?.data.courses ?? []).map((course) => (
                  <SelectItem key={course.id} value={course.id}>
                    {course.name} ({course.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}

          {capabilities.canReadBatches ? (
            <Select
              value={batchFilter}
              onValueChange={(value) => {
                setBatchFilter(value ?? "all")
                setOffset(0)
              }}
            >
              <SelectTrigger aria-label="Filter by batch" className="w-full">
                <SelectValue placeholder="All batches" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All batches</SelectItem>
                {(batchesQuery.data?.data.batches ?? []).map((batch) => (
                  <SelectItem key={batch.id} value={batch.id}>
                    {batch.name} ({batch.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}

          <Input
            type="date"
            aria-label="Filter overlapping from date"
            value={startFrom}
            onChange={(event) => {
              setStartFrom(event.target.value)
              setOffset(0)
            }}
          />

          <Input
            type="date"
            aria-label="Filter overlapping through date"
            min={startFrom || undefined}
            value={startThrough}
            onChange={(event) => {
              setStartThrough(event.target.value)
              setOffset(0)
            }}
          />
        </div>

        {dateRangeInvalid ? (
          <p className="text-xs font-medium text-destructive">
            End date filter must be on or after the start date filter.
          </p>
        ) : null}

        {hasFilters ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              {hasClientFilter
                ? `Filtered within current page (${EXAM_KIND_LABELS[kindFilter === "all" ? "offline" : kindFilter]} / branch filters are applied client-side).`
                : ""}
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={clearFilters}
            >
              <XIcon />
              Clear filters
            </Button>
          </div>
        ) : null}
      </div>

      {/* Table States */}
      {examsQuery.isPending && !dateRangeInvalid ? (
        <div className="space-y-2 rounded-lg border p-4">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-12 w-full" />
          ))}
        </div>
      ) : examsQuery.isError ? (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{getExamErrorMessage(examsQuery.error)}</span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => examsQuery.refetch()}
            >
              <RefreshCwIcon />
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : visibleExams.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed px-6 py-14 text-center">
          <ClipboardListIcon className="mb-3 size-8 text-muted-foreground" />
          <h2 className="text-base font-medium">
            {hasFilters ? "No matching examinations" : "No examinations yet"}
          </h2>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            {hasFilters
              ? "Try adjusting or clearing your filters."
              : "Create an offline examination, online competitive test, or practice test using the unified creation flow."}
          </p>
          <div className="mt-4 flex gap-2">
            {hasFilters ? (
              <Button type="button" variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : capabilities.canMutate ? (
              <Button type="button" render={<Link href="/exams/new" />}>
                <PlusIcon />
                New examination
              </Button>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="overflow-x-auto rounded-lg border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Examination</TableHead>
                  <TableHead>Mode</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Schedule / Availability</TableHead>
                  <TableHead className="text-right">Batches</TableHead>
                  <TableHead className="text-right">Papers</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-14 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleExams.map((exam) => {
                  const kind = getExamKind(exam)
                  const isOnline = kind !== "offline"
                  const allowedActions = capabilities.getAllowedActions(exam)
                  return (
                    <TableRow
                      key={exam.id}
                      className="cursor-pointer"
                      onClick={() => router.push(`/exams/${exam.id}`)}
                    >
                      <TableCell>
                        <div className="min-w-0">
                          <p className="font-medium">{exam.name}</p>
                          <p className="max-w-xs truncate text-xs text-muted-foreground">
                            {isOnline
                              ? `${formatDuration(exam.duration_minutes)} · ${formatAttempts(exam.max_attempts, kind === "online_competitive")}`
                              : exam.courses.length > 0
                                ? exam.courses.map((c) => c.code).join(", ")
                                : exam.description || "—"}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <ExamKindBadge kind={kind} />
                      </TableCell>
                      <TableCell>
                        <ExamTypeBadge examType={exam.exam_type} />
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm tabular-nums">
                        {isOnline && exam.availability_starts_at ? (
                          <div className="space-y-0.5">
                            <p>
                              {formatExamTimestamp(
                                exam.availability_starts_at,
                                timezone
                              )}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              to{" "}
                              {formatExamTimestamp(
                                exam.availability_ends_at,
                                timezone
                              )}
                            </p>
                          </div>
                        ) : (
                          formatExamDateRange(exam.start_date, exam.end_date)
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {exam.batches.length}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {exam.papers.length}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <ExamStatusBadge status={exam.status} />
                          {exam.results_published_at ? (
                            <Badge variant="outline" className="text-xs">
                              Published
                            </Badge>
                          ) : null}
                        </div>
                      </TableCell>
                      <TableCell
                        className="text-right"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button
                                type="button"
                                size="icon-sm"
                                variant="ghost"
                                aria-label={`Actions for ${exam.name}`}
                              />
                            }
                          >
                            <MoreHorizontalIcon />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => router.push(`/exams/${exam.id}`)}
                            >
                              <EyeIcon />
                              View details
                            </DropdownMenuItem>
                            {capabilities.canEditDraft(exam) ? (
                              <DropdownMenuItem
                                onClick={() =>
                                  router.push(`/exams/new?draft=${exam.id}`)
                                }
                              >
                                <PencilIcon />
                                Edit draft
                              </DropdownMenuItem>
                            ) : null}
                            {capabilities.canMutate ? (
                              <DropdownMenuItem
                                onClick={() =>
                                  router.push(`/exams/new?duplicate=${exam.id}`)
                                }
                              >
                                <CopyIcon />
                                Duplicate as draft
                              </DropdownMenuItem>
                            ) : null}
                            {allowedActions.length > 0 ? (
                              <DropdownMenuSeparator />
                            ) : null}
                            {allowedActions.includes("schedule") ? (
                              <DropdownMenuItem
                                onClick={() =>
                                  setLifecycleTarget({ exam, action: "schedule" })
                                }
                              >
                                <CalendarCheck2Icon />
                                Schedule exam
                              </DropdownMenuItem>
                            ) : null}
                            {allowedActions.includes("publish_online") ? (
                              <DropdownMenuItem
                                onClick={() =>
                                  setLifecycleTarget({
                                    exam,
                                    action: "publish_online",
                                  })
                                }
                              >
                                <CalendarCheck2Icon />
                                Publish online
                              </DropdownMenuItem>
                            ) : null}
                            {allowedActions.includes("start") ? (
                              <DropdownMenuItem
                                onClick={() =>
                                  setLifecycleTarget({ exam, action: "start" })
                                }
                              >
                                <PlayIcon />
                                Start exam
                              </DropdownMenuItem>
                            ) : null}
                            {allowedActions.includes("complete") ? (
                              <DropdownMenuItem
                                onClick={() =>
                                  setLifecycleTarget({ exam, action: "complete" })
                                }
                              >
                                <CheckCircle2Icon />
                                Complete exam
                              </DropdownMenuItem>
                            ) : null}
                            {allowedActions.includes("cancel") ? (
                              <DropdownMenuItem
                                variant="destructive"
                                onClick={() =>
                                  setLifecycleTarget({ exam, action: "cancel" })
                                }
                              >
                                <BanIcon />
                                Cancel exam
                              </DropdownMenuItem>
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

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="tabular-nums">
              Showing {offset + 1}–{Math.min(offset + PAGE_LIMIT, total)} of{" "}
              {total} {total === 1 ? "examination" : "examinations"}
              {hasClientFilter && visibleExams.length !== serverExams.length
                ? ` (${visibleExams.length} visible after mode/branch filter)`
                : ""}
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={offset === 0 || examsQuery.isFetching}
                onClick={() => setOffset(Math.max(0, offset - PAGE_LIMIT))}
              >
                Previous
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={offset + PAGE_LIMIT >= total || examsQuery.isFetching}
                onClick={() => setOffset(offset + PAGE_LIMIT)}
              >
                Next
              </Button>
            </div>
          </div>
        </div>
      )}

      <ExamLifecycleDialog
        open={Boolean(lifecycleTarget)}
        onOpenChange={(open) => {
          if (!open) setLifecycleTarget(null)
        }}
        exam={lifecycleTarget?.exam ?? null}
        action={lifecycleTarget?.action ?? null}
        instituteTimezone={timezone}
      />
    </div>
  )
}
