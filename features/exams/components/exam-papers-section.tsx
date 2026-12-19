"use client"

import { useMemo, useState } from "react"
import { useQueries } from "@tanstack/react-query"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CalendarClockIcon,
  CircleAlertIcon,
  Loader2Icon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { courseQueryKeys } from "@/features/courses"
import { getCourseSubjects } from "@/features/courses/api"
import { useInstitute } from "@/features/institutes"
import {
  instituteDateTimeToIso,
  localDate,
  localDateTime,
} from "@/features/lectures/date-utils"
import { useSubjectsList } from "@/features/subjects"

import { getExamErrorMessage } from "../errors"
import { useReplaceExamPapers } from "../hooks/use-exam-mutations"
import type { ExamCapabilities } from "../permissions"
import {
  EXAM_MAX_MARKS_LIMIT,
  EXAM_PAPERS_MAX_COUNT,
  EXAM_PAPER_INSTRUCTIONS_MAX_LENGTH,
  EXAM_PAPER_TITLE_MAX_LENGTH,
  replaceExamPapersPayloadSchema,
} from "../schema"
import type { AcademicExam, ExamPaper, ExamPaperInput } from "../types"
import { formatExamTimestamp, formatMarks } from "./exam-status-badge"

type PaperDraftRow = {
  key: string
  subject_id: string
  title: string
  max_marks: string
  passing_marks: string
  starts_at: string
  ends_at: string
  instructions: string
}

const NO_SUBJECT_VALUE = "__none__"

function createDraftKey() {
  return `paper-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function paperToDraft(paper: ExamPaper, timezone: string): PaperDraftRow {
  let startsLocal = ""
  let endsLocal = ""
  try {
    if (paper.starts_at) startsLocal = localDateTime(paper.starts_at, timezone)
    if (paper.ends_at) endsLocal = localDateTime(paper.ends_at, timezone)
  } catch {
    startsLocal = ""
    endsLocal = ""
  }
  return {
    key: paper.id,
    subject_id: paper.subject_id ?? NO_SUBJECT_VALUE,
    title: paper.title,
    max_marks: String(paper.max_marks),
    passing_marks:
      paper.passing_marks === null ? "" : String(paper.passing_marks),
    starts_at: startsLocal,
    ends_at: endsLocal,
    instructions: paper.instructions ?? "",
  }
}

function createEmptyDraft(): PaperDraftRow {
  return {
    key: createDraftKey(),
    subject_id: NO_SUBJECT_VALUE,
    title: "",
    max_marks: "100",
    passing_marks: "",
    starts_at: "",
    ends_at: "",
    instructions: "",
  }
}

type ExamPapersSectionProps = {
  exam: AcademicExam
  capabilities: ExamCapabilities
  instituteTimezone: string
}

export function ExamPapersSection({
  exam,
  capabilities,
  instituteTimezone,
}: ExamPapersSectionProps) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const canEdit = capabilities.canEditDraft(exam)
  const [rows, setRows] = useState<PaperDraftRow[]>(() =>
    exam.papers.map((paper) => paperToDraft(paper, instituteTimezone))
  )
  const [isDirty, setIsDirty] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({})

  const replaceMutation = useReplaceExamPapers()

  const subjectsQuery = useSubjectsList(
    { status: "active", limit: 100 },
    { enabled: capabilities.canReadSubjects }
  )

  const courseIds = useMemo(
    () => [...new Set(exam.courses.map((course) => course.id))],
    [exam.courses]
  )

  const courseSubjectsQueries = useQueries({
    queries: courseIds.map((courseId) => ({
      queryKey: courseQueryKeys.subjects(instituteId, courseId),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        getCourseSubjects(instituteId!, courseId, { signal }),
      enabled:
        Boolean(instituteId) &&
        isReady &&
        !isSwitching &&
        canEdit &&
        capabilities.canReadCourses &&
        courseIds.length > 0,
      staleTime: 30_000,
    })),
  })

  const subjectLookup = useMemo(() => {
    const map = new Map<string, { id: string; code: string; name: string }>()
    for (const subject of subjectsQuery.data?.data.subjects ?? []) {
      map.set(subject.id, {
        id: subject.id,
        code: subject.code,
        name: subject.name,
      })
    }
    for (const query of courseSubjectsQueries) {
      for (const item of query.data?.subjects ?? []) {
        if (!map.has(item.subject_id)) {
          map.set(item.subject_id, {
            id: item.subject_id,
            code: item.code,
            name: item.name,
          })
        }
      }
    }
    return map
  }, [courseSubjectsQueries, subjectsQuery.data?.data.subjects])

  const compatibleSubjectIds = useMemo(() => {
    if (courseIds.length === 0 || !capabilities.canReadCourses) return null
    if (courseSubjectsQueries.some((query) => !query.isSuccess)) return null
    const sets = courseSubjectsQueries.map(
      (query) =>
        new Set(
          (query.data?.subjects ?? [])
            .filter((item) => item.status === "active")
            .map((item) => item.subject_id)
        )
    )
    const [first, ...rest] = sets
    if (!first) return new Set<string>()
    return new Set([...first].filter((id) => rest.every((set) => set.has(id))))
  }, [capabilities.canReadCourses, courseIds.length, courseSubjectsQueries])

  const selectableSubjects = useMemo(() => {
    const allActive = [...subjectLookup.values()].sort((a, b) =>
      a.name.localeCompare(b.name)
    )
    if (!compatibleSubjectIds) return allActive
    return allActive.filter((subject) => compatibleSubjectIds.has(subject.id))
  }, [compatibleSubjectIds, subjectLookup])

  function updateRow(key: string, patch: Partial<PaperDraftRow>) {
    setRows((prev) =>
      prev.map((row) => (row.key === key ? { ...row, ...patch } : row))
    )
    setIsDirty(true)
    setSubmitError(null)
    setRowErrors((prev) => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  function addRow() {
    if (rows.length >= EXAM_PAPERS_MAX_COUNT) {
      setSubmitError(`At most ${EXAM_PAPERS_MAX_COUNT} papers can be added.`)
      return
    }
    setRows((prev) => [...prev, createEmptyDraft()])
    setIsDirty(true)
    setSubmitError(null)
  }

  function removeRow(key: string) {
    setRows((prev) => prev.filter((row) => row.key !== key))
    setIsDirty(true)
    setSubmitError(null)
    setRowErrors((prev) => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  function moveRow(index: number, direction: -1 | 1) {
    const target = index + direction
    if (target < 0 || target >= rows.length) return
    setRows((prev) => {
      const next = [...prev]
      const [moved] = next.splice(index, 1)
      next.splice(target, 0, moved)
      return next
    })
    setIsDirty(true)
  }

  async function handleSave() {
    setSubmitError(null)
    const nextRowErrors: Record<string, string> = {}
    const payloadPapers: ExamPaperInput[] = []

    rows.forEach((row, index) => {
      const title = row.title.trim()
      if (!title) {
        nextRowErrors[row.key] = "Paper title is required."
        return
      }
      if (title.length > EXAM_PAPER_TITLE_MAX_LENGTH) {
        nextRowErrors[row.key] =
          `Paper title must be at most ${EXAM_PAPER_TITLE_MAX_LENGTH} characters.`
        return
      }

      const maxMarks = Number(row.max_marks)
      if (
        !row.max_marks.trim() ||
        !Number.isFinite(maxMarks) ||
        maxMarks <= 0 ||
        maxMarks > EXAM_MAX_MARKS_LIMIT
      ) {
        nextRowErrors[row.key] =
          `Max marks must be between 0.01 and ${EXAM_MAX_MARKS_LIMIT}.`
        return
      }

      let passingMarks: number | null = null
      if (row.passing_marks.trim() !== "") {
        const parsedPassing = Number(row.passing_marks)
        if (
          !Number.isFinite(parsedPassing) ||
          parsedPassing < 0 ||
          parsedPassing > maxMarks
        ) {
          nextRowErrors[row.key] =
            "Passing marks must be between 0 and max marks."
          return
        }
        passingMarks = parsedPassing
      }

      const hasStart = row.starts_at.trim() !== ""
      const hasEnd = row.ends_at.trim() !== ""
      if (hasStart !== hasEnd) {
        nextRowErrors[row.key] =
          "Provide both a start time and an end time, or leave both blank."
        return
      }

      let startsAtIso: string | null = null
      let endsAtIso: string | null = null
      if (hasStart && hasEnd) {
        try {
          startsAtIso = instituteDateTimeToIso(row.starts_at, instituteTimezone)
          endsAtIso = instituteDateTimeToIso(row.ends_at, instituteTimezone)
        } catch (error) {
          nextRowErrors[row.key] =
            error instanceof Error
              ? error.message
              : "Enter valid start and end times."
          return
        }
        if (new Date(endsAtIso) <= new Date(startsAtIso)) {
          nextRowErrors[row.key] = "End time must be after start time."
          return
        }
        const startDay = localDate(startsAtIso, instituteTimezone)
        const endDay = localDate(endsAtIso, instituteTimezone)
        if (
          startDay < exam.start_date ||
          startDay > exam.end_date ||
          endDay < exam.start_date ||
          endDay > exam.end_date
        ) {
          nextRowErrors[row.key] =
            `Paper date must fall between ${exam.start_date} and ${exam.end_date} (${instituteTimezone.replaceAll("_", " ")}).`
          return
        }
      }

      const subjectId =
        row.subject_id && row.subject_id !== NO_SUBJECT_VALUE
          ? row.subject_id
          : null
      const instructions = row.instructions.trim()

      payloadPapers.push({
        subject_id: subjectId,
        title,
        max_marks: maxMarks,
        passing_marks: passingMarks,
        starts_at: startsAtIso,
        ends_at: endsAtIso,
        instructions: instructions ? instructions : null,
        sort_order: index,
      })
    })

    if (Object.keys(nextRowErrors).length > 0) {
      setRowErrors(nextRowErrors)
      setSubmitError("Fix the highlighted paper errors before saving.")
      return
    }

    const parsed = replaceExamPapersPayloadSchema.safeParse({
      papers: payloadPapers,
    })
    if (!parsed.success) {
      setSubmitError(
        parsed.error.issues[0]?.message ?? "Review the paper details."
      )
      return
    }

    try {
      const result = await replaceMutation.mutateAsync({
        examId: exam.id,
        papers: parsed.data.papers,
      })
      setRows(
        result.exam.papers.map((paper) =>
          paperToDraft(paper, instituteTimezone)
        )
      )
      setIsDirty(false)
      toast.success("Examination papers saved.")
    } catch (error) {
      setSubmitError(getExamErrorMessage(error))
    }
  }

  if (!canEdit) {
    if (exam.papers.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center rounded-md border border-dashed px-6 py-10 text-center">
          <CalendarClockIcon className="mb-2 size-6 text-muted-foreground" />
          <p className="text-sm font-medium">No papers scheduled</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {exam.status === "draft"
              ? "Add papers and schedules before scheduling this examination."
              : "No papers are attached to this examination."}
          </p>
        </div>
      )
    }

    return (
      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">#</TableHead>
              <TableHead>Paper</TableHead>
              <TableHead>Subject</TableHead>
              <TableHead>Schedule ({instituteTimezone.replaceAll("_", " ")})</TableHead>
              <TableHead className="text-right">Marks</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {exam.papers.map((paper, index) => {
              const subject = paper.subject_id
                ? subjectLookup.get(paper.subject_id)
                : null
              return (
                <TableRow key={paper.id}>
                  <TableCell className="tabular-nums text-muted-foreground">
                    {index + 1}
                  </TableCell>
                  <TableCell>
                    <p className="font-medium">{paper.title}</p>
                    {paper.instructions ? (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {paper.instructions}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {subject
                      ? `${subject.name} (${subject.code})`
                      : paper.subject_id
                        ? paper.subject_id.slice(0, 8)
                        : "General"}
                  </TableCell>
                  <TableCell className="text-sm">
                    {paper.starts_at && paper.ends_at ? (
                      <div className="space-y-0.5 tabular-nums">
                        <p>
                          {formatExamTimestamp(
                            paper.starts_at,
                            instituteTimezone
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          to{" "}
                          {formatExamTimestamp(
                            paper.ends_at,
                            instituteTimezone
                          )}
                        </p>
                      </div>
                    ) : (
                      <span className="text-muted-foreground">Not scheduled</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    <p>{formatMarks(paper.max_marks)}</p>
                    {paper.passing_marks !== null ? (
                      <p className="text-xs text-muted-foreground">
                        Pass: {formatMarks(paper.passing_marks)}
                      </p>
                    ) : null}
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Times use{" "}
          <span className="font-medium text-foreground">
            {instituteTimezone.replaceAll("_", " ")}
          </span>
          . Paper dates must fall within {exam.start_date} – {exam.end_date}.
        </p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={replaceMutation.isPending || rows.length >= EXAM_PAPERS_MAX_COUNT}
          onClick={addRow}
        >
          <PlusIcon />
          Add paper
        </Button>
      </div>

      {compatibleSubjectIds && compatibleSubjectIds.size === 0 ? (
        <Alert>
          <CircleAlertIcon />
          <AlertDescription>
            The participating batches&apos; courses do not share any common
            active subject. Papers can still be created without a linked subject.
          </AlertDescription>
        </Alert>
      ) : null}

      {submitError ? (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertDescription>{submitError}</AlertDescription>
        </Alert>
      ) : null}

      {rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-md border border-dashed px-6 py-10 text-center">
          <CalendarClockIcon className="mb-2 size-6 text-muted-foreground" />
          <p className="text-sm font-medium">No papers added yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Add at least one paper and assign its start/end time before
            scheduling this examination.
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="mt-4"
            onClick={addRow}
          >
            <PlusIcon />
            Add first paper
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {rows.map((row, index) => {
            const incompatibleSubject =
              row.subject_id !== NO_SUBJECT_VALUE &&
              compatibleSubjectIds !== null &&
              !compatibleSubjectIds.has(row.subject_id)

            return (
              <div
                key={row.key}
                className="space-y-4 rounded-md border p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="tabular-nums">
                      Paper {index + 1}
                    </Badge>
                    {row.starts_at && row.ends_at ? (
                      <Badge variant="secondary" className="text-xs">
                        Timed
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-xs text-amber-700 dark:text-amber-400">
                        Needs time before scheduling
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Move paper ${index + 1} up`}
                      disabled={index === 0 || replaceMutation.isPending}
                      onClick={() => moveRow(index, -1)}
                    >
                      <ArrowUpIcon />
                    </Button>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Move paper ${index + 1} down`}
                      disabled={
                        index === rows.length - 1 || replaceMutation.isPending
                      }
                      onClick={() => moveRow(index, 1)}
                    >
                      <ArrowDownIcon />
                    </Button>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Remove paper ${index + 1}`}
                      disabled={replaceMutation.isPending}
                      onClick={() => removeRow(row.key)}
                    >
                      <Trash2Icon />
                    </Button>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor={`paper-title-${row.key}`}>
                      Paper title
                    </FieldLabel>
                    <Input
                      id={`paper-title-${row.key}`}
                      maxLength={EXAM_PAPER_TITLE_MAX_LENGTH}
                      placeholder="e.g. Mathematics Paper 1"
                      value={row.title}
                      disabled={replaceMutation.isPending}
                      onChange={(event) =>
                        updateRow(row.key, { title: event.target.value })
                      }
                    />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor={`paper-subject-${row.key}`}>
                      Subject (optional)
                    </FieldLabel>
                    <Select
                      value={row.subject_id}
                      onValueChange={(value) => {
                        if (value) updateRow(row.key, { subject_id: value })
                      }}
                      disabled={replaceMutation.isPending}
                    >
                      <SelectTrigger
                        id={`paper-subject-${row.key}`}
                        className="w-full"
                      >
                        <SelectValue placeholder="No linked subject" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NO_SUBJECT_VALUE}>
                          No linked subject (General)
                        </SelectItem>
                        {selectableSubjects.map((subject) => (
                          <SelectItem key={subject.id} value={subject.id}>
                            {subject.name} ({subject.code})
                          </SelectItem>
                        ))}
                        {incompatibleSubject ? (
                          <SelectItem value={row.subject_id}>
                            {subjectLookup.get(row.subject_id)?.name ??
                              "Incompatible subject"}{" "}
                            (incompatible)
                          </SelectItem>
                        ) : null}
                      </SelectContent>
                    </Select>
                    {incompatibleSubject ? (
                      <p className="text-xs text-amber-700 dark:text-amber-400">
                        This subject is not linked to every participating
                        batch&apos;s course. Change or clear it before
                        scheduling.
                      </p>
                    ) : null}
                  </Field>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor={`paper-max-${row.key}`}>
                      Max marks
                    </FieldLabel>
                    <Input
                      id={`paper-max-${row.key}`}
                      type="number"
                      min="0.01"
                      max={EXAM_MAX_MARKS_LIMIT}
                      step="0.01"
                      value={row.max_marks}
                      disabled={replaceMutation.isPending}
                      onChange={(event) =>
                        updateRow(row.key, { max_marks: event.target.value })
                      }
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor={`paper-pass-${row.key}`}>
                      Passing marks (optional)
                    </FieldLabel>
                    <Input
                      id={`paper-pass-${row.key}`}
                      type="number"
                      min="0"
                      max={EXAM_MAX_MARKS_LIMIT}
                      step="0.01"
                      placeholder="Leave blank if unset"
                      value={row.passing_marks}
                      disabled={replaceMutation.isPending}
                      onChange={(event) =>
                        updateRow(row.key, {
                          passing_marks: event.target.value,
                        })
                      }
                    />
                  </Field>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor={`paper-start-${row.key}`}>
                      Starts at ({instituteTimezone.replaceAll("_", " ")})
                    </FieldLabel>
                    <Input
                      id={`paper-start-${row.key}`}
                      type="datetime-local"
                      value={row.starts_at}
                      disabled={replaceMutation.isPending}
                      onChange={(event) =>
                        updateRow(row.key, { starts_at: event.target.value })
                      }
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor={`paper-end-${row.key}`}>
                      Ends at ({instituteTimezone.replaceAll("_", " ")})
                    </FieldLabel>
                    <Input
                      id={`paper-end-${row.key}`}
                      type="datetime-local"
                      value={row.ends_at}
                      disabled={replaceMutation.isPending}
                      onChange={(event) =>
                        updateRow(row.key, { ends_at: event.target.value })
                      }
                    />
                  </Field>
                </div>

                <Field>
                  <FieldLabel htmlFor={`paper-instructions-${row.key}`}>
                    Instructions (optional)
                  </FieldLabel>
                  <Textarea
                    id={`paper-instructions-${row.key}`}
                    rows={2}
                    maxLength={EXAM_PAPER_INSTRUCTIONS_MAX_LENGTH}
                    placeholder="Paper-specific instructions."
                    value={row.instructions}
                    disabled={replaceMutation.isPending}
                    onChange={(event) =>
                      updateRow(row.key, { instructions: event.target.value })
                    }
                  />
                </Field>

                {rowErrors[row.key] ? (
                  <p className="text-xs font-medium text-destructive">
                    {rowErrors[row.key]}
                  </p>
                ) : null}
              </div>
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
            setRows(
              exam.papers.map((paper) => paperToDraft(paper, instituteTimezone))
            )
            setIsDirty(false)
            setRowErrors({})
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
          Save papers
        </Button>
      </div>
    </div>
  )
}
