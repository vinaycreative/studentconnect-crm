"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import {
  ArchiveIcon,
  Building2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  EyeIcon,
  GitBranchIcon,
  LayersIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  PowerIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
  StarIcon,
} from "lucide-react"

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
  useInstitute,
  useInstituteEntitlements,
  useSelfAuthorization,
} from "@/features/institutes"
import {
  selectInstituteUsageMetric,
  useInstituteUsage,
} from "@/features/subscriptions"

import { getBranchErrorMessage, isBranchPermissionError } from "../errors"
import { useBranchesList } from "../hooks/use-branches"
import {
  BRANCH_FEATURE_KEY,
  resolveBranchMutationEligibility,
} from "../permissions"
import { BRANCH_DEFAULT_PAGE_LIMIT } from "../schema"
import type {
  BranchLifecycleAction,
  BranchStatusFilter,
  InstituteBranch,
  ListBranchesParams,
} from "../types"
import { BranchDetailsSheet } from "./branch-details-sheet"
import { BranchFormSheet } from "./branch-form-sheet"
import { BranchLifecycleDialog } from "./branch-lifecycle-dialog"
import {
  BranchStatusBadge,
  DefaultBranchBadge,
  formatBranchLocation,
} from "./branch-status-badge"

const STATUS_FILTER_OPTIONS: ReadonlyArray<{
  value: BranchStatusFilter
  label: string
}> = [
  { value: "non_archived", label: "Active & Inactive" },
  { value: "active", label: "Active only" },
  { value: "inactive", label: "Inactive only" },
  { value: "archived", label: "Archived only" },
  { value: "all", label: "All (incl. archived)" },
]

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100] as const

function buildListParams(
  statusFilter: BranchStatusFilter,
  limit: number,
  offset: number
): ListBranchesParams {
  switch (statusFilter) {
    case "active":
      return { status: "active", limit, offset }
    case "inactive":
      return { status: "inactive", limit, offset }
    case "archived":
      return { status: "archived", limit, offset }
    case "all":
      return { include_archived: true, limit, offset }
    case "non_archived":
    default:
      return { include_archived: false, limit, offset }
  }
}

function BranchesLoadingSkeleton() {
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
      <SectionCard title="Branches" description="Loading institute branches…">
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-8 w-44" />
            <Skeleton className="h-8 w-28" />
          </div>
          <div className="overflow-hidden rounded-lg border p-3 space-y-2.5">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        </div>
      </SectionCard>
    </div>
  )
}

export function BranchManagementView() {
  const { activeInstitute, instituteId } = useInstitute()
  const authQuery = useSelfAuthorization()
  const {
    snapshot: entitlementSnapshot,
    businessOperationsEnabled,
    hasResolved: hasResolvedEntitlements,
    getEntitlement,
  } = useInstituteEntitlements()
  const usageQuery = useInstituteUsage()

  const [statusFilter, setStatusFilter] =
    useState<BranchStatusFilter>("non_archived")
  const [limit, setLimit] = useState<number>(BRANCH_DEFAULT_PAGE_LIMIT)
  const [offset, setOffset] = useState<number>(0)

  const [detailsBranchId, setDetailsBranchId] = useState<string | null>(null)
  const [formState, setFormState] = useState<{
    open: boolean
    mode: "create" | "edit"
    branch: InstituteBranch | null
  }>({ open: false, mode: "create", branch: null })
  const [lifecycleState, setLifecycleState] = useState<{
    open: boolean
    branch: InstituteBranch | null
    action: BranchLifecycleAction | null
  }>({ open: false, branch: null, action: null })

  const branchEntitlement = getEntitlement(BRANCH_FEATURE_KEY)
  const usageSource = usageQuery.data ?? entitlementSnapshot
  const branchUsageMetric = selectInstituteUsageMetric(
    usageSource,
    instituteId,
    BRANCH_FEATURE_KEY
  )

  const capabilities = useMemo(
    () =>
      resolveBranchMutationEligibility({
        auth: authQuery.data,
        institute: activeInstitute,
        branchEntitlement,
        branchUsageMetric,
        businessOperationsEnabled,
        hasResolvedEntitlements,
      }),
    [
      activeInstitute,
      authQuery.data,
      branchEntitlement,
      branchUsageMetric,
      businessOperationsEnabled,
      hasResolvedEntitlements,
    ]
  )

  const listParams = useMemo(
    () => buildListParams(statusFilter, limit, offset),
    [limit, offset, statusFilter]
  )

  const branchesQuery = useBranchesList(listParams, {
    enabled: authQuery.isSuccess && capabilities.canRead,
  })

  const branches = useMemo(
    () => branchesQuery.data?.data.branches ?? [],
    [branchesQuery.data?.data.branches]
  )
  const pagination = branchesQuery.data?.pagination ?? {
    total: 0,
    limit,
    offset,
  }

  const defaultBranch = useMemo(() => {
    const fromAuth = authQuery.data?.branch_access.branches.find(
      (branch) => branch.is_default && branch.status === "active"
    )
    if (fromAuth) {
      return fromAuth
    }
    return branches.find((branch) => branch.is_default) ?? null
  }, [authQuery.data?.branch_access.branches, branches])

  const quotaDisplay = useMemo(() => {
    if (!branchUsageMetric) {
      return {
        value: branchEntitlement?.unlimited
          ? "Unlimited"
          : branchEntitlement?.limit_value != null
            ? `Up to ${branchEntitlement.limit_value}`
            : "Usage unavailable",
        hint: "Subscription branch allowance",
      }
    }
    if (!branchUsageMetric.is_enabled) {
      return {
        value: "Disabled",
        hint: "Disabled on current subscription plan",
      }
    }
    if (branchUsageMetric.unlimited) {
      return {
        value:
          branchUsageMetric.tracked && branchUsageMetric.used !== null
            ? `${branchUsageMetric.used} / ∞`
            : "Unlimited",
        hint: "Unlimited branches on current plan",
      }
    }
    if (
      branchUsageMetric.tracked &&
      branchUsageMetric.used !== null &&
      branchUsageMetric.limit_value !== null
    ) {
      return {
        value: `${branchUsageMetric.used} / ${branchUsageMetric.limit_value}`,
        hint:
          branchUsageMetric.remaining !== null
            ? `${branchUsageMetric.remaining} remaining`
            : "Active branch allowance",
      }
    }
    return {
      value:
        branchUsageMetric.limit_value !== null
          ? `Up to ${branchUsageMetric.limit_value}`
          : "Usage unavailable",
      hint: "Usage count unavailable",
    }
  }, [branchEntitlement, branchUsageMetric])

  function handleStatusFilterChange(next: BranchStatusFilter) {
    setStatusFilter(next)
    setOffset(0)
  }

  function handlePageSizeChange(nextLimit: number) {
    setLimit(nextLimit)
    setOffset(0)
  }

  function openCreateForm() {
    setFormState({ open: true, mode: "create", branch: null })
  }

  function openEditForm(branch: InstituteBranch) {
    setFormState({ open: true, mode: "edit", branch })
  }

  function openLifecycleDialog(
    branch: InstituteBranch,
    action: BranchLifecycleAction
  ) {
    setLifecycleState({ open: true, branch, action })
  }

  const rangeStart = pagination.total === 0 ? 0 : pagination.offset + 1
  const rangeEnd = Math.min(
    pagination.offset + branches.length,
    pagination.total
  )
  const hasPrevious = pagination.offset > 0
  const hasNext = pagination.offset + pagination.limit < pagination.total

  const selectedFilterLabel =
    STATUS_FILTER_OPTIONS.find((item) => item.value === statusFilter)?.label ??
    "Active & Inactive"

  return (
    <>
      <PageHeader
        title="Branches"
        description="Manage branch locations, contact information, default branch, and operational status."
        actions={
          authQuery.isSuccess && capabilities.canManage ? (
            <Button
              disabled={!capabilities.canCreateBranch}
              title={capabilities.createBlockedReason ?? undefined}
              onClick={openCreateForm}
            >
              <PlusIcon data-icon="inline-start" />
              Add branch
            </Button>
          ) : null
        }
      />

      {authQuery.isPending ? (
        <BranchesLoadingSkeleton />
      ) : authQuery.isError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertTitle>Couldn&apos;t verify branch permissions</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getBranchErrorMessage(
                authQuery.error,
                "Unable to load your authorization for this institute."
              )}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void authQuery.refetch()}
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
                Branch access restricted
              </h2>
              <p className="text-sm text-muted-foreground">
                Your current role in {activeInstitute?.name ?? "this institute"}{" "}
                does not include <code>branches.read</code> or{" "}
                <code>branches.manage</code> permission.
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
                  ? "Branch changes unavailable"
                  : "Read-only branch access"}
              </AlertTitle>
              <AlertDescription>
                {capabilities.mutationsBlockedReason}
              </AlertDescription>
            </Alert>
          ) : capabilities.canManage && capabilities.createBlockedReason ? (
            <Alert>
              <CircleAlertIcon />
              <AlertTitle>Branch creation restricted</AlertTitle>
              <AlertDescription>
                {capabilities.createBlockedReason}
              </AlertDescription>
            </Alert>
          ) : null}

          <StatGrid
            stats={[
              {
                label: "Matching branches",
                value: branchesQuery.isPending ? "—" : pagination.total,
                icon: GitBranchIcon,
                hint: selectedFilterLabel,
              },
              {
                label: "Branch quota",
                value: quotaDisplay.value,
                icon: LayersIcon,
                hint: quotaDisplay.hint,
              },
              {
                label: "Your branch scope",
                value: capabilities.hasAllBranchScope
                  ? "All branches"
                  : `${authQuery.data?.branch_access.branch_ids.length ?? 0} assigned`,
                icon: Building2Icon,
                hint: capabilities.hasAllBranchScope
                  ? "Full institute visibility"
                  : "Selected branches only",
              },
              {
                label: "Default branch",
                value: defaultBranch ? defaultBranch.code : "None",
                icon: StarIcon,
                hint: defaultBranch
                  ? defaultBranch.name
                  : "No active default visible",
              },
            ]}
          />

          <SectionCard
            title="Institute branches"
            description="Sorted with the default branch first, followed by creation order."
            action={
              <Button
                variant="outline"
                size="sm"
                disabled={branchesQuery.isFetching}
                onClick={() => void branchesQuery.refetch()}
              >
                <RefreshCwIcon
                  className={branchesQuery.isFetching ? "animate-spin" : undefined}
                />
                Refresh
              </Button>
            }
          >
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    value={statusFilter}
                    onValueChange={(value) => {
                      if (value) {
                        handleStatusFilterChange(value as BranchStatusFilter)
                      }
                    }}
                  >
                    <SelectTrigger
                      aria-label="Filter branches by status"
                      className="w-48"
                    >
                      <SelectValue>{selectedFilterLabel}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {STATUS_FILTER_OPTIONS.map((option) => (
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
                        handlePageSizeChange(Number(value))
                      }
                    }}
                  >
                    <SelectTrigger
                      aria-label="Branches per page"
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
                </div>

                {branchesQuery.isFetching && !branchesQuery.isPending ? (
                  <span className="text-xs text-muted-foreground">
                    Updating…
                  </span>
                ) : null}
              </div>

              {branchesQuery.isPending ? (
                <div className="overflow-hidden rounded-lg border p-3 space-y-2.5">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <Skeleton key={index} className="h-10 w-full" />
                  ))}
                </div>
              ) : branchesQuery.isError ? (
                <Alert
                  variant="destructive"
                  className="border-destructive/30 bg-destructive/5"
                >
                  <CircleAlertIcon />
                  <AlertTitle>
                    {isBranchPermissionError(branchesQuery.error)
                      ? "Permission denied"
                      : "Couldn't load branches"}
                  </AlertTitle>
                  <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                    <span>
                      {getBranchErrorMessage(
                        branchesQuery.error,
                        "Unable to fetch branches for this institute."
                      )}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void branchesQuery.refetch()}
                    >
                      <RefreshCwIcon />
                      Try again
                    </Button>
                  </AlertDescription>
                </Alert>
              ) : branches.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed py-12 px-4 text-center">
                  <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <GitBranchIcon className="size-5" />
                  </div>
                  {pagination.total > 0 && offset > 0 ? (
                    <>
                      <div className="space-y-1">
                        <p className="text-sm font-medium">
                          No branches on this page
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {pagination.total} matching{" "}
                          {pagination.total === 1 ? "branch exists" : "branches exist"}{" "}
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
                          {statusFilter === "non_archived" || statusFilter === "all"
                            ? "No branches found"
                            : `No ${statusFilter} branches`}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {statusFilter === "non_archived" || statusFilter === "all"
                            ? "Create your first branch or verify your branch access scope."
                            : "Try switching the status filter to view other branches."}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        {statusFilter !== "non_archived" ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              handleStatusFilterChange("non_archived")
                            }
                          >
                            Reset filter
                          </Button>
                        ) : null}
                        {capabilities.canCreateBranch ? (
                          <Button size="sm" onClick={openCreateForm}>
                            <PlusIcon />
                            Add branch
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
                          <TableHead>Branch</TableHead>
                          <TableHead>Location</TableHead>
                          <TableHead>Contact</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {branches.map((branch) => {
                          const canEdit = capabilities.canEditBranch(branch)
                          const canSetDefault =
                            capabilities.canMakeDefaultBranch(branch)
                          const canActivate =
                            capabilities.canActivateBranch(branch)
                          const canDeactivate =
                            capabilities.canDeactivateBranch(branch)
                          const canArchive =
                            capabilities.canArchiveBranch(branch)

                          return (
                            <TableRow key={branch.id}>
                              <TableCell className="font-mono text-xs font-medium">
                                {branch.code}
                              </TableCell>
                              <TableCell>
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setDetailsBranchId(branch.id)}
                                    className="font-medium text-left hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xs"
                                  >
                                    {branch.name}
                                  </button>
                                  {branch.is_default ? (
                                    <DefaultBranchBadge />
                                  ) : null}
                                </div>
                              </TableCell>
                              <TableCell className="text-muted-foreground">
                                {formatBranchLocation(branch)}
                              </TableCell>
                              <TableCell>
                                <div className="space-y-0.5 text-xs">
                                  <p className="truncate max-w-52">
                                    {branch.email ?? "—"}
                                  </p>
                                  {branch.phone ? (
                                    <p className="text-muted-foreground tabular-nums">
                                      {branch.phone}
                                    </p>
                                  ) : null}
                                </div>
                              </TableCell>
                              <TableCell>
                                <BranchStatusBadge status={branch.status} />
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="inline-flex items-center justify-end gap-1">
                                  <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`View ${branch.name} details`}
                                    onClick={() => setDetailsBranchId(branch.id)}
                                  >
                                    <EyeIcon />
                                  </Button>

                                  <DropdownMenu>
                                    <DropdownMenuTrigger
                                      render={
                                        <Button
                                          variant="ghost"
                                          size="icon-sm"
                                          aria-label={`Actions for ${branch.name}`}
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
                                            setDetailsBranchId(branch.id)
                                          }
                                        >
                                          <EyeIcon />
                                          View details
                                        </DropdownMenuItem>
                                        {canEdit ? (
                                          <DropdownMenuItem
                                            onClick={() => openEditForm(branch)}
                                          >
                                            <PencilIcon />
                                            Edit branch
                                          </DropdownMenuItem>
                                        ) : null}
                                        {canSetDefault ? (
                                          <DropdownMenuItem
                                            onClick={() =>
                                              openLifecycleDialog(
                                                branch,
                                                "set_default"
                                              )
                                            }
                                          >
                                            <StarIcon />
                                            Set as default
                                          </DropdownMenuItem>
                                        ) : null}
                                      </DropdownMenuGroup>
                                      {(canActivate ||
                                        canDeactivate ||
                                        canArchive) && (
                                        <>
                                          <DropdownMenuSeparator />
                                          <DropdownMenuGroup>
                                            {canActivate ? (
                                              <DropdownMenuItem
                                                onClick={() =>
                                                  openLifecycleDialog(
                                                    branch,
                                                    "activate"
                                                  )
                                                }
                                              >
                                                <PowerIcon />
                                                Activate branch
                                              </DropdownMenuItem>
                                            ) : null}
                                            {canDeactivate ? (
                                              <DropdownMenuItem
                                                onClick={() =>
                                                  openLifecycleDialog(
                                                    branch,
                                                    "deactivate"
                                                  )
                                                }
                                              >
                                                <PowerIcon />
                                                Deactivate branch
                                              </DropdownMenuItem>
                                            ) : null}
                                            {canArchive ? (
                                              <DropdownMenuItem
                                                variant="destructive"
                                                onClick={() =>
                                                  openLifecycleDialog(
                                                    branch,
                                                    "archive"
                                                  )
                                                }
                                              >
                                                <ArchiveIcon />
                                                Archive branch
                                              </DropdownMenuItem>
                                            ) : null}
                                          </DropdownMenuGroup>
                                        </>
                                      )}
                                      {!canEdit &&
                                      !canSetDefault &&
                                      !canActivate &&
                                      !canDeactivate &&
                                      !canArchive &&
                                      branch.status === "archived" ? (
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
                      {pagination.total === 1 ? "branch" : "branches"}
                    </p>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!hasPrevious || branchesQuery.isFetching}
                        onClick={() =>
                          setOffset(Math.max(0, pagination.offset - pagination.limit))
                        }
                      >
                        <ChevronLeftIcon />
                        Previous
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={!hasNext || branchesQuery.isFetching}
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

      <BranchDetailsSheet
        branchId={detailsBranchId}
        open={Boolean(detailsBranchId)}
        onOpenChange={(open) => {
          if (!open) {
            setDetailsBranchId(null)
          }
        }}
        capabilities={capabilities}
        onEdit={(branch) => openEditForm(branch)}
        onLifecycleAction={(branch, action) =>
          openLifecycleDialog(branch, action)
        }
      />

      <BranchFormSheet
        open={formState.open}
        onOpenChange={(open) =>
          setFormState((prev) => ({ ...prev, open }))
        }
        mode={formState.mode}
        branch={formState.branch}
      />

      <BranchLifecycleDialog
        open={lifecycleState.open}
        onOpenChange={(open) =>
          setLifecycleState((prev) => ({ ...prev, open }))
        }
        branch={lifecycleState.branch}
        action={lifecycleState.action}
      />
    </>
  )
}
