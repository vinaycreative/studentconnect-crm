"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import {
  ArchiveIcon,
  BriefcaseIcon,
  Building2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  EyeIcon,
  GraduationCapIcon,
  LayersIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  PowerIcon,
  RefreshCwIcon,
  SearchIcon,
  ShieldAlertIcon,
  UserCogIcon,
  XIcon,
  XOctagonIcon,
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

import { getEmployeeErrorMessage, isEmployeePermissionError } from "../errors"
import { useEmployeesList } from "../hooks/use-employees"
import {
  EMPLOYEE_FEATURE_KEY,
  resolveEmployeeCapabilities,
} from "../permissions"
import {
  EMPLOYEE_DEFAULT_PAGE_LIMIT,
  EMPLOYEE_SEARCH_MAX_LENGTH,
  isValidCalendarDate,
} from "../schema"
import type {
  EmployeeLifecycleAction,
  EmployeeProfessorFilter,
  EmployeeStatusFilter,
  EmployeeTypeFilter,
  InstituteEmployeeDetail,
  ListEmployeesParams,
} from "../types"
import { EmployeeDetailsSheet } from "./employee-details-sheet"
import { EmployeeFormSheet } from "./employee-form-sheet"
import { EmployeeLifecycleDialog } from "./employee-lifecycle-dialog"
import {
  EmployeeStatusBadge,
  EmploymentTypeBadge,
  ProfessorProfileBadge,
  formatEmployeeDate,
} from "./employee-status-badge"

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const

const EMPLOYEE_STATUS_OPTIONS: ReadonlyArray<{
  value: EmployeeStatusFilter
  label: string
}> = [
  { value: "non_archived", label: "Active, Inactive & Terminated" },
  { value: "active", label: "Active only" },
  { value: "inactive", label: "Inactive only" },
  { value: "terminated", label: "Terminated only" },
  { value: "archived", label: "Archived only" },
  { value: "all", label: "All (incl. archived)" },
]

const EMPLOYMENT_TYPE_FILTER_OPTIONS: ReadonlyArray<{
  value: EmployeeTypeFilter
  label: string
}> = [
  { value: "all", label: "All employment types" },
  { value: "full_time", label: "Full-time" },
  { value: "part_time", label: "Part-time" },
  { value: "contract", label: "Contract" },
  { value: "temporary", label: "Temporary" },
]

const PROFESSOR_FILTER_OPTIONS: ReadonlyArray<{
  value: EmployeeProfessorFilter
  label: string
}> = [
  { value: "all", label: "All roles (professor & staff)" },
  { value: "professors", label: "With professor profile" },
  { value: "non_professors", label: "Non-professor staff only" },
]

function buildEmployeeListParams(options: {
  search: string
  statusFilter: EmployeeStatusFilter
  employmentTypeFilter: EmployeeTypeFilter
  branchId: string | null
  professorFilter: EmployeeProfessorFilter
  joiningDateFrom: string
  joiningDateTo: string
  limit: number
  offset: number
}): ListEmployeesParams {
  const params: ListEmployeesParams = {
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
  } else if (options.statusFilter === "terminated") {
    params.status = "terminated"
  } else if (options.statusFilter === "archived") {
    params.status = "archived"
  } else if (options.statusFilter === "all") {
    params.include_archived = true
  } else {
    params.include_archived = false
  }

  if (options.employmentTypeFilter !== "all") {
    params.employment_type = options.employmentTypeFilter
  }

  if (options.branchId) {
    params.branch_id = options.branchId
  }

  if (options.professorFilter === "professors") {
    params.is_professor = true
  } else if (options.professorFilter === "non_professors") {
    params.is_professor = false
  }

  if (
    options.joiningDateFrom &&
    isValidCalendarDate(options.joiningDateFrom) &&
    (!options.joiningDateTo ||
      !isValidCalendarDate(options.joiningDateTo) ||
      options.joiningDateTo >= options.joiningDateFrom)
  ) {
    params.joining_date_from = options.joiningDateFrom
  }

  if (
    options.joiningDateTo &&
    isValidCalendarDate(options.joiningDateTo) &&
    (!options.joiningDateFrom ||
      !isValidCalendarDate(options.joiningDateFrom) ||
      options.joiningDateTo >= options.joiningDateFrom)
  ) {
    params.joining_date_to = options.joiningDateTo
  }

  return params
}

function EmployeesLoadingSkeleton() {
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
        title="Institute employees"
        description="Loading employees…"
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

export function EmployeeManagementView() {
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
    hasResolved: hasResolvedEntitlements,
    getEntitlement,
  } = useInstituteEntitlements()
  const usageQuery = useInstituteUsage()

  const [searchInput, setSearchInput] = useState("")
  const [appliedSearch, setAppliedSearch] = useState("")
  const [statusFilter, setStatusFilter] =
    useState<EmployeeStatusFilter>("non_archived")
  const [employmentTypeFilter, setEmploymentTypeFilter] =
    useState<EmployeeTypeFilter>("all")
  const [professorFilter, setProfessorFilter] =
    useState<EmployeeProfessorFilter>("all")
  const [joiningDateFrom, setJoiningDateFrom] = useState("")
  const [joiningDateTo, setJoiningDateTo] = useState("")
  const [limit, setLimit] = useState<number>(EMPLOYEE_DEFAULT_PAGE_LIMIT)
  const [offset, setOffset] = useState<number>(0)

  const [detailsEmployeeId, setDetailsEmployeeId] = useState<string | null>(
    null,
  )
  const [formState, setFormState] = useState<{
    open: boolean
    mode: "create" | "edit"
    employee: InstituteEmployeeDetail | null
  }>({ open: false, mode: "create", employee: null })
  const [lifecycleState, setLifecycleState] = useState<{
    open: boolean
    employee: InstituteEmployeeDetail | null
    action: EmployeeLifecycleAction | null
  }>({ open: false, employee: null, action: null })
  const [editPersonalMemberId, setEditPersonalMemberId] = useState<
    string | null
  >(null)

  const employeeEntitlement = getEntitlement(EMPLOYEE_FEATURE_KEY)
  const usageSource = usageQuery.data ?? entitlementSnapshot
  const employeeUsageMetric = selectInstituteUsageMetric(
    usageSource,
    instituteId,
    EMPLOYEE_FEATURE_KEY,
  )

  const capabilities = useMemo(
    () =>
      resolveEmployeeCapabilities({
        auth: authorization,
        institute: activeInstitute,
        employeeEntitlement,
        employeeUsageMetric,
        businessOperationsEnabled,
        hasResolvedEntitlements,
      }),
    [
      activeInstitute,
      authorization,
      businessOperationsEnabled,
      employeeEntitlement,
      employeeUsageMetric,
      hasResolvedEntitlements,
    ],
  )

  const memberCapabilities = useMemo(
    () =>
      resolveMemberCapabilities({
        auth: authorization,
        institute: activeInstitute,
      }),
    [activeInstitute, authorization],
  )

  const dateRangeError =
    joiningDateFrom &&
    joiningDateTo &&
    isValidCalendarDate(joiningDateFrom) &&
    isValidCalendarDate(joiningDateTo) &&
    joiningDateTo < joiningDateFrom
      ? "Joining 'to' date cannot be earlier than 'from' date."
      : null

  const listParams = useMemo(
    () =>
      buildEmployeeListParams({
        search: appliedSearch,
        statusFilter,
        employmentTypeFilter,
        branchId: selectedBranchId,
        professorFilter,
        joiningDateFrom,
        joiningDateTo,
        limit,
        offset,
      }),
    [
      appliedSearch,
      employmentTypeFilter,
      joiningDateFrom,
      joiningDateTo,
      limit,
      offset,
      professorFilter,
      selectedBranchId,
      statusFilter,
    ],
  )

  const employeesQuery = useEmployeesList(listParams, {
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

  const employees = useMemo(
    () => employeesQuery.data?.data.employees ?? [],
    [employeesQuery.data?.data.employees],
  )
  const pagination = employeesQuery.data?.pagination ?? {
    total: 0,
    limit,
    offset,
  }

  const existingEmployeeMemberIds = useMemo(() => {
    const map = new Map<string, string>()
    for (const emp of employees) {
      map.set(
        emp.member_id,
        `Already linked to employee ${emp.employee_code}`,
      )
    }
    return map
  }, [employees])

  const quotaDisplay = useMemo(() => {
    if (!employeeUsageMetric) {
      return {
        value: employeeEntitlement?.unlimited
          ? "Unlimited"
          : employeeEntitlement?.limit_value != null
            ? `Up to ${employeeEntitlement.limit_value}`
            : "Usage unavailable",
        hint: "Per-institute employee allowance",
      }
    }
    if (!employeeUsageMetric.is_enabled) {
      return {
        value: "Disabled",
        hint: "Disabled on current subscription plan",
      }
    }
    if (employeeUsageMetric.unlimited) {
      return {
        value:
          employeeUsageMetric.tracked && employeeUsageMetric.used !== null
            ? `${employeeUsageMetric.used} / ∞`
            : "Unlimited",
        hint: "Unlimited employees on current plan",
      }
    }
    if (
      employeeUsageMetric.tracked &&
      employeeUsageMetric.used !== null &&
      employeeUsageMetric.limit_value !== null
    ) {
      return {
        value: `${employeeUsageMetric.used} / ${employeeUsageMetric.limit_value}`,
        hint:
          employeeUsageMetric.remaining !== null
            ? `${employeeUsageMetric.remaining} remaining`
            : "Per-institute employee allowance",
      }
    }
    return {
      value:
        employeeUsageMetric.limit_value !== null
          ? `Up to ${employeeUsageMetric.limit_value}`
          : "Usage unavailable",
      hint: "Usage count unavailable",
    }
  }, [employeeEntitlement, employeeUsageMetric])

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

  const linkedProfessorCountOnPage = useMemo(
    () => employees.filter((emp) => emp.professor_profile !== null).length,
    [employees],
  )

  const hasActiveFilters =
    Boolean(appliedSearch) ||
    statusFilter !== "non_archived" ||
    employmentTypeFilter !== "all" ||
    Boolean(selectedBranchId) ||
    professorFilter !== "all" ||
    Boolean(joiningDateFrom) ||
    Boolean(joiningDateTo)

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
    setEmploymentTypeFilter("all")
    useInstituteStore.getState().setSelectedBranchId(null)
    setProfessorFilter("all")
    setJoiningDateFrom("")
    setJoiningDateTo("")
    setOffset(0)
  }

  function openPersonalProfileEditor(employee: InstituteEmployeeDetail) {
    if (!capabilities.canEditMemberPersonalInfo(employee)) {
      toast.error(
        "Personal information can only be edited by users with members.manage permission.",
      )
      return
    }
    setDetailsEmployeeId(null)
    setEditPersonalMemberId(employee.member_id)
  }

  const rangeStart = pagination.total === 0 ? 0 : pagination.offset + 1
  const rangeEnd = Math.min(
    pagination.offset + employees.length,
    pagination.total,
  )
  const hasPrevious = pagination.offset > 0
  const hasNext = pagination.offset + pagination.limit < pagination.total

  const selectedStatusLabel =
    EMPLOYEE_STATUS_OPTIONS.find((item) => item.value === statusFilter)?.label ??
    "Active, Inactive & Terminated"
  const selectedTypeLabel =
    EMPLOYMENT_TYPE_FILTER_OPTIONS.find(
      (item) => item.value === employmentTypeFilter,
    )?.label ?? "All employment types"
  const selectedProfessorLabel =
    PROFESSOR_FILTER_OPTIONS.find((item) => item.value === professorFilter)
      ?.label ?? "All roles (professor & staff)"

  return (
    <>
      <PageHeader
        title="Staff Management"
        description="Manage employee profiles, employment terms, linked members, and lifecycle status."
        actions={
          isAuthReady && capabilities.canManage ? (
            <Button
              disabled={!capabilities.canCreateEmployee}
              title={capabilities.createBlockedReason ?? undefined}
              onClick={() =>
                setFormState({ open: true, mode: "create", employee: null })
              }
            >
              <PlusIcon data-icon="inline-start" />
              Add employee
            </Button>
          ) : null
        }
      />

      {isAuthLoading || (!isAuthReady && !isAuthError) ? (
        <EmployeesLoadingSkeleton />
      ) : isAuthError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertTitle>Couldn&apos;t verify employee permissions</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getEmployeeErrorMessage(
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
      ) : !capabilities.canRead ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <ShieldAlertIcon className="size-6" />
            </div>
            <div className="max-w-md space-y-1">
              <h2 className="text-base font-semibold">
                Employee access restricted
              </h2>
              <p className="text-sm text-muted-foreground">
                Your current role in {activeInstitute?.name ?? "this institute"}{" "}
                does not include <code>employees.read</code> or{" "}
                <code>employees.manage</code> permission.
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
                  ? "Employee changes unavailable"
                  : "Read-only employee access"}
              </AlertTitle>
              <AlertDescription>
                {capabilities.mutationsBlockedReason}
              </AlertDescription>
            </Alert>
          ) : capabilities.canManage && capabilities.createBlockedReason ? (
            <Alert>
              <CircleAlertIcon />
              <AlertTitle>Employee creation restricted</AlertTitle>
              <AlertDescription>
                {capabilities.createBlockedReason}
              </AlertDescription>
            </Alert>
          ) : null}

          <StatGrid
            stats={[
              {
                label: "Matching employees",
                value: employeesQuery.isPending ? "—" : pagination.total,
                icon: BriefcaseIcon,
                hint: selectedStatusLabel,
              },
              {
                label: "Employee quota",
                value: quotaDisplay.value,
                icon: LayersIcon,
                hint: quotaDisplay.hint,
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
              {
                label: "Linked professors",
                value: employeesQuery.isPending
                  ? "—"
                  : linkedProfessorCountOnPage,
                icon: GraduationCapIcon,
                hint: "On current page (optional profile)",
              },
            ]}
          />

          <SectionCard
            title="Institute employees"
            description="Employee status is tracked separately from member status and CRM login access."
            action={
              <Button
                variant="outline"
                size="sm"
                disabled={employeesQuery.isFetching}
                onClick={() => void employeesQuery.refetch()}
              >
                <RefreshCwIcon
                  className={
                    employeesQuery.isFetching ? "animate-spin" : undefined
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
                    maxLength={EMPLOYEE_SEARCH_MAX_LENGTH}
                    placeholder="Search name, code, designation…"
                    className="pl-8 pr-8"
                    aria-label="Search employees"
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
                      setStatusFilter(value as EmployeeStatusFilter)
                      setOffset(0)
                    }
                  }}
                >
                  <SelectTrigger
                    aria-label="Filter employees by status"
                    className="w-56"
                  >
                    <SelectValue>{selectedStatusLabel}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {EMPLOYEE_STATUS_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  value={employmentTypeFilter}
                  onValueChange={(value) => {
                    if (value) {
                      setEmploymentTypeFilter(value as EmployeeTypeFilter)
                      setOffset(0)
                    }
                  }}
                >
                  <SelectTrigger
                    aria-label="Filter by employment type"
                    className="w-44"
                  >
                    <SelectValue>{selectedTypeLabel}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {EMPLOYMENT_TYPE_FILTER_OPTIONS.map((option) => (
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
                    aria-label="Filter employees by branch"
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

                <Select
                  value={professorFilter}
                  onValueChange={(value) => {
                    if (value) {
                      setProfessorFilter(value as EmployeeProfessorFilter)
                      setOffset(0)
                    }
                  }}
                >
                  <SelectTrigger
                    aria-label="Filter by professor link"
                    className="w-52"
                  >
                    <SelectValue>{selectedProfessorLabel}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {PROFESSOR_FILTER_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <div className="flex items-center gap-1.5">
                  <Input
                    type="date"
                    value={joiningDateFrom}
                    onChange={(event) => {
                      setJoiningDateFrom(event.target.value)
                      setOffset(0)
                    }}
                    aria-label="Joining date from"
                    title="Joining date from"
                    className="w-36"
                  />
                  <span className="text-xs text-muted-foreground">to</span>
                  <Input
                    type="date"
                    value={joiningDateTo}
                    onChange={(event) => {
                      setJoiningDateTo(event.target.value)
                      setOffset(0)
                    }}
                    aria-label="Joining date to"
                    title="Joining date to"
                    className="w-36"
                  />
                </div>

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
                    aria-label="Employees per page"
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

              {dateRangeError ? (
                <Alert
                  variant="destructive"
                  className="border-destructive/30 bg-destructive/5"
                >
                  <CircleAlertIcon />
                  <AlertDescription>{dateRangeError}</AlertDescription>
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

              {employeesQuery.isPending ? (
                <div className="space-y-2.5 overflow-hidden rounded-lg border p-3">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <Skeleton key={index} className="h-10 w-full" />
                  ))}
                </div>
              ) : employeesQuery.isError ? (
                <Alert
                  variant="destructive"
                  className="border-destructive/30 bg-destructive/5"
                >
                  <CircleAlertIcon />
                  <AlertTitle>
                    {isEmployeePermissionError(employeesQuery.error)
                      ? "Access denied"
                      : "Couldn't load employees"}
                  </AlertTitle>
                  <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                    <span>
                      {getEmployeeErrorMessage(
                        employeesQuery.error,
                        "Unable to fetch employees for this institute.",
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
                        onClick={() => void employeesQuery.refetch()}
                      >
                        <RefreshCwIcon />
                        Try again
                      </Button>
                    </div>
                  </AlertDescription>
                </Alert>
              ) : employees.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-4 py-12 text-center">
                  <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <BriefcaseIcon className="size-5" />
                  </div>
                  {pagination.total > 0 && offset > 0 ? (
                    <>
                      <div className="space-y-1">
                        <p className="text-sm font-medium">
                          No employees on this page
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {pagination.total} matching{" "}
                          {pagination.total === 1
                            ? "employee exists"
                            : "employees exist"}{" "}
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
                        <p className="text-sm font-medium">No employees found</p>
                        <p className="text-xs text-muted-foreground">
                          {hasActiveFilters
                            ? "Try clearing or adjusting your search and filter criteria."
                            : "Create your first employee profile from an existing or new member."}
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
                        {capabilities.canCreateEmployee ? (
                          <Button
                            size="sm"
                            onClick={() =>
                              setFormState({
                                open: true,
                                mode: "create",
                                employee: null,
                              })
                            }
                          >
                            <PlusIcon />
                            Add employee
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
                          <TableHead>Employee</TableHead>
                          <TableHead>Designation &amp; Type</TableHead>
                          <TableHead>Employee Status</TableHead>
                          <TableHead>Member &amp; CRM</TableHead>
                          <TableHead>Professor</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {employees.map((employee) => {
                          const canEditEmp =
                            capabilities.canEditEmployee(employee)
                          const canEditPersonal =
                            capabilities.canEditMemberPersonalInfo(employee)
                          const canDeactivate =
                            capabilities.canDeactivateEmployee(employee)
                          const canReactivate =
                            capabilities.canReactivateEmployee(employee)
                          const canTerminate =
                            capabilities.canTerminateEmployee(employee)
                          const canArchive =
                            capabilities.canArchiveEmployee(employee)

                          return (
                            <TableRow key={employee.id}>
                              <TableCell className="font-mono text-xs font-medium">
                                {employee.employee_code}
                              </TableCell>
                              <TableCell>
                                <div className="space-y-0.5">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDetailsEmployeeId(employee.id)
                                      }
                                      className="rounded-xs text-left font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                    >
                                      {formatMemberFullName(employee.member)}
                                    </button>
                                    {employee.member.is_owner ? (
                                      <OwnerBadge />
                                    ) : null}
                                  </div>
                                  <p className="max-w-52 truncate text-xs text-muted-foreground">
                                    {employee.member.email ??
                                      employee.member.phone ??
                                      "No contact info"}
                                  </p>
                                </div>
                              </TableCell>
                              <TableCell>
                                <div className="space-y-1">
                                  <p className="text-sm font-medium text-foreground">
                                    {employee.designation}
                                  </p>
                                  <EmploymentTypeBadge
                                    type={employee.employment_type}
                                  />
                                </div>
                              </TableCell>
                              <TableCell>
                                <div className="space-y-1">
                                  <EmployeeStatusBadge
                                    status={employee.status}
                                  />
                                  <p className="text-[11px] text-muted-foreground tabular-nums">
                                    {employee.joining_date
                                      ? `Joined ${formatEmployeeDate(employee.joining_date)}`
                                      : "No joining date"}
                                    {employee.leaving_date
                                      ? ` · Left ${formatEmployeeDate(employee.leaving_date)}`
                                      : ""}
                                  </p>
                                </div>
                              </TableCell>
                              <TableCell>
                                <div className="flex flex-wrap items-center gap-1">
                                  <MemberStatusBadge
                                    status={employee.member.status}
                                  />
                                  <CrmAccessBadge
                                    hasCrmAccess={
                                      employee.member.has_crm_access
                                    }
                                    authId={employee.member.auth_id}
                                  />
                                </div>
                              </TableCell>
                              <TableCell>
                                <ProfessorProfileBadge
                                  professor={employee.professor_profile}
                                />
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="inline-flex items-center justify-end gap-1">
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`View ${formatMemberFullName(employee.member)} details`}
                                    onClick={() =>
                                      setDetailsEmployeeId(employee.id)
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
                                          aria-label={`Actions for ${employee.employee_code}`}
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
                                            setDetailsEmployeeId(employee.id)
                                          }
                                        >
                                          <EyeIcon />
                                          View details
                                        </DropdownMenuItem>
                                        {canEditEmp ? (
                                          <DropdownMenuItem
                                            onClick={() =>
                                              setFormState({
                                                open: true,
                                                mode: "edit",
                                                employee,
                                              })
                                            }
                                          >
                                            <PencilIcon />
                                            Edit employment
                                          </DropdownMenuItem>
                                        ) : null}
                                        {canEditPersonal ? (
                                          <DropdownMenuItem
                                            onClick={() =>
                                              openPersonalProfileEditor(
                                                employee,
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
                                        canTerminate ||
                                        canArchive) && (
                                        <>
                                          <DropdownMenuSeparator />
                                          <DropdownMenuGroup>
                                            {canReactivate ? (
                                              <DropdownMenuItem
                                                onClick={() =>
                                                  setLifecycleState({
                                                    open: true,
                                                    employee,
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
                                                    employee,
                                                    action: "deactivate",
                                                  })
                                                }
                                              >
                                                <PowerIcon />
                                                Deactivate
                                              </DropdownMenuItem>
                                            ) : null}
                                            {canTerminate ? (
                                              <DropdownMenuItem
                                                variant="destructive"
                                                onClick={() =>
                                                  setLifecycleState({
                                                    open: true,
                                                    employee,
                                                    action: "terminate",
                                                  })
                                                }
                                              >
                                                <XOctagonIcon />
                                                Terminate
                                              </DropdownMenuItem>
                                            ) : null}
                                            {canArchive ? (
                                              <DropdownMenuItem
                                                variant="destructive"
                                                onClick={() =>
                                                  setLifecycleState({
                                                    open: true,
                                                    employee,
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

                                      {!canEditEmp &&
                                      !canDeactivate &&
                                      !canReactivate &&
                                      !canTerminate &&
                                      !canArchive &&
                                      (employee.status === "archived" ||
                                        employee.status === "terminated") ? (
                                        <>
                                          <DropdownMenuSeparator />
                                          <DropdownMenuItem disabled>
                                            <Badge variant="outline">
                                              {employee.status === "archived"
                                                ? "Archived (read-only)"
                                                : "Terminated (read-only)"}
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
                      {pagination.total === 1 ? "employee" : "employees"}
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!hasPrevious || employeesQuery.isFetching}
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
                        disabled={!hasNext || employeesQuery.isFetching}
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

      <EmployeeDetailsSheet
        employeeId={detailsEmployeeId}
        open={Boolean(detailsEmployeeId)}
        onOpenChange={(open) => {
          if (!open) {
            setDetailsEmployeeId(null)
          }
        }}
        availableBranches={availableBranches}
        capabilities={capabilities}
        onEditEmployment={(employee) =>
          setFormState({ open: true, mode: "edit", employee })
        }
        onEditPersonalInfo={openPersonalProfileEditor}
        onLifecycleAction={(employee, action) =>
          setLifecycleState({ open: true, employee, action })
        }
      />

      <EmployeeFormSheet
        open={formState.open}
        onOpenChange={(open) => {
          if (!open) {
            setFormState({ open: false, mode: "create", employee: null })
          }
        }}
        mode={formState.mode}
        employee={formState.employee}
        availableRoles={availableRoles}
        availableBranches={availableBranches}
        selectedBranchId={selectedBranchId}
        existingEmployeeMemberIds={existingEmployeeMemberIds}
        capabilities={capabilities}
        onEditPersonalInfo={openPersonalProfileEditor}
      />

      <EmployeeLifecycleDialog
        open={lifecycleState.open}
        onOpenChange={(open) => {
          if (!open) {
            setLifecycleState({ open: false, employee: null, action: null })
          }
        }}
        employee={lifecycleState.employee}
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
