"use client"

import { useMemo, useState } from "react"
import {
  CircleAlertIcon,
  Loader2Icon,
  SearchIcon,
  UsersIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { useBatchesList } from "@/features/batches"

import { getExamErrorMessage } from "../errors"
import { useReplaceExamBatches } from "../hooks/use-exam-mutations"
import type { ExamCapabilities } from "../permissions"
import { EXAM_BATCHES_MAX_COUNT } from "../schema"
import type { AcademicExam } from "../types"

type ExamBatchesSectionProps = {
  exam: AcademicExam
  capabilities: ExamCapabilities
}

export function ExamBatchesSection({
  exam,
  capabilities,
}: ExamBatchesSectionProps) {
  const canEdit = capabilities.canEditDraft(exam)
  const [search, setSearch] = useState("")
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    exam.batches.map((batch) => batch.id)
  )
  const [submitError, setSubmitError] = useState<string | null>(null)

  const replaceMutation = useReplaceExamBatches()

  const serverIdsKey = useMemo(
    () =>
      exam.batches
        .map((batch) => batch.id)
        .sort()
        .join(","),
    [exam.batches]
  )

  const batchesQuery = useBatchesList(
    { limit: 100 },
    { enabled: canEdit && capabilities.canReadBatches }
  )

  const options = useMemo(() => {
    const byId = new Map<
      string,
      {
        id: string
        code: string
        name: string
        status: string
        courseName: string | null
        branchName: string | null
        eligible: boolean
      }
    >()

    for (const batch of batchesQuery.data?.data.batches ?? []) {
      byId.set(batch.id, {
        id: batch.id,
        code: batch.code,
        name: batch.name,
        status: batch.status,
        courseName: batch.course.name,
        branchName: batch.branch.name,
        eligible:
          (batch.status === "upcoming" || batch.status === "active") &&
          batch.course.status === "active",
      })
    }

    for (const batch of exam.batches) {
      if (!byId.has(batch.id)) {
        const course = exam.courses.find((item) => item.id === batch.course_id)
        byId.set(batch.id, {
          id: batch.id,
          code: batch.code,
          name: batch.name,
          status: batch.status,
          courseName: course?.name ?? null,
          branchName: null,
          eligible:
            (batch.status === "upcoming" || batch.status === "active") &&
            (!course || course.status === "active"),
        })
      }
    }

    const query = search.trim().toLowerCase()
    const list = [...byId.values()].sort((a, b) => a.name.localeCompare(b.name))
    if (!query) return list
    return list.filter(
      (item) =>
        item.name.toLowerCase().includes(query) ||
        item.code.toLowerCase().includes(query) ||
        (item.courseName?.toLowerCase().includes(query) ?? false) ||
        (item.branchName?.toLowerCase().includes(query) ?? false)
    )
  }, [batchesQuery.data?.data.batches, exam.batches, exam.courses, search])

  const isDirty = useMemo(() => {
    const nextKey = [...selectedIds].sort().join(",")
    return nextKey !== serverIdsKey
  }, [selectedIds, serverIdsKey])

  function toggleBatch(batchId: string, checked: boolean) {
    setSubmitError(null)
    setSelectedIds((prev) => {
      if (checked) {
        if (prev.includes(batchId)) return prev
        if (prev.length >= EXAM_BATCHES_MAX_COUNT) {
          setSubmitError(
            `At most ${EXAM_BATCHES_MAX_COUNT} batches can participate in an examination.`
          )
          return prev
        }
        return [...prev, batchId]
      }
      return prev.filter((id) => id !== batchId)
    })
  }

  async function handleSave() {
    setSubmitError(null)
    try {
      await replaceMutation.mutateAsync({
        examId: exam.id,
        batches: selectedIds,
      })
      toast.success("Participating batches updated.")
    } catch (error) {
      setSubmitError(getExamErrorMessage(error))
    }
  }

  if (!canEdit) {
    if (exam.batches.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center rounded-md border border-dashed px-6 py-10 text-center">
          <UsersIcon className="mb-2 size-6 text-muted-foreground" />
          <p className="text-sm font-medium">No participating batches</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {exam.status === "draft"
              ? "No batches have been assigned to this draft examination yet."
              : "This examination has no participating batches."}
          </p>
        </div>
      )
    }

    return (
      <div className="space-y-2">
        {exam.batches.map((batch) => {
          const course = exam.courses.find((item) => item.id === batch.course_id)
          return (
            <div
              key={batch.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{batch.name}</span>
                  <Badge variant="outline" className="font-mono text-xs">
                    {batch.code}
                  </Badge>
                </div>
                {course ? (
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Course: {course.name} ({course.code})
                  </p>
                ) : null}
              </div>
              <Badge variant="secondary" className="capitalize">
                {batch.status}
              </Badge>
            </div>
          )
        })}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Select upcoming or active batches in active courses. Professors can only
          assign batches they actively teach during the exam period.
        </p>
        <Badge variant="outline" className="tabular-nums">
          {selectedIds.length} / {EXAM_BATCHES_MAX_COUNT} selected
        </Badge>
      </div>

      {!capabilities.canReadBatches ? (
        <Alert>
          <CircleAlertIcon />
          <AlertDescription>
            You do not have permission to browse institute batches
            (`academic.batches.read`). Existing linked batches are shown below.
          </AlertDescription>
        </Alert>
      ) : null}

      {submitError ? (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertDescription>{submitError}</AlertDescription>
        </Alert>
      ) : null}

      <div className="relative">
        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          aria-label="Search batches"
          placeholder="Search batches by name, code, course, or branch"
          className="pl-9"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      {batchesQuery.isPending && capabilities.canReadBatches ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-14 w-full" />
          ))}
        </div>
      ) : batchesQuery.isError ? (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{getExamErrorMessage(batchesQuery.error)}</span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => batchesQuery.refetch()}
            >
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : options.length === 0 ? (
        <div className="rounded-md border border-dashed px-6 py-8 text-center text-sm text-muted-foreground">
          No batches match your search.
        </div>
      ) : (
        <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
          {options.map((batch) => {
            const checked = selectedIds.includes(batch.id)
            const disabled =
              replaceMutation.isPending || (!checked && !batch.eligible)
            return (
              <label
                key={batch.id}
                className="flex cursor-pointer items-start justify-between gap-3 rounded-md border p-3 transition-colors hover:bg-muted/40 has-[[data-disabled]]:cursor-not-allowed has-[[data-disabled]]:opacity-60"
              >
                <div className="flex items-start gap-3">
                  <Checkbox
                    checked={checked}
                    disabled={disabled}
                    onCheckedChange={(value) =>
                      toggleBatch(batch.id, Boolean(value))
                    }
                    className="mt-0.5"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium">{batch.name}</span>
                      <Badge variant="outline" className="font-mono text-xs">
                        {batch.code}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {[batch.courseName, batch.branchName]
                        .filter(Boolean)
                        .join(" · ") || "Linked batch"}
                    </p>
                    {!batch.eligible ? (
                      <p className="mt-0.5 text-xs text-amber-700 dark:text-amber-400">
                        Not eligible for scheduling (requires upcoming/active
                        batch in an active course).
                      </p>
                    ) : null}
                  </div>
                </div>
                <Badge variant="secondary" className="shrink-0 capitalize">
                  {batch.status}
                </Badge>
              </label>
            )
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 border-t pt-4">
        <Button
          type="button"
          variant="outline"
          disabled={!isDirty || replaceMutation.isPending}
          onClick={() => {
            setSelectedIds(exam.batches.map((batch) => batch.id))
            setSubmitError(null)
          }}
        >
          Reset
        </Button>
        <Button
          type="button"
          disabled={!isDirty || replaceMutation.isPending}
          onClick={handleSave}
        >
          {replaceMutation.isPending ? (
            <Loader2Icon className="animate-spin" />
          ) : null}
          Save batches
        </Button>
      </div>
    </div>
  )
}
