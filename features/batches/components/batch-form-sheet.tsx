"use client"

import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  BookOpenIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CircleAlertIcon,
  Loader2Icon,
  MapPinIcon,
  SearchIcon,
  XIcon,
} from "lucide-react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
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
import { Textarea } from "@/components/ui/textarea"
import {
  CourseCodeBadge,
  CourseStatusBadge,
  COURSE_SEARCH_MAX_LENGTH,
  getCourseErrorMessage,
  useCoursesList,
} from "@/features/courses"
import type { BranchSummary } from "@/features/institutes"
import {
  getAcademicSessionErrorMessage,
  useAcademicSessionsList,
  type AcademicSession,
} from "@/features/sessions"
import { cn } from "@/lib/utils"

import {
  getBatchErrorMessage,
  isBatchBranchError,
  isBatchCapacityError,
  isBatchConflictError,
  isBatchCourseError,
  isBatchSessionError,
} from "../errors"
import { useCreateBatch, useUpdateBatch } from "../hooks/use-batch-mutations"
import {
  BATCH_CAPACITY_MAX,
  BATCH_CAPACITY_MIN,
  BATCH_CREATE_STATUSES,
  BATCH_DESCRIPTION_MAX_LENGTH,
  BATCH_NAME_MAX_LENGTH,
  batchFormSchema,
  buildUpdateBatchPatch,
  toCreateBatchPayload,
} from "../schema"
import type {
  AcademicBatch,
  BatchCreateStatus,
  BatchFormValues,
} from "../types"
import {
  BatchCodeBadge,
  BatchStatusBadge,
  formatBatchDateRange,
  formatBatchStatus,
} from "./batch-status-badge"

type BatchFormSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: "create" | "edit"
  batch?: AcademicBatch | null
  activeAccessibleBranches: readonly BranchSummary[]
  selectedBranchId: string | null
  canReadCourses: boolean
  canReadSessions: boolean
}

const COURSE_SELECTOR_LIMIT = 20

function resolveInitialBranchId(
  activeAccessibleBranches: readonly BranchSummary[],
  selectedBranchId: string | null
): string {
  if (
    selectedBranchId &&
    activeAccessibleBranches.some((branch) => branch.id === selectedBranchId)
  ) {
    return selectedBranchId
  }
  const defaultBranch = activeAccessibleBranches.find(
    (branch) => branch.is_default
  )
  if (defaultBranch) {
    return defaultBranch.id
  }
  if (activeAccessibleBranches.length === 1) {
    return activeAccessibleBranches[0].id
  }
  return ""
}

function getDefaultValues(
  mode: "create" | "edit",
  activeAccessibleBranches: readonly BranchSummary[],
  selectedBranchId: string | null,
  batch?: AcademicBatch | null
): BatchFormValues {
  if (mode === "edit" && batch) {
    return {
      branch_id: batch.branch_id,
      course_id: batch.course_id,
      session_id: batch.session_id ?? "",
      name: batch.name,
      description: batch.description ?? "",
      capacity: batch.capacity !== null ? String(batch.capacity) : "",
      start_date: batch.start_date ?? "",
      end_date: batch.end_date ?? "",
      status: batch.status === "upcoming" ? "upcoming" : "active",
    }
  }

  return {
    branch_id: resolveInitialBranchId(
      activeAccessibleBranches,
      selectedBranchId
    ),
    course_id: "",
    session_id: "",
    name: "",
    description: "",
    capacity: "",
    start_date: "",
    end_date: "",
    status: "active",
  }
}

function BatchFormContent({
  mode,
  batch,
  activeAccessibleBranches,
  selectedBranchId,
  canReadCourses,
  canReadSessions,
  onOpenChange,
}: {
  mode: "create" | "edit"
  batch?: AcademicBatch | null
  activeAccessibleBranches: readonly BranchSummary[]
  selectedBranchId: string | null
  canReadCourses: boolean
  canReadSessions: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [courseSearchInput, setCourseSearchInput] = useState("")
  const [appliedCourseSearch, setAppliedCourseSearch] = useState("")
  const [courseOffset, setCourseOffset] = useState(0)

  const createMutation = useCreateBatch()
  const updateMutation = useUpdateBatch()

  const isPending = createMutation.isPending || updateMutation.isPending
  const isEdit = mode === "edit" && Boolean(batch)
  const hasCreateBranch = activeAccessibleBranches.length > 0

  const form = useForm<BatchFormValues>({
    resolver: zodResolver(batchFormSchema),
    defaultValues: getDefaultValues(
      mode,
      activeAccessibleBranches,
      selectedBranchId,
      batch
    ),
  })

  const watchedBranchId = useWatch({
    control: form.control,
    name: "branch_id",
  })
  const watchedCourseId = useWatch({
    control: form.control,
    name: "course_id",
  })
  const watchedSessionId = useWatch({
    control: form.control,
    name: "session_id",
  })

  const selectedBranchLabel = useMemo(() => {
    const found = activeAccessibleBranches.find(
      (branch) => branch.id === watchedBranchId
    )
    if (!found) {
      return "Select an active branch"
    }
    return `${found.name} (${found.code})`
  }, [activeAccessibleBranches, watchedBranchId])

  const branchCoursesQuery = useCoursesList(
    {
      branch_id: watchedBranchId || undefined,
      status: "active",
      search: appliedCourseSearch.trim() || undefined,
      limit: COURSE_SELECTOR_LIMIT,
      offset: courseOffset,
    },
    {
      enabled: !isEdit && canReadCourses && Boolean(watchedBranchId),
    }
  )

  const activeSessionsQuery = useAcademicSessionsList(
    { status: "active", limit: 100, offset: 0 },
    { enabled: canReadSessions }
  )
  const upcomingSessionsQuery = useAcademicSessionsList(
    { status: "upcoming", limit: 100, offset: 0 },
    { enabled: canReadSessions }
  )

  const assignableSessions = useMemo<AcademicSession[]>(() => {
    const merged: AcademicSession[] = []
    const seen = new Set<string>()
    for (const session of [
      ...(activeSessionsQuery.data?.data.sessions ?? []),
      ...(upcomingSessionsQuery.data?.data.sessions ?? []),
    ]) {
      if (
        !seen.has(session.id) &&
        (session.status === "active" || session.status === "upcoming")
      ) {
        seen.add(session.id)
        merged.push(session)
      }
    }
    return merged
  }, [
    activeSessionsQuery.data?.data.sessions,
    upcomingSessionsQuery.data?.data.sessions,
  ])

  const currentBatchSession = batch?.session ?? null

  const historicalSession = useMemo(() => {
    if (!isEdit || !currentBatchSession) {
      return null
    }
    if (
      currentBatchSession.status === "completed" ||
      currentBatchSession.status === "archived"
    ) {
      return currentBatchSession
    }
    return null
  }, [currentBatchSession, isEdit])

  const selectedSessionLabel = useMemo(() => {
    if (!watchedSessionId) {
      return "No academic session"
    }
    const assignableMatch = assignableSessions.find(
      (session) => session.id === watchedSessionId
    )
    if (assignableMatch) {
      return `${assignableMatch.name} (${formatBatchStatus(assignableMatch.status)})`
    }
    if (historicalSession && historicalSession.id === watchedSessionId) {
      return `${historicalSession.name} (${formatBatchStatus(historicalSession.status)} — current)`
    }
    if (
      isEdit &&
      currentBatchSession &&
      currentBatchSession.id === watchedSessionId
    ) {
      return `${currentBatchSession.name} (${formatBatchStatus(currentBatchSession.status)})`
    }
    return "Selected academic session"
  }, [
    assignableSessions,
    currentBatchSession,
    historicalSession,
    isEdit,
    watchedSessionId,
  ])

  const branchCourses = branchCoursesQuery.data?.data.courses ?? []
  const branchCoursesPagination = branchCoursesQuery.data?.pagination ?? {
    total: 0,
    limit: COURSE_SELECTOR_LIMIT,
    offset: courseOffset,
  }
  const hasPreviousCourses = branchCoursesPagination.offset > 0
  const hasNextCourses =
    branchCoursesPagination.offset + branchCoursesPagination.limit <
    branchCoursesPagination.total

  function handleBranchChange(nextBranchId: string) {
    form.setValue("branch_id", nextBranchId, {
      shouldDirty: true,
      shouldValidate: true,
    })
    form.setValue("course_id", "", {
      shouldDirty: true,
      shouldValidate: false,
    })
    form.clearErrors("course_id")
    setCourseSearchInput("")
    setAppliedCourseSearch("")
    setCourseOffset(0)
  }

  function handleCourseSearchSubmit() {
    setAppliedCourseSearch(courseSearchInput.trim())
    setCourseOffset(0)
  }

  function handleCourseSearchClear() {
    setCourseSearchInput("")
    setAppliedCourseSearch("")
    setCourseOffset(0)
  }

  async function onSubmit(values: BatchFormValues) {
    setSubmitError(null)
    form.clearErrors()

    try {
      if (isEdit && batch) {
        const patchResult = buildUpdateBatchPatch(values, batch)
        if (patchResult.kind === "no_changes") {
          setSubmitError("Make at least one change before saving.")
          return
        }
        if (patchResult.kind === "invalid_dates") {
          form.setError("end_date", {
            type: "manual",
            message: patchResult.message,
          })
          form.setFocus("end_date")
          return
        }
        const updated = await updateMutation.mutateAsync({
          batchId: batch.id,
          input: patchResult.payload,
        })
        toast.success(`Updated "${updated.name}" (${updated.code})`)
        onOpenChange(false)
        return
      }

      const payload = toCreateBatchPayload(values)
      const created = await createMutation.mutateAsync(payload)
      toast.success(`Created "${created.name}" (${created.code})`)
      onOpenChange(false)
    } catch (error) {
      const message = getBatchErrorMessage(
        error,
        isEdit ? "Couldn't update batch." : "Couldn't create batch."
      )
      if (isBatchCapacityError(error)) {
        form.setError("capacity", { type: "server", message })
        form.setFocus("capacity")
      } else if (!isEdit && isBatchCourseError(error)) {
        form.setError("course_id", { type: "server", message })
      } else if (isBatchSessionError(error)) {
        form.setError("session_id", { type: "server", message })
      } else if (!isEdit && isBatchBranchError(error)) {
        form.setError("branch_id", { type: "server", message })
      } else if (isBatchConflictError(error)) {
        form.setError("name", { type: "server", message })
        form.setFocus("name")
      }
      setSubmitError(message)
      toast.error(message)
    }
  }

  const sessionsLoading =
    canReadSessions &&
    (activeSessionsQuery.isPending || upcomingSessionsQuery.isPending)
  const sessionsError =
    activeSessionsQuery.error ?? upcomingSessionsQuery.error

  return (
    <>
      <SheetHeader className="border-b pb-4">
        <div className="space-y-1.5 pr-8">
          <div className="flex flex-wrap items-center gap-2">
            <SheetTitle>{isEdit ? "Edit batch" : "Create batch"}</SheetTitle>
            {isEdit && batch ? (
              <>
                <BatchCodeBadge code={batch.code} />
                <BatchStatusBadge status={batch.status} />
              </>
            ) : null}
          </div>
          <SheetDescription>
            {isEdit
              ? "Update batch name, academic session, optional capacity, dates, and description. Branch, course, and generated code cannot be changed."
              : "Create a batch within an accessible active branch for an active course. A unique batch code is generated automatically on the server."}
          </SheetDescription>
        </div>
      </SheetHeader>

      <form
        id="batch-form"
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-1 flex-col overflow-hidden"
        noValidate
      >
        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-3">
          {submitError ? (
            <Alert
              variant="destructive"
              className="border-destructive/30 bg-destructive/5"
            >
              <CircleAlertIcon />
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}

          {!isEdit && !hasCreateBranch ? (
            <Alert
              variant="destructive"
              className="border-destructive/30 bg-destructive/5"
            >
              <CircleAlertIcon />
              <AlertDescription>
                No accessible active branch is available. Activate an authorized
                branch before creating batches.
              </AlertDescription>
            </Alert>
          ) : null}

          {isEdit && batch ? (
            <div className="grid gap-3 rounded-lg border bg-muted/20 p-3.5 sm:grid-cols-2">
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">
                  Branch (immutable)
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="outline" className="gap-1">
                    <MapPinIcon className="size-3" />
                    {batch.branch.name} ({batch.branch.code})
                  </Badge>
                  {batch.branch.status !== "active" ? (
                    <BatchStatusBadge status={batch.branch.status} />
                  ) : null}
                </div>
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">
                  Course (immutable)
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="outline" className="gap-1">
                    <BookOpenIcon className="size-3" />
                    {batch.course.name} ({batch.course.code})
                  </Badge>
                  {batch.course.status !== "active" ? (
                    <BatchStatusBadge status={batch.course.status} />
                  ) : null}
                </div>
              </div>
              <p className="text-xs text-muted-foreground sm:col-span-2">
                Branch and course associations are fixed after creation and are
                omitted from update requests.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <Field
                data-invalid={form.formState.errors.branch_id ? true : undefined}
              >
                <FieldLabel htmlFor="batch-branch">Branch</FieldLabel>
                <Controller
                  control={form.control}
                  name="branch_id"
                  render={({ field }) => (
                    <Select
                      value={field.value || "none"}
                      disabled={isPending || !hasCreateBranch}
                      onValueChange={(value) => {
                        handleBranchChange(!value || value === "none" ? "" : value)
                      }}
                    >
                      <SelectTrigger
                        id="batch-branch"
                        aria-invalid={
                          form.formState.errors.branch_id ? true : undefined
                        }
                      >
                        <SelectValue>{selectedBranchLabel}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {activeAccessibleBranches.map((branch) => (
                          <SelectItem key={branch.id} value={branch.id}>
                            {branch.name} ({branch.code})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldDescription>
                  Only accessible active branches are eligible. Changing the
                  branch resets the course selection.
                </FieldDescription>
                <FieldError errors={[form.formState.errors.branch_id]} />
              </Field>

              <Field
                data-invalid={form.formState.errors.course_id ? true : undefined}
              >
                <div className="flex items-center justify-between gap-2">
                  <FieldLabel htmlFor="batch-course-search">
                    Active course at selected branch
                  </FieldLabel>
                  {watchedCourseId ? (
                    <Badge variant="secondary" className="text-[11px]">
                      Course selected
                    </Badge>
                  ) : null}
                </div>

                {!watchedBranchId ? (
                  <div className="rounded-lg border border-dashed px-3.5 py-4 text-xs text-muted-foreground">
                    Select an accessible active branch above to browse eligible
                    active courses.
                  </div>
                ) : !canReadCourses ? (
                  <Alert>
                    <CircleAlertIcon />
                    <AlertDescription>
                      Course listing requires <code>academic.courses.read</code>{" "}
                      or <code>academic.courses.manage</code> permission.
                    </AlertDescription>
                  </Alert>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="batch-course-search"
                          value={courseSearchInput}
                          onChange={(event) =>
                            setCourseSearchInput(event.target.value)
                          }
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              event.preventDefault()
                              handleCourseSearchSubmit()
                            }
                          }}
                          maxLength={COURSE_SEARCH_MAX_LENGTH}
                          placeholder="Search active courses at this branch…"
                          className="pl-8 pr-8"
                          disabled={isPending}
                        />
                        {courseSearchInput ? (
                          <button
                            type="button"
                            onClick={handleCourseSearchClear}
                            aria-label="Clear course search"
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
                        disabled={isPending || branchCoursesQuery.isFetching}
                        onClick={handleCourseSearchSubmit}
                      >
                        Search
                      </Button>
                    </div>

                    {branchCoursesQuery.isPending ? (
                      <div className="space-y-2 rounded-lg border p-2.5">
                        {Array.from({ length: 3 }).map((_, index) => (
                          <Skeleton key={index} className="h-12 w-full" />
                        ))}
                      </div>
                    ) : branchCoursesQuery.isError ? (
                      <Alert
                        variant="destructive"
                        className="border-destructive/30 bg-destructive/5"
                      >
                        <CircleAlertIcon />
                        <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                          <span>
                            {getCourseErrorMessage(
                              branchCoursesQuery.error,
                              "Unable to load active courses for this branch."
                            )}
                          </span>
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={() => void branchCoursesQuery.refetch()}
                          >
                            Retry
                          </Button>
                        </AlertDescription>
                      </Alert>
                    ) : branchCourses.length === 0 ? (
                      <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-5 text-center">
                        <BookOpenIcon className="size-4 text-muted-foreground" />
                        <p className="text-xs text-muted-foreground">
                          {appliedCourseSearch
                            ? "No active courses match your search at this branch."
                            : "No active courses are available at the selected branch."}
                        </p>
                        {appliedCourseSearch ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="xs"
                            onClick={handleCourseSearchClear}
                          >
                            Clear search
                          </Button>
                        ) : null}
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border p-2">
                          {branchCourses.map((course) => {
                            const selected = watchedCourseId === course.id
                            return (
                              <button
                                key={course.id}
                                type="button"
                                disabled={isPending}
                                onClick={() => {
                                  form.setValue("course_id", course.id, {
                                    shouldDirty: true,
                                    shouldValidate: true,
                                  })
                                }}
                                className={cn(
                                  "flex w-full items-center justify-between gap-2 rounded-md border px-3 py-2 text-left transition-colors",
                                  selected
                                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                                    : "border-transparent hover:bg-accent/50"
                                )}
                              >
                                <div className="min-w-0 space-y-0.5">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <CourseCodeBadge code={course.code} />
                                    <span className="text-sm font-medium text-foreground">
                                      {course.name}
                                    </span>
                                    <CourseStatusBadge status={course.status} />
                                  </div>
                                  {course.description ? (
                                    <p className="line-clamp-1 text-xs text-muted-foreground">
                                      {course.description}
                                    </p>
                                  ) : null}
                                </div>
                                {selected ? (
                                  <Badge
                                    variant="default"
                                    className="shrink-0 gap-1 text-[10px]"
                                  >
                                    <CheckIcon className="size-3" />
                                    Selected
                                  </Badge>
                                ) : null}
                              </button>
                            )
                          })}
                        </div>
                        {branchCoursesPagination.total > branchCourses.length ? (
                          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                            <span>
                              Showing {branchCoursesPagination.offset + 1}–
                              {Math.min(
                                branchCoursesPagination.offset +
                                  branchCourses.length,
                                branchCoursesPagination.total
                              )}{" "}
                              of {branchCoursesPagination.total}
                            </span>
                            <div className="flex items-center gap-1">
                              <Button
                                type="button"
                                variant="outline"
                                size="xs"
                                disabled={
                                  !hasPreviousCourses ||
                                  branchCoursesQuery.isFetching
                                }
                                onClick={() =>
                                  setCourseOffset(
                                    Math.max(
                                      0,
                                      branchCoursesPagination.offset -
                                        COURSE_SELECTOR_LIMIT
                                    )
                                  )
                                }
                              >
                                <ChevronLeftIcon className="size-3" />
                                Prev
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="xs"
                                disabled={
                                  !hasNextCourses ||
                                  branchCoursesQuery.isFetching
                                }
                                onClick={() =>
                                  setCourseOffset(
                                    branchCoursesPagination.offset +
                                      COURSE_SELECTOR_LIMIT
                                  )
                                }
                              >
                                Next
                                <ChevronRightIcon className="size-3" />
                              </Button>
                            </div>
                          </div>
                        ) : null}
                      </div>
                    )}
                  </div>
                )}
                <FieldError errors={[form.formState.errors.course_id]} />
              </Field>
            </div>
          )}

          <Separator />

          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field
                className={isEdit ? "sm:col-span-2" : "sm:col-span-2"}
                data-invalid={form.formState.errors.name ? true : undefined}
              >
                <FieldLabel htmlFor="batch-name">Batch name</FieldLabel>
                <Input
                  id="batch-name"
                  maxLength={BATCH_NAME_MAX_LENGTH}
                  placeholder="e.g. Morning Batch A"
                  aria-invalid={form.formState.errors.name ? true : undefined}
                  disabled={isPending}
                  {...form.register("name")}
                />
                <FieldError errors={[form.formState.errors.name]} />
              </Field>

              <Field
                data-invalid={form.formState.errors.capacity ? true : undefined}
              >
                <FieldLabel htmlFor="batch-capacity">
                  Capacity (optional)
                </FieldLabel>
                <Input
                  id="batch-capacity"
                  inputMode="numeric"
                  placeholder="e.g. 40"
                  aria-invalid={
                    form.formState.errors.capacity ? true : undefined
                  }
                  disabled={isPending}
                  {...form.register("capacity")}
                />
                <FieldDescription>
                  {BATCH_CAPACITY_MIN}–{BATCH_CAPACITY_MAX.toLocaleString()}{" "}
                  seats, or blank.
                </FieldDescription>
                <FieldError errors={[form.formState.errors.capacity]} />
              </Field>
            </div>

            {!isEdit ? (
              <Field
                data-invalid={form.formState.errors.status ? true : undefined}
              >
                <FieldLabel htmlFor="batch-initial-status">
                  Initial status
                </FieldLabel>
                <Controller
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      disabled={isPending}
                      onValueChange={(value) => {
                        if (value === "upcoming" || value === "active") {
                          field.onChange(value as BatchCreateStatus)
                        }
                      }}
                    >
                      <SelectTrigger id="batch-initial-status">
                        <SelectValue>
                          {formatBatchStatus(field.value)}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {BATCH_CREATE_STATUSES.map((statusOption) => (
                          <SelectItem key={statusOption} value={statusOption}>
                            {formatBatchStatus(statusOption)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                <FieldDescription>
                  New batches may start as Active (default) or Upcoming.
                </FieldDescription>
                <FieldError errors={[form.formState.errors.status]} />
              </Field>
            ) : null}

            <Field
              data-invalid={form.formState.errors.session_id ? true : undefined}
            >
              <FieldLabel htmlFor="batch-session">
                Academic session (optional)
              </FieldLabel>
              {sessionsLoading ? (
                <Skeleton className="h-8 w-full" />
              ) : (
                <Controller
                  control={form.control}
                  name="session_id"
                  render={({ field }) => (
                    <Select
                      value={field.value || "none"}
                      disabled={isPending}
                      onValueChange={(value) => {
                        field.onChange(!value || value === "none" ? "" : value)
                      }}
                    >
                      <SelectTrigger
                        id="batch-session"
                        aria-invalid={
                          form.formState.errors.session_id ? true : undefined
                        }
                      >
                        <SelectValue>{selectedSessionLabel}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">
                          No academic session
                        </SelectItem>
                        {historicalSession ? (
                          <SelectItem value={historicalSession.id}>
                            {historicalSession.name} (
                            {formatBatchStatus(historicalSession.status)} —
                            current)
                          </SelectItem>
                        ) : null}
                        {assignableSessions.map((session) => (
                          <SelectItem key={session.id} value={session.id}>
                            {session.name} ({formatBatchStatus(session.status)}
                            {" · "}
                            {formatBatchDateRange(
                              session.start_date,
                              session.end_date
                            )}
                            )
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              )}
              {sessionsError ? (
                <p className="text-xs text-destructive">
                  {getAcademicSessionErrorMessage(
                    sessionsError,
                    "Unable to load academic sessions."
                  )}
                </p>
              ) : null}
              <FieldDescription>
                {canReadSessions
                  ? "Only upcoming or active academic sessions can be newly assigned. Leave unset if the batch is unscheduled or rolling."
                  : "Viewing other sessions requires academic.sessions.read; you may keep or clear the current session."}
              </FieldDescription>
              <FieldError errors={[form.formState.errors.session_id]} />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                data-invalid={
                  form.formState.errors.start_date ? true : undefined
                }
              >
                <FieldLabel htmlFor="batch-start-date">
                  Start date (optional)
                </FieldLabel>
                <Input
                  id="batch-start-date"
                  type="date"
                  aria-invalid={
                    form.formState.errors.start_date ? true : undefined
                  }
                  disabled={isPending}
                  {...form.register("start_date")}
                />
                <FieldDescription>
                  YYYY-MM-DD format. Leave blank to {isEdit ? "clear" : "omit"}.
                </FieldDescription>
                <FieldError errors={[form.formState.errors.start_date]} />
              </Field>

              <Field
                data-invalid={form.formState.errors.end_date ? true : undefined}
              >
                <FieldLabel htmlFor="batch-end-date">
                  End date (optional)
                </FieldLabel>
                <Input
                  id="batch-end-date"
                  type="date"
                  aria-invalid={
                    form.formState.errors.end_date ? true : undefined
                  }
                  disabled={isPending}
                  {...form.register("end_date")}
                />
                <FieldDescription>
                  Must be on or after start date when both are set.
                </FieldDescription>
                <FieldError errors={[form.formState.errors.end_date]} />
              </Field>
            </div>

            <Field
              data-invalid={
                form.formState.errors.description ? true : undefined
              }
            >
              <FieldLabel htmlFor="batch-description">
                Description (optional)
              </FieldLabel>
              <Textarea
                id="batch-description"
                rows={3}
                maxLength={BATCH_DESCRIPTION_MAX_LENGTH}
                placeholder="Weekday morning group, syllabus track, or batch notes…"
                aria-invalid={
                  form.formState.errors.description ? true : undefined
                }
                disabled={isPending}
                {...form.register("description")}
              />
              <FieldDescription>
                Up to {BATCH_DESCRIPTION_MAX_LENGTH.toLocaleString()} characters.
                Leave blank to {isEdit ? "clear" : "omit"}.
              </FieldDescription>
              <FieldError errors={[form.formState.errors.description]} />
            </Field>
          </div>
        </div>

        <SheetFooter className="border-t pt-4">
          <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isPending || (!isEdit && !hasCreateBranch)}
            >
              {isPending ? <Loader2Icon className="animate-spin" /> : null}
              {isEdit ? "Save changes" : "Create batch"}
            </Button>
          </div>
        </SheetFooter>
      </form>
    </>
  )
}

export function BatchFormSheet({
  open,
  onOpenChange,
  mode,
  batch,
  activeAccessibleBranches,
  selectedBranchId,
  canReadCourses,
  canReadSessions,
}: BatchFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-xl">
        {open ? (
          <BatchFormContent
            key={`${mode}-${batch?.id ?? "new"}`}
            mode={mode}
            batch={batch}
            activeAccessibleBranches={activeAccessibleBranches}
            selectedBranchId={selectedBranchId}
            canReadCourses={canReadCourses}
            canReadSessions={canReadSessions}
            onOpenChange={onOpenChange}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
