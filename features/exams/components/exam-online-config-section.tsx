"use client"

import { useState } from "react"
import { CircleAlertIcon, Loader2Icon } from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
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
  instituteDateTimeToIso,
  localDateTime,
} from "@/features/lectures/date-utils"

import { getExamErrorMessage } from "../errors"
import { useConfigureOnlineExam } from "../hooks/use-exam-mutations"
import type { ExamCapabilities } from "../permissions"
import {
  ANSWER_VISIBILITIES,
  RESULT_VISIBILITIES,
  onlineExamConfigurationSchema,
} from "../schema"
import {
  ANSWER_VISIBILITY_LABELS,
  RESULT_VISIBILITY_LABELS,
  type AcademicExam,
  type AnswerVisibility,
  type OnlineExamPurpose,
  type ResultVisibility,
} from "../types"
import {
  formatAnswerVisibility,
  formatAttempts,
  formatDuration,
  formatExamTimestamp,
  formatResultVisibility,
} from "./exam-status-badge"

type Props = {
  exam: AcademicExam
  capabilities: ExamCapabilities
  instituteTimezone: string
}

function toLocalInput(value: string | null | undefined, timezone: string): string {
  if (!value) return ""
  try {
    return localDateTime(value, timezone)
  } catch {
    return ""
  }
}

export function ExamOnlineConfigSection({
  exam,
  capabilities,
  instituteTimezone,
}: Props) {
  const canEdit = capabilities.canEditDraft(exam) && exam.delivery_mode === "online"
  const purpose: OnlineExamPurpose =
    exam.purpose === "practice" ? "practice" : "competitive"
  const isCompetitive = purpose === "competitive"

  const [availabilityStart, setAvailabilityStart] = useState(() =>
    toLocalInput(exam.availability_starts_at, instituteTimezone)
  )
  const [availabilityEnd, setAvailabilityEnd] = useState(() =>
    toLocalInput(exam.availability_ends_at, instituteTimezone)
  )
  const [durationMinutes, setDurationMinutes] = useState(() =>
    exam.duration_minutes ? String(exam.duration_minutes) : ""
  )
  const [maxAttempts, setMaxAttempts] = useState(() =>
    isCompetitive ? "1" : String(exam.max_attempts ?? 0)
  )
  const [shuffleQuestions, setShuffleQuestions] = useState(exam.shuffle_questions)
  const [shuffleOptions, setShuffleOptions] = useState(exam.shuffle_options)
  const [resultVisibility, setResultVisibility] = useState<ResultVisibility>(
    exam.result_visibility
  )
  const [answerVisibility, setAnswerVisibility] = useState<AnswerVisibility>(
    exam.answer_visibility
  )
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isDirty, setIsDirty] = useState(false)

  const configureMutation = useConfigureOnlineExam()

  async function handleSave() {
    setSubmitError(null)
    if (!availabilityStart || !availabilityEnd) {
      setSubmitError("Both availability start and end times are required.")
      return
    }

    let startsIso: string
    let endsIso: string
    try {
      startsIso = instituteDateTimeToIso(availabilityStart, instituteTimezone)
      endsIso = instituteDateTimeToIso(availabilityEnd, instituteTimezone)
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : "Enter valid availability times."
      )
      return
    }

    const parsedDuration = durationMinutes.trim()
      ? Number(durationMinutes)
      : null
    if (
      parsedDuration !== null &&
      (!Number.isInteger(parsedDuration) || parsedDuration < 1)
    ) {
      setSubmitError("Duration must be a positive whole number of minutes.")
      return
    }

    const parsedAttempts = isCompetitive ? 1 : Number(maxAttempts || "0")
    if (!Number.isInteger(parsedAttempts) || parsedAttempts < 0) {
      setSubmitError("Attempt limit must be 0 (unlimited) or a positive whole number.")
      return
    }

    const validated = onlineExamConfigurationSchema.safeParse({
      purpose,
      availability_starts_at: startsIso,
      availability_ends_at: endsIso,
      duration_minutes: parsedDuration,
      max_attempts: parsedAttempts,
      shuffle_questions: shuffleQuestions,
      shuffle_options: shuffleOptions,
      result_visibility: resultVisibility,
      answer_visibility: answerVisibility,
    })
    if (!validated.success) {
      setSubmitError(
        validated.error.issues[0]?.message ?? "Review online configuration values."
      )
      return
    }

    try {
      await configureMutation.mutateAsync({
        examId: exam.id,
        input: validated.data,
      })
      setIsDirty(false)
      toast.success("Online examination configuration saved.")
    } catch (error) {
      setSubmitError(getExamErrorMessage(error))
    }
  }

  if (!canEdit) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 rounded-lg border bg-card p-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              Availability opens
            </p>
            <p className="mt-1 text-sm tabular-nums">
              {formatExamTimestamp(exam.availability_starts_at, instituteTimezone)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              Availability closes
            </p>
            <p className="mt-1 text-sm tabular-nums">
              {formatExamTimestamp(exam.availability_ends_at, instituteTimezone)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Duration</p>
            <p className="mt-1 text-sm tabular-nums">
              {formatDuration(exam.duration_minutes)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">Attempts</p>
            <p className="mt-1 text-sm">
              {formatAttempts(exam.max_attempts, isCompetitive)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              Result visibility
            </p>
            <p className="mt-1 text-sm">
              {formatResultVisibility(exam.result_visibility)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              Answer visibility
            </p>
            <p className="mt-1 text-sm">
              {formatAnswerVisibility(exam.answer_visibility)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              Shuffle questions
            </p>
            <p className="mt-1 text-sm">
              {exam.shuffle_questions ? "Enabled" : "Disabled"}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              Shuffle options
            </p>
            <p className="mt-1 text-sm">
              {exam.shuffle_options ? "Enabled" : "Disabled"}
            </p>
          </div>
        </div>
        {isCompetitive ? (
          <p className="text-xs text-muted-foreground">
            Competitive online examinations allow a single attempt enforced by the
            backend.
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">
            Practice test attempts remain separate from official examination
            results, rankings, and academic reports.
          </p>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">
        Times use{" "}
        <span className="font-medium text-foreground">
          {instituteTimezone.replaceAll("_", " ")}
        </span>
        . Availability window is required before online publication.
      </p>

      {submitError ? (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertDescription>{submitError}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="cfg-avail-start">Availability starts</FieldLabel>
          <Input
            id="cfg-avail-start"
            type="datetime-local"
            value={availabilityStart}
            disabled={configureMutation.isPending}
            onChange={(event) => {
              setAvailabilityStart(event.target.value)
              setIsDirty(true)
            }}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="cfg-avail-end">Availability ends</FieldLabel>
          <Input
            id="cfg-avail-end"
            type="datetime-local"
            value={availabilityEnd}
            disabled={configureMutation.isPending}
            onChange={(event) => {
              setAvailabilityEnd(event.target.value)
              setIsDirty(true)
            }}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="cfg-duration">
            Duration in minutes (optional)
          </FieldLabel>
          <Input
            id="cfg-duration"
            type="number"
            min="1"
            step="1"
            placeholder="Untimed if blank"
            value={durationMinutes}
            disabled={configureMutation.isPending}
            onChange={(event) => {
              setDurationMinutes(event.target.value)
              setIsDirty(true)
            }}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="cfg-attempts">
            {isCompetitive ? "Attempt limit (fixed)" : "Max attempts (0 = unlimited)"}
          </FieldLabel>
          <Input
            id="cfg-attempts"
            type="number"
            min={isCompetitive ? "1" : "0"}
            step="1"
            value={isCompetitive ? "1" : maxAttempts}
            disabled={isCompetitive || configureMutation.isPending}
            onChange={(event) => {
              setMaxAttempts(event.target.value)
              setIsDirty(true)
            }}
          />
        </Field>
      </div>

      <Collapsible>
        <CollapsibleTrigger
          render={
            <Button type="button" variant="outline" size="sm">
              Advanced visibility &amp; shuffling settings
            </Button>
          }
        />
        <CollapsibleContent className="mt-4 space-y-4 rounded-lg border bg-muted/20 p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="cfg-result-vis">Result visibility</FieldLabel>
              <Select
                value={resultVisibility}
                onValueChange={(value) => {
                  if (value) {
                    setResultVisibility(value as ResultVisibility)
                    setIsDirty(true)
                  }
                }}
                disabled={configureMutation.isPending}
              >
                <SelectTrigger id="cfg-result-vis" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RESULT_VISIBILITIES.map((option) => (
                    <SelectItem key={option} value={option}>
                      {RESULT_VISIBILITY_LABELS[option]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field>
              <FieldLabel htmlFor="cfg-answer-vis">Answer visibility</FieldLabel>
              <Select
                value={answerVisibility}
                onValueChange={(value) => {
                  if (value) {
                    setAnswerVisibility(value as AnswerVisibility)
                    setIsDirty(true)
                  }
                }}
                disabled={configureMutation.isPending}
              >
                <SelectTrigger id="cfg-answer-vis" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ANSWER_VISIBILITIES.map((option) => (
                    <SelectItem key={option} value={option}>
                      {ANSWER_VISIBILITY_LABELS[option]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          {!isCompetitive && resultVisibility === "after_publication" ? (
            <p className="text-xs text-amber-700 dark:text-amber-400">
              Practice tests do not have a separate result publication endpoint;
              prefer Immediate score or After closing.
            </p>
          ) : null}
          <div className="flex flex-wrap gap-6">
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <Checkbox
                checked={shuffleQuestions}
                disabled={configureMutation.isPending}
                onCheckedChange={(checked) => {
                  setShuffleQuestions(Boolean(checked))
                  setIsDirty(true)
                }}
              />
              Shuffle questions
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <Checkbox
                checked={shuffleOptions}
                disabled={configureMutation.isPending}
                onCheckedChange={(checked) => {
                  setShuffleOptions(Boolean(checked))
                  setIsDirty(true)
                }}
              />
              Shuffle options
            </label>
          </div>
        </CollapsibleContent>
      </Collapsible>

      <div className="flex justify-end gap-2 border-t pt-4">
        <Button
          type="button"
          disabled={!isDirty || configureMutation.isPending}
          onClick={handleSave}
        >
          {configureMutation.isPending ? (
            <Loader2Icon className="animate-spin" />
          ) : null}
          Save online configuration
        </Button>
      </div>
    </div>
  )
}
