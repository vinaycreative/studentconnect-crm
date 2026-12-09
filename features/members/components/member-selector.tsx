"use client"

import { useState } from "react"
import {
  CheckIcon,
  CircleAlertIcon,
  RefreshCwIcon,
  SearchIcon,
  UsersIcon,
  XIcon,
} from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

import { getMemberErrorMessage } from "../errors"
import { useMembersList } from "../hooks/use-members"
import { MEMBER_SEARCH_MAX_LENGTH } from "../schema"
import type { InstituteMemberDetail } from "../types"
import {
  BranchAccessBadge,
  CrmAccessBadge,
  MemberStatusBadge,
  OwnerBadge,
  formatMemberFullName,
} from "./member-status-badge"

type MemberSelectorProps = {
  value: string
  onSelect: (member: InstituteMemberDetail) => void
  branchId?: string | null
  statusFilter?: "active" | "all_non_archived"
  disabled?: boolean
  disabledMemberReasons?: ReadonlyMap<string, string>
  emptyHint?: string
}

/**
 * Reusable searchable institute member selector backed by `GET /institutes/:instituteId/members`.
 */
export function MemberSelector({
  value,
  onSelect,
  branchId = null,
  statusFilter = "active",
  disabled = false,
  disabledMemberReasons,
  emptyHint = "No matching institute members found.",
}: MemberSelectorProps) {
  const [searchInput, setSearchInput] = useState("")
  const [appliedSearch, setAppliedSearch] = useState("")

  const membersQuery = useMembersList({
    search: appliedSearch.trim() || undefined,
    status: statusFilter === "active" ? "active" : undefined,
    include_archived: false,
    branch_id: branchId ?? undefined,
    limit: 25,
    offset: 0,
  })

  const members = membersQuery.data?.data.members ?? []
  const total = membersQuery.data?.pagination.total ?? 0

  function handleSearchSubmit() {
    setAppliedSearch(searchInput.trim())
  }

  function handleClearSearch() {
    setSearchInput("")
    setAppliedSearch("")
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1">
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
            maxLength={MEMBER_SEARCH_MAX_LENGTH}
            placeholder="Search member by name, email, or phone…"
            className="pl-8 pr-8"
            disabled={disabled}
            aria-label="Search existing members"
          />
          {searchInput ? (
            <button
              type="button"
              onClick={handleClearSearch}
              disabled={disabled}
              aria-label="Clear member search"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
            >
              <XIcon className="size-3.5" />
            </button>
          ) : null}
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || membersQuery.isFetching}
          onClick={handleSearchSubmit}
        >
          Search
        </Button>
      </div>

      {membersQuery.isPending ? (
        <div className="space-y-2 rounded-lg border p-2.5">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-14 w-full" />
          ))}
        </div>
      ) : membersQuery.isError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {getMemberErrorMessage(
                membersQuery.error,
                "Couldn't load institute members.",
              )}
            </span>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => void membersQuery.refetch()}
            >
              <RefreshCwIcon />
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : members.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-6 text-center">
          <UsersIcon className="size-5 text-muted-foreground" />
          <p className="text-xs text-muted-foreground">{emptyHint}</p>
          {appliedSearch ? (
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={handleClearSearch}
            >
              Clear search
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="space-y-1.5">
          <div className="max-h-56 space-y-1.5 overflow-y-auto rounded-lg border p-2">
            {members.map((member) => {
              const isSelected = value === member.id
              const disabledReason = disabledMemberReasons?.get(member.id)
              const isItemDisabled = disabled || Boolean(disabledReason)

              return (
                <button
                  key={member.id}
                  type="button"
                  disabled={isItemDisabled}
                  onClick={() => onSelect(member)}
                  className={cn(
                    "flex w-full items-start justify-between gap-3 rounded-md border px-3 py-2 text-left transition-colors",
                    isSelected
                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                      : "border-transparent hover:bg-accent/50",
                    isItemDisabled && "cursor-not-allowed opacity-60",
                  )}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-medium text-foreground">
                        {formatMemberFullName(member)}
                      </span>
                      <MemberStatusBadge status={member.status} />
                      {member.is_owner ? <OwnerBadge /> : null}
                      <CrmAccessBadge
                        hasCrmAccess={member.has_crm_access}
                        authId={member.auth_id}
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="truncate">
                        {member.email ?? member.phone ?? "No email or phone"}
                      </span>
                      <BranchAccessBadge
                        branchAccessType={member.branch_access_type}
                        assignedCount={member.assigned_branch_ids.length}
                      />
                    </div>
                    {disabledReason ? (
                      <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                        {disabledReason}
                      </p>
                    ) : null}
                  </div>
                  <div className="pt-0.5">
                    {isSelected ? (
                      <Badge variant="default" className="gap-1 text-[10px]">
                        <CheckIcon className="size-3" />
                        Selected
                      </Badge>
                    ) : null}
                  </div>
                </button>
              )
            })}
          </div>
          {total > members.length ? (
            <p className="text-[11px] text-muted-foreground">
              Showing {members.length} of {total} members. Narrow results with
              search above.
            </p>
          ) : null}
        </div>
      )}
    </div>
  )
}
