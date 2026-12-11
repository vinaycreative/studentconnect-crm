"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import {
  ArchiveIcon,
  BookOpenIcon,
  BriefcaseIcon,
  Building2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  EyeIcon,
  GraduationCapIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  PowerIcon,
  RefreshCwIcon,
  SearchIcon,
  ShieldAlertIcon,
  UserCogIcon,
  UserRoundCheckIcon,
  UsersIcon,
  XIcon,
} from "lucide-react"
import { toast } from "sonner"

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
import { useBranchesList } from "@/features/branches/hooks/use-branches"
import {
  useAuthorization,
  useInstitute,
  useInstituteEntitlements,
} from "@/features/institutes"
import { useInstituteStore } from "@/features/institutes/store"
import {
  CrmAccessBadge,
  MemberFormSheet,
  MemberStatusBadge,
  OwnerBadge,
  formatMemberFullName,
  getMemberErrorMessage,
  resolveMemberCapabilities,
  useMemberDetails,
} from "@/features/members"
import type { BranchSummary } from "@/features/members"
import { useRolesList } from "@/features/roles/hooks/use-roles"
import {
  selectInstituteUsageMetric,
  useInstituteUsage,
} from "@/features/subscriptions"

import { getProfessorErrorMessage, isProfessorPermissionError } from "../errors"
import { useProfessorSubjectMappings } from "../hooks/use-professor-expertise"
import { useProfessorsList } from "../hooks/use-professors"
import {
  ACADEMIC_ENABLED_FEATURE_KEY,
  PROFESSOR_FEATURE_KEY,
  resolveProfessorCapabilities,
} from "../permissions"
import {
  PROFESSOR_DEFAULT_PAGE_LIMIT,
  PROFESSOR_MAX_EXPERIENCE_MONTHS,
  PROFESSOR_SEARCH_MAX_LENGTH,
  isValidExperienceMonthsString,
  parseTeachingExperienceMonthsInput,
} from "../schema"
import type {
  AcademicProfessorSummary,
  InstituteProfessorDetail,
  ListProfessorsParams,
  ProfessorEmployeeFilter,
  ProfessorLifecycleAction,
  ProfessorStatusFilter,
} from "../types"
import {
  ProfessorDetailsSheet,
  type ProfessorDetailsTab,
} from "./professor-details-sheet"
import { ProfessorExpertiseMappingsSection } from "./professor-expertise-mappings-section"
import { ProfessorFormSheet } from "./professor-form-sheet"
import { ProfessorLifecycleDialog } from "./professor-lifecycle-dialog"
import {
  LinkedEmployeeBadge,
  ProfessorStatusBadge,
  formatProfessorExperienceDisplay,
} from "./professor-status-badge"

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const

const PROFESSOR_STATUS_OPTIONS: ReadonlyArray<{
  value: ProfessorStatusFilter
  label: string
}> = [
  { value: "non_archived", label: "Active & Inactive" },
  { value: "active", label: "Active only" },
  { value: "inactive", label: "Inactive only" },
  { value: "archived", label: "Archived only" },
  { value: "all", label: "All (incl. archived)" },
]

const EMPLOYEE_LINK_FILTER_OPTIONS: ReadonlyArray<{
  value: ProfessorEmployeeFilter
  label: string
}> = [
  { value: "all", label: "All professors (employee & external)" },
  { value: "employees", label: "With employee profile" },
  { value: "external", label: "External only (no employee)" },
]

function buildProfessorListParams(options: {
  search: string
  statusFilter: ProfessorStatusFilter
  employeeFilter: ProfessorEmployeeFilter
  branchId: string | null
  minExperienceMonthsInput: string
  limit: number
  offset: number
}): ListProfessorsParams {
  const params: ListProfessorsParams = {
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

  if (options.branchId) {
    params.branch_id = options.branchId
  }

  if (options.employeeFilter === "employees") {
    params.is_employee = true
  } else if (options.employeeFilter === "external") {
    params.is_employee = false
  }

  if (
    options.minExperienceMonthsInput.trim().length > 0 &&
    isValidExperienceMonthsString(options.minExperienceMonthsInput)
  ) {
    const parsed = parseTeachingExperienceMonthsInput(
      options.minExperienceMonthsInput,
    )
    if (parsed !== null) {
      params.min_experience_months = parsed
    }
  }

  return params
}

function ProfessorsLoadingSkeleton() {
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
        title="Institute professors"
        description="Loading professors…"
      >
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

export function ProfessorManagementView() {
  const { activeInstitute, instituteId, selectedBranchId } = useInstitute()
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
    snapshot: entitlementSnapshot,
    businessOperationsEnabled,
    getEntitlement,
    isLoading: isEntitlementsLoading,
    isError: isEntitlementsError,
  } = useInstituteEntitlements()
  const usageQuery = useInstituteUsage()

  const [requestedTab, setRequestedTab] = useState<"professors" | "expertise">(
    "professors",
  )
  const [searchInput, setSearchInput] = useState("")
  const [appliedSearch, setAppliedSearch] = useState("")
  const [statusFilter, setStatusFilter] =
    useState<ProfessorStatusFilter>("non_archived")
  const [employeeFilter, setEmployeeFilter] =
    useState<ProfessorEmployeeFilter>("all")
  const [minExperienceInput, setMinExperienceInput] = useState("")
  const [limit, setLimit] = useState<number>(PROFESSOR_DEFAULT_PAGE_LIMIT)
  const [offset, setOffset] = useState<number>(0)

  const [detailsState, setDetailsState] = useState<{
    professorId: string | null
    initialTab: ProfessorDetailsTab
    fallbackSummary: AcademicProfessorSummary | null
  }>({
    professorId: null,
    initialTab: "profile",
    fallbackSummary: null,
  })
  const [formState, setFormState] = useState<{
    open: boolean
    mode: "create" | "edit"
    professor: InstituteProfessorDetail | null
  }>({ open: false, mode: "create", professor: null })
  const [lifecycleState, setLifecycleState] = useState<{
    open: boolean
    professor: InstituteProfessorDetail | null
    action: ProfessorLifecycleAction | null
  }>({ open: false, professor: null, action: null })
  const [editPersonalMemberId, setEditPersonalMemberId] = useState<
    string | null
  >(null)

  const professorEntitlement = getEntitlement(PROFESSOR_FEATURE_KEY)
  const academicEntitlement = getEntitlement(ACADEMIC_ENABLED_FEATURE_KEY)
  const hasResolvedEntitlements =
    !isEntitlementsLoading && !isEntitlementsError
  const usageSource = usageQuery.data ?? entitlementSnapshot
  const professorUsageMetric = selectInstituteUsageMetric(
    usageSource,
    instituteId,
    PROFESSOR_FEATURE_KEY,
  )

  const capabilities = useMemo(
    () =>
      resolveProfessorCapabilities({
        auth: authorization,
        institute: activeInstitute,
        professorEntitlement,
        professorUsageMetric,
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
      professorEntitlement,
      professorUsageMetric,
    ],
  )

  const activeTab =
    requestedTab === "expertise" && capabilities.canReadExpertise
      ? "expertise"
      : !capabilities.canRead && capabilities.canReadExpertise
        ? "expertise"
        : "professors"

  const expertiseSummaryQuery = useProfessorSubjectMappings(
    { limit: 1, offset: 0 },
    { enabled: isAuthReady && capabilities.canReadExpertise },
  )

  const memberCapabilities = useMemo(
    () =>
      resolveMemberCapabilities({
        auth: authorization,
        institute: activeInstitute,
      }),
    [activeInstitute, authorization],
  )

  const minExperienceError =
    minExperienceInput.trim().length > 0 &&
    !isValidExperienceMonthsString(minExperienceInput)
      ? `Enter whole months between 0 and ${PROFESSOR_MAX_EXPERIENCE_MONTHS}.`
      : null

  const listParams = useMemo(
    () =>
      buildProfessorListParams({
        search: appliedSearch,
        statusFilter,
        employeeFilter,
        branchId: selectedBranchId,
        minExperienceMonthsInput: minExperienceInput,
        limit,
        offset,
      }),
    [
      appliedSearch,
      employeeFilter,
      limit,
      minExperienceInput,
      offset,
      selectedBranchId,
      statusFilter,
    ],
  )

  const professorsQuery = useProfessorsList(listParams, {
    enabled: isAuthReady && capabilities.canRead,
  })

  const rolesQuery = useRolesList(
    { status: "active" },
    { enabled: isAuthReady && capabilities.canReadRoles },
  )
  const branchesQuery = useBranchesList(
    { include_archived: false, limit: 100, offset: 0 },
    { enabled: isAuthReady && capabilities.canReadBranches },
  )

  const editMemberDetailQuery = useMemberDetails(editPersonalMemberId, {
    enabled: Boolean(editPersonalMemberId) && capabilities.canManageMembers,
  })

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

  const availableRoles = useMemo(
    () => rolesQuery.data ?? [],
    [rolesQuery.data],
  )

  const professors = useMemo(
    () => professorsQuery.data?.data.professors ?? [],
    [professorsQuery.data?.data.professors],
  )
  const pagination = professorsQuery.data?.pagination ?? {
    total: 0,
    limit,
    offset,
  }

  const existingProfessorMemberIds = useMemo(() => {
    const map = new Map<string, string>()
    for (const prof of professors) {
      map.set(
        prof.member_id,
        `Already linked to professor ${prof.professor_code}`,
      )
    }
    return map
  }, [professors])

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

  const linkedEmployeeCountOnPage = useMemo(
    () => professors.filter((prof) => prof.employee_profile !== null).length,
    [professors],
  )
  const externalProfessorCountOnPage = useMemo(
    () => professors.filter((prof) => prof.employee_profile === null).length,
    [professors],
  )

  const hasActiveFilters =
    Boolean(appliedSearch) ||
    statusFilter !== "non_archived" ||
    employeeFilter !== "all" ||
    Boolean(selectedBranchId) ||
    Boolean(minExperienceInput.trim())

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
    setEmployeeFilter("all")
    useInstituteStore.getState().setSelectedBranchId(null)
    setMinExperienceInput("")
    setOffset(0)
  }

  function openPersonalProfileEditor(professor: InstituteProfessorDetail) {
    if (!capabilities.canEditMemberPersonalInfo(professor)) {
      toast.error(
        "Personal information can only be edited by users with members.manage permission.",
      )
      return
    }
    setDetailsState({
      professorId: null,
      initialTab: "profile",
      fallbackSummary: null,
    })
    setEditPersonalMemberId(professor.member_id)
  }

  const rangeStart = pagination.total === 0 ? 0 : pagination.offset + 1
  const rangeEnd = Math.min(
    pagination.offset + professors.length,
    pagination.total,
  )
  const hasPrevious = pagination.offset > 0
  const hasNext = pagination.offset + pagination.limit < pagination.total

  const selectedStatusLabel =
    PROFESSOR_STATUS_OPTIONS.find((item) => item.value === statusFilter)
      ?.label ?? "Active & Inactive"
  const selectedEmployeeLabel =
    EMPLOYEE_LINK_FILTER_OPTIONS.find((item) => item.value === employeeFilter)
      ?.label ?? "All professors (employee & external)"

  return (
    <>
      <PageHeader
        title="Professors"
        description="Manage professor profiles, qualifications, teaching experience, linked members, and lifecycle status."
        actions={
          isAuthReady && capabilities.canManage ? (
            <Button
              disabled={!capabilities.canCreateProfessor}
              title={capabilities.createBlockedReason ?? undefined}
              onClick={() =>
                setFormState({ open: true, mode: "create", professor: null })
              }
            >
              <PlusIcon data-icon="inline-start" />
              Add professor
            </Button>
          ) : null
        }
      />

      {isAuthLoading || (!isAuthReady && !isAuthError) ? (
        <ProfessorsLoadingSkeleton />
      ) : isAuthError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertTitle>Couldn&apos;t verify professor permissions</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getProfessorErrorMessage(
                authError,
                "Unable to load your authorization for this institute.",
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
      ) : !capabilities.canRead && !capabilities.canReadExpertise ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <ShieldAlertIcon className="size-6" />
            </div>
            <div className="max-w-md space-y-1">
              <h2 className="text-base font-semibold">
                Professor access restricted
              </h2>
              <p className="text-sm text-muted-foreground">
                Your current role in {activeInstitute?.name ?? "this institute"}{" "}
                does not include <code>professors.read</code>,{" "}
                <code>professors.manage</code>, or{" "}
                <code>academic.professor_assignments.read</code> permission.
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
          {activeTab === "professors" && capabilities.canRead ? (
            <>
              {capabilities.mutationsBlockedReason ? (
                <Alert>
                  <CircleAlertIcon />
                  <AlertTitle>
                    {capabilities.canManage
                      ? "Professor changes unavailable"
                      : "Read-only professor access"}
                  </AlertTitle>
                  <AlertDescription>
                    {capabilities.mutationsBlockedReason}
                  </AlertDescription>
                </Alert>
              ) : capabilities.canManage && capabilities.createBlockedReason ? (
                <Alert>
                  <CircleAlertIcon />
                  <AlertTitle>Professor creation restricted</AlertTitle>
                  <AlertDescription>
                    {capabilities.createBlockedReason}
                  </AlertDescription>
                </Alert>
              ) : null}

              <StatGrid
                stats={[
                  {
                    label: "Matching professors",
                    value: professorsQuery.isPending ? "—" : pagination.total,
                    icon: GraduationCapIcon,
                    hint: selectedStatusLabel,
                  },
                  {
                    label: "External professors",
                    value: professorsQuery.isPending
                      ? "—"
                      : externalProfessorCountOnPage,
                    icon: UserRoundCheckIcon,
                    hint: "On current page (no employee profile)",
                  },
                  {
                    label: "Linked employees",
                    value: professorsQuery.isPending
                      ? "—"
                      : linkedEmployeeCountOnPage,
                    icon: BriefcaseIcon,
                    hint: "On current page (with employee profile)",
                  },
                  {
                    label: "Branch filter",
                    value: activeBranchLabel,
                    icon: Building2Icon,
                    hint: selectedBranchId
                      ? "Filtered by selected branch"
                      : capabilities.hasAllBranchScope
                        ? "Full institute visibility"
                        : "Scoped to your branches",
                  },
                ]}
              />
            </>
          ) : activeTab === "expertise" &&
            capabilities.expertiseMutationsBlockedReason ? (
            <Alert>
              <CircleAlertIcon />
              <AlertTitle>
                {capabilities.canManageExpertise
                  ? "Subject expertise changes unavailable"
                  : "Read-only subject expertise access"}
              </AlertTitle>
              <AlertDescription>
                {capabilities.expertiseMutationsBlockedReason}
              </AlertDescription>
            </Alert>
          ) : null}

          <div
            role="tablist"
            aria-label="Professors and subject expertise views"
            className="inline-flex w-fit items-center gap-1 rounded-lg border bg-muted/50 p-1"
          >
            {capabilities.canRead ? (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "professors"}
                onClick={() => setRequestedTab("professors")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  activeTab === "professors"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <UsersIcon className="size-3.5" />
                Professors
                {!professorsQuery.isPending ? (
                  <Badge
                    variant="secondary"
                    className="ml-1 text-[11px] tabular-nums"
                  >
                    {pagination.total}
                  </Badge>
                ) : null}
              </button>
            ) : null}
            {capabilities.canReadExpertise ? (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "expertise"}
                onClick={() => setRequestedTab("expertise")}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  activeTab === "expertise"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <BookOpenIcon className="size-3.5" />
                Subject Expertise
                {!expertiseSummaryQuery.isPending &&
                expertiseSummaryQuery.data ? (
                  <Badge
                    variant="secondary"
                    className="ml-1 text-[11px] tabular-nums"
                  >
                    {expertiseSummaryQuery.data.pagination.total}
                  </Badge>
                ) : null}
              </button>
            ) : null}
          </div>

          {activeTab === "expertise" && capabilities.canReadExpertise ? (
            <ProfessorExpertiseMappingsSection
              isAuthReady={isAuthReady}
              capabilities={capabilities}
              onOpenProfessorExpertise={(professorId, professorSummary) =>
                setDetailsState({
                  professorId,
                  initialTab: "expertise",
                  fallbackSummary: professorSummary,
                })
              }
            />
          ) : (
            <SectionCard
            title="Institute professors"
            description="Professor status is independent of employee status, member status, and CRM login access."
            action={
              <Button
                variant="outline"
                size="sm"
                disabled={professorsQuery.isFetching}
                onClick={() => void professorsQuery.refetch()}
              >
                <RefreshCwIcon
                  className={
                    professorsQuery.isFetching ? "animate-spin" : undefined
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
                    maxLength={PROFESSOR_SEARCH_MAX_LENGTH}
                    placeholder="Search name, code, qualifications…"
                    className="pl-8 pr-8"
                    aria-label="Search professors"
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
                      setStatusFilter(value as ProfessorStatusFilter)
                      setOffset(0)
                    }
                  }}
                >
                  <SelectTrigger
                    aria-label="Filter professors by status"
                    className="w-48"
                  >
                    <SelectValue>{selectedStatusLabel}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {PROFESSOR_STATUS_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={employeeFilter}
                  onValueChange={(value) => {
                    if (value) {
                      setEmployeeFilter(value as ProfessorEmployeeFilter)
                      setOffset(0)
                    }
                  }}
                >
                  <SelectTrigger
                    aria-label="Filter by employee linkage"
                    className="w-60"
                  >
                    <SelectValue>{selectedEmployeeLabel}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {EMPLOYEE_LINK_FILTER_OPTIONS.map((option) => (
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
                    aria-label="Filter professors by branch"
                    className="w-48"
                  >
                    <SelectValue>
                      {selectedBranchId
                        ? (availableBranches.find(
                            (b) => b.id === selectedBranchId,
                          )?.name ?? "Selected branch")
                        : "All visible branches"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All visible branches</SelectItem>
                    {availableBranches.map((branch) => (
                      <SelectItem key={branch.id} value={branch.id}>
                        {branch.name} ({branch.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Input
                  type="number"
                  min={0}
                  max={PROFESSOR_MAX_EXPERIENCE_MONTHS}
                  step={1}
                  value={minExperienceInput}
                  onChange={(event) => {
                    setMinExperienceInput(event.target.value)
                    setOffset(0)
                  }}
                  placeholder="Min exp (months)"
                  aria-label="Minimum teaching experience in months"
                  title="Minimum teaching experience in months (0–1200)"
                  className="w-40"
                />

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
                    aria-label="Professors per page"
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
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={resetAllFilters}
                  >
                    Reset filters
                  </Button>
                ) : null}
              </div>

              {minExperienceError ? (
                <Alert
                  variant="destructive"
                  className="border-destructive/30 bg-destructive/5"
                >
                  <CircleAlertIcon />
                  <AlertDescription>{minExperienceError}</AlertDescription>
                </Alert>
              ) : null}

              {editPersonalMemberId && editMemberDetailQuery.isError ? (
                <Alert
                  variant="destructive"
                  className="border-destructive/30 bg-destructive/5"
                >
                  <CircleAlertIcon />
                  <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {getMemberErrorMessage(
                        editMemberDetailQuery.error,
                        "Couldn't load linked member details for editing.",
                      )}
                    </span>
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => setEditPersonalMemberId(null)}
                    >
                      Dismiss
                    </Button>
                  </AlertDescription>
                </Alert>
              ) : null}

              {professorsQuery.isPending ? (
                <div className="space-y-2.5 overflow-hidden rounded-lg border p-3">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <Skeleton key={index} className="h-10 w-full" />
                  ))}
                </div>
              ) : professorsQuery.isError ? (
                <Alert
                  variant="destructive"
                  className="border-destructive/30 bg-destructive/5"
                >
                  <CircleAlertIcon />
                  <AlertTitle>
                    {isProfessorPermissionError(professorsQuery.error)
                      ? "Access denied"
                      : "Couldn't load professors"}
                  </AlertTitle>
                  <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                    <span>
                      {getProfessorErrorMessage(
                        professorsQuery.error,
                        "Unable to fetch professors for this institute.",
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
                        onClick={() => void professorsQuery.refetch()}
                      >
                        <RefreshCwIcon />
                        Try again
                      </Button>
                    </div>
                  </AlertDescription>
                </Alert>
              ) : professors.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-4 py-12 text-center">
                  <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <GraduationCapIcon className="size-5" />
                  </div>
                  {pagination.total > 0 && offset > 0 ? (
                    <>
                      <div className="space-y-1">
                        <p className="text-sm font-medium">
                          No professors on this page
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {pagination.total} matching{" "}
                          {pagination.total === 1
                            ? "professor exists"
                            : "professors exist"}{" "}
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
                          No professors found
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {hasActiveFilters
                            ? "Try clearing or adjusting your search and filter criteria."
                            : "Create your first professor profile from an existing or new member."}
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
                        {capabilities.canCreateProfessor ? (
                          <Button
                            size="sm"
                            onClick={() =>
                              setFormState({
                                open: true,
                                mode: "create",
                                professor: null,
                              })
                            }
                          >
                            <PlusIcon />
                            Add professor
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
                          <TableHead>Professor</TableHead>
                          <TableHead>Qualifications &amp; Experience</TableHead>
                          <TableHead>Professor Status</TableHead>
                          <TableHead>Member &amp; CRM</TableHead>
                          <TableHead>Employee Profile</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {professors.map((professor) => {
                          const canEditProf =
                            capabilities.canEditProfessor(professor)
                          const canEditPersonal =
                            capabilities.canEditMemberPersonalInfo(professor)
                          const canDeactivate =
                            capabilities.canDeactivateProfessor(professor)
                          const canReactivate =
                            capabilities.canReactivateProfessor(professor)
                          const canArchive =
                            capabilities.canArchiveProfessor(professor)

                          return (
                            <TableRow key={professor.id}>
                              <TableCell className="font-mono text-xs font-medium">
                                {professor.professor_code}
                              </TableCell>
                              <TableCell>
                                <div className="space-y-0.5">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDetailsState({
                                          professorId: professor.id,
                                          initialTab: "profile",
                                          fallbackSummary: null,
                                        })
                                      }
                                      className="rounded-xs text-left font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                    >
                                      {formatMemberFullName(professor.member)}
                                    </button>
                                    {professor.member.is_owner ? (
                                      <OwnerBadge />
                                    ) : null}
                                  </div>
                                  <p className="max-w-52 truncate text-xs text-muted-foreground">
                                    {professor.member.email ??
                                      professor.member.phone ??
                                      "No contact info"}
                                  </p>
                                </div>
                              </TableCell>
                              <TableCell>
                                <div className="space-y-0.5">
                                  <p className="max-w-56 truncate text-sm font-medium text-foreground">
                                    {professor.qualifications ?? "—"}
                                  </p>
                                  <p className="text-xs text-muted-foreground tabular-nums">
                                    {professor.teaching_experience_months !==
                                    null
                                      ? formatProfessorExperienceDisplay(
                                          professor.teaching_experience_months,
                                        )
                                      : "Experience not specified"}
                                  </p>
                                </div>
                              </TableCell>
                              <TableCell>
                                <ProfessorStatusBadge
                                  status={professor.status}
                                />
                              </TableCell>
                              <TableCell>
                                <div className="flex flex-wrap items-center gap-1">
                                  <MemberStatusBadge
                                    status={professor.member.status}
                                  />
                                  <CrmAccessBadge
                                    hasCrmAccess={
                                      professor.member.has_crm_access
                                    }
                                    authId={professor.member.auth_id}
                                  />
                                </div>
                              </TableCell>
                              <TableCell>
                                <div className="space-y-1">
                                  <LinkedEmployeeBadge
                                    employee={professor.employee_profile}
                                  />
                                  {professor.employee_profile ? (
                                    <p className="max-w-44 truncate text-[11px] text-muted-foreground">
                                      {professor.employee_profile.designation}
                                    </p>
                                  ) : null}
                                </div>
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="inline-flex items-center justify-end gap-1">
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`View ${formatMemberFullName(professor.member)} details`}
                                    onClick={() =>
                                      setDetailsState({
                                        professorId: professor.id,
                                        initialTab: "profile",
                                        fallbackSummary: null,
                                      })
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
                                          aria-label={`Actions for ${professor.professor_code}`}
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
                                            setDetailsState({
                                              professorId: professor.id,
                                              initialTab: "profile",
                                              fallbackSummary: null,
                                            })
                                          }
                                        >
                                          <EyeIcon />
                                          View details
                                        </DropdownMenuItem>
                                        {capabilities.canReadExpertise ? (
                                          <DropdownMenuItem
                                            onClick={() =>
                                              setDetailsState({
                                                professorId: professor.id,
                                                initialTab: "expertise",
                                                fallbackSummary: null,
                                              })
                                            }
                                          >
                                            <BookOpenIcon />
                                            Subject expertise
                                          </DropdownMenuItem>
                                        ) : null}
                                        {canEditProf ? (
                                          <DropdownMenuItem
                                            onClick={() =>
                                              setFormState({
                                                open: true,
                                                mode: "edit",
                                                professor,
                                              })
                                            }
                                          >
                                            <PencilIcon />
                                            Edit profile
                                          </DropdownMenuItem>
                                        ) : null}
                                        {canEditPersonal ? (
                                          <DropdownMenuItem
                                            onClick={() =>
                                              openPersonalProfileEditor(
                                                professor,
                                              )
                                            }
                                          >
                                            <UserCogIcon />
                                            Edit personal info
                                          </DropdownMenuItem>
                                        ) : null}
                                      </DropdownMenuGroup>

                                      {(canReactivate ||
                                        canDeactivate ||
                                        canArchive) && (
                                        <>
                                          <DropdownMenuSeparator />
                                          <DropdownMenuGroup>
                                            {canReactivate ? (
                                              <DropdownMenuItem
                                                onClick={() =>
                                                  setLifecycleState({
                                                    open: true,
                                                    professor,
                                                    action: "reactivate",
                                                  })
                                                }
                                              >
                                                <PowerIcon />
                                                Reactivate
                                              </DropdownMenuItem>
                                            ) : null}
                                            {canDeactivate ? (
                                              <DropdownMenuItem
                                                onClick={() =>
                                                  setLifecycleState({
                                                    open: true,
                                                    professor,
                                                    action: "deactivate",
                                                  })
                                                }
                                              >
                                                <PowerIcon />
                                                Deactivate
                                              </DropdownMenuItem>
                                            ) : null}
                                            {canArchive ? (
                                              <DropdownMenuItem
                                                variant="destructive"
                                                onClick={() =>
                                                  setLifecycleState({
                                                    open: true,
                                                    professor,
                                                    action: "archive",
                                                  })
                                                }
                                              >
                                                <ArchiveIcon />
                                                Archive
                                              </DropdownMenuItem>
                                            ) : null}
                                          </DropdownMenuGroup>
                                        </>
                                      )}

                                      {!canEditProf &&
                                      !canDeactivate &&
                                      !canReactivate &&
                                      !canArchive &&
                                      professor.status === "archived" ? (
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
                      {pagination.total === 1 ? "professor" : "professors"}
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!hasPrevious || professorsQuery.isFetching}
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
                        disabled={!hasNext || professorsQuery.isFetching}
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
          )}
        </>
      )}

      <ProfessorDetailsSheet
        professorId={detailsState.professorId}
        open={Boolean(detailsState.professorId)}
        initialTab={detailsState.initialTab}
        fallbackProfessorSummary={detailsState.fallbackSummary}
        onOpenChange={(open) => {
          if (!open) {
            setDetailsState({
              professorId: null,
              initialTab: "profile",
              fallbackSummary: null,
            })
          }
        }}
        availableBranches={availableBranches}
        capabilities={capabilities}
        onEditProfessor={(professor) =>
          setFormState({ open: true, mode: "edit", professor })
        }
        onEditPersonalInfo={openPersonalProfileEditor}
        onLifecycleAction={(professor, action) =>
          setLifecycleState({ open: true, professor, action })
        }
      />

      <ProfessorFormSheet
        open={formState.open}
        onOpenChange={(open) => {
          if (!open) {
            setFormState({ open: false, mode: "create", professor: null })
          }
        }}
        mode={formState.mode}
        professor={formState.professor}
        availableRoles={availableRoles}
        availableBranches={availableBranches}
        selectedBranchId={selectedBranchId}
        existingProfessorMemberIds={existingProfessorMemberIds}
        capabilities={capabilities}
        onEditPersonalInfo={openPersonalProfileEditor}
      />

      <ProfessorLifecycleDialog
        open={lifecycleState.open}
        onOpenChange={(open) => {
          if (!open) {
            setLifecycleState({ open: false, professor: null, action: null })
          }
        }}
        professor={lifecycleState.professor}
        action={lifecycleState.action}
      />

      <MemberFormSheet
        open={Boolean(editPersonalMemberId && editMemberDetailQuery.data)}
        onOpenChange={(open) => {
          if (!open) {
            setEditPersonalMemberId(null)
          }
        }}
        mode="edit"
        member={editMemberDetailQuery.data ?? null}
        availableRoles={availableRoles}
        availableBranches={availableBranches}
        capabilities={memberCapabilities}
      />
    </>
  )
}
