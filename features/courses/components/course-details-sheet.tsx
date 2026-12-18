"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import {
  ArchiveIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  BookOpenIcon,
  BookOpenCheckIcon,
  Building2Icon,
  CircleAlertIcon,
  LayersIcon,
  Loader2Icon,
  MapPinIcon,
  PencilIcon,
  PowerIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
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
import type { BranchSummary } from "@/features/institutes"
import {
  SubjectCodeBadge,
  SubjectSelector,
  SubjectStatusBadge,
} from "@/features/subjects"

import { getCourseErrorMessage } from "../errors"
import {
  useCourseBranches,
  useCourseDetails,
  useCourseSubjects,
} from "../hooks/use-course-details"
import {
  useAssignCourseSubject,
  useRemoveCourseSubject,
  useReorderCourseSubjects,
  useSetCourseBranchPricing,
  useSetCourseBranches,
} from "../hooks/use-course-mutations"
import type { CourseCapabilities } from "../permissions"
import { isValidFeeString, parseFeeInputValue } from "../schema"
import type {
  AcademicCourse,
  AcademicCourseDetail,
  CourseBranchAvailability,
  CourseBranchAvailabilityType,
  CourseLifecycleAction,
  CourseSubjectItem,
} from "../types"
import {
  CourseAvailabilityBadge,
  CourseCodeBadge,
  CourseStatusBadge,
  formatCourseDuration,
  formatCourseFee,
  formatCourseTimestamp,
} from "./course-status-badge"

export type CourseDetailsTab = "overview" | "branches" | "subjects"

type CourseDetailsSheetProps = {
  courseId: string | null
  open: boolean
  initialTab?: CourseDetailsTab
  currencyCode?: string
  onOpenChange: (open: boolean) => void
  capabilities: CourseCapabilities
  availableBranches: readonly BranchSummary[]
  onEdit: (courseId: string) => void
  onLifecycleAction: (
    course: AcademicCourse,
    action: CourseLifecycleAction
  ) => void
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="break-words text-sm text-foreground">{value}</p>
    </div>
  )
}

function isZeroFeeString(value: string | null): boolean {
  if (value === null) {
    return false
  }
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed === 0
}

function BranchAvailabilityConfigEditor({
  courseId,
  initialMode,
  initialBranches,
  availableBranches,
  currencyCode,
  baseFee,
  onClose,
}: {
  courseId: string
  initialMode: CourseBranchAvailabilityType
  initialBranches: readonly CourseBranchAvailability[]
  availableBranches: readonly BranchSummary[]
  currencyCode: string
  baseFee: string
  onClose: () => void
}) {
  const activeBranches = useMemo(
    () => availableBranches.filter((b) => b.status === "active"),
    [availableBranches]
  )

  const [mode, setMode] = useState<CourseBranchAvailabilityType>(initialMode)
  const [entries, setEntries] = useState<
    Array<{
      branch_id: string
      branch_name: string
      branch_code: string
      is_default: boolean
      included: boolean
      fee_override: string
    }>
  >(() => {
    const existingMap = new Map(
      initialBranches.map((branch) => [branch.branch_id, branch])
    )
    const knownIds = new Set(activeBranches.map((b) => b.id))
    return [
      ...activeBranches.map((branch) => {
        const existing = existingMap.get(branch.id)
        return {
          branch_id: branch.id,
          branch_name: branch.name,
          branch_code: branch.code,
          is_default: branch.is_default,
          included: initialMode === "all" ? true : Boolean(existing),
          fee_override: existing?.fee_override ?? "",
        }
      }),
      ...initialBranches
        .filter((branch) => !knownIds.has(branch.branch_id))
        .map((branch) => ({
          branch_id: branch.branch_id,
          branch_name: branch.branch_name,
          branch_code: branch.branch_code,
          is_default: branch.is_default,
          included: true,
          fee_override: branch.fee_override ?? "",
        })),
    ]
  })
  const [formError, setFormError] = useState<string | null>(null)

  const mutation = useSetCourseBranches()

  async function handleSave() {
    setFormError(null)

    const targetEntries =
      mode === "selected"
        ? entries.filter((entry) => entry.included)
        : entries.filter((entry) => entry.fee_override.trim().length > 0)

    if (mode === "selected" && targetEntries.length === 0) {
      setFormError(
        "Select at least one active branch when availability is set to selected branches."
      )
      return
    }

    for (const entry of targetEntries) {
      if (
        entry.fee_override.trim().length > 0 &&
        !isValidFeeString(entry.fee_override)
      ) {
        setFormError(
          `Invalid fee override for ${entry.branch_name}. Enter a non-negative amount with up to 2 decimal places.`
        )
        return
      }
    }

    try {
      await mutation.mutateAsync({
        courseId,
        input: {
          branch_availability_type: mode,
          branches: targetEntries.map((entry) => ({
            branch_id: entry.branch_id,
            fee_override: parseFeeInputValue(entry.fee_override),
          })),
        },
      })
      toast.success("Updated branch availability and overrides")
      onClose()
    } catch (error) {
      const message = getCourseErrorMessage(
        error,
        "Couldn't update branch availability."
      )
      setFormError(message)
      toast.error(message)
    }
  }

  return (
    <div className="space-y-3 rounded-lg border bg-muted/20 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-medium">Configure branch availability</h4>
          <p className="text-xs text-muted-foreground">
            Base fee: {formatCourseFee(baseFee, currencyCode)}. Blank overrides
            inherit the base fee; 0 sets a free override.
          </p>
        </div>
        <Select
          value={mode}
          onValueChange={(value) => {
            if (value === "all" || value === "selected") {
              setMode(value)
            }
          }}
          disabled={mutation.isPending}
        >
          <SelectTrigger className="w-48" aria-label="Availability mode">
            <SelectValue>
              {mode === "all" ? "All active branches" : "Selected branches"}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All active branches</SelectItem>
            <SelectItem value="selected">Selected branches</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {formError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      ) : null}

      <div className="space-y-2">
        {entries.map((entry, index) => {
          const isIncluded = mode === "all" || entry.included
          return (
            <div
              key={entry.branch_id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-background px-3 py-2"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2">
                {mode === "selected" ? (
                  <Checkbox
                    checked={entry.included}
                    disabled={mutation.isPending}
                    aria-label={`Include ${entry.branch_name}`}
                    onCheckedChange={(checked) => {
                      setEntries((prev) =>
                        prev.map((item, idx) =>
                          idx === index
                            ? { ...item, included: Boolean(checked) }
                            : item
                        )
                      )
                    }}
                  />
                ) : null}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-sm font-medium">
                      {entry.branch_name}
                    </span>
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {entry.branch_code}
                    </Badge>
                    {entry.is_default ? (
                      <Badge variant="secondary" className="text-[10px]">
                        Default
                      </Badge>
                    ) : null}
                  </div>
                </div>
              </div>
              <div className="w-36 shrink-0">
                <Input
                  value={entry.fee_override}
                  disabled={mutation.isPending || !isIncluded}
                  inputMode="decimal"
                  placeholder="Inherit base"
                  aria-label={`Override fee for ${entry.branch_name}`}
                  onChange={(event) => {
                    const nextVal = event.target.value
                    setEntries((prev) =>
                      prev.map((item, idx) =>
                        idx === index
                          ? { ...item, fee_override: nextVal }
                          : item
                      )
                    )
                  }}
                />
              </div>
            </div>
          )
        })}
      </div>

      <div className="flex items-center justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={mutation.isPending}
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={mutation.isPending}
          onClick={() => void handleSave()}
        >
          {mutation.isPending ? <Loader2Icon className="animate-spin" /> : null}
          Save availability
        </Button>
      </div>
    </div>
  )
}

function BranchPricingRow({
  courseId,
  branch,
  baseFee,
  currencyCode,
  canManagePricing,
  isInScope,
}: {
  courseId: string
  branch: CourseBranchAvailability
  baseFee: string
  currencyCode: string
  canManagePricing: boolean
  isInScope: boolean
}) {
  const [editing, setEditing] = useState(false)
  const [priceInput, setPriceInput] = useState(branch.fee_override ?? "")
  const [rowError, setRowError] = useState<string | null>(null)

  const pricingMutation = useSetCourseBranchPricing()

  async function submitFeeOverride(overrideValue: number | string | null) {
    setRowError(null)
    try {
      const { branch: updated } = await pricingMutation.mutateAsync({
        courseId,
        branchId: branch.branch_id,
        input: { fee_override: overrideValue },
      })
      toast.success(
        updated.is_fee_overridden
          ? `Updated ${updated.branch_name} price to ${formatCourseFee(updated.effective_fee, currencyCode)}`
          : `Reset ${updated.branch_name} to inherited base fee (${formatCourseFee(updated.effective_fee, currencyCode)})`
      )
      setPriceInput(updated.fee_override ?? "")
      setEditing(false)
    } catch (error) {
      const message = getCourseErrorMessage(
        error,
        "Couldn't update branch pricing."
      )
      setRowError(message)
      toast.error(message)
    }
  }

  function handleSaveCustomPrice() {
    const trimmed = priceInput.trim()
    if (trimmed.length === 0) {
      void submitFeeOverride(null)
      return
    }
    if (!isValidFeeString(trimmed)) {
      setRowError(
        "Enter a non-negative amount with up to 2 decimal places, or leave blank to inherit."
      )
      return
    }
    void submitFeeOverride(parseFeeInputValue(trimmed))
  }

  return (
    <div className="space-y-2.5 rounded-lg border bg-card p-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm font-medium text-foreground">
              {branch.branch_name}
            </span>
            <Badge variant="outline" className="font-mono text-[10px]">
              {branch.branch_code}
            </Badge>
            {branch.is_default ? (
              <Badge variant="secondary" className="text-[10px]">
                Default
              </Badge>
            ) : null}
            {!isInScope ? (
              <Badge variant="outline" className="text-[10px] text-muted-foreground">
                Outside branch scope
              </Badge>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>
              Base: {formatCourseFee(baseFee, currencyCode)}
            </span>
            <span>&middot;</span>
            {branch.is_fee_overridden ? (
              isZeroFeeString(branch.fee_override) ? (
                <Badge className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                  Zero override ({formatCourseFee("0.00", currencyCode)})
                </Badge>
              ) : (
                <Badge variant="secondary">
                  Override ({formatCourseFee(branch.fee_override ?? "0.00", currencyCode)})
                </Badge>
              )
            ) : (
              <span>Inherited from base fee</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="text-right">
            <p className="text-[11px] text-muted-foreground">Effective fee</p>
            <p className="text-sm font-semibold tabular-nums text-foreground">
              {formatCourseFee(branch.effective_fee, currencyCode)}
            </p>
          </div>
          {canManagePricing && !editing ? (
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => {
                setPriceInput(branch.fee_override ?? "")
                setRowError(null)
                setEditing(true)
              }}
            >
              <PencilIcon className="size-3" />
              Edit price
            </Button>
          ) : null}
        </div>
      </div>

      {editing ? (
        <div className="space-y-2 border-t pt-2.5">
          {rowError ? (
            <Alert
              variant="destructive"
              className="border-destructive/30 bg-destructive/5 py-2"
            >
              <CircleAlertIcon />
              <AlertDescription className="text-xs">
                {rowError}
              </AlertDescription>
            </Alert>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={priceInput}
              onChange={(event) => setPriceInput(event.target.value)}
              inputMode="decimal"
              placeholder="Enter price or blank to inherit"
              disabled={pricingMutation.isPending}
              aria-label={`Branch fee for ${branch.branch_name}`}
              className="w-48"
            />
            <Button
              type="button"
              size="xs"
              disabled={pricingMutation.isPending}
              onClick={handleSaveCustomPrice}
            >
              {pricingMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : null}
              Save price
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="xs"
              disabled={pricingMutation.isPending}
              onClick={() => void submitFeeOverride(0)}
            >
              Set free (0)
            </Button>
            {branch.is_fee_overridden ? (
              <Button
                type="button"
                variant="outline"
                size="xs"
                disabled={pricingMutation.isPending}
                onClick={() => void submitFeeOverride(null)}
              >
                Reset to base fee
              </Button>
            ) : null}
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={pricingMutation.isPending}
              onClick={() => {
                setRowError(null)
                setEditing(false)
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function CourseBranchesTab({
  course,
  capabilities,
  availableBranches,
  currencyCode,
}: {
  course: AcademicCourseDetail
  capabilities: CourseCapabilities
  availableBranches: readonly BranchSummary[]
  currencyCode: string
}) {
  const [configuringAvailability, setConfiguringAvailability] = useState(false)

  const branchesQuery = useCourseBranches(course.id, { enabled: true })
  const data = branchesQuery.data
  const branches = data?.branches ?? course.branches
  const availabilityType =
    data?.branch_availability_type ?? course.branch_availability_type
  const baseFee = data?.base_fee ?? course.base_fee

  const canManageAvailability = capabilities.canManageCourseAvailability(course)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/20 p-3.5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Availability mode
            </span>
            <CourseAvailabilityBadge type={availabilityType} />
          </div>
          <p className="text-xs text-muted-foreground">
            Base fee:{" "}
            <span className="font-medium tabular-nums text-foreground">
              {formatCourseFee(baseFee, currencyCode)}
            </span>
            . Branch overrides take precedence; clearing an override restores the
            base fee.
          </p>
        </div>
        {canManageAvailability && !configuringAvailability ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setConfiguringAvailability(true)}
          >
            <PencilIcon />
            Configure availability
          </Button>
        ) : null}
      </div>

      {!capabilities.hasAllBranchScope && capabilities.canManage ? (
        <Alert>
          <CircleAlertIcon />
          <AlertDescription className="text-xs">
            Institute-wide availability changes require all-branch
            authorization. You can update individual pricing for your
            accessible active branches below.
          </AlertDescription>
        </Alert>
      ) : null}

      {configuringAvailability && canManageAvailability ? (
        <BranchAvailabilityConfigEditor
          courseId={course.id}
          initialMode={availabilityType}
          initialBranches={branches}
          availableBranches={availableBranches}
          currencyCode={currencyCode}
          baseFee={baseFee}
          onClose={() => setConfiguringAvailability(false)}
        />
      ) : null}

      {branchesQuery.isPending ? (
        <div className="space-y-2.5">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : branchesQuery.isError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {getCourseErrorMessage(
                branchesQuery.error,
                "Couldn't load course branch pricing."
              )}
            </span>
            <Button
              variant="outline"
              size="xs"
              onClick={() => void branchesQuery.refetch()}
            >
              <RefreshCwIcon />
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : branches.length === 0 ? (
        <div className="rounded-lg border border-dashed px-4 py-8 text-center">
          <MapPinIcon className="mx-auto mb-2 size-5 text-muted-foreground" />
          <p className="text-sm font-medium">No visible active branches</p>
          <p className="mt-1 text-xs text-muted-foreground">
            This course is not currently available at any active branch visible
            to your account.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {branches.map((branch) => (
            <BranchPricingRow
              key={`${branch.branch_id}-${branch.effective_fee}-${branch.fee_override ?? "inherited"}`}
              courseId={course.id}
              branch={branch}
              baseFee={baseFee}
              currencyCode={currencyCode}
              canManagePricing={capabilities.canManageBranchPricingForCourse(
                course,
                branch
              )}
              isInScope={capabilities.isBranchInScope(branch.branch_id)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function CourseSubjectsTab({
  course,
  capabilities,
}: {
  course: AcademicCourseDetail
  capabilities: CourseCapabilities
}) {
  const [subjectActionError, setSubjectActionError] = useState<string | null>(
    null
  )

  const subjectsQuery = useCourseSubjects(course.id, { enabled: true })
  const assignMutation = useAssignCourseSubject()
  const reorderMutation = useReorderCourseSubjects()
  const removeMutation = useRemoveCourseSubject()

  const subjects: readonly CourseSubjectItem[] =
    subjectsQuery.data?.subjects ?? course.subjects

  const isMutating =
    assignMutation.isPending ||
    reorderMutation.isPending ||
    removeMutation.isPending

  const canManageSubjects = capabilities.canManageCourseSubjects(course)

  const assignedSubjectIds = useMemo(
    () => subjects.map((subject) => subject.subject_id),
    [subjects]
  )

  const disabledSubjectReasons = useMemo(() => {
    const map = new Map<string, string>()
    for (const subject of subjects) {
      map.set(subject.subject_id, "Already assigned to this course")
    }
    return map
  }, [subjects])

  async function handleAssignSubject(subjectId: string, subjectName: string) {
    setSubjectActionError(null)
    const nextSortOrder =
      subjects.length === 0
        ? 0
        : Math.max(...subjects.map((item) => item.sort_order)) + 1

    try {
      await assignMutation.mutateAsync({
        courseId: course.id,
        input: {
          subject_id: subjectId,
          sort_order: nextSortOrder,
        },
      })
      toast.success(`Assigned "${subjectName}" to ${course.name}`)
    } catch (error) {
      const message = getCourseErrorMessage(
        error,
        "Couldn't assign subject to course."
      )
      setSubjectActionError(message)
      toast.error(message)
    }
  }

  async function handleMoveSubject(index: number, direction: -1 | 1) {
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= subjects.length) {
      return
    }
    setSubjectActionError(null)

    const reordered = [...subjects]
    const [moved] = reordered.splice(index, 1)
    reordered.splice(targetIndex, 0, moved)

    try {
      await reorderMutation.mutateAsync({
        courseId: course.id,
        input: {
          subjects: reordered.map((item, idx) => ({
            subject_id: item.subject_id,
            sort_order: idx,
          })),
        },
      })
      toast.success("Updated subject order")
    } catch (error) {
      const message = getCourseErrorMessage(
        error,
        "Couldn't reorder course subjects."
      )
      setSubjectActionError(message)
      toast.error(message)
    }
  }

  async function handleRemoveSubject(subject: CourseSubjectItem) {
    setSubjectActionError(null)
    try {
      await removeMutation.mutateAsync({
        courseId: course.id,
        subjectId: subject.subject_id,
      })
      toast.success(`Removed "${subject.name}" from ${course.name}`)
    } catch (error) {
      const message = getCourseErrorMessage(
        error,
        "Couldn't remove subject from course."
      )
      setSubjectActionError(message)
      toast.error(message)
    }
  }

  return (
    <div className="space-y-4">
      {subjectActionError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertDescription>{subjectActionError}</AlertDescription>
        </Alert>
      ) : null}

      {!capabilities.hasAllBranchScope && capabilities.canManage ? (
        <Alert>
          <CircleAlertIcon />
          <AlertDescription className="text-xs">
            All-branch authorization is required to assign, reorder, or remove
            course subjects.
          </AlertDescription>
        </Alert>
      ) : null}

      {subjectsQuery.isPending ? (
        <div className="space-y-2">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : subjectsQuery.isError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {getCourseErrorMessage(
                subjectsQuery.error,
                "Couldn't load course subjects."
              )}
            </span>
            <Button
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
        <div className="rounded-lg border border-dashed px-4 py-8 text-center">
          <LayersIcon className="mx-auto mb-2 size-5 text-muted-foreground" />
          <p className="text-sm font-medium">No subjects assigned</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Courses can run without subjects, or you can assign active subjects
            below.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {subjects.map((subject, index) => (
            <div
              key={subject.subject_id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2.5"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge variant="outline" className="font-mono text-[10px]">
                    #{index + 1} (order {subject.sort_order})
                  </Badge>
                  <SubjectCodeBadge code={subject.code} />
                  <span className="truncate text-sm font-medium">
                    {subject.name}
                  </span>
                  <SubjectStatusBadge status={subject.status} />
                </div>
                {subject.description ? (
                  <p className="line-clamp-1 text-xs text-muted-foreground">
                    {subject.description}
                  </p>
                ) : null}
              </div>

              {canManageSubjects ? (
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={isMutating || index === 0}
                    aria-label={`Move ${subject.name} up`}
                    onClick={() => void handleMoveSubject(index, -1)}
                  >
                    <ArrowUpIcon className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={isMutating || index === subjects.length - 1}
                    aria-label={`Move ${subject.name} down`}
                    onClick={() => void handleMoveSubject(index, 1)}
                  >
                    <ArrowDownIcon className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={isMutating}
                    aria-label={`Remove ${subject.name}`}
                    onClick={() => void handleRemoveSubject(subject)}
                  >
                    <Trash2Icon className="size-3.5 text-destructive" />
                  </Button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}

      {canManageSubjects ? (
        <>
          <Separator />
          <div className="space-y-2.5">
            <div>
              <h4 className="text-sm font-medium">Assign existing subject</h4>
              <p className="text-xs text-muted-foreground">
                Select an active subject from your institute catalog to append
                it to this course.
              </p>
            </div>
            {capabilities.canReadSubjects ? (
              <SubjectSelector
                selectedIds={assignedSubjectIds}
                disabledSubjectReasons={disabledSubjectReasons}
                disabled={isMutating}
                emptyHint="No active subjects found in this institute."
                onSelect={(subject) => {
                  if (!assignedSubjectIds.includes(subject.id)) {
                    void handleAssignSubject(subject.id, subject.name)
                  }
                }}
              />
            ) : (
              <Alert>
                <AlertDescription className="text-xs">
                  Viewing the subject catalog requires{" "}
                  <code>academic.subjects.read</code> permission.
                </AlertDescription>
              </Alert>
            )}
          </div>
        </>
      ) : null}
    </div>
  )
}

function CourseDetailsBody({
  courseId,
  initialTab,
  currencyCode,
  capabilities,
  availableBranches,
  onOpenChange,
  onEdit,
  onLifecycleAction,
}: {
  courseId: string
  initialTab: CourseDetailsTab
  currencyCode: string
  capabilities: CourseCapabilities
  availableBranches: readonly BranchSummary[]
  onOpenChange: (open: boolean) => void
  onEdit: (courseId: string) => void
  onLifecycleAction: (
    course: AcademicCourse,
    action: CourseLifecycleAction
  ) => void
}) {
  const [activeTab, setActiveTab] = useState<CourseDetailsTab>(initialTab)
  const detailQuery = useCourseDetails(courseId, { enabled: true })
  const course = detailQuery.data

  const canEdit = course ? capabilities.canEditCourse(course) : false
  const canDeactivate = course ? capabilities.canDeactivateCourse(course) : false
  const canReactivate = course ? capabilities.canReactivateCourse(course) : false
  const canArchive = course ? capabilities.canArchiveCourse(course) : false

  return (
    <>
      <SheetHeader className="border-b pb-4">
        {detailQuery.isPending ? (
          <div className="space-y-2 pr-8">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-4 w-32" />
          </div>
        ) : course ? (
          <div className="space-y-2 pr-8">
            <div className="flex flex-wrap items-center gap-2">
              <SheetTitle>{course.name}</SheetTitle>
              <CourseCodeBadge code={course.code} />
              <CourseStatusBadge status={course.status} />
            </div>
            <SheetDescription className="flex flex-wrap items-center gap-2">
              <CourseAvailabilityBadge type={course.branch_availability_type} />
              <span>
                Base fee {formatCourseFee(course.base_fee, currencyCode)}
              </span>
              {course.duration_value !== null ? (
                <>
                  <span>&middot;</span>
                  <span>
                    {formatCourseDuration(
                      course.duration_value,
                      course.duration_unit
                    )}
                  </span>
                </>
              ) : null}
            </SheetDescription>
          </div>
        ) : (
          <div className="pr-8">
            <SheetTitle>Course details</SheetTitle>
            <SheetDescription>
              Inspect course details, branch pricing, and assigned subjects.
            </SheetDescription>
          </div>
        )}
      </SheetHeader>

      {course ? (
        <div
          role="tablist"
          aria-label="Course sections"
          className="flex items-center gap-1 border-b px-4 py-2"
        >
          {(
            [
              { id: "overview", label: "Overview" },
              {
                id: "branches",
                label: `Branches & pricing (${course.branches.length})`,
              },
              {
                id: "subjects",
                label: `Subjects (${course.subjects.length})`,
              },
            ] as const
          ).map((tab) => {
            const isSelected = activeTab === tab.id
            return (
              <Button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                variant={isSelected ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </Button>
            )
          })}
        </div>
      ) : null}

      <div className="flex-1 space-y-5 overflow-y-auto px-4 py-3">
        {detailQuery.isPending ? (
          <div className="space-y-4">
            <Skeleton className="h-24 w-full" />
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
                {getCourseErrorMessage(
                  detailQuery.error,
                  "Unable to load course details."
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
        ) : course ? (
          activeTab === "overview" ? (
            <>
              <div className="space-y-3">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  <BookOpenIcon className="size-3.5" />
                  Course definition
                </h3>
                <div className="grid gap-4 rounded-lg border bg-muted/20 p-3.5 sm:grid-cols-2">
                  <DetailRow label="Course name" value={course.name} />
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Generated code
                    </p>
                    <div>
                      <CourseCodeBadge code={course.code} />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Backend status
                    </p>
                    <div>
                      <CourseStatusBadge status={course.status} />
                    </div>
                  </div>
                  <DetailRow
                    label="Duration"
                    value={formatCourseDuration(
                      course.duration_value,
                      course.duration_unit
                    )}
                  />
                  <DetailRow
                    label="Base fee"
                    value={formatCourseFee(course.base_fee, currencyCode)}
                  />
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Branch availability
                    </p>
                    <div>
                      <CourseAvailabilityBadge
                        type={course.branch_availability_type}
                      />
                    </div>
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <p className="text-xs font-medium text-muted-foreground">
                      Description
                    </p>
                    <p className="whitespace-pre-wrap break-words text-sm text-foreground">
                      {course.description ?? "No description provided."}
                    </p>
                  </div>
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  <Building2Icon className="size-3.5" />
                  Record metadata
                </h3>
                <div className="grid gap-4 rounded-lg border bg-muted/20 p-3.5 sm:grid-cols-2">
                  <DetailRow
                    label="Created at"
                    value={formatCourseTimestamp(course.created_at)}
                  />
                  <DetailRow
                    label="Last updated"
                    value={formatCourseTimestamp(course.updated_at)}
                  />
                  <div className="space-y-1 sm:col-span-2">
                    <p className="text-xs font-medium text-muted-foreground">
                      Course ID
                    </p>
                    <p className="break-all font-mono text-xs text-muted-foreground">
                      {course.id}
                    </p>
                  </div>
                </div>
              </div>
            </>
          ) : activeTab === "branches" ? (
            <CourseBranchesTab
              course={course}
              capabilities={capabilities}
              availableBranches={availableBranches}
              currencyCode={currencyCode}
            />
          ) : (
            <CourseSubjectsTab course={course} capabilities={capabilities} />
          )
        ) : null}
      </div>

      {course ? (
        <SheetFooter className="border-t pt-4">
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <Link href={`/materials?course_id=${course.id}`} className="inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-[0.8rem] font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <BookOpenCheckIcon className="size-3.5" />
              Course materials
            </Link>
            <div className="flex flex-wrap items-center justify-end gap-2">
            {canEdit ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  onOpenChange(false)
                  onEdit(course.id)
                }}
              >
                <PencilIcon />
                Edit
              </Button>
            ) : null}
            {canDeactivate ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onLifecycleAction(course, "deactivate")}
              >
                <PowerIcon />
                Deactivate
              </Button>
            ) : null}
            {canReactivate ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onLifecycleAction(course, "reactivate")}
              >
                <RotateCcwIcon />
                Reactivate
              </Button>
            ) : null}
            {canArchive ? (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => onLifecycleAction(course, "archive")}
              >
                <ArchiveIcon />
                Archive
              </Button>
            ) : null}
            <Button
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
            >
              Close
            </Button>
            </div>
          </div>
        </SheetFooter>
      ) : null}
    </>
  )
}

export function CourseDetailsSheet({
  courseId,
  open,
  initialTab = "overview",
  currencyCode = "INR",
  onOpenChange,
  capabilities,
  availableBranches,
  onEdit,
  onLifecycleAction,
}: CourseDetailsSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-2xl">
        {open && courseId ? (
          <CourseDetailsBody
            key={`${courseId}-${initialTab}`}
            courseId={courseId}
            initialTab={initialTab}
            currencyCode={currencyCode}
            capabilities={capabilities}
            availableBranches={availableBranches}
            onOpenChange={onOpenChange}
            onEdit={onEdit}
            onLifecycleAction={onLifecycleAction}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
