"use client"

import { useState } from "react"
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckCircle2Icon,
  CircleAlertIcon,
  InfoIcon,
  Loader2Icon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

import { getExamErrorMessage } from "../errors"
import { useCreateBankQuestion } from "../hooks/use-exam-mutations"
import {
  QUESTION_MAX_OPTIONS,
  QUESTION_MIN_OPTIONS,
  QUESTION_TYPES,
  createBankQuestionPayloadSchema,
  getQuestionText,
} from "../schema"
import {
  QUESTION_TYPE_LABELS,
  type BankQuestion,
  type QuestionType,
} from "../types"
import { QuestionTextPreview } from "./question-text-preview"

type OptionDraft = {
  id: string
  text: string
  isCorrect: boolean
}

function makeUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === "x" ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

function createDefaultOptions(): OptionDraft[] {
  return [
    { id: makeUuid(), text: "", isCorrect: true },
    { id: makeUuid(), text: "", isCorrect: false },
    { id: makeUuid(), text: "", isCorrect: false },
    { id: makeUuid(), text: "", isCorrect: false },
  ]
}

type Props = {
  subjects: Array<{ id: string; name: string; code: string }>
  defaultSubjectId?: string | null
  lockSubject?: boolean
  initialTemplate?: BankQuestion | null
  submitLabel?: string
  showSaveAndAnother?: boolean
  onSaved: (question: BankQuestion, correctOptionIds: string[]) => void
  onCancel?: () => void
}

/**
 * Single reusable question editor shared across the Question Bank workspace
 * and the inline Examination Question Builder (competitive + practice tests).
 */
export function QuestionEditorForm({
  subjects,
  defaultSubjectId,
  lockSubject = false,
  initialTemplate,
  submitLabel = "Save question",
  showSaveAndAnother = true,
  onSaved,
  onCancel,
}: Props) {
  const [subjectId, setSubjectId] = useState(
    initialTemplate?.subject_id ?? defaultSubjectId ?? subjects[0]?.id ?? ""
  )
  const [questionType, setQuestionType] = useState<QuestionType>(
    initialTemplate?.question_type ?? "single_choice"
  )
  const [questionText, setQuestionText] = useState(() =>
    initialTemplate ? getQuestionText(initialTemplate.content) : ""
  )
  const [options, setOptions] = useState<OptionDraft[]>(() =>
    initialTemplate
      ? initialTemplate.options.map((opt) => ({
          id: makeUuid(),
          text: getQuestionText(opt.content),
          // Never assume answer key when duplicating from GET /academic-questions
          isCorrect: false,
        }))
      : createDefaultOptions()
  )
  const [explanationText, setExplanationText] = useState(() =>
    initialTemplate?.explanation &&
    typeof initialTemplate.explanation.text === "string"
      ? initialTemplate.explanation.text
      : ""
  )
  const [defaultMarks, setDefaultMarks] = useState(() =>
    initialTemplate ? String(initialTemplate.default_marks) : "4"
  )
  const [defaultNegative, setDefaultNegative] = useState(() =>
    initialTemplate ? String(initialTemplate.default_negative_marks) : "1"
  )
  const [showPreview, setShowPreview] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const createMutation = useCreateBankQuestion()

  function handleTypeChange(nextType: QuestionType) {
    setQuestionType(nextType)
    setError(null)
    if (nextType === "single_choice") {
      // Ensure at most one option stays selected as correct
      let kept = false
      setOptions((prev) =>
        prev.map((opt) => {
          if (opt.isCorrect && !kept) {
            kept = true
            return opt
          }
          return { ...opt, isCorrect: false }
        })
      )
    }
  }

  function toggleCorrect(optionId: string) {
    setError(null)
    setOptions((prev) =>
      prev.map((opt) => {
        if (questionType === "single_choice") {
          return { ...opt, isCorrect: opt.id === optionId }
        }
        return opt.id === optionId ? { ...opt, isCorrect: !opt.isCorrect } : opt
      })
    )
  }

  function updateOptionText(optionId: string, text: string) {
    setError(null)
    setOptions((prev) =>
      prev.map((opt) => (opt.id === optionId ? { ...opt, text } : opt))
    )
  }

  function addOption() {
    if (options.length >= QUESTION_MAX_OPTIONS) return
    setOptions((prev) => [...prev, { id: makeUuid(), text: "", isCorrect: false }])
  }

  function removeOption(optionId: string) {
    if (options.length <= QUESTION_MIN_OPTIONS) return
    setOptions((prev) => prev.filter((opt) => opt.id !== optionId))
  }

  function moveOption(index: number, direction: -1 | 1) {
    const target = index + direction
    if (target < 0 || target >= options.length) return
    setOptions((prev) => {
      const next = [...prev]
      const [moved] = next.splice(index, 1)
      next.splice(target, 0, moved)
      return next
    })
  }

  function resetForNextQuestion() {
    setQuestionText("")
    setExplanationText("")
    setOptions(createDefaultOptions())
    setError(null)
  }

  async function handleSubmit(createAnother: boolean) {
    setError(null)
    if (!subjectId) {
      setError("Select a subject for this question.")
      return
    }
    const correctIds = options.filter((opt) => opt.isCorrect).map((opt) => opt.id)
    const marksNum = Number(defaultMarks)
    const negNum = Number(defaultNegative || "0")

    const parsed = createBankQuestionPayloadSchema.safeParse({
      subject_id: subjectId,
      question_type: questionType,
      content: { text: questionText.trim() },
      options: options.map((opt) => ({
        id: opt.id,
        content: { text: opt.text.trim() },
      })),
      correct_option_ids: correctIds,
      explanation: explanationText.trim()
        ? { text: explanationText.trim() }
        : null,
      default_marks: marksNum,
      default_negative_marks: negNum,
    })

    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ?? "Fix the question validation errors."
      )
      return
    }

    try {
      const saved = await createMutation.mutateAsync(parsed.data)
      toast.success("Question saved to question bank.")
      onSaved(saved, correctIds)
      if (createAnother) {
        resetForNextQuestion()
      }
    } catch (err) {
      setError(getExamErrorMessage(err))
    }
  }

  const correctCount = options.filter((opt) => opt.isCorrect).length

  return (
    <div className="space-y-4">
      {initialTemplate ? (
        <Alert>
          <InfoIcon />
          <AlertDescription>
            Duplicating an existing question. Re-select the correct answer(s)
            before saving because the backend list API omits answer keys.
          </AlertDescription>
        </Alert>
      ) : null}

      {error ? (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field className="lg:col-span-2">
          <FieldLabel htmlFor="qe-subject">Subject</FieldLabel>
          <Select
            value={subjectId}
            onValueChange={(value) => {
              if (value) {
                setSubjectId(value)
                setError(null)
              }
            }}
            disabled={lockSubject || createMutation.isPending}
          >
            <SelectTrigger id="qe-subject" className="w-full">
              <SelectValue placeholder="Select subject" />
            </SelectTrigger>
            <SelectContent>
              {subjects.map((subject) => (
                <SelectItem key={subject.id} value={subject.id}>
                  {subject.name} ({subject.code})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <Field>
          <FieldLabel htmlFor="qe-type">Question type</FieldLabel>
          <Select
            value={questionType}
            onValueChange={(value) => {
              if (value) handleTypeChange(value as QuestionType)
            }}
            disabled={createMutation.isPending}
          >
            <SelectTrigger id="qe-type" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {QUESTION_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {QUESTION_TYPE_LABELS[type]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <div className="grid grid-cols-2 gap-2">
          <Field>
            <FieldLabel htmlFor="qe-marks">Marks</FieldLabel>
            <Input
              id="qe-marks"
              type="number"
              min="0.01"
              step="0.01"
              value={defaultMarks}
              disabled={createMutation.isPending}
              onChange={(event) => setDefaultMarks(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="qe-neg">Negative</FieldLabel>
            <Input
              id="qe-neg"
              type="number"
              min="0"
              step="0.01"
              value={defaultNegative}
              disabled={createMutation.isPending}
              onChange={(event) => setDefaultNegative(event.target.value)}
            />
          </Field>
        </div>
      </div>

      <Field>
        <div className="flex items-center justify-between gap-2">
          <FieldLabel htmlFor="qe-text">Question prompt</FieldLabel>
          <button
            type="button"
            onClick={() => setShowPreview((prev) => !prev)}
            className="text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            {showPreview ? "Hide preview" : "Preview formulas"}
          </button>
        </div>
        <Textarea
          id="qe-text"
          rows={3}
          placeholder="Enter the question. Wrap formulas in $...$, e.g. Find the value of $\frac{1}{2}mv^2$."
          value={questionText}
          disabled={createMutation.isPending}
          onChange={(event) => {
            setQuestionText(event.target.value)
            setError(null)
          }}
        />
        {showPreview && questionText.trim() ? (
          <div className="rounded-lg border bg-muted/20 p-3 text-sm">
            <QuestionTextPreview text={questionText} />
          </div>
        ) : null}
        <p className="text-xs text-muted-foreground">
          Use <code>$...$</code> for inline mathematical/physics formulas. Image
          uploads and private media storage endpoints are not currently exposed by
          the backend contract.
        </p>
      </Field>

      {/* Answer Options */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium">
              Answer options ({options.length}/{QUESTION_MAX_OPTIONS})
            </span>
            <Badge variant={correctCount > 0 ? "secondary" : "outline"}>
              {correctCount} marked correct
            </Badge>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={
              options.length >= QUESTION_MAX_OPTIONS || createMutation.isPending
            }
            onClick={addOption}
          >
            <PlusIcon />
            Add option
          </Button>
        </div>

        <p className="text-xs text-muted-foreground">
          {questionType === "single_choice"
            ? "Select exactly one correct option."
            : "Select one or more correct options. Evaluation requires an exact-set match (no partial credit)."}
        </p>

        <div className="space-y-2">
          {options.map((option, index) => {
            const letter = String.fromCharCode(65 + index)
            return (
              <div
                key={option.id}
                className={cn(
                  "flex items-center gap-2 rounded-lg border p-2",
                  option.isCorrect &&
                    "border-emerald-500/60 bg-emerald-50/40 dark:bg-emerald-950/20"
                )}
              >
                {questionType === "single_choice" ? (
                  <button
                    type="button"
                    aria-label={`Mark option ${letter} as correct`}
                    disabled={createMutation.isPending}
                    onClick={() => toggleCorrect(option.id)}
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-full border transition-colors",
                      option.isCorrect
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-muted-foreground/40 hover:border-foreground"
                    )}
                  >
                    {option.isCorrect ? (
                      <CheckCircle2Icon className="size-3.5" />
                    ) : (
                      <span className="text-xs font-medium text-muted-foreground">
                        {letter}
                      </span>
                    )}
                  </button>
                ) : (
                  <Checkbox
                    checked={option.isCorrect}
                    disabled={createMutation.isPending}
                    aria-label={`Mark option ${letter} as correct`}
                    onCheckedChange={() => toggleCorrect(option.id)}
                  />
                )}

                <Input
                  placeholder={`Option ${letter}`}
                  value={option.text}
                  disabled={createMutation.isPending}
                  onChange={(event) =>
                    updateOptionText(option.id, event.target.value)
                  }
                  className="flex-1"
                />

                <div className="flex items-center gap-0.5">
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Move option ${letter} up`}
                    disabled={index === 0 || createMutation.isPending}
                    onClick={() => moveOption(index, -1)}
                  >
                    <ArrowUpIcon />
                  </Button>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Move option ${letter} down`}
                    disabled={
                      index === options.length - 1 || createMutation.isPending
                    }
                    onClick={() => moveOption(index, 1)}
                  >
                    <ArrowDownIcon />
                  </Button>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Remove option ${letter}`}
                    disabled={
                      options.length <= QUESTION_MIN_OPTIONS ||
                      createMutation.isPending
                    }
                    onClick={() => removeOption(option.id)}
                  >
                    <Trash2Icon />
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <Field>
        <FieldLabel htmlFor="qe-explanation">
          Explanation (optional)
        </FieldLabel>
        <Textarea
          id="qe-explanation"
          rows={2}
          placeholder="Step-by-step solution shown based on the exam's answer visibility setting."
          value={explanationText}
          disabled={createMutation.isPending}
          onChange={(event) => setExplanationText(event.target.value)}
        />
      </Field>

      <div className="flex flex-wrap items-center justify-end gap-2 border-t pt-3">
        {onCancel ? (
          <Button
            type="button"
            variant="outline"
            disabled={createMutation.isPending}
            onClick={onCancel}
          >
            Cancel
          </Button>
        ) : null}
        {showSaveAndAnother ? (
          <Button
            type="button"
            variant="outline"
            disabled={createMutation.isPending}
            onClick={() => handleSubmit(true)}
          >
            {createMutation.isPending ? (
              <Loader2Icon className="animate-spin" />
            ) : null}
            Save &amp; add another
          </Button>
        ) : null}
        <Button
          type="button"
          disabled={createMutation.isPending}
          onClick={() => handleSubmit(false)}
        >
          {createMutation.isPending ? (
            <Loader2Icon className="animate-spin" />
          ) : null}
          {submitLabel}
        </Button>
      </div>
    </div>
  )
}
