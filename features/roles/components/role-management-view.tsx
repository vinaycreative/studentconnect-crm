"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import {
  ArchiveIcon,
  CircleAlertIcon,
  EyeIcon,
  KeyRoundIcon,
  LayersIcon,
  LockIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  SparklesIcon,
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

import { getRoleErrorMessage, isRolePermissionError } from "../errors"
import { usePermissionsCatalog } from "../hooks/use-permissions-catalog"
import { useRolesList } from "../hooks/use-roles"
import { resolveRoleCapabilities } from "../permissions"
import type {
  InstituteRoleWithPermissions,
  ListRolesParams,
  RoleStatusFilter,
} from "../types"
import { RoleArchiveDialog } from "./role-archive-dialog"
import { RoleDetailsSheet } from "./role-details-sheet"
import { RoleFormSheet } from "./role-form-sheet"
import {
  formatModuleLabel,
  RoleStatusBadge,
  RoleTypeBadge,
} from "./role-status-badge"

const STATUS_FILTER_OPTIONS: ReadonlyArray<{
  value: RoleStatusFilter
  label: string
}> = [
  { value: "all", label: "All statuses" },
  { value: "active", label: "Active only" },
  { value: "inactive", label: "Inactive only" },
  { value: "archived", label: "Archived only" },
]

function RolesLoadingSkeleton() {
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
      <SectionCard title="Institute roles" description="Loading roles…">
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Skeleton className="h-8 w-44" />
            <Skeleton className="h-8 w-52" />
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

export function RoleManagementView() {
  const { activeInstitute } = useInstitute()
  const { businessOperationsEnabled } = useInstituteEntitlements()
  const {
    authorization,
    isLoading: isAuthLoading,
    isReady: isAuthReady,
    isError: isAuthError,
    error: authError,
    refetch: refetchAuth,
  } = useAuthorization()

  const [statusFilter, setStatusFilter] = useState<RoleStatusFilter>("all")
  const [roleSearch, setRoleSearch] = useState("")
  const [catalogSearch, setCatalogSearch] = useState("")

  const [detailsRoleId, setDetailsRoleId] = useState<string | null>(null)
  const [formState, setFormState] = useState<{
    open: boolean
    mode: "create" | "edit"
    role: InstituteRoleWithPermissions | null
  }>({ open: false, mode: "create", role: null })
  const [archiveTarget, setArchiveTarget] =
    useState<InstituteRoleWithPermissions | null>(null)

  const capabilities = useMemo(
    () =>
      resolveRoleCapabilities({
        auth: authorization,
        institute: activeInstitute,
        businessOperationsEnabled,
      }),
    [activeInstitute, authorization, businessOperationsEnabled]
  )

  const listParams = useMemo<ListRolesParams | undefined>(
    () => (statusFilter === "all" ? undefined : { status: statusFilter }),
    [statusFilter]
  )

  const rolesQuery = useRolesList(listParams, {
    enabled: isAuthReady && capabilities.canRead,
  })

  const catalogQuery = usePermissionsCatalog({
    enabled: isAuthReady && capabilities.canRead,
  })

  const roles = useMemo(
    () => rolesQuery.data ?? [],
    [rolesQuery.data]
  )

  const filteredRoles = useMemo(() => {
    const q = roleSearch.trim().toLowerCase()
    if (!q) {
      return roles
    }
    return roles.filter(
      (role) =>
        role.name.toLowerCase().includes(q) ||
        (role.description?.toLowerCase().includes(q) ?? false) ||
        (role.system_key?.toLowerCase().includes(q) ?? false)
    )
  }, [roleSearch, roles])

  const catalogModules = useMemo(
    () => catalogQuery.data?.modules ?? [],
    [catalogQuery.data?.modules]
  )
  const totalCatalogPermissions = catalogQuery.data?.permissions.length ?? 0

  const filteredCatalogModules = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase()
    if (!q) {
      return catalogModules
    }
    return catalogModules
      .map((group) => {
        const moduleMatches =
          group.module.toLowerCase().includes(q) ||
          formatModuleLabel(group.module).toLowerCase().includes(q)
        if (moduleMatches) {
          return group
        }
        return {
          ...group,
          permissions: group.permissions.filter(
            (perm) =>
              perm.key.toLowerCase().includes(q) ||
              (perm.description?.toLowerCase().includes(q) ?? false)
          ),
        }
      })
      .filter((group) => group.permissions.length > 0)
  }, [catalogModules, catalogSearch])

  const customRolesCount = useMemo(
    () => roles.filter((role) => !capabilities.isPredefinedRole(role)).length,
    [capabilities, roles]
  )
  const systemRolesCount = useMemo(
    () => roles.filter((role) => capabilities.isPredefinedRole(role)).length,
    [capabilities, roles]
  )

  const selectedFilterLabel =
    STATUS_FILTER_OPTIONS.find((option) => option.value === statusFilter)
      ?.label ?? "All statuses"

  function openCreateForm() {
    setFormState({ open: true, mode: "create", role: null })
  }

  function openEditForm(role: InstituteRoleWithPermissions) {
    setFormState({ open: true, mode: "edit", role })
  }

  return (
    <>
      <PageHeader
        title="Roles & Permissions"
        description="Manage custom roles, predefined role permissions, and review the institute permission catalog."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ResourceQuotaBadge featureKey="custom_roles.limit" label="Custom roles" />
            {isAuthReady && capabilities.canManage ? (
              <Button
                disabled={!capabilities.canCreateRole}
                title={capabilities.createBlockedReason ?? undefined}
                onClick={openCreateForm}
              >
                <PlusIcon data-icon="inline-start" />
                Create role
              </Button>
            ) : null}
          </div>
        }
      />

      {isAuthLoading ? (
        <RolesLoadingSkeleton />
      ) : isAuthError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertTitle>Couldn&apos;t verify role permissions</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getRoleErrorMessage(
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
                Roles &amp; permissions restricted
              </h2>
              <p className="text-sm text-muted-foreground">
                Your current access in {activeInstitute?.name ?? "this institute"}{" "}
                does not include <code>roles.manage</code> or{" "}
                <code>members.manage</code> permission.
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
                  ? "Role changes unavailable"
                  : "Read-only role access"}
              </AlertTitle>
              <AlertDescription>
                {capabilities.mutationsBlockedReason}
              </AlertDescription>
            </Alert>
          ) : null}

          <StatGrid
            stats={[
              {
                label: "Matching roles",
                value: rolesQuery.isPending ? "—" : roles.length,
                icon: ShieldCheckIcon,
                hint: selectedFilterLabel,
              },
              {
                label: "Custom roles",
                value: rolesQuery.isPending ? "—" : customRolesCount,
                icon: SparklesIcon,
                hint: "Editable & archivable",
              },
              {
                label: "System roles",
                value: rolesQuery.isPending ? "—" : systemRolesCount,
                icon: LockIcon,
                hint: "Predefined institute roles",
              },
              {
                label: "Catalog permissions",
                value: catalogQuery.isPending ? "—" : totalCatalogPermissions,
                icon: LayersIcon,
                hint: `${catalogModules.length} modules available`,
              },
            ]}
          />

          <SectionCard
            title="Institute roles"
            description="Predefined system roles stay protected from deactivation and archival; Administrator permissions cannot be removed."
            action={
              <Button
                variant="outline"
                size="sm"
                disabled={rolesQuery.isFetching}
                onClick={() => void rolesQuery.refetch()}
              >
                <RefreshCwIcon
                  className={rolesQuery.isFetching ? "animate-spin" : undefined}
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
                        setStatusFilter(value as RoleStatusFilter)
                      }
                    }}
                  >
                    <SelectTrigger
                      aria-label="Filter roles by status"
                      className="w-44"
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

                  <div className="relative w-64 max-w-full">
                    <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={roleSearch}
                      onChange={(event) => setRoleSearch(event.target.value)}
                      placeholder="Search roles…"
                      aria-label="Search roles"
                      className="pl-8"
                    />
                  </div>
                </div>

                {rolesQuery.isFetching && !rolesQuery.isPending ? (
                  <span className="text-xs text-muted-foreground">
                    Updating…
                  </span>
                ) : null}
              </div>

              {rolesQuery.isPending ? (
                <div className="space-y-2.5 overflow-hidden rounded-lg border p-3">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <Skeleton key={index} className="h-10 w-full" />
                  ))}
                </div>
              ) : rolesQuery.isError ? (
                <Alert
                  variant="destructive"
                  className="border-destructive/30 bg-destructive/5"
                >
                  <CircleAlertIcon />
                  <AlertTitle>
                    {isRolePermissionError(rolesQuery.error)
                      ? "Permission denied"
                      : "Couldn't load roles"}
                  </AlertTitle>
                  <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                    <span>
                      {getRoleErrorMessage(
                        rolesQuery.error,
                        "Unable to fetch roles for this institute."
                      )}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void rolesQuery.refetch()}
                    >
                      <RefreshCwIcon />
                      Try again
                    </Button>
                  </AlertDescription>
                </Alert>
              ) : filteredRoles.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-4 py-12 text-center">
                  <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                    <ShieldCheckIcon className="size-5" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-medium">
                      {roleSearch.trim()
                        ? `No roles match “${roleSearch.trim()}”`
                        : statusFilter === "all"
                          ? "No roles found"
                          : `No ${statusFilter} roles`}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {roleSearch.trim()
                        ? "Try a different search term or clear the filter."
                        : "Switch the status filter or create a custom role."}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {statusFilter !== "all" || roleSearch.trim() ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setStatusFilter("all")
                          setRoleSearch("")
                        }}
                      >
                        Reset filters
                      </Button>
                    ) : null}
                    {capabilities.canCreateRole ? (
                      <Button size="sm" onClick={openCreateForm}>
                        <PlusIcon />
                        Create role
                      </Button>
                    ) : null}
                  </div>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border">
                  <Table>
                    <TableHeader className="bg-muted/50">
                      <TableRow>
                        <TableHead>Role</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Permissions</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredRoles.map((role) => {
                        const isPredefined = capabilities.isPredefinedRole(role)
                        const isAdministrator =
                          capabilities.isAdministratorRole(role)
                        const canEditOrCustomize =
                          capabilities.canEditOrCustomizeRole(role)
                        const canArchive = capabilities.canArchiveRole(role)

                        return (
                          <TableRow key={role.id}>
                            <TableCell>
                              <div className="space-y-0.5">
                                <button
                                  type="button"
                                  onClick={() => setDetailsRoleId(role.id)}
                                  className="rounded-xs text-left font-medium hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                >
                                  {role.name}
                                </button>
                                {role.description ? (
                                  <p className="max-w-md truncate text-xs text-muted-foreground">
                                    {role.description}
                                  </p>
                                ) : null}
                              </div>
                            </TableCell>
                            <TableCell>
                              <RoleTypeBadge systemKey={role.system_key} />
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="tabular-nums">
                                {role.permissions.length}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <RoleStatusBadge status={role.status} />
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="inline-flex items-center justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`View ${role.name} details`}
                                  onClick={() => setDetailsRoleId(role.id)}
                                >
                                  <EyeIcon />
                                </Button>

                                <DropdownMenu>
                                  <DropdownMenuTrigger
                                    render={
                                      <Button
                                        variant="ghost"
                                        size="icon-sm"
                                        aria-label={`Actions for ${role.name}`}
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
                                        onClick={() => setDetailsRoleId(role.id)}
                                      >
                                        <EyeIcon />
                                        View details
                                      </DropdownMenuItem>
                                      {canEditOrCustomize ? (
                                        <DropdownMenuItem
                                          onClick={() => openEditForm(role)}
                                        >
                                          <PencilIcon />
                                          {isPredefined
                                            ? "Customize permissions"
                                            : "Edit role"}
                                        </DropdownMenuItem>
                                      ) : null}
                                    </DropdownMenuGroup>

                                    {canArchive ? (
                                      <>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuGroup>
                                          <DropdownMenuItem
                                            variant="destructive"
                                            onClick={() =>
                                              setArchiveTarget(role)
                                            }
                                          >
                                            <ArchiveIcon />
                                            Archive role
                                          </DropdownMenuItem>
                                        </DropdownMenuGroup>
                                      </>
                                    ) : null}

                                    {!canEditOrCustomize && !canArchive ? (
                                      <>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem disabled>
                                          <Badge variant="outline">
                                            {isAdministrator
                                              ? "Protected role"
                                              : role.status === "archived"
                                                ? "Archived (read-only)"
                                                : "Read-only"}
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
              )}
            </div>
          </SectionCard>

          <SectionCard
            title="Permission catalog"
            description="All permissions returned by the institute catalog, grouped by module."
            action={
              <Button
                variant="outline"
                size="sm"
                disabled={catalogQuery.isFetching}
                onClick={() => void catalogQuery.refetch()}
              >
                <RefreshCwIcon
                  className={
                    catalogQuery.isFetching ? "animate-spin" : undefined
                  }
                />
                Refresh
              </Button>
            }
          >
            <div className="space-y-4">
              <div className="relative w-72 max-w-full">
                <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={catalogSearch}
                  onChange={(event) => setCatalogSearch(event.target.value)}
                  placeholder="Filter catalog by module or key…"
                  aria-label="Filter permission catalog"
                  className="pl-8"
                />
              </div>

              {catalogQuery.isPending ? (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {Array.from({ length: 6 }).map((_, index) => (
                    <Skeleton key={index} className="h-36 w-full rounded-xl" />
                  ))}
                </div>
              ) : catalogQuery.isError ? (
                <Alert
                  variant="destructive"
                  className="border-destructive/30 bg-destructive/5"
                >
                  <CircleAlertIcon />
                  <AlertTitle>Couldn&apos;t load permission catalog</AlertTitle>
                  <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                    <span>
                      {getRoleErrorMessage(
                        catalogQuery.error,
                        "Unable to fetch institute permissions."
                      )}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void catalogQuery.refetch()}
                    >
                      <RefreshCwIcon />
                      Try again
                    </Button>
                  </AlertDescription>
                </Alert>
              ) : filteredCatalogModules.length === 0 ? (
                <div className="rounded-lg border border-dashed px-4 py-8 text-center text-xs text-muted-foreground">
                  {catalogSearch.trim()
                    ? `No permissions match “${catalogSearch.trim()}”.`
                    : "No permissions returned by the catalog."}
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {filteredCatalogModules.map((group) => (
                    <div
                      key={group.module}
                      className="flex flex-col overflow-hidden rounded-xl border bg-card"
                    >
                      <div className="flex items-center justify-between gap-2 border-b bg-muted/40 px-3.5 py-2.5">
                        <div className="flex items-center gap-2">
                          <KeyRoundIcon className="size-3.5 text-muted-foreground" />
                          <span className="text-sm font-medium">
                            {formatModuleLabel(group.module)}
                          </span>
                        </div>
                        <Badge variant="secondary" className="text-[11px] tabular-nums">
                          {group.permissions.length}
                        </Badge>
                      </div>
                      <ul className="divide-y">
                        {group.permissions.map((perm) => (
                          <li key={perm.id} className="space-y-0.5 px-3.5 py-2">
                            <p className="font-mono text-xs font-medium">
                              {perm.key}
                            </p>
                            {perm.description ? (
                              <p className="text-xs text-muted-foreground">
                                {perm.description}
                              </p>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </SectionCard>
        </>
      )}

      <RoleDetailsSheet
        roleId={detailsRoleId}
        open={Boolean(detailsRoleId)}
        onOpenChange={(open) => {
          if (!open) {
            setDetailsRoleId(null)
          }
        }}
        catalogModules={catalogModules}
        capabilities={capabilities}
        onEdit={(role) => openEditForm(role)}
        onArchive={(role) => setArchiveTarget(role)}
      />

      <RoleFormSheet
        open={formState.open}
        onOpenChange={(open) =>
          setFormState((prev) => ({ ...prev, open }))
        }
        mode={formState.mode}
        role={formState.role}
        catalogModules={catalogModules}
        isCatalogLoading={catalogQuery.isPending}
        isCatalogError={catalogQuery.isError}
        onRetryCatalog={() => void catalogQuery.refetch()}
        capabilities={capabilities}
      />

      <RoleArchiveDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setArchiveTarget(null)
          }
        }}
        role={archiveTarget}
        onSuccess={(archived) => {
          if (detailsRoleId === archived.id) {
            setDetailsRoleId(null)
          }
        }}
      />
    </>
  )
}
