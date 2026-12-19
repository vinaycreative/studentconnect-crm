"use client"

import { useMemo, useState } from "react"
import {
  CircleAlertIcon,
  CopyIcon,
  EyeIcon,
  InfoIcon,
  MoreHorizontalIcon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  XIcon,
} from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  useAuthorization,
  useInstitute,
  useInstituteEntitlements,
} from "@/features/institutes"
import { useSubjectsList } from "@/features/subjects"

import { getExamErrorMessage, isRouteUnavailableError } from "../errors"
import { useBankQuestions } from "../hooks/use-exam-details"
import {
  ACADEMIC_ENABLED_FEATURE_KEY,
  resolveExamCapabilities,
} from "../permissions"
import { QUESTION_TYPES, getQuestionText } from "../schema"
import {
  QUESTION_TYPE_LABELS,
  type BankQuestion,
  type QuestionType,
} from "../types"
import { formatMarks } from "./exam-status-badge"
import { QuestionEditorForm } from "./question-editor-form"
import { QuestionPreviewDialog } from "./question-preview-dialog"
import { QuestionTextPreview } from "./question-text-preview"

export function QuestionBankView() {
  const { activeInstitute } = useInstitute()
  const auth = useAuthorization()
  const entitlements = useInstituteEntitlements()

  const capabilities = useMemo(
    () =>
      resolveExamCapabilities({
        auth: auth.authorization,
        institute: activeInstitute,
        academicEntitlement: entitlements.getEntitlement(
          ACADEMIC_ENABLED_FEATURE_KEY
        ),
        hasResolvedEntitlements: entitlements.hasResolved,
        businessOperationsEnabled: entitlements.businessOperationsEnabled,
      }),
    [activeInstitute, auth.authorization, entitlements]
  )

  const [subjectFilter, setSubjectFilter] = useState<string>("all")
  const [typeFilter, setTypeFilter] = useState<QuestionType | "all">("all")
  const [search, setSearch] = useState("")
  const [selectedIds, setSelectedIds] = useState<string[]>([])

  const [editorOpen, setEditorOpen] = useState(false)
  const [templateQuestion, setTemplateQuestion] = useState<BankQuestion | null>(
    null
  )
  const [previewQuestion, setPreviewQuestion] = useState<BankQuestion | null>(
    null
  )
  // Session-only memory of answer keys created right now (never persisted to storage)
  const [sessionAnswerKeys, setSessionAnswerKeys] = useState<
    Record<string, string[]>
  >({})

  const subjectsQuery = useSubjectsList(
    { status: "active", limit: 100 },
    { enabled: capabilities.canMutate && capabilities.canReadSubjects }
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

  const questionsQuery = useBankQuestions(
    subjectFilter === "all" ? null : subjectFilter,
    { enabled: capabilities.canMutate }
  )

  const serverQuestions = useMemo(
    () => questionsQuery.data ?? [],
    [questionsQuery.data]
  )

  const visibleQuestions = useMemo(() => {
    const q = search.trim().toLowerCase()
    return serverQuestions.filter((item) => {
      if (typeFilter !== "all" && item.question_type !== typeFilter) return false
      if (!q) return true
      const text = getQuestionText(item.content).toLowerCase()
      const optionMatch = item.options.some((opt) =>
        getQuestionText(opt.content).toLowerCase().includes(q)
      )
      return text.includes(q) || optionMatch
    })
  }, [search, serverQuestions, typeFilter])

  const allVisibleSelected =
    visibleQuestions.length > 0 &&
    visibleQuestions.every((q) => selectedIds.includes(q.id))

  function toggleAllVisible(checked: boolean) {
    if (!checked) {
      setSelectedIds((prev) =>
        prev.filter((id) => !visibleQuestions.some((q) => q.id === id))
      )
      return
    }
    const next = new Set(selectedIds)
    for (const q of visibleQuestions) next.add(q.id)
    setSelectedIds([...next])
  }

  function toggleRow(id: string, checked: boolean) {
    setSelectedIds((prev) =>
      checked
        ? prev.includes(id)
          ? prev
          : [...prev, id]
        : prev.filter((item) => item !== id)
    )
  }

  function openCreate() {
    setTemplateQuestion(null)
    setEditorOpen(true)
  }

  function openDuplicate(question: BankQuestion) {
    setTemplateQuestion(question)
    setEditorOpen(true)
  }

  const hasFilters = Boolean(
    subjectFilter !== "all" || typeFilter !== "all" || search.trim()
  )

  if (auth.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (!capabilities.canMutate) {
    return (
      <Alert variant="destructive">
        <CircleAlertIcon />
        <AlertDescription>
          {capabilities.mutationsBlockedReason ??
            "Question bank access requires academic.exams.manage permission, an active subscription, and academic.enabled."}
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Question Bank</h1>
          <p className="text-sm text-muted-foreground">
            Reusable single-choice and multiple-choice questions for online
            competitive exams and practice tests.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={questionsQuery.isFetching}
            onClick={() => questionsQuery.refetch()}
          >
            <RefreshCwIcon
              className={questionsQuery.isFetching ? "animate-spin" : undefined}
            />
            Refresh
          </Button>
          <Button type="button" onClick={openCreate}>
            <PlusIcon />
            New question
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid gap-2 rounded-lg border bg-card p-3 md:grid-cols-4">
        <div className="relative md:col-span-2">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search questions"
            placeholder="Search loaded question prompts or options"
            className="pl-9"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>

        <Select
          value={subjectFilter}
          onValueChange={(value) => {
            setSubjectFilter(value ?? "all")
            setSelectedIds([])
          }}
        >
          <SelectTrigger aria-label="Filter by subject" className="w-full">
            <SelectValue placeholder="All subjects" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All subjects</SelectItem>
            {subjects.map((subject) => (
              <SelectItem key={subject.id} value={subject.id}>
                {subject.name} ({subject.code})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={typeFilter}
          onValueChange={(value) =>
            setTypeFilter((value ?? "all") as QuestionType | "all")
          }
        >
          <SelectTrigger aria-label="Filter by question type" className="w-full">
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

        {hasFilters ? (
          <div className="flex justify-end md:col-span-4">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setSubjectFilter("all")
                setTypeFilter("all")
                setSearch("")
              }}
            >
              <XIcon />
              Clear filters
            </Button>
          </div>
        ) : null}
      </div>

      <Alert>
        <InfoIcon />
        <AlertDescription>
          Backend returns up to 100 active questions filtered by subject only.
          Search and type filters run locally on loaded rows. Question edit,
          archive, delete, chapter/topic, and difficulty fields are not exposed
          by the current API contract.
        </AlertDescription>
      </Alert>

      {selectedIds.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-sm">
          <span className="tabular-nums font-medium">
            {selectedIds.length} selected
          </span>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setSelectedIds([])}
          >
            Clear selection
          </Button>
        </div>
      ) : null}

      {questionsQuery.isPending ? (
        <div className="space-y-2 rounded-lg border p-4">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-12 w-full" />
          ))}
        </div>
      ) : questionsQuery.isError ? (
        <Alert
          variant={
            isRouteUnavailableError(questionsQuery.error)
              ? "default"
              : "destructive"
          }
        >
          <CircleAlertIcon />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{getExamErrorMessage(questionsQuery.error)}</span>
            <Button
              size="sm"
              variant="outline"
              onClick={() => questionsQuery.refetch()}
            >
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : visibleQuestions.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed px-6 py-14 text-center">
          <p className="text-base font-medium">
            {hasFilters ? "No matching questions" : "No questions yet"}
          </p>
          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            {hasFilters
              ? "Try changing the subject filter or search query."
              : "Create reusable single-choice or multiple-choice questions to attach to online competitive exams and practice tests."}
          </p>
          <Button type="button" className="mt-4" onClick={openCreate}>
            <PlusIcon />
            New question
          </Button>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox
                    checked={allVisibleSelected}
                    aria-label="Select all visible questions"
                    onCheckedChange={(checked) =>
                      toggleAllVisible(Boolean(checked))
                    }
                  />
                </TableHead>
                <TableHead>Question</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">Options</TableHead>
                <TableHead className="text-right">Default Marks</TableHead>
                <TableHead className="w-14 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleQuestions.map((question) => {
                const subject = subjectMap.get(question.subject_id)
                const checked = selectedIds.includes(question.id)
                return (
                  <TableRow
                    key={question.id}
                    className="cursor-pointer"
                    onClick={() => setPreviewQuestion(question)}
                  >
                    <TableCell onClick={(event) => event.stopPropagation()}>
                      <Checkbox
                        checked={checked}
                        aria-label={`Select question ${question.id}`}
                        onCheckedChange={(value) =>
                          toggleRow(question.id, Boolean(value))
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <p className="max-w-lg truncate text-sm font-medium">
                        <QuestionTextPreview
                          text={getQuestionText(question.content)}
                        />
                      </p>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {subject
                        ? `${subject.name} (${subject.code})`
                        : question.subject_id.slice(0, 8)}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs font-normal">
                        {QUESTION_TYPE_LABELS[question.question_type]}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-sm">
                      {question.options.length}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-sm">
                      +{formatMarks(question.default_marks)} / -
                      {formatMarks(question.default_negative_marks)}
                    </TableCell>
                    <TableCell
                      className="text-right"
                      onClick={(event) => event.stopPropagation()}
                    >
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          render={
                            <Button
                              type="button"
                              size="icon-sm"
                              variant="ghost"
                              aria-label="Question actions"
                            />
                          }
                        >
                          <MoreHorizontalIcon />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() => setPreviewQuestion(question)}
                          >
                            <EyeIcon />
                            Preview
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => openDuplicate(question)}
                          >
                            <CopyIcon />
                            Duplicate as new
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Create / Duplicate Question Sheet */}
      <Sheet open={editorOpen} onOpenChange={setEditorOpen}>
        <SheetContent className="flex w-full flex-col gap-0 overflow-hidden sm:max-w-3xl">
          <SheetHeader className="border-b px-6 py-4">
            <SheetTitle>
              {templateQuestion ? "Duplicate question" : "New question"}
            </SheetTitle>
            <SheetDescription>
              Saved questions are immediately reusable across online competitive
              exams and practice tests.
            </SheetDescription>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto px-6 py-5">
            {editorOpen ? (
              <QuestionEditorForm
                key={templateQuestion?.id ?? "new"}
                subjects={subjects}
                defaultSubjectId={
                  subjectFilter !== "all" ? subjectFilter : subjects[0]?.id
                }
                initialTemplate={templateQuestion}
                showSaveAndAnother={!templateQuestion}
                onSaved={(saved, correctIds) => {
                  setSessionAnswerKeys((prev) => ({
                    ...prev,
                    [saved.id]: correctIds,
                  }))
                  if (templateQuestion) setEditorOpen(false)
                }}
                onCancel={() => setEditorOpen(false)}
              />
            ) : null}
          </div>
        </SheetContent>
      </Sheet>

      <QuestionPreviewDialog
        open={Boolean(previewQuestion)}
        onOpenChange={(open) => {
          if (!open) setPreviewQuestion(null)
        }}
        question={previewQuestion}
        subjectLabel={
          previewQuestion
            ? subjectMap.get(previewQuestion.subject_id)?.name
            : undefined
        }
        knownCorrectOptionIds={
          previewQuestion ? sessionAnswerKeys[previewQuestion.id] : undefined
        }
      />
    </div>
  )
}
