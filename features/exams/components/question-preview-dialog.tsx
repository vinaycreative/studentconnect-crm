"use client"

import { useState } from "react"
import { CheckCircle2Icon, EyeIcon, InfoIcon } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

import { getQuestionText } from "../schema"
import {
  QUESTION_TYPE_LABELS,
  type BankQuestion,
} from "../types"
import { formatMarks } from "./exam-status-badge"
import { QuestionTextPreview } from "./question-text-preview"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  question: BankQuestion | null
  /** Optional marks override when previewed inside an examination paper. */
  marks?: number
  negativeMarks?: number
  /** Only supplied in-memory right after creating a question in the current session. */
  knownCorrectOptionIds?: string[]
  subjectLabel?: string
}

export function QuestionPreviewDialog({
  open,
  onOpenChange,
  question,
  marks,
  negativeMarks,
  knownCorrectOptionIds,
  subjectLabel,
}: Props) {
  const [mode, setMode] = useState<"student" | "staff">("student")
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [lastId, setLastId] = useState<string | null>(null)

  if (question && question.id !== lastId) {
    setLastId(question.id)
    setSelectedIds([])
    setMode("student")
  }

  if (!question) return null

  const isSingle = question.question_type === "single_choice"
  const effectiveMarks = marks ?? question.default_marks
  const effectiveNeg = negativeMarks ?? question.default_negative_marks
  const explanationText =
    question.explanation && typeof question.explanation.text === "string"
      ? question.explanation.text.trim()
      : ""

  function toggleSelection(optionId: string) {
    if (isSingle) {
      setSelectedIds([optionId])
    } else {
      setSelectedIds((prev) =>
        prev.includes(optionId)
          ? prev.filter((id) => id !== optionId)
          : [...prev, optionId]
      )
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2 pr-8">
            <DialogTitle className="flex items-center gap-2 text-base">
              <EyeIcon className="size-4 text-muted-foreground" />
              Question preview
            </DialogTitle>
            <div className="flex rounded-lg border bg-muted/40 p-0.5">
              <button
                type="button"
                onClick={() => setMode("student")}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                  mode === "student"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Student view
              </button>
              <button
                type="button"
                onClick={() => setMode("staff")}
                className={cn(
                  "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                  mode === "staff"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Staff view
              </button>
            </div>
          </div>
          <DialogDescription>
            {mode === "student"
              ? "CRM preview only. Correct answers and explanations stay hidden."
              : "Authorized staff view with marking and explanation metadata."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">
              {QUESTION_TYPE_LABELS[question.question_type]}
            </Badge>
            {subjectLabel ? (
              <Badge variant="secondary">{subjectLabel}</Badge>
            ) : null}
            <Badge variant="outline" className="tabular-nums">
              +{formatMarks(effectiveMarks)} / -{formatMarks(effectiveNeg)}
            </Badge>
            {!isSingle ? (
              <span className="text-xs text-muted-foreground">
                Exact-set match required
              </span>
            ) : null}
          </div>

          <div className="rounded-lg border bg-card p-4 text-sm leading-relaxed">
            <QuestionTextPreview text={getQuestionText(question.content)} />
          </div>

          <div className="space-y-2">
            {question.options.map((option, index) => {
              const letter = String.fromCharCode(65 + index)
              const optionText = getQuestionText(option.content)
              const isSelected = selectedIds.includes(option.id)
              const isCorrect =
                mode === "staff" &&
                Boolean(knownCorrectOptionIds?.includes(option.id))

              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => {
                    if (mode === "student") toggleSelection(option.id)
                  }}
                  className={cn(
                    "flex w-full items-start gap-3 rounded-lg border p-3 text-left text-sm transition-colors",
                    mode === "student" && "cursor-pointer hover:bg-muted/40",
                    mode === "student" &&
                      isSelected &&
                      "border-primary bg-muted/50 ring-1 ring-primary/20",
                    isCorrect &&
                      "border-emerald-500/60 bg-emerald-50/70 dark:bg-emerald-950/30"
                  )}
                >
                  {mode === "student" ? (
                    isSingle ? (
                      <span
                        className={cn(
                          "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border",
                          isSelected
                            ? "border-primary bg-primary"
                            : "border-muted-foreground/50"
                        )}
                      >
                        {isSelected ? (
                          <span className="size-1.5 rounded-full bg-primary-foreground" />
                        ) : null}
                      </span>
                    ) : (
                      <Checkbox
                        checked={isSelected}
                        className="mt-0.5"
                        tabIndex={-1}
                        aria-hidden
                      />
                    )
                  ) : isCorrect ? (
                    <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground">
                      {letter}
                    </span>
                  )}

                  <div className="min-w-0 flex-1">
                    {mode === "student" ? (
                      <span className="mr-1.5 font-medium text-muted-foreground">
                        {letter}.
                      </span>
                    ) : null}
                    <QuestionTextPreview text={optionText} />
                  </div>
                </button>
              )
            })}
          </div>

          {mode === "student" && selectedIds.length > 0 ? (
            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setSelectedIds([])}
              >
                Clear preview selection
              </Button>
            </div>
          ) : null}

          {mode === "staff" ? (
            <div className="space-y-3">
              {!knownCorrectOptionIds ? (
                <Alert>
                  <InfoIcon />
                  <AlertDescription>
                    The backend question bank list endpoint intentionally omits{" "}
                    <code className="text-xs">correct_option_ids</code>. Answer
                    keys are snapshotted securely during online publication.
                  </AlertDescription>
                </Alert>
              ) : null}
              <div className="rounded-lg border bg-muted/20 p-3">
                <p className="text-xs font-medium text-muted-foreground">
                  Explanation
                </p>
                <p className="mt-1 text-sm">
                  {explanationText ? (
                    <QuestionTextPreview text={explanationText} />
                  ) : (
                    <span className="text-muted-foreground">
                      No explanation provided.
                    </span>
                  )}
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  )
}
