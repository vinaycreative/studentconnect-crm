"use client"

import { useMemo } from "react"
import {
  ArchiveIcon,
  CircleAlertIcon,
  LockIcon,
  PencilIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
} from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"

import { getRoleErrorMessage } from "../errors"
import { useRoleDetails } from "../hooks/use-role-details"
import type { RoleCapabilities } from "../permissions"
import type {
  InstitutePermission,
  InstituteRoleWithPermissions,
  PermissionModuleGroup,
} from "../types"
import {
  formatModuleLabel,
  formatRoleTimestamp,
  RoleStatusBadge,
  RoleTypeBadge,
} from "./role-status-badge"

type RoleDetailsSheetProps = {
  roleId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  catalogModules?: readonly PermissionModuleGroup[]
  capabilities: RoleCapabilities
  onEdit: (role: InstituteRoleWithPermissions) => void
  onArchive: (role: InstituteRoleWithPermissions) => void
}

function groupRolePermissions(
  permissions: readonly InstitutePermission[],
  catalogModules?: readonly PermissionModuleGroup[]
): PermissionModuleGroup[] {
  const byModule = new Map<string, InstitutePermission[]>()
  for (const perm of permissions) {
    const existing = byModule.get(perm.module)
    if (existing) {
      existing.push(perm)
    } else {
      byModule.set(perm.module, [perm])
    }
  }

  if (!catalogModules || catalogModules.length === 0) {
    return Array.from(byModule.entries()).map(([module, perms]) => ({
      module,
      permissions: perms,
    }))
  }

  const ordered: PermissionModuleGroup[] = []
  const seenModules = new Set<string>()

  for (const catalogGroup of catalogModules) {
    const assigned = byModule.get(catalogGroup.module)
    if (assigned && assigned.length > 0) {
      ordered.push({ module: catalogGroup.module, permissions: assigned })
      seenModules.add(catalogGroup.module)
    }
  }

  for (const [module, perms] of byModule.entries()) {
    if (!seenModules.has(module)) {
      ordered.push({ module, permissions: perms })
    }
  }

  return ordered
}

export function RoleDetailsSheet({
  roleId,
  open,
  onOpenChange,
  catalogModules,
  capabilities,
  onEdit,
  onArchive,
}: RoleDetailsSheetProps) {
  const detailQuery = useRoleDetails(roleId, {
    enabled: open && Boolean(roleId),
  })

  const role = detailQuery.data

  const groupedPermissions = useMemo(
    () =>
      role
        ? groupRolePermissions(role.permissions, catalogModules)
        : [],
    [catalogModules, role]
  )

  const canEditOrCustomize = role
    ? capabilities.canEditOrCustomizeRole(role)
    : false
  const canArchive = role ? capabilities.canArchiveRole(role) : false
  const isPredefined = role ? capabilities.isPredefinedRole(role) : false
  const isAdministrator = role ? capabilities.isAdministratorRole(role) : false

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg">
        <SheetHeader className="border-b pb-4">
          {detailQuery.isPending ? (
            <div className="space-y-2 pr-8">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-4 w-28" />
            </div>
          ) : role ? (
            <div className="space-y-2 pr-8">
              <div className="flex flex-wrap items-center gap-2">
                <SheetTitle>{role.name}</SheetTitle>
                <RoleStatusBadge status={role.status} />
                <RoleTypeBadge systemKey={role.system_key} />
              </div>
              <SheetDescription>
                {role.description || "No description provided."}
              </SheetDescription>
            </div>
          ) : (
            <div className="pr-8">
              <SheetTitle>Role details</SheetTitle>
              <SheetDescription>
                Inspect role metadata and assigned permissions.
              </SheetDescription>
            </div>
          )}
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-2">
          {detailQuery.isPending ? (
            <div className="space-y-4">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-32 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : detailQuery.isError ? (
            <div className="space-y-3">
              <Alert
                variant="destructive"
                className="border-destructive/30 bg-destructive/5"
              >
                <CircleAlertIcon />
                <AlertDescription>
                  {getRoleErrorMessage(
                    detailQuery.error,
                    "Unable to load role details."
                  )}
                </AlertDescription>
              </Alert>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void detailQuery.refetch()}
              >
                <RefreshCwIcon />
                Try again
              </Button>
            </div>
          ) : role ? (
            <>
              {isAdministrator ? (
                <Alert>
                  <LockIcon />
                  <AlertDescription>
                    Administrator is a protected system role. Its permissions
                    cannot be removed, and it cannot be deactivated or archived.
                  </AlertDescription>
                </Alert>
              ) : isPredefined ? (
                <Alert>
                  <ShieldCheckIcon />
                  <AlertDescription>
                    Predefined system role (<code>{role.system_key}</code>). It
                    cannot be deactivated or archived, though its permissions
                    can be customized within your authority.
                  </AlertDescription>
                </Alert>
              ) : role.status === "archived" ? (
                <Alert>
                  <ArchiveIcon />
                  <AlertDescription>
                    This custom role is archived and can no longer be modified
                    or assigned to members.
                  </AlertDescription>
                </Alert>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    Assigned permissions
                  </p>
                  <p className="text-sm font-medium tabular-nums">
                    {role.permissions.length}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    System key
                  </p>
                  <p className="font-mono text-xs text-foreground">
                    {role.system_key ?? "Custom role"}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    Created
                  </p>
                  <p className="text-sm text-foreground">
                    {formatRoleTimestamp(role.created_at)}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    Last updated
                  </p>
                  <p className="text-sm text-foreground">
                    {formatRoleTimestamp(role.updated_at)}
                  </p>
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                    Permissions by module
                  </h3>
                  <Badge variant="outline" className="tabular-nums">
                    {role.permissions.length} total
                  </Badge>
                </div>

                {groupedPermissions.length === 0 ? (
                  <div className="rounded-lg border border-dashed px-4 py-6 text-center text-xs text-muted-foreground">
                    No permissions assigned to this role.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {groupedPermissions.map((group) => (
                      <div
                        key={group.module}
                        className="overflow-hidden rounded-lg border"
                      >
                        <div className="flex items-center justify-between border-b bg-muted/40 px-3 py-2">
                          <span className="text-sm font-medium">
                            {formatModuleLabel(group.module)}
                          </span>
                          <Badge variant="secondary" className="text-[11px] tabular-nums">
                            {group.permissions.length}
                          </Badge>
                        </div>
                        <ul className="divide-y">
                          {group.permissions.map((perm) => (
                            <li key={perm.id} className="space-y-0.5 px-3 py-2">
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
            </>
          ) : null}
        </div>

        {role && (canEditOrCustomize || canArchive) ? (
          <SheetFooter className="border-t pt-4">
            <div className="flex flex-wrap items-center justify-end gap-2">
              {canArchive ? (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => onArchive(role)}
                >
                  <ArchiveIcon />
                  Archive
                </Button>
              ) : null}
              {canEditOrCustomize ? (
                <Button
                  size="sm"
                  onClick={() => {
                    onOpenChange(false)
                    onEdit(role)
                  }}
                >
                  <PencilIcon />
                  {isPredefined ? "Customize permissions" : "Edit role"}
                </Button>
              ) : null}
            </div>
          </SheetFooter>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
