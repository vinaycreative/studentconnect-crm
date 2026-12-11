"use client"

import { useState } from "react"
import {
  BookOpenIcon,
  CheckIcon,
  CircleAlertIcon,
  RefreshCwIcon,
  SearchIcon,
  XIcon,
} from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

import { getSubjectErrorMessage } from "../errors"
import { useSubjectsList } from "../hooks/use-subjects"
import { SUBJECT_SEARCH_MAX_LENGTH } from "../schema"
import type { AcademicSubject } from "../types"
import { SubjectCodeBadge, SubjectStatusBadge } from "./subject-status-badge"

export type SubjectSelectorProps = {
  /** Selected subject UUID for single-selection mode. */
  value?: string | null
  /** Selected subject UUIDs for multi-selection display. */
  selectedIds?: readonly string[]
  /** Callback invoked when a selectable subject is clicked (unless `readOnly` is true). */
  onSelect?: (subject: AcademicSubject) => void
  /** Defaults to `"active"` since only active subjects can be assigned to academic associations. */
  statusFilter?: "active" | "all_non_archived"
  /** Optional course UUID filter forwarded to `GET /subjects`. */
  courseId?: string
  /** Disables all interactions. */
  disabled?: boolean
  /** Keeps the selector strictly browse/read-only without firing selection callbacks. */
  readOnly?: boolean
  /** Optional per-subject reason why an item cannot be selected (e.g. already assigned). */
  disabledSubjectReasons?: ReadonlyMap<string, string>
  emptyHint?: string
  limit?: number
}

/**
 * Reusable, read-only searchable subject catalog selector backed by
 * `GET /institutes/:instituteId/subjects` (institute-wide; no branch filter).
 */
export function SubjectSelector({
  value = null,
  selectedIds,
  onSelect,
  statusFilter = "active",
  courseId,
  disabled = false,
  readOnly = false,
  disabledSubjectReasons,
  emptyHint = "No matching subjects found.",
  limit = 25,
}: SubjectSelectorProps) {
  const [searchInput, setSearchInput] = useState("")
  const [appliedSearch, setAppliedSearch] = useState("")

  const subjectsQuery = useSubjectsList({
    search: appliedSearch.trim() || undefined,
    status: statusFilter === "active" ? "active" : undefined,
    include_archived: false,
    course_id: courseId,
    limit,
    offset: 0,
  })

  const subjects = subjectsQuery.data?.data.subjects ?? []
  const total = subjectsQuery.data?.pagination.total ?? 0

  function handleSearchSubmit() {
    setAppliedSearch(searchInput.trim())
  }

  function handleClearSearch() {
    setSearchInput("")
    setAppliedSearch("")
  }

  function isSubjectSelected(subjectId: string): boolean {
    if (selectedIds && selectedIds.includes(subjectId)) {
      return true
    }
    return value === subjectId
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
            maxLength={SUBJECT_SEARCH_MAX_LENGTH}
            placeholder="Search subject by code, name, or description…"
            className="pl-8 pr-8"
            disabled={disabled}
            aria-label="Search subjects"
          />
          {searchInput ? (
            <button
              type="button"
              onClick={handleClearSearch}
              disabled={disabled}
              aria-label="Clear subject search"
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
          disabled={disabled || subjectsQuery.isFetching}
          onClick={handleSearchSubmit}
        >
          Search
        </Button>
      </div>

      {subjectsQuery.isPending ? (
        <div className="space-y-2 rounded-lg border p-2.5">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-14 w-full" />
          ))}
        </div>
      ) : subjectsQuery.isError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {getSubjectErrorMessage(
                subjectsQuery.error,
                "Couldn't load subjects."
              )}
            </span>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => void subjectsQuery.refetch()}
            >
              <RefreshCwIcon />
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : subjects.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-6 text-center">
          <BookOpenIcon className="size-5 text-muted-foreground" />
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
            {subjects.map((subject) => {
              const isSelected = isSubjectSelected(subject.id)
              const disabledReason = disabledSubjectReasons?.get(subject.id)
              const isNonInteractive = readOnly || !onSelect
              const isItemDisabled = disabled || Boolean(disabledReason)

              const content = (
                <>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <SubjectCodeBadge code={subject.code} />
                      <span className="text-sm font-medium text-foreground">
                        {subject.name}
                      </span>
                      <SubjectStatusBadge status={subject.status} />
                    </div>
                    {subject.description ? (
                      <p className="line-clamp-1 text-xs text-muted-foreground">
                        {subject.description}
                      </p>
                    ) : null}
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
                </>
              )

              if (isNonInteractive) {
                return (
                  <div
                    key={subject.id}
                    className={cn(
                      "flex w-full items-start justify-between gap-3 rounded-md border px-3 py-2 text-left",
                      isSelected
                        ? "border-primary bg-primary/5 ring-1 ring-primary"
                        : "border-transparent bg-muted/20",
                      isItemDisabled && "opacity-60"
                    )}
                  >
                    {content}
                  </div>
                )
              }

              return (
                <button
                  key={subject.id}
                  type="button"
                  disabled={isItemDisabled}
                  onClick={() => onSelect(subject)}
                  className={cn(
                    "flex w-full items-start justify-between gap-3 rounded-md border px-3 py-2 text-left transition-colors",
                    isSelected
                      ? "border-primary bg-primary/5 ring-1 ring-primary"
                      : "border-transparent hover:bg-accent/50",
                    isItemDisabled && "cursor-not-allowed opacity-60"
                  )}
                >
                  {content}
                </button>
              )
            })}
          </div>
          {total > subjects.length ? (
            <p className="text-[11px] text-muted-foreground">
              Showing {subjects.length} of {total} subjects. Narrow results with
              search above.
            </p>
          ) : null}
        </div>
      )}
    </div>
  )
}
