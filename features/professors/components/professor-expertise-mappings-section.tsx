"use client"

import { useMemo, useState } from "react"
import {
  BookOpenIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  EyeIcon,
  Loader2Icon,
  RefreshCwIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"

import { SectionCard } from "@/components/shared/section-card"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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
import { formatMemberFullName } from "@/features/members"
import {
  SubjectCodeBadge,
  SubjectStatusBadge,
  useSubjectsList,
} from "@/features/subjects"

import {
  getProfessorExpertiseErrorMessage,
  isProfessorPermissionError,
} from "../errors"
import { useProfessorSubjectMappings } from "../hooks/use-professor-expertise"
import { useRemoveProfessorSubject } from "../hooks/use-professor-mutations"
import { useProfessorsList } from "../hooks/use-professors"
import type { ProfessorCapabilities } from "../permissions"
import { PROFESSOR_SUBJECTS_DEFAULT_PAGE_LIMIT } from "../schema"
import type {
  AcademicProfessorSummary,
  ListProfessorSubjectsParams,
  ProfessorSubjectMapping,
} from "../types"
import { ProfessorStatusBadge } from "./professor-status-badge"

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const

type ProfessorExpertiseMappingsSectionProps = {
  isAuthReady: boolean
  capabilities: ProfessorCapabilities
  onOpenProfessorExpertise: (
    professorId: string,
    professorSummary: AcademicProfessorSummary | null,
  ) => void
}

function formatProfessorSummaryName(
  professor: AcademicProfessorSummary | null,
): string {
  if (!professor) {
    return "Professor unavailable"
  }
  const fullName = [professor.first_name, professor.last_name]
    .filter(Boolean)
    .join(" ")
    .trim()
  return fullName || professor.professor_code
}

export function ProfessorExpertiseMappingsSection({
  isAuthReady,
  capabilities,
  onOpenProfessorExpertise,
}: ProfessorExpertiseMappingsSectionProps) {
  const [professorFilter, setProfessorFilter] = useState<string>("all")
  const [subjectFilter, setSubjectFilter] = useState<string>("all")
  const [limit, setLimit] = useState<number>(
    PROFESSOR_SUBJECTS_DEFAULT_PAGE_LIMIT,
  )
  const [offset, setOffset] = useState<number>(0)
  const [actionError, setActionError] = useState<string | null>(null)
  const [removingKey, setRemovingKey] = useState<string | null>(null)

  const mappingParams = useMemo<ListProfessorSubjectsParams>(() => {
    const params: ListProfessorSubjectsParams = { limit, offset }
    if (professorFilter !== "all") {
      params.professor_id = professorFilter
    }
    if (subjectFilter !== "all") {
      params.subject_id = subjectFilter
    }
    return params
  }, [limit, offset, professorFilter, subjectFilter])

  const mappingsQuery = useProfessorSubjectMappings(mappingParams, {
    enabled: isAuthReady && capabilities.canReadExpertise,
  })

  const professorOptionsQuery = useProfessorsList(
    { include_archived: true, limit: 100, offset: 0 },
    { enabled: isAuthReady && capabilities.canRead },
  )
  const subjectOptionsQuery = useSubjectsList(
    { include_archived: true, limit: 100, offset: 0 },
    { enabled: isAuthReady && capabilities.canReadSubjects },
  )

  const removeMutation = useRemoveProfessorSubject()

  const mappings = mappingsQuery.data?.data.professor_subjects ?? []
  const pagination = mappingsQuery.data?.pagination ?? {
    total: 0,
    limit,
    offset,
  }

  const professorOptions = useMemo(
    () => professorOptionsQuery.data?.data.professors ?? [],
    [professorOptionsQuery.data?.data.professors],
  )
  const subjectOptions = useMemo(
    () => subjectOptionsQuery.data?.data.subjects ?? [],
    [subjectOptionsQuery.data?.data.subjects],
  )

  const selectedProfessorLabel = useMemo(() => {
    if (professorFilter === "all") {
      return "All professors"
    }
    const found = professorOptions.find((prof) => prof.id === professorFilter)
    if (found) {
      return `${formatMemberFullName(found.member)} (${found.professor_code})`
    }
    return "Selected professor"
  }, [professorFilter, professorOptions])

  const selectedSubjectLabel = useMemo(() => {
    if (subjectFilter === "all") {
      return "All subjects"
    }
    const found = subjectOptions.find((sub) => sub.id === subjectFilter)
    if (found) {
      return `${found.name} (${found.code})`
    }
    return "Selected subject"
  }, [subjectFilter, subjectOptions])

  const hasActiveFilters = professorFilter !== "all" || subjectFilter !== "all"
  const rangeStart = pagination.total === 0 ? 0 : pagination.offset + 1
  const rangeEnd = Math.min(
    pagination.offset + mappings.length,
    pagination.total,
  )
  const hasPrevious = pagination.offset > 0
  const hasNext = pagination.offset + pagination.limit < pagination.total

  function resetFilters() {
    setProfessorFilter("all")
    setSubjectFilter("all")
    setOffset(0)
  }

  async function handleRemoveMapping(mapping: ProfessorSubjectMapping) {
    const key = `${mapping.professor_id}:${mapping.subject_id}`
    setActionError(null)
    setRemovingKey(key)

    try {
      await removeMutation.mutateAsync({
        professorId: mapping.professor_id,
        subjectId: mapping.subject_id,
      })
      toast.success(
        `Removed "${mapping.subject.name}" from ${formatProfessorSummaryName(mapping.professor)}`,
      )
    } catch (error) {
      const message = getProfessorExpertiseErrorMessage(
        error,
        "Couldn't remove subject expertise.",
      )
      setActionError(message)
      toast.error(message)
    } finally {
      setRemovingKey(null)
    }
  }

  return (
    <SectionCard
      title="Subject expertise mappings"
      description="Institute-wide professor subject expertise directory. Informational only and independent of batch teaching assignments."
      action={
        <Button
          variant="outline"
          size="sm"
          disabled={mappingsQuery.isFetching}
          onClick={() => void mappingsQuery.refetch()}
        >
          <RefreshCwIcon
            className={mappingsQuery.isFetching ? "animate-spin" : undefined}
          />
          Refresh
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {capabilities.canRead ? (
            <Select
              value={professorFilter}
              onValueChange={(value) => {
                if (value) {
                  setProfessorFilter(value)
                  setOffset(0)
                }
              }}
            >
              <SelectTrigger
                aria-label="Filter mappings by professor"
                className="w-60"
              >
                <SelectValue>{selectedProfessorLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All professors</SelectItem>
                {professorOptions.map((prof) => (
                  <SelectItem key={prof.id} value={prof.id}>
                    {formatMemberFullName(prof.member)} ({prof.professor_code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}

          {capabilities.canReadSubjects ? (
            <Select
              value={subjectFilter}
              onValueChange={(value) => {
                if (value) {
                  setSubjectFilter(value)
                  setOffset(0)
                }
              }}
            >
              <SelectTrigger
                aria-label="Filter mappings by subject"
                className="w-60"
              >
                <SelectValue>{selectedSubjectLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All subjects</SelectItem>
                {subjectOptions.map((subject) => (
                  <SelectItem key={subject.id} value={subject.id}>
                    {subject.name} ({subject.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}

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
              aria-label="Expertise mappings per page"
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
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              Reset filters
            </Button>
          ) : null}
        </div>

        {actionError ? (
          <Alert
            variant="destructive"
            className="border-destructive/30 bg-destructive/5"
          >
            <CircleAlertIcon />
            <AlertDescription>{actionError}</AlertDescription>
          </Alert>
        ) : null}

        {mappingsQuery.isPending ? (
          <div className="space-y-2.5 overflow-hidden rounded-lg border p-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        ) : mappingsQuery.isError ? (
          <Alert
            variant="destructive"
            className="border-destructive/30 bg-destructive/5"
          >
            <CircleAlertIcon />
            <AlertTitle>
              {isProfessorPermissionError(mappingsQuery.error)
                ? "Access denied"
                : "Couldn't load subject expertise mappings"}
            </AlertTitle>
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              <span>
                {getProfessorExpertiseErrorMessage(
                  mappingsQuery.error,
                  "Unable to fetch professor subject expertise mappings.",
                )}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void mappingsQuery.refetch()}
              >
                <RefreshCwIcon />
                Try again
              </Button>
            </AlertDescription>
          </Alert>
        ) : mappings.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-4 py-12 text-center">
            <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <BookOpenIcon className="size-5" />
            </div>
            {pagination.total > 0 && offset > 0 ? (
              <>
                <div className="space-y-1">
                  <p className="text-sm font-medium">
                    No mappings on this page
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {pagination.total} matching{" "}
                    {pagination.total === 1
                      ? "mapping exists"
                      : "mappings exist"}{" "}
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
                    No subject expertise mappings found
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {hasActiveFilters
                      ? "Try clearing your professor or subject filter."
                      : "Assign active subjects from a professor's details sheet."}
                  </p>
                </div>
                {hasActiveFilters ? (
                  <Button variant="outline" size="sm" onClick={resetFilters}>
                    Reset filters
                  </Button>
                ) : null}
              </>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead>Professor</TableHead>
                    <TableHead>Professor Status</TableHead>
                    <TableHead>Subject Code</TableHead>
                    <TableHead>Subject</TableHead>
                    <TableHead>Subject Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {mappings.map((mapping) => {
                    const rowKey = `${mapping.professor_id}:${mapping.subject_id}`
                    const isRemoving =
                      removeMutation.isPending && removingKey === rowKey
                    const canRemove = capabilities.canRemoveProfessorExpertise(
                      mapping.professor,
                    )

                    return (
                      <TableRow key={rowKey}>
                        <TableCell>
                          {mapping.professor ? (
                            <div className="space-y-0.5">
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenProfessorExpertise(
                                    mapping.professor_id,
                                    mapping.professor,
                                  )
                                }
                                className="rounded-xs text-left font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              >
                                {formatProfessorSummaryName(mapping.professor)}
                              </button>
                              <p className="font-mono text-xs text-muted-foreground">
                                {mapping.professor.professor_code}
                              </p>
                            </div>
                          ) : (
                            <div className="space-y-0.5">
                              <p className="text-sm font-medium text-muted-foreground">
                                Professor unavailable
                              </p>
                              <p className="font-mono text-[11px] text-muted-foreground">
                                {mapping.professor_id}
                              </p>
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          {mapping.professor ? (
                            <ProfessorStatusBadge
                              status={mapping.professor.status}
                            />
                          ) : (
                            <Badge variant="outline" className="text-xs">
                              Unavailable
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          <SubjectCodeBadge code={mapping.subject.code} />
                        </TableCell>
                        <TableCell>
                          <div className="space-y-0.5">
                            <p className="font-medium text-foreground">
                              {mapping.subject.name}
                            </p>
                            {mapping.subject.description ? (
                              <p className="max-w-xs truncate text-xs text-muted-foreground">
                                {mapping.subject.description}
                              </p>
                            ) : null}
                          </div>
                        </TableCell>
                        <TableCell>
                          <SubjectStatusBadge status={mapping.subject.status} />
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Manage subject expertise for ${formatProfessorSummaryName(mapping.professor)}`}
                              onClick={() =>
                                onOpenProfessorExpertise(
                                  mapping.professor_id,
                                  mapping.professor,
                                )
                              }
                            >
                              <EyeIcon />
                            </Button>
                            {canRemove ? (
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                disabled={removeMutation.isPending}
                                aria-label={`Remove ${mapping.subject.name} from ${formatProfessorSummaryName(mapping.professor)}`}
                                onClick={() => void handleRemoveMapping(mapping)}
                              >
                                {isRemoving ? (
                                  <Loader2Icon className="size-3.5 animate-spin" />
                                ) : (
                                  <Trash2Icon className="size-3.5 text-destructive" />
                                )}
                              </Button>
                            ) : null}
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
                {pagination.total === 1 ? "mapping" : "mappings"}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!hasPrevious || mappingsQuery.isFetching}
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
                  disabled={!hasNext || mappingsQuery.isFetching}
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
  )
}
