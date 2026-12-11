"use client"

import { useMemo, useState } from "react"
import { LockIcon, SearchIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

import type { InstitutePermission, PermissionModuleGroup } from "../types"
import { formatModuleLabel } from "./role-status-badge"

type PermissionCatalogSelectorProps = {
  modules: readonly PermissionModuleGroup[]
  selectedIds: readonly string[]
  onChange: (nextIds: string[]) => void
  disabled?: boolean
  canAssignPermissionKey?: (permissionKey: string) => boolean
  lockedSelectedIds?: ReadonlySet<string>
}

export function PermissionCatalogSelector({
  modules,
  selectedIds,
  onChange,
  disabled = false,
  canAssignPermissionKey,
  lockedSelectedIds,
}: PermissionCatalogSelectorProps) {
  const [search, setSearch] = useState("")

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])

  const filteredModules = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) {
      return modules
    }
    return modules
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
  }, [modules, search])

  const allToggleableIds = useMemo(() => {
    const ids: string[] = []
    for (const group of modules) {
      for (const perm of group.permissions) {
        const isLocked = lockedSelectedIds?.has(perm.id) ?? false
        const canAssign = canAssignPermissionKey
          ? canAssignPermissionKey(perm.key)
          : true
        if (!isLocked && canAssign) {
          ids.push(perm.id)
        }
      }
    }
    return ids
  }, [canAssignPermissionKey, lockedSelectedIds, modules])

  function isPermissionToggleable(perm: InstitutePermission): boolean {
    if (disabled) {
      return false
    }
    if (lockedSelectedIds?.has(perm.id)) {
      return false
    }
    const isCurrentlySelected = selectedSet.has(perm.id)
    if (isCurrentlySelected) {
      return true
    }
    return canAssignPermissionKey ? canAssignPermissionKey(perm.key) : true
  }

  function handleTogglePermission(perm: InstitutePermission) {
    if (!isPermissionToggleable(perm)) {
      return
    }
    const next = new Set(selectedSet)
    if (next.has(perm.id)) {
      next.delete(perm.id)
    } else {
      next.add(perm.id)
    }
    onChange(Array.from(next))
  }

  function handleToggleModule(group: PermissionModuleGroup) {
    if (disabled) {
      return
    }
    const toggleableInModule = group.permissions.filter(isPermissionToggleable)
    if (toggleableInModule.length === 0) {
      return
    }

    const allToggleableSelected = toggleableInModule.every((perm) =>
      selectedSet.has(perm.id)
    )
    const next = new Set(selectedSet)

    if (allToggleableSelected) {
      for (const perm of toggleableInModule) {
        next.delete(perm.id)
      }
    } else {
      for (const perm of toggleableInModule) {
        next.add(perm.id)
      }
    }

    onChange(Array.from(next))
  }

  function handleSelectAllEligible() {
    if (disabled) {
      return
    }
    const next = new Set(selectedSet)
    for (const id of allToggleableIds) {
      next.add(id)
    }
    onChange(Array.from(next))
  }

  function handleClearEligible() {
    if (disabled) {
      return
    }
    const next = new Set(selectedSet)
    for (const group of modules) {
      for (const perm of group.permissions) {
        if (!lockedSelectedIds?.has(perm.id)) {
          next.delete(perm.id)
        }
      }
    }
    onChange(Array.from(next))
  }

  const totalCatalogCount = modules.reduce(
    (sum, group) => sum + group.permissions.length,
    0
  )

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative min-w-48 flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Filter modules or permissions…"
            aria-label="Filter permissions"
            className="pl-8"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <Badge variant="outline" className="tabular-nums">
            {selectedSet.size} / {totalCatalogCount} selected
          </Badge>
          {!disabled ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={allToggleableIds.length === 0}
                onClick={handleSelectAllEligible}
              >
                Select all
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                disabled={selectedSet.size === 0}
                onClick={handleClearEligible}
              >
                Clear
              </Button>
            </>
          ) : null}
        </div>
      </div>

      {filteredModules.length === 0 ? (
        <div className="rounded-lg border border-dashed px-4 py-6 text-center text-xs text-muted-foreground">
          No permissions match “{search.trim()}”.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredModules.map((group) => {
            const totalInModule = group.permissions.length
            const selectedInModule = group.permissions.filter((perm) =>
              selectedSet.has(perm.id)
            ).length
            const toggleableInModule = group.permissions.filter(
              isPermissionToggleable
            )
            const allChecked =
              totalInModule > 0 && selectedInModule === totalInModule
            const someChecked =
              selectedInModule > 0 && selectedInModule < totalInModule
            const moduleCheckboxId = `role-module-${group.module}`

            return (
              <div
                key={group.module}
                className="overflow-hidden rounded-lg border bg-card"
              >
                <div className="flex items-center justify-between gap-3 border-b bg-muted/40 px-3 py-2">
                  <label
                    htmlFor={moduleCheckboxId}
                    className={cn(
                      "flex min-w-0 flex-1 items-center gap-2.5 text-sm font-medium",
                      !disabled && toggleableInModule.length > 0
                        ? "cursor-pointer"
                        : "cursor-default"
                    )}
                  >
                    <Checkbox
                      id={moduleCheckboxId}
                      checked={allChecked}
                      indeterminate={someChecked}
                      disabled={disabled || toggleableInModule.length === 0}
                      onCheckedChange={() => handleToggleModule(group)}
                    />
                    <span className="truncate">
                      {formatModuleLabel(group.module)}
                    </span>
                  </label>
                  <Badge variant="secondary" className="text-[11px] tabular-nums">
                    {selectedInModule}/{totalInModule}
                  </Badge>
                </div>

                <div className="divide-y">
                  {group.permissions.map((perm) => {
                    const checked = selectedSet.has(perm.id)
                    const isLocked = lockedSelectedIds?.has(perm.id) ?? false
                    const hasAuthority = canAssignPermissionKey
                      ? canAssignPermissionKey(perm.key)
                      : true
                    const canToggle = isPermissionToggleable(perm)
                    const permCheckboxId = `role-perm-${perm.id}`

                    return (
                      <label
                        key={perm.id}
                        htmlFor={permCheckboxId}
                        className={cn(
                          "flex items-start gap-2.5 px-3 py-2 text-sm transition-colors",
                          canToggle
                            ? "cursor-pointer hover:bg-muted/30"
                            : "cursor-default opacity-80"
                        )}
                      >
                        <Checkbox
                          id={permCheckboxId}
                          checked={checked}
                          disabled={!canToggle}
                          onCheckedChange={() => handleTogglePermission(perm)}
                          className="mt-0.5"
                        />
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-xs font-medium text-foreground">
                              {perm.key}
                            </span>
                            {isLocked ? (
                              <Badge variant="outline" className="gap-1 text-[10px]">
                                <LockIcon className="size-2.5" />
                                Protected
                              </Badge>
                            ) : !checked && !hasAuthority ? (
                              <Badge variant="outline" className="text-[10px] text-muted-foreground">
                                Outside your authority
                              </Badge>
                            ) : null}
                          </div>
                          {perm.description ? (
                            <p className="text-xs text-muted-foreground">
                              {perm.description}
                            </p>
                          ) : null}
                        </div>
                      </label>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
