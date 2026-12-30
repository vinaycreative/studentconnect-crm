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
import {
  useAuthorization,
  useInstitute,
  useInstituteEntitlements,
} from "@/features/institutes"

import { getSubjectErrorMessage, isSubjectPermissionError } from "../errors"
import { useSubjectsList } from "../hooks/use-subjects"
import {
  ACADEMIC_ENABLED_FEATURE_KEY,
  resolveSubjectCapabilities,
} from "../permissions"
import {
  SUBJECT_DEFAULT_PAGE_LIMIT,
  SUBJECT_SEARCH_MAX_LENGTH,
} from "../schema"
import type {
  AcademicSubject,
  ListSubjectsParams,
  SubjectLifecycleAction,
  SubjectStatusFilter,
} from "../types"
import { SubjectDetailsSheet } from "./subject-details-sheet"
import { SubjectFormSheet } from "./subject-form-sheet"
import { SubjectLifecycleDialog } from "./subject-lifecycle-dialog"
import {
  SubjectCodeBadge,
  SubjectStatusBadge,
  formatSubjectTimestamp,
} from "./subject-status-badge"

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const

const SUBJECT_STATUS_OPTIONS: ReadonlyArray<{
  value: SubjectStatusFilter
  label: string
}> = [
  { value: "non_archived", label: "Non-archived" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "archived", label: "Archived only" },
  { value: "all", label: "All (incl. archived)" },
]

function buildListParams(options: {
  search: string
  statusFilter: SubjectStatusFilter
  limit: number
  offset: number
}): ListSubjectsParams {
  const params: ListSubjectsParams = {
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

  return params
}

function SubjectsLoadingSkeleton() {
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
      <SectionCard title="Subject catalog" description="Loading subjects…">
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

export function SubjectManagementView() {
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
    useState<SubjectStatusFilter>("non_archived")
  const [limit, setLimit] = useState<number>(SUBJECT_DEFAULT_PAGE_LIMIT)
  const [offset, setOffset] = useState<number>(0)

  const [detailsSubjectId, setDetailsSubjectId] = useState<string | null>(null)
  const [formState, setFormState] = useState<{
    open: boolean
    mode: "create" | "edit"
    subject: AcademicSubject | null
  }>({ open: false, mode: "create", subject: null })
  const [lifecycleState, setLifecycleState] = useState<{
    open: boolean
    subject: AcademicSubject | null
    action: SubjectLifecycleAction | null
  }>({ open: false, subject: null, action: null })

  const academicEntitlement = getEntitlement(ACADEMIC_ENABLED_FEATURE_KEY)
  const hasResolvedEntitlements =
    !isEntitlementsLoading && !isEntitlementsError

  const capabilities = useMemo(
    () =>
      resolveSubjectCapabilities({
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

  const listParams = useMemo(
    () =>
      buildListParams({
        search: appliedSearch,
        statusFilter,
        limit,
        offset,
      }),
    [appliedSearch, limit, offset, statusFilter]
  )

  const subjectsQuery = useSubjectsList(listParams, {
    enabled: isAuthReady && capabilities.canRead,
  })

  const subjects = useMemo(
    () => subjectsQuery.data?.data.subjects ?? [],
    [subjectsQuery.data?.data.subjects]
  )
  const pagination = subjectsQuery.data?.pagination ?? {
    total: 0,
    limit,
    offset,
  }

  const hasActiveFilters =
    Boolean(appliedSearch) || statusFilter !== "non_archived"

  const selectedStatusLabel =
    SUBJECT_STATUS_OPTIONS.find((item) => item.value === statusFilter)?.label ??
    "Non-archived"

  function handleSearchSubmit() {
    setAppliedSearch(searchInput.trim())
    setOffset(0)
  }

  function resetAllFilters() {
    setSearchInput("")
    setAppliedSearch("")
    setStatusFilter("non_archived")
    setOffset(0)
  }

  function openCreateForm() {
    setFormState({ open: true, mode: "create", subject: null })
  }

  function openEditForm(subject: AcademicSubject) {
    setFormState({ open: true, mode: "edit", subject })
  }

  function openLifecycleDialog(
    subject: AcademicSubject,
    action: SubjectLifecycleAction
  ) {
    setLifecycleState({ open: true, subject, action })
  }

  const rangeStart = pagination.total === 0 ? 0 : pagination.offset + 1
  const rangeEnd = Math.min(
    pagination.offset + subjects.length,
    pagination.total
  )
  const hasPrevious = pagination.offset > 0
  const hasNext = pagination.offset + pagination.limit < pagination.total

  return (
    <>
      <PageHeader
        title="Subjects"
        description="Manage your institute-wide academic subject catalog, generated codes, and lifecycle states."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ResourceQuotaBadge featureKey="subjects.limit" label="Subjects" />
            {isAuthReady && capabilities.canManage ? (
              <Button
                disabled={!capabilities.canCreateSubject}
                title={capabilities.mutationsBlockedReason ?? undefined}
                onClick={openCreateForm}
              >
                <PlusIcon data-icon="inline-start" />
                Add subject
              </Button>
            ) : null}
          </div>
        }
      />

      {isAuthLoading ? (
        <SubjectsLoadingSkeleton />
      ) : isAuthError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertTitle>Couldn&apos;t verify subject permissions</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getSubjectErrorMessage(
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
                Subjects access restricted
              </h2>
              <p className="text-sm text-muted-foreground">
                Your current role in{" "}
                {activeInstitute?.name ?? "this institute"} does not include{" "}
                <code>academic.subjects.read</code> or{" "}
                <code>academic.subjects.manage</code> permission.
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
                  ? "Subject changes unavailable"
                  : "Read-only subject access"}
              </AlertTitle>
              <AlertDescription>
                {capabilities.mutationsBlockedReason}
              </AlertDescription>
            </Alert>
          ) : null}

          <StatGrid
            stats={[
              {
                label: "Matching subjects",
                value: subjectsQuery.isPending ? "—" : pagination.total,
                icon: BookOpenIcon,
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
                value: capabilities.canCreateSubject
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
            title="Subject catalog"
            description="Ordered by name ascending, then code. Search matches code, name, and description."
            action={
              <Button
                variant="outline"
                size="sm"
                disabled={subjectsQuery.isFetching}
                onClick={() => void subjectsQuery.refetch()}
              >
                <RefreshCwIcon
                  className={
                    subjectsQuery.isFetching ? "animate-spin" : undefined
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
                    maxLength={SUBJECT_SEARCH_MAX_LENGTH}
                    placeholder="Search code, name, or description…"
                    className="pl-8 pr-8"
                    aria-label="Search subjects"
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
                      setStatusFilter(value as SubjectStatusFilter)
                      setOffset(0)
                    }
                  }}
                >
                  <SelectTrigger
                    aria-label="Filter subjects by status"
                    className="w-48"
                  >
                    <SelectValue>{selectedStatusLabel}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {SUBJECT_STATUS_OPTIONS.map((option) => (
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
                    aria-label="Subjects per page"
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

              {subjectsQuery.isPending ? (
                <div className="space-y-2.5 overflow-hidden rounded-lg border p-3">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <Skeleton key={index} className="h-10 w-full" />
                  ))}
                </div>
              ) : subjectsQuery.isError ? (
                <Alert
                  variant="destructive"
                  className="border-destructive/30 bg-destructive/5"
                >
                  <CircleAlertIcon />
                  <AlertTitle>
                    {isSubjectPermissionError(subjectsQuery.error)
                      ? "Permission denied"
                      : "Couldn't load subjects"}
                  </AlertTitle>
                  <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                    <span>
                      {getSubjectErrorMessage(
                        subjectsQuery.error,
                        "Unable to fetch subjects for this institute."
                      )}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void subjectsQuery.refetch()}
                    >
                      <RefreshCwIcon />
                      Try again
                    </Button>
                  </AlertDescription>
                </Alert>
              ) : subjects.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-4 py-12 text-center">
                  <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <BookOpenIcon className="size-5" />
                  </div>
                  {pagination.total > 0 && offset > 0 ? (
                    <>
                      <div className="space-y-1">
                        <p className="text-sm font-medium">
                          No subjects on this page
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {pagination.total} matching{" "}
                          {pagination.total === 1
                            ? "subject exists"
                            : "subjects exist"}{" "}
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
                            ? "No matching subjects"
                            : "No subjects yet"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {hasActiveFilters
                            ? "Try adjusting or resetting your search or status filters."
                            : "Create your first subject to build your institute's reusable academic catalog."}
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
                        {capabilities.canCreateSubject ? (
                          <Button size="sm" onClick={openCreateForm}>
                            <PlusIcon />
                            Add subject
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
                          <TableHead>Subject</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Updated</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {subjects.map((subject) => {
                          const canEdit = capabilities.canEditSubject(subject)
                          const canDeactivate =
                            capabilities.canDeactivateSubject(subject)
                          const canReactivate =
                            capabilities.canReactivateSubject(subject)
                          const canArchive =
                            capabilities.canArchiveSubject(subject)

                          return (
                            <TableRow key={subject.id}>
                              <TableCell className="whitespace-nowrap">
                                <SubjectCodeBadge code={subject.code} />
                              </TableCell>
                              <TableCell className="max-w-md">
                                <div className="space-y-0.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDetailsSubjectId(subject.id)
                                    }
                                    className="rounded-xs text-left font-medium hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                  >
                                    {subject.name}
                                  </button>
                                  {subject.description ? (
                                    <p className="line-clamp-1 text-xs text-muted-foreground">
                                      {subject.description}
                                    </p>
                                  ) : null}
                                </div>
                              </TableCell>
                              <TableCell>
                                <SubjectStatusBadge status={subject.status} />
                              </TableCell>
                              <TableCell className="text-xs text-muted-foreground">
                                {formatSubjectTimestamp(subject.updated_at)}
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="inline-flex items-center justify-end gap-1">
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`View ${subject.name} details`}
                                    onClick={() =>
                                      setDetailsSubjectId(subject.id)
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
                                          aria-label={`Actions for ${subject.name}`}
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
                                            setDetailsSubjectId(subject.id)
                                          }
                                        >
                                          <EyeIcon />
                                          View details
                                        </DropdownMenuItem>
                                        {canEdit ? (
                                          <DropdownMenuItem
                                            onClick={() =>
                                              openEditForm(subject)
                                            }
                                          >
                                            <PencilIcon />
                                            Edit subject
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
                                                    subject,
                                                    "deactivate"
                                                  )
                                                }
                                              >
                                                <PowerIcon />
                                                Deactivate subject
                                              </DropdownMenuItem>
                                            ) : null}
                                            {canReactivate ? (
                                              <DropdownMenuItem
                                                onClick={() =>
                                                  openLifecycleDialog(
                                                    subject,
                                                    "reactivate"
                                                  )
                                                }
                                              >
                                                <RotateCcwIcon />
                                                Reactivate subject
                                              </DropdownMenuItem>
                                            ) : null}
                                            {canArchive ? (
                                              <DropdownMenuItem
                                                variant="destructive"
                                                onClick={() =>
                                                  openLifecycleDialog(
                                                    subject,
                                                    "archive"
                                                  )
                                                }
                                              >
                                                <ArchiveIcon />
                                                Archive subject
                                              </DropdownMenuItem>
                                            ) : null}
                                          </DropdownMenuGroup>
                                        </>
                                      )}

                                      {!canEdit &&
                                      !canDeactivate &&
                                      !canReactivate &&
                                      !canArchive &&
                                      subject.status === "archived" ? (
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
                      {pagination.total === 1 ? "subject" : "subjects"}
                    </p>
                    <div className="flex items-center gap-2">
                      {subjectsQuery.isFetching && !subjectsQuery.isPending ? (
                        <span className="text-xs text-muted-foreground">
                          Updating…
                        </span>
                      ) : null}
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!hasPrevious || subjectsQuery.isFetching}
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
                        disabled={!hasNext || subjectsQuery.isFetching}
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

      <SubjectDetailsSheet
        subjectId={detailsSubjectId}
        open={Boolean(detailsSubjectId)}
        onOpenChange={(open) => {
          if (!open) {
            setDetailsSubjectId(null)
          }
        }}
        capabilities={capabilities}
        onEdit={openEditForm}
        onLifecycleAction={openLifecycleDialog}
      />

      <SubjectFormSheet
        open={formState.open}
        onOpenChange={(open) =>
          setFormState((prev) => ({
            ...prev,
            open,
            subject: open ? prev.subject : null,
          }))
        }
        mode={formState.mode}
        subject={formState.subject}
      />

      <SubjectLifecycleDialog
        open={lifecycleState.open}
        onOpenChange={(open) =>
          setLifecycleState((prev) => ({
            ...prev,
            open,
            subject: open ? prev.subject : null,
            action: open ? prev.action : null,
          }))
        }
        subject={lifecycleState.subject}
        action={lifecycleState.action}
      />
    </>
  )
}
