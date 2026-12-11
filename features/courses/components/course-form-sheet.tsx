"use client"

import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CircleAlertIcon,
  Loader2Icon,
  RefreshCwIcon,
  Trash2Icon,
} from "lucide-react"
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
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
import type { BranchSummary } from "@/features/institutes"
import { SubjectCodeBadge, SubjectSelector } from "@/features/subjects"

import {
  getCourseErrorMessage,
  isCourseBranchesRequiredError,
  isCourseConflictError,
} from "../errors"
import { useCourseDetails } from "../hooks/use-course-details"
import {
  useCreateCourse,
  useUpdateCourse,
} from "../hooks/use-course-mutations"
import {
  COURSE_DESCRIPTION_MAX_LENGTH,
  COURSE_DURATION_UNITS,
  COURSE_NAME_MAX_LENGTH,
  buildUpdateCoursePatch,
  courseFormSchema,
  toCreateCoursePayload,
} from "../schema"
import type {
  AcademicCourseDetail,
  CourseBranchAvailabilityType,
  CourseDurationUnit,
  CourseFormValues,
} from "../types"
import { CourseCodeBadge, CourseStatusBadge } from "./course-status-badge"

type CourseFormSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: "create" | "edit"
  courseId?: string | null
  availableBranches: readonly BranchSummary[]
  canReadSubjects: boolean
}

const DURATION_UNIT_LABELS: Record<CourseDurationUnit, string> = {
  days: "Days",
  weeks: "Weeks",
  months: "Months",
  years: "Years",
}

function getDefaultValues(
  mode: "create" | "edit",
  activeBranches: readonly BranchSummary[],
  course?: AcademicCourseDetail | null
): CourseFormValues {
  if (mode === "edit" && course) {
    const courseBranchMap = new Map(
      course.branches.map((branch) => [branch.branch_id, branch])
    )
    const knownIds = new Set(activeBranches.map((b) => b.id))
    const mergedBranches = [
      ...activeBranches.map((branch) => {
        const existing = courseBranchMap.get(branch.id)
        return {
          branch_id: branch.id,
          included:
            course.branch_availability_type === "all"
              ? true
              : Boolean(existing),
          fee_override: existing?.fee_override ?? "",
        }
      }),
      ...course.branches
        .filter((branch) => !knownIds.has(branch.branch_id))
        .map((branch) => ({
          branch_id: branch.branch_id,
          included: true,
          fee_override: branch.fee_override ?? "",
        })),
    ]

    return {
      name: course.name,
      description: course.description ?? "",
      duration_value:
        course.duration_value !== null ? String(course.duration_value) : "",
      duration_unit: course.duration_unit ?? "",
      base_fee: course.base_fee,
      branch_availability_type: course.branch_availability_type,
      branches: mergedBranches,
      subjects: course.subjects.map((subject) => ({
        subject_id: subject.subject_id,
        code: subject.code,
        name: subject.name,
      })),
    }
  }

  return {
    name: "",
    description: "",
    duration_value: "",
    duration_unit: "",
    base_fee: "",
    branch_availability_type: "all",
    branches: activeBranches.map((branch) => ({
      branch_id: branch.id,
      included: true,
      fee_override: "",
    })),
    subjects: [],
  }
}

function CourseFormContent({
  mode,
  course,
  activeBranches,
  canReadSubjects,
  onOpenChange,
}: {
  mode: "create" | "edit"
  course?: AcademicCourseDetail | null
  activeBranches: readonly BranchSummary[]
  canReadSubjects: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const createMutation = useCreateCourse()
  const updateMutation = useUpdateCourse()

  const isPending = createMutation.isPending || updateMutation.isPending
  const isEdit = mode === "edit" && Boolean(course)

  const branchInfoMap = useMemo(() => {
    const map = new Map<
      string,
      { name: string; code: string; is_default: boolean }
    >()
    for (const branch of activeBranches) {
      map.set(branch.id, {
        name: branch.name,
        code: branch.code,
        is_default: branch.is_default,
      })
    }
    if (course) {
      for (const branch of course.branches) {
        if (!map.has(branch.branch_id)) {
          map.set(branch.branch_id, {
            name: branch.branch_name,
            code: branch.branch_code,
            is_default: branch.is_default,
          })
        }
      }
    }
    return map
  }, [activeBranches, course])

  const form = useForm<CourseFormValues>({
    resolver: zodResolver(courseFormSchema),
    defaultValues: getDefaultValues(mode, activeBranches, course),
  })

  const branchFields = useFieldArray({
    control: form.control,
    name: "branches",
  })

  const subjectFields = useFieldArray({
    control: form.control,
    name: "subjects",
  })

  const availabilityType = useWatch({
    control: form.control,
    name: "branch_availability_type",
  })
  const watchedDurationValue = useWatch({
    control: form.control,
    name: "duration_value",
  })
  const watchedDurationUnit = useWatch({
    control: form.control,
    name: "duration_unit",
  })
  const watchedBranches = useWatch({
    control: form.control,
    name: "branches",
  })
  const watchedSubjectsWatch = useWatch({
    control: form.control,
    name: "subjects",
  })
  const watchedSubjects = useMemo(
    () => watchedSubjectsWatch ?? [],
    [watchedSubjectsWatch]
  )

  const selectedSubjectIds = useMemo(
    () => watchedSubjects.map((s) => s.subject_id),
    [watchedSubjects]
  )

  const disabledSubjectReasons = useMemo(() => {
    const map = new Map<string, string>()
    for (const subject of watchedSubjects) {
      map.set(subject.subject_id, "Already added to this course")
    }
    return map
  }, [watchedSubjects])

  async function onSubmit(values: CourseFormValues) {
    setSubmitError(null)
    form.clearErrors()

    try {
      if (isEdit && course) {
        const patchResult = buildUpdateCoursePatch(values, course)
        if (patchResult.kind === "no_changes") {
          setSubmitError("Make at least one change before saving.")
          return
        }
        const updated = await updateMutation.mutateAsync({
          courseId: course.id,
          input: patchResult.payload,
        })
        toast.success(`Updated "${updated.name}" (${updated.code})`)
        onOpenChange(false)
        return
      }

      const payload = toCreateCoursePayload(values)
      const created = await createMutation.mutateAsync(payload)
      toast.success(`Created "${created.name}" (${created.code})`)
      onOpenChange(false)
    } catch (error) {
      const message = getCourseErrorMessage(
        error,
        isEdit ? "Couldn't update course." : "Couldn't create course."
      )
      if (isCourseConflictError(error)) {
        form.setError("name", { type: "server", message })
        form.setFocus("name")
        toast.error(message)
        return
      }
      if (isCourseBranchesRequiredError(error)) {
        form.setError("branches", { type: "server", message })
      }
      setSubmitError(message)
      toast.error(message)
    }
  }

  return (
    <>
      <SheetHeader className="border-b pb-4">
        <div className="space-y-1.5 pr-8">
          <div className="flex flex-wrap items-center gap-2">
            <SheetTitle>{isEdit ? "Edit course" : "Create course"}</SheetTitle>
            {isEdit && course ? (
              <>
                <CourseCodeBadge code={course.code} />
                <CourseStatusBadge status={course.status} />
              </>
            ) : null}
          </div>
          <SheetDescription>
            {isEdit
              ? "Update course details, base fee, duration, or branch availability. Course codes are managed by the backend."
              : "Create an institute-wide course definition. A unique course code is automatically generated on creation."}
          </SheetDescription>
        </div>
      </SheetHeader>

      <form
        id="course-form"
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

          <div className="space-y-4">
            <Field data-invalid={form.formState.errors.name ? true : undefined}>
              <FieldLabel htmlFor="course-name">Course name</FieldLabel>
              <Input
                id="course-name"
                maxLength={COURSE_NAME_MAX_LENGTH}
                placeholder="e.g. JEE Foundation 2027"
                aria-invalid={form.formState.errors.name ? true : undefined}
                disabled={isPending}
                {...form.register("name")}
              />
              <FieldError errors={[form.formState.errors.name]} />
            </Field>

            <Field
              data-invalid={
                form.formState.errors.description ? true : undefined
              }
            >
              <FieldLabel htmlFor="course-description">
                Description (optional)
              </FieldLabel>
              <Textarea
                id="course-description"
                rows={3}
                maxLength={COURSE_DESCRIPTION_MAX_LENGTH}
                placeholder="Program overview, target batch, or syllabus notes…"
                aria-invalid={
                  form.formState.errors.description ? true : undefined
                }
                disabled={isPending}
                {...form.register("description")}
              />
              <FieldDescription>
                Leave blank to {isEdit ? "clear" : "omit"} the description.
              </FieldDescription>
              <FieldError errors={[form.formState.errors.description]} />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                data-invalid={
                  form.formState.errors.base_fee ? true : undefined
                }
              >
                <FieldLabel htmlFor="course-base-fee">Base fee</FieldLabel>
                <Input
                  id="course-base-fee"
                  inputMode="decimal"
                  placeholder="e.g. 24000.00"
                  aria-invalid={
                    form.formState.errors.base_fee ? true : undefined
                  }
                  disabled={isPending}
                  {...form.register("base_fee")}
                />
                <FieldDescription>
                  Non-negative amount (up to 2 decimal places; 0 is valid).
                </FieldDescription>
                <FieldError errors={[form.formState.errors.base_fee]} />
              </Field>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <FieldLabel htmlFor="course-duration-value">
                    Duration (optional)
                  </FieldLabel>
                  {watchedDurationValue || watchedDurationUnit ? (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        form.setValue("duration_value", "", {
                          shouldDirty: true,
                          shouldValidate: true,
                        })
                        form.setValue("duration_unit", "", {
                          shouldDirty: true,
                          shouldValidate: true,
                        })
                      }}
                      className="text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                    >
                      Clear
                    </button>
                  ) : null}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Field
                    data-invalid={
                      form.formState.errors.duration_value ? true : undefined
                    }
                  >
                    <Input
                      id="course-duration-value"
                      inputMode="numeric"
                      placeholder="Value"
                      aria-label="Duration value"
                      aria-invalid={
                        form.formState.errors.duration_value ? true : undefined
                      }
                      disabled={isPending}
                      {...form.register("duration_value")}
                    />
                  </Field>
                  <Field
                    data-invalid={
                      form.formState.errors.duration_unit ? true : undefined
                    }
                  >
                    <Controller
                      control={form.control}
                      name="duration_unit"
                      render={({ field }) => (
                        <Select
                          value={field.value || "none"}
                          onValueChange={(value) => {
                            field.onChange(
                              !value || value === "none" ? "" : value
                            )
                          }}
                          disabled={isPending}
                        >
                          <SelectTrigger aria-label="Duration unit">
                            <SelectValue>
                              {field.value
                                ? DURATION_UNIT_LABELS[
                                    field.value as CourseDurationUnit
                                  ]
                                : "Unit"}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">No unit</SelectItem>
                            {COURSE_DURATION_UNITS.map((unit) => (
                              <SelectItem key={unit} value={unit}>
                                {DURATION_UNIT_LABELS[unit]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </Field>
                </div>
                <FieldError
                  errors={[
                    form.formState.errors.duration_value,
                    form.formState.errors.duration_unit,
                  ]}
                />
                <FieldDescription>
                  Supply both value and unit together, or leave both blank.
                </FieldDescription>
              </div>
            </div>
          </div>

          <Separator />

          <div className="space-y-3">
            <div className="space-y-1">
              <FieldLabel htmlFor="course-availability-mode">
                Branch availability &amp; pricing overrides
              </FieldLabel>
              <p className="text-xs text-muted-foreground">
                {isEdit
                  ? "Changing availability or overrides here replaces the course-wide branch configuration. Use Course Details for single-branch price adjustments."
                  : "Choose whether this course is offered at all active branches or only selected branches."}
              </p>
            </div>

            <Controller
              control={form.control}
              name="branch_availability_type"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(value) => {
                    if (value === "all" || value === "selected") {
                      field.onChange(value as CourseBranchAvailabilityType)
                    }
                  }}
                  disabled={isPending}
                >
                  <SelectTrigger id="course-availability-mode">
                    <SelectValue>
                      {field.value === "all"
                        ? "All active branches"
                        : "Selected branches only"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All active branches</SelectItem>
                    <SelectItem value="selected">
                      Selected branches only
                    </SelectItem>
                  </SelectContent>
                </Select>
              )}
            />

            {branchFields.fields.length === 0 ? (
              <div className="rounded-lg border border-dashed px-3 py-4 text-xs text-muted-foreground">
                No active branches loaded.
                {availabilityType === "selected"
                  ? " At least one active branch is required for selected availability."
                  : " All active branches in the institute will inherit the base fee."}
              </div>
            ) : (
              <div className="space-y-2 rounded-lg border p-3">
                {branchFields.fields.map((fieldItem, index) => {
                  const info = branchInfoMap.get(fieldItem.branch_id)
                  const isIncluded =
                    availabilityType === "all" ||
                    Boolean(watchedBranches?.[index]?.included)
                  const overrideError =
                    form.formState.errors.branches?.[index]?.fee_override

                  return (
                    <div
                      key={fieldItem.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-muted/20 px-3 py-2"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        {availabilityType === "selected" ? (
                          <Controller
                            control={form.control}
                            name={`branches.${index}.included`}
                            render={({ field }) => (
                              <Checkbox
                                checked={field.value}
                                onCheckedChange={(checked) =>
                                  field.onChange(Boolean(checked))
                                }
                                disabled={isPending}
                                aria-label={`Include ${info?.name ?? "branch"}`}
                              />
                            )}
                          />
                        ) : null}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-sm font-medium">
                              {info?.name ?? fieldItem.branch_id}
                            </span>
                            {info?.code ? (
                              <Badge
                                variant="outline"
                                className="font-mono text-[10px]"
                              >
                                {info.code}
                              </Badge>
                            ) : null}
                            {info?.is_default ? (
                              <Badge
                                variant="secondary"
                                className="text-[10px]"
                              >
                                Default
                              </Badge>
                            ) : null}
                          </div>
                          <p className="text-[11px] text-muted-foreground">
                            Leave override blank to inherit base fee, or enter 0
                            for free pricing.
                          </p>
                        </div>
                      </div>

                      <div className="w-36 shrink-0 space-y-1">
                        <Input
                          inputMode="decimal"
                          placeholder="Inherit base"
                          disabled={isPending || !isIncluded}
                          aria-label={`Fee override for ${info?.name ?? "branch"}`}
                          aria-invalid={overrideError ? true : undefined}
                          {...form.register(`branches.${index}.fee_override`)}
                        />
                        {overrideError?.message ? (
                          <p className="text-[11px] text-destructive">
                            {overrideError.message}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            <FieldError errors={[form.formState.errors.branches]} />
          </div>

          {!isEdit ? (
            <>
              <Separator />

              <div className="space-y-3">
                <div className="space-y-1">
                  <FieldLabel>Initial subjects (optional)</FieldLabel>
                  <p className="text-xs text-muted-foreground">
                    Subjects are optional. You can assign active institute
                    subjects now or manage them later in Course Details.
                  </p>
                </div>

                {subjectFields.fields.length > 0 ? (
                  <div className="space-y-1.5 rounded-lg border p-2.5">
                    {subjectFields.fields.map((subjectItem, index) => (
                      <div
                        key={subjectItem.id}
                        className="flex items-center justify-between gap-2 rounded-md border bg-muted/20 px-2.5 py-1.5"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <Badge
                            variant="outline"
                            className="font-mono text-[10px]"
                          >
                            #{index + 1}
                          </Badge>
                          <SubjectCodeBadge code={subjectItem.code} />
                          <span className="truncate text-sm font-medium">
                            {subjectItem.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            disabled={isPending || index === 0}
                            aria-label={`Move ${subjectItem.name} up`}
                            onClick={() => subjectFields.move(index, index - 1)}
                          >
                            <ArrowUpIcon className="size-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            disabled={
                              isPending ||
                              index === subjectFields.fields.length - 1
                            }
                            aria-label={`Move ${subjectItem.name} down`}
                            onClick={() => subjectFields.move(index, index + 1)}
                          >
                            <ArrowDownIcon className="size-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            disabled={isPending}
                            aria-label={`Remove ${subjectItem.name}`}
                            onClick={() => subjectFields.remove(index)}
                          >
                            <Trash2Icon className="size-3.5 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-lg border border-dashed px-3 py-2.5 text-xs text-muted-foreground">
                    No initial subjects selected.
                  </p>
                )}

                {canReadSubjects ? (
                  <SubjectSelector
                    selectedIds={selectedSubjectIds}
                    disabledSubjectReasons={disabledSubjectReasons}
                    disabled={isPending}
                    emptyHint="No active subjects found in this institute."
                    onSelect={(subject) => {
                      if (!selectedSubjectIds.includes(subject.id)) {
                        subjectFields.append({
                          subject_id: subject.id,
                          code: subject.code,
                          name: subject.name,
                        })
                      }
                    }}
                  />
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Subject catalog browsing requires{" "}
                    <code>academic.subjects.read</code> permission.
                  </p>
                )}
              </div>
            </>
          ) : (
            <Alert>
              <AlertDescription className="text-xs">
                Subject mappings are managed separately from course details
                (overview &rarr; Subjects tab) so course ordering and assignments
                stay synchronized.
              </AlertDescription>
            </Alert>
          )}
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
            <Button type="submit" disabled={isPending}>
              {isPending ? <Loader2Icon className="animate-spin" /> : null}
              {isEdit ? "Save changes" : "Create course"}
            </Button>
          </div>
        </SheetFooter>
      </form>
    </>
  )
}

function EditCourseFormLoader({
  courseId,
  activeBranches,
  canReadSubjects,
  onOpenChange,
}: {
  courseId: string
  activeBranches: readonly BranchSummary[]
  canReadSubjects: boolean
  onOpenChange: (open: boolean) => void
}) {
  const detailQuery = useCourseDetails(courseId, { enabled: true })

  if (detailQuery.isPending) {
    return (
      <>
        <SheetHeader className="border-b pb-4">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-72" />
        </SheetHeader>
        <div className="space-y-4 p-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      </>
    )
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <>
        <SheetHeader className="border-b pb-4">
          <SheetTitle>Edit course</SheetTitle>
          <SheetDescription>
            Load course details before editing.
          </SheetDescription>
        </SheetHeader>
        <div className="space-y-3 p-4">
          <Alert
            variant="destructive"
            className="border-destructive/30 bg-destructive/5"
          >
            <CircleAlertIcon />
            <AlertDescription>
              {getCourseErrorMessage(
                detailQuery.error,
                "Couldn't load course details."
              )}
            </AlertDescription>
          </Alert>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void detailQuery.refetch()}
          >
            <RefreshCwIcon />
            Retry
          </Button>
        </div>
      </>
    )
  }

  return (
    <CourseFormContent
      key={`edit-${detailQuery.data.id}-${detailQuery.data.updated_at}`}
      mode="edit"
      course={detailQuery.data}
      activeBranches={activeBranches}
      canReadSubjects={canReadSubjects}
      onOpenChange={onOpenChange}
    />
  )
}

export function CourseFormSheet({
  open,
  onOpenChange,
  mode,
  courseId,
  availableBranches,
  canReadSubjects,
}: CourseFormSheetProps) {
  const activeBranches = useMemo(
    () => availableBranches.filter((branch) => branch.status === "active"),
    [availableBranches]
  )

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-xl">
        {open ? (
          mode === "edit" && courseId ? (
            <EditCourseFormLoader
              key={`edit-loader-${courseId}`}
              courseId={courseId}
              activeBranches={activeBranches}
              canReadSubjects={canReadSubjects}
              onOpenChange={onOpenChange}
            />
          ) : (
            <CourseFormContent
              key="create-new"
              mode="create"
              activeBranches={activeBranches}
              canReadSubjects={canReadSubjects}
              onOpenChange={onOpenChange}
            />
          )
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
