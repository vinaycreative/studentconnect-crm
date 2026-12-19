"use client"

import { useEffect, useMemo, useState } from "react"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CircleAlertIcon,
  EyeIcon,
  InfoIcon,
  LibraryIcon,
  Loader2Icon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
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
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useSubjectsList } from "@/features/subjects"
import { cn } from "@/lib/utils"

import { getExamErrorMessage, isRouteUnavailableError } from "../errors"
import { useBankQuestions, useQuestionAnalytics } from "../hooks/use-exam-details"
import { useSetPaperQuestions } from "../hooks/use-exam-mutations"
import type { ExamCapabilities } from "../permissions"
import {
  EXAM_PAPER_QUESTIONS_MAX_COUNT,
  QUESTION_TYPES,
  computeDraftQuestionSummary,
  getQuestionText,
  setPaperQuestionsPayloadSchema,
} from "../schema"
import {
  QUESTION_TYPE_LABELS,
  type AcademicExam,
  type AnalyticsAttemptMode,
  type BankQuestion,
  type PaperQuestionLinkInput,
  type QuestionType,
} from "../types"
import { formatMarks } from "./exam-status-badge"
import { QuestionEditorForm } from "./question-editor-form"
import { QuestionPreviewDialog } from "./question-preview-dialog"
import { QuestionTextPreview } from "./question-text-preview"

type DraftPaperItem = {
  question: BankQuestion
  marks: string
  negative_marks: string
}

type BuilderMode = "paper" | "bank" | "create"

type Props = {
  exam: AcademicExam
  capabilities: ExamCapabilities
}

/**
 * FE-13 Examination Question Builder (used identically for online competitive
 * exams and practice tests — zero separate banks).
 */
export function ExamQuestionsSection({ exam, capabilities }: Props) {
  const isDraft = exam.status === "draft"
  const canAttach =
    capabilities.canEditDraft(exam) && exam.delivery_mode === "online"

  const [selectedPaperId, setSelectedPaperId] = useState<string>(
    exam.papers[0]?.id ?? ""
  )
  const [builderMode, setBuilderMode] = useState<BuilderMode>("paper")

  // In-memory working question lists per paper (never stores answer keys in localStorage)
  const [paperItems, setPaperItems] = useState<Record<string, DraftPaperItem[]>>(
    {}
  )
  const [dirtyPaperIds, setDirtyPaperIds] = useState<Record<string, boolean>>({})
  const [sessionSavedCounts, setSessionSavedCounts] = useState<
    Record<string, number>
  >({})
  const [sessionAnswerKeys, setSessionAnswerKeys] = useState<
    Record<string, string[]>
  >({})

  // Bank picker state
  const [bankSearch, setBankSearch] = useState("")
  const [bankTypeFilter, setBankTypeFilter] = useState<QuestionType | "all">("all")
  const [bankSelection, setBankSelection] = useState<string[]>([])

  // Preview dialog
  const [previewTarget, setPreviewTarget] = useState<{
    question: BankQuestion
    marks?: number
    negativeMarks?: number
  } | null>(null)

  const [submitError, setSubmitError] = useState<string | null>(null)
  const [analyticsMode, setAnalyticsMode] = useState<AnalyticsAttemptMode>("all")

  const hasUnsaved = Object.values(dirtyPaperIds).some(Boolean)

  useEffect(() => {
    if (!hasUnsaved) return
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
    }
    window.addEventListener("beforeunload", onBeforeUnload)
    return () => window.removeEventListener("beforeunload", onBeforeUnload)
  }, [hasUnsaved])

  const activePaper = exam.papers.find((paper) => paper.id === selectedPaperId)
  const subjectsQuery = useSubjectsList(
    { status: "active", limit: 100 },
    { enabled: canAttach && capabilities.canReadSubjects }
  )
  const subjects = useMemo(
    () =>
      (subjectsQuery.data?.data.subjects ?? []).map((s) => ({
        id: s.id,
        name: s.name,
        code: s.code,
      })),
    [subjectsQuery.data?.data.subjects]
  )
  const subjectMap = useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects]
  )

  const bankQuery = useBankQuestions(activePaper?.subject_id ?? null, {
    enabled: canAttach && Boolean(activePaper),
  })
  const analyticsQuery = useQuestionAnalytics(exam.id, analyticsMode, {
    enabled: exam.delivery_mode === "online" && !isDraft,
  })
  const setQuestionsMutation = useSetPaperQuestions()

  const activeItems = useMemo(
    () => (activePaper ? paperItems[activePaper.id] ?? [] : []),
    [activePaper, paperItems]
  )
  const activeQuestionIdSet = useMemo(
    () => new Set(activeItems.map((item) => item.question.id)),
    [activeItems]
  )

  const summary = useMemo(() => {
    const flat = exam.papers.flatMap((paper) =>
      (paperItems[paper.id] ?? []).map((item) => ({
        question_type: item.question.question_type,
        paper_id: paper.id,
        subject_id: paper.subject_id,
        marks: Number(item.marks),
        negative_marks: Number(item.negative_marks || "0"),
      }))
    )
    return computeDraftQuestionSummary(flat)
  }, [exam.papers, paperItems])

  const filteredBankQuestions = useMemo(() => {
    const list = bankQuery.data ?? []
    const q = bankSearch.trim().toLowerCase()
    return list.filter((item) => {
      if (bankTypeFilter !== "all" && item.question_type !== bankTypeFilter) {
        return false
      }
      if (!q) return true
      return getQuestionText(item.content).toLowerCase().includes(q)
    })
  }, [bankQuery.data, bankSearch, bankTypeFilter])

  function markDirty(paperId: string, dirty: boolean) {
    setDirtyPaperIds((prev) => ({ ...prev, [paperId]: dirty }))
  }

  function addQuestionsToPaper(
    paperId: string,
    questions: BankQuestion[],
    correctKeys?: Record<string, string[]>
  ) {
    setSubmitError(null)
    if (correctKeys) {
      setSessionAnswerKeys((prev) => ({ ...prev, ...correctKeys }))
    }
    setPaperItems((prev) => {
      const existing = prev[paperId] ?? []
      const existingIds = new Set(existing.map((i) => i.question.id))
      const additions: DraftPaperItem[] = []
      for (const q of questions) {
        if (existingIds.has(q.id)) continue
        if (existing.length + additions.length >= EXAM_PAPER_QUESTIONS_MAX_COUNT) {
          setSubmitError(
            `At most ${EXAM_PAPER_QUESTIONS_MAX_COUNT} questions can be attached to one paper.`
          )
          break
        }
        additions.push({
          question: q,
          marks: String(q.default_marks),
          negative_marks: String(q.default_negative_marks),
        })
      }
      if (additions.length === 0) return prev
      markDirty(paperId, true)
      return { ...prev, [paperId]: [...existing, ...additions] }
    })
  }

  function handleAddSelectedFromBank() {
    if (!activePaper || bankSelection.length === 0) return
    const toAdd = (bankQuery.data ?? []).filter((q) =>
      bankSelection.includes(q.id)
    )
    addQuestionsToPaper(activePaper.id, toAdd)
    setBankSelection([])
    setBuilderMode("paper")
    toast.success(`Added ${toAdd.length} question${toAdd.length === 1 ? "" : "s"} to draft.`)
  }

  function updateItemField(
    questionId: string,
    field: "marks" | "negative_marks",
    value: string
  ) {
    if (!activePaper) return
    setSubmitError(null)
    setPaperItems((prev) => ({
      ...prev,
      [activePaper.id]: (prev[activePaper.id] ?? []).map((item) =>
        item.question.id === questionId ? { ...item, [field]: value } : item
      ),
    }))
    markDirty(activePaper.id, true)
  }

  function moveItem(index: number, direction: -1 | 1) {
    if (!activePaper) return
    const target = index + direction
    if (target < 0 || target >= activeItems.length) return
    setPaperItems((prev) => {
      const next = [...(prev[activePaper.id] ?? [])]
      const [moved] = next.splice(index, 1)
      next.splice(target, 0, moved)
      return { ...prev, [activePaper.id]: next }
    })
    markDirty(activePaper.id, true)
  }

  function removeItem(questionId: string) {
    if (!activePaper) return
    setPaperItems((prev) => ({
      ...prev,
      [activePaper.id]: (prev[activePaper.id] ?? []).filter(
        (item) => item.question.id !== questionId
      ),
    }))
    markDirty(activePaper.id, true)
  }

  async function handleSavePaper() {
    if (!activePaper) return
    setSubmitError(null)

    const links: PaperQuestionLinkInput[] = activeItems.map((item, index) => ({
      question_id: item.question.id,
      question_order: index,
      marks: Number(item.marks),
      negative_marks: Number(item.negative_marks || "0"),
    }))

    const parsed = setPaperQuestionsPayloadSchema.safeParse({ questions: links })
    if (!parsed.success) {
      setSubmitError(
        parsed.error.issues[0]?.message ?? "Check marks for each question."
      )
      return
    }

    try {
      const result = await setQuestionsMutation.mutateAsync({
        examId: exam.id,
        paperId: activePaper.id,
        questions: parsed.data.questions,
      })
      const count = result.question_count ?? links.length
      setSessionSavedCounts((prev) => ({ ...prev, [activePaper.id]: count }))
      markDirty(activePaper.id, false)
      toast.success(
        `Saved ${count} question${count === 1 ? "" : "s"} to "${activePaper.title}".`
      )
    } catch (error) {
      setSubmitError(getExamErrorMessage(error))
    }
  }

  // Published / locked examination view (immutable snapshots)
  if (!isDraft) {
    return (
      <div className="space-y-4">
        <Alert>
          <InfoIcon />
          <AlertDescription>
            This examination is locked. Questions are served from immutable
            published snapshots; later question bank changes cannot alter this
            examination.
          </AlertDescription>
        </Alert>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-medium">
              Published question snapshots &amp; analytics
            </p>
            <p className="text-xs text-muted-foreground">
              Aggregated from completed or expired attempts.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Select
              value={analyticsMode}
              onValueChange={(value) => {
                if (value) setAnalyticsMode(value as AnalyticsAttemptMode)
              }}
            >
              <SelectTrigger aria-label="Attempt basis" className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All attempts</SelectItem>
                <SelectItem value="first">First attempt</SelectItem>
                <SelectItem value="latest">Latest attempt</SelectItem>
              </SelectContent>
            </Select>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={analyticsQuery.isFetching}
              onClick={() => analyticsQuery.refetch()}
            >
              <RefreshCwIcon
                className={analyticsQuery.isFetching ? "animate-spin" : undefined}
              />
            </Button>
          </div>
        </div>

        {analyticsQuery.isPending ? (
          <Skeleton className="h-32 w-full" />
        ) : analyticsQuery.isError ? (
          <Alert
            variant={
              isRouteUnavailableError(analyticsQuery.error)
                ? "default"
                : "destructive"
            }
          >
            <CircleAlertIcon />
            <AlertDescription>
              {getExamErrorMessage(analyticsQuery.error)}
            </AlertDescription>
          </Alert>
        ) : analyticsQuery.data.questions.length === 0 ? (
          <div className="rounded-lg border border-dashed px-6 py-10 text-center text-sm text-muted-foreground">
            No snapshotted questions or completed attempt data are available for
            this examination yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">#</TableHead>
                  <TableHead>Question</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Attempts</TableHead>
                  <TableHead className="text-right">Correct</TableHead>
                  <TableHead className="text-right">Incorrect</TableHead>
                  <TableHead className="text-right">Accuracy</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {analyticsQuery.data.questions.map((item) => (
                  <TableRow key={item.question_id}>
                    <TableCell className="tabular-nums text-muted-foreground">
                      {item.question_order + 1}
                    </TableCell>
                    <TableCell className="max-w-md truncate">
                      <QuestionTextPreview text={getQuestionText(item.question)} />
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs font-normal">
                        {QUESTION_TYPE_LABELS[item.question_type]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {item.attempts}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {item.correct}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {item.incorrect}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {item.accuracy_percentage !== null
                        ? `${item.accuracy_percentage}%`
                        : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Live Marks & Question Summary */}
      <div className="grid gap-3 rounded-lg border bg-card p-3 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <p className="text-xs text-muted-foreground">Session questions</p>
          <p className="text-lg font-semibold tabular-nums">
            {summary.totalQuestions}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Single-correct</p>
          <p className="text-lg font-semibold tabular-nums">
            {summary.singleChoiceCount}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Multiple-correct</p>
          <p className="text-lg font-semibold tabular-nums">
            {summary.multipleChoiceCount}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Total max marks</p>
          <p className="text-lg font-semibold tabular-nums">
            {formatMarks(summary.totalMaxMarks)}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Max negative deduction</p>
          <p className="text-lg font-semibold tabular-nums">
            -{formatMarks(summary.totalNegativeMarks)}
          </p>
        </div>
      </div>

      <Alert>
        <InfoIcon />
        <AlertDescription>
          Per-paper marks override only this draft examination and never modify
          shared Question Bank records. Multiple-correct evaluation uses{" "}
          <span className="font-medium">exact-set match</span> (no partial
          credit). Because the backend has no read endpoint for existing draft
          question links, the builder tracks questions added or saved during
          this session; final publication validation is enforced by the server.
        </AlertDescription>
      </Alert>

      {exam.papers.length === 0 ? (
        <div className="rounded-lg border border-dashed px-6 py-10 text-center text-sm text-muted-foreground">
          Add at least one paper in the Papers tab before adding questions.
        </div>
      ) : (
        <>
          {/* Paper selector + Authoring mode switch */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Select
              value={selectedPaperId}
              onValueChange={(value) => {
                if (!value || value === selectedPaperId) return
                setSelectedPaperId(value)
                setBankSelection([])
                setSubmitError(null)
              }}
            >
              <SelectTrigger aria-label="Select paper" className="w-72">
                <SelectValue placeholder="Choose paper" />
              </SelectTrigger>
              <SelectContent>
                {exam.papers.map((paper) => {
                  const pSummary = summary.byPaper[paper.id]
                  const savedCount = sessionSavedCounts[paper.id]
                  return (
                    <SelectItem key={paper.id} value={paper.id}>
                      {paper.title}
                      {savedCount !== undefined
                        ? ` (${savedCount} saved)`
                        : pSummary?.questions
                          ? ` (${pSummary.questions} unsaved)`
                          : ""}
                    </SelectItem>
                  )
                })}
              </SelectContent>
            </Select>

            <div className="flex flex-wrap gap-1 rounded-lg border bg-muted/40 p-1">
              {(
                [
                  { id: "paper", label: `Paper (${activeItems.length})`, icon: null },
                  { id: "bank", label: "From Question Bank", icon: LibraryIcon },
                  { id: "create", label: "Create directly", icon: PlusIcon },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon
                return (
                  <button
                    key={tab.id}
                    type="button"
                    disabled={!canAttach && tab.id !== "paper"}
                    onClick={() => {
                      setBuilderMode(tab.id)
                      setSubmitError(null)
                    }}
                    className={cn(
                      "flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-50",
                      builderMode === tab.id
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {Icon ? <Icon className="size-3.5" /> : null}
                    {tab.label}
                  </button>
                )
              })}
            </div>
          </div>

          {submitError ? (
            <Alert variant="destructive">
              <CircleAlertIcon />
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}

          {/* Mode 1: Paper Questions List */}
          {builderMode === "paper" ? (
            activeItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed px-6 py-12 text-center">
                <p className="text-sm font-medium">
                  No questions added in this session for{" "}
                  <span className="font-semibold">{activePaper?.title}</span>
                </p>
                <p className="mt-1 max-w-md text-xs text-muted-foreground">
                  Select reusable questions from the Question Bank or create new
                  questions directly without leaving this examination draft.
                </p>
                {canAttach ? (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setBuilderMode("bank")}
                    >
                      <LibraryIcon />
                      Select from Question Bank
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setBuilderMode("create")}
                    >
                      <PlusIcon />
                      Create directly
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="overflow-x-auto rounded-lg border bg-card">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-12">#</TableHead>
                        <TableHead>Question</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead className="w-24">Marks</TableHead>
                        <TableHead className="w-24">Negative</TableHead>
                        <TableHead className="w-36 text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {activeItems.map((item, index) => (
                        <TableRow key={item.question.id}>
                          <TableCell className="tabular-nums text-muted-foreground">
                            {index + 1}
                          </TableCell>
                          <TableCell className="max-w-md">
                            <p className="truncate text-sm font-medium">
                              <QuestionTextPreview
                                text={getQuestionText(item.question.content)}
                              />
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {item.question.options.length} options
                            </p>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs font-normal">
                              {QUESTION_TYPE_LABELS[item.question.question_type]}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              min="0.01"
                              step="0.01"
                              disabled={!canAttach || setQuestionsMutation.isPending}
                              value={item.marks}
                              onChange={(event) =>
                                updateItemField(
                                  item.question.id,
                                  "marks",
                                  event.target.value
                                )
                              }
                            />
                          </TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              disabled={!canAttach || setQuestionsMutation.isPending}
                              value={item.negative_marks}
                              onChange={(event) =>
                                updateItemField(
                                  item.question.id,
                                  "negative_marks",
                                  event.target.value
                                )
                              }
                            />
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-0.5">
                              <Button
                                type="button"
                                size="icon-sm"
                                variant="ghost"
                                aria-label="Preview question"
                                onClick={() =>
                                  setPreviewTarget({
                                    question: item.question,
                                    marks: Number(item.marks),
                                    negativeMarks: Number(item.negative_marks || 0),
                                  })
                                }
                              >
                                <EyeIcon />
                              </Button>
                              {canAttach ? (
                                <>
                                  <Button
                                    type="button"
                                    size="icon-sm"
                                    variant="ghost"
                                    disabled={index === 0}
                                    aria-label="Move up"
                                    onClick={() => moveItem(index, -1)}
                                  >
                                    <ArrowUpIcon />
                                  </Button>
                                  <Button
                                    type="button"
                                    size="icon-sm"
                                    variant="ghost"
                                    disabled={index === activeItems.length - 1}
                                    aria-label="Move down"
                                    onClick={() => moveItem(index, 1)}
                                  >
                                    <ArrowDownIcon />
                                  </Button>
                                  <Button
                                    type="button"
                                    size="icon-sm"
                                    variant="ghost"
                                    aria-label="Remove from paper"
                                    onClick={() => removeItem(item.question.id)}
                                  >
                                    <Trash2Icon />
                                  </Button>
                                </>
                              ) : null}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {canAttach && activePaper ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                    <span className="text-xs text-muted-foreground">
                      {dirtyPaperIds[activePaper.id]
                        ? "Unsaved changes for this paper."
                        : sessionSavedCounts[activePaper.id] !== undefined
                          ? `${sessionSavedCounts[activePaper.id]} question(s) saved to backend this session.`
                          : "Ready to save."}
                    </span>
                    <Button
                      type="button"
                      disabled={
                        !dirtyPaperIds[activePaper.id] ||
                        setQuestionsMutation.isPending
                      }
                      onClick={handleSavePaper}
                    >
                      {setQuestionsMutation.isPending ? (
                        <Loader2Icon className="animate-spin" />
                      ) : null}
                      Save paper questions
                    </Button>
                  </div>
                ) : null}
              </div>
            )
          ) : null}

          {/* Mode 2: Select From Question Bank */}
          {builderMode === "bank" ? (
            <div className="space-y-3 rounded-lg border bg-card p-4">
              <div className="grid gap-2 sm:grid-cols-3">
                <div className="relative sm:col-span-2">
                  <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search bank questions"
                    className="pl-9"
                    value={bankSearch}
                    onChange={(event) => setBankSearch(event.target.value)}
                  />
                </div>
                <Select
                  value={bankTypeFilter}
                  onValueChange={(value) =>
                    setBankTypeFilter((value ?? "all") as QuestionType | "all")
                  }
                >
                  <SelectTrigger aria-label="Filter bank type" className="w-full">
                    <SelectValue placeholder="All types" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All types</SelectItem>
                    {QUESTION_TYPES.map((type) => (
                      <SelectItem key={type} value={type}>
                        {QUESTION_TYPE_LABELS[type]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {bankQuery.isPending ? (
                <Skeleton className="h-32 w-full" />
              ) : bankQuery.isError ? (
                <Alert
                  variant={
                    isRouteUnavailableError(bankQuery.error)
                      ? "default"
                      : "destructive"
                  }
                >
                  <CircleAlertIcon />
                  <AlertDescription>
                    {getExamErrorMessage(bankQuery.error)}
                  </AlertDescription>
                </Alert>
              ) : filteredBankQuestions.length === 0 ? (
                <div className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
                  No matching active questions found. Switch to{" "}
                  <button
                    type="button"
                    className="font-medium text-foreground underline"
                    onClick={() => setBuilderMode("create")}
                  >
                    Create directly
                  </button>{" "}
                  to author a new question.
                </div>
              ) : (
                <>
                  <div className="max-h-96 overflow-y-auto rounded-lg border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-10" />
                          <TableHead>Question</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead className="text-right">Marks</TableHead>
                          <TableHead className="w-14 text-right">Preview</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredBankQuestions.map((question) => {
                          const alreadyAdded = activeQuestionIdSet.has(
                            question.id
                          )
                          const checked = bankSelection.includes(question.id)
                          return (
                            <TableRow key={question.id}>
                              <TableCell>
                                <Checkbox
                                  checked={alreadyAdded || checked}
                                  disabled={alreadyAdded}
                                  onCheckedChange={(value) => {
                                    setBankSelection((prev) =>
                                      Boolean(value)
                                        ? [...prev, question.id]
                                        : prev.filter((id) => id !== question.id)
                                    )
                                  }}
                                />
                              </TableCell>
                              <TableCell>
                                <p className="max-w-md truncate text-sm font-medium">
                                  <QuestionTextPreview
                                    text={getQuestionText(question.content)}
                                  />
                                </p>
                                {alreadyAdded ? (
                                  <Badge variant="secondary" className="mt-1 text-xs">
                                    Already in paper
                                  </Badge>
                                ) : null}
                              </TableCell>
                              <TableCell>
                                <Badge variant="outline" className="text-xs font-normal">
                                  {QUESTION_TYPE_LABELS[question.question_type]}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-right tabular-nums text-xs">
                                +{formatMarks(question.default_marks)} / -
                                {formatMarks(question.default_negative_marks)}
                              </TableCell>
                              <TableCell className="text-right">
                                <Button
                                  type="button"
                                  size="icon-sm"
                                  variant="ghost"
                                  aria-label="Preview bank question"
                                  onClick={() => setPreviewTarget({ question })}
                                >
                                  <EyeIcon />
                                </Button>
                              </TableCell>
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </Table>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {bankSelection.length} selected
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      disabled={bankSelection.length === 0}
                      onClick={handleAddSelectedFromBank}
                    >
                      Add selected to paper
                    </Button>
                  </div>
                </>
              )}
            </div>
          ) : null}

          {/* Mode 3: Create Question Directly Inside Draft */}
          {builderMode === "create" && activePaper ? (
            <div className="rounded-lg border bg-card p-4">
              <div className="mb-4">
                <h3 className="text-sm font-medium">
                  Create question directly for {activePaper.title}
                </h3>
                <p className="text-xs text-muted-foreground">
                  Saves to the reusable Question Bank and immediately adds it to
                  this draft paper. Remember to save the paper list afterward.
                </p>
              </div>
              <QuestionEditorForm
                subjects={subjects}
                defaultSubjectId={activePaper.subject_id ?? subjects[0]?.id}
                lockSubject={Boolean(activePaper.subject_id)}
                submitLabel="Save & add to paper"
                onSaved={(saved, correctIds) => {
                  addQuestionsToPaper(activePaper.id, [saved], {
                    [saved.id]: correctIds,
                  })
                  toast.success(`Added to "${activePaper.title}".`)
                }}
                onCancel={() => setBuilderMode("paper")}
              />
            </div>
          ) : null}
        </>
      )}

      <QuestionPreviewDialog
        open={Boolean(previewTarget)}
        onOpenChange={(open) => {
          if (!open) setPreviewTarget(null)
        }}
        question={previewTarget?.question ?? null}
        marks={previewTarget?.marks}
        negativeMarks={previewTarget?.negativeMarks}
        subjectLabel={
          previewTarget
            ? subjectMap.get(previewTarget.question.subject_id)?.name
            : undefined
        }
        knownCorrectOptionIds={
          previewTarget
            ? sessionAnswerKeys[previewTarget.question.id]
            : undefined
        }
      />
    </div>
  )
}
