"use client"

import { useMemo, useState } from "react"
import {
  CheckCircle2Icon,
  CircleAlertIcon,
  Loader2Icon,
} from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { localDate } from "@/features/lectures/date-utils"

import { getExamErrorMessage } from "../errors"
import {
  useCancelExam,
  useCompleteExam,
  usePublishOnlineExam,
  useScheduleExam,
  useStartExam,
} from "../hooks/use-exam-mutations"
import { EXAM_CANCEL_REASON_MAX_LENGTH } from "../schema"
import type { AcademicExam, ExamLifecycleAction } from "../types"

type ExamLifecycleDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  exam: AcademicExam | null
  action: ExamLifecycleAction | null
  instituteTimezone: string
}

function getActionCopy(action: ExamLifecycleAction, exam: AcademicExam) {
  switch (action) {
    case "schedule":
      return {
        title: "Schedule offline examination",
        description: `Schedule "${exam.name}". Once scheduled, details, participating batches, and papers are locked, and the eligible student roster is snapshotted.`,
        confirmLabel: "Schedule exam",
        destructive: false,
      }
    case "publish_online":
      return {
        title:
          exam.purpose === "practice"
            ? "Publish practice test"
            : "Publish online examination",
        description: `Publish "${exam.name}". The backend verifies linked questions for every paper, creates immutable question snapshots, locks configuration, and transitions the examination to scheduled.`,
        confirmLabel: "Publish exam",
        destructive: false,
      }
    case "start":
      return {
        title: "Start examination",
        description: `Move "${exam.name}" from scheduled to in progress.`,
        confirmLabel: "Start exam",
        destructive: false,
      }
    case "complete":
      return {
        title: "Complete examination",
        description: `Mark "${exam.name}" as completed. Completed examinations cannot be edited or reopened.`,
        confirmLabel: "Complete exam",
        destructive: false,
      }
    case "cancel":
      return {
        title: "Cancel examination",
        description: `Cancel "${exam.name}". Cancelled examinations are terminal and cannot be reopened or deleted.`,
        confirmLabel: "Cancel exam",
        destructive: true,
      }
  }
}

function ExamLifecycleDialogBody({
  exam,
  action,
  instituteTimezone,
  onOpenChange,
}: {
  exam: AcademicExam
  action: ExamLifecycleAction
  instituteTimezone: string
  onOpenChange: (open: boolean) => void
}) {
  const [reason, setReason] = useState("")
  const [submitError, setSubmitError] = useState<string | null>(null)

  const scheduleMutation = useScheduleExam()
  const publishOnlineMutation = usePublishOnlineExam()
  const startMutation = useStartExam()
  const completeMutation = useCompleteExam()
  const cancelMutation = useCancelExam()

  const isPending =
    scheduleMutation.isPending ||
    publishOnlineMutation.isPending ||
    startMutation.isPending ||
    completeMutation.isPending ||
    cancelMutation.isPending

  const copy = getActionCopy(action, exam)

  const preflightChecks = useMemo(() => {
    if (action !== "schedule" && action !== "publish_online") return []
    const hasBatches = exam.batches.length > 0
    const hasPapers = exam.papers.length > 0
    const allTimed =
      hasPapers &&
      exam.papers.every((paper) => Boolean(paper.starts_at && paper.ends_at))
    const allInPeriod =
      allTimed &&
      exam.papers.every((paper) => {
        if (!paper.starts_at || !paper.ends_at) return false
        try {
          const startDay = localDate(paper.starts_at, instituteTimezone)
          const endDay = localDate(paper.ends_at, instituteTimezone)
          return (
            startDay >= exam.start_date &&
            startDay <= exam.end_date &&
            endDay >= exam.start_date &&
            endDay <= exam.end_date
          )
        } catch {
          return false
        }
      })

    const checks = [
      {
        label: `At least one participating batch (${exam.batches.length} configured)`,
        ok: hasBatches,
      },
      {
        label: `At least one paper (${exam.papers.length} configured)`,
        ok: hasPapers,
      },
      {
        label: "Every paper has both a start and end time",
        ok: allTimed,
      },
      {
        label: `All paper dates lie within ${exam.start_date} – ${exam.end_date} (${instituteTimezone.replaceAll("_", " ")})`,
        ok: allInPeriod,
      },
    ]

    if (action === "publish_online") {
      checks.push({
        label: "Online availability window is configured",
        ok: Boolean(exam.availability_starts_at && exam.availability_ends_at),
      })
      checks.push({
        label:
          "At least one active question linked to every paper (verified by backend on publish)",
        ok: null as unknown as boolean,
      })
    }

    return checks
  }, [action, exam, instituteTimezone])

  async function handleConfirm() {
    setSubmitError(null)
    try {
      if (action === "schedule") {
        const result = await scheduleMutation.mutateAsync(exam.id)
        const eligibleCount = result.eligible_students
        toast.success(
          eligibleCount !== undefined
            ? `Examination scheduled (${eligibleCount} eligible ${eligibleCount === 1 ? "student" : "students"} snapshotted).`
            : "Examination scheduled."
        )
      } else if (action === "publish_online") {
        const result = await publishOnlineMutation.mutateAsync(exam.id)
        const questionCount = result.published_question_count
        toast.success(
          questionCount !== undefined
            ? `Online examination published (${questionCount} ${questionCount === 1 ? "question" : "questions"} snapshotted).`
            : "Online examination published."
        )
      } else if (action === "start") {
        await startMutation.mutateAsync(exam.id)
        toast.success("Examination marked in progress.")
      } else if (action === "complete") {
        await completeMutation.mutateAsync(exam.id)
        toast.success("Examination completed.")
      } else {
        const trimmedReason = reason.trim()
        await cancelMutation.mutateAsync({
          examId: exam.id,
          input: { reason: trimmedReason ? trimmedReason : null },
        })
        toast.success("Examination cancelled.")
      }
      onOpenChange(false)
    } catch (error) {
      setSubmitError(getExamErrorMessage(error))
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{copy.title}</DialogTitle>
        <DialogDescription>{copy.description}</DialogDescription>
      </DialogHeader>

      <div className="space-y-4">
        {preflightChecks.length > 0 ? (
          <ul className="space-y-2 rounded-lg border bg-muted/30 p-3 text-sm">
            {preflightChecks.map((check) => (
              <li key={check.label} className="flex items-start gap-2">
                {check.ok === true ? (
                  <CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : check.ok === false ? (
                  <CircleAlertIcon className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                ) : (
                  <CircleAlertIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                )}
                <span
                  className={
                    check.ok === true ? "text-foreground" : "text-muted-foreground"
                  }
                >
                  {check.label}
                </span>
              </li>
            ))}
          </ul>
        ) : null}

        {action === "cancel" ? (
          <Field>
            <FieldLabel htmlFor="exam-cancel-reason">
              Cancellation reason (optional)
            </FieldLabel>
            <Textarea
              id="exam-cancel-reason"
              rows={3}
              maxLength={EXAM_CANCEL_REASON_MAX_LENGTH}
              placeholder="Explain why this examination is being cancelled."
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              disabled={isPending}
            />
          </Field>
        ) : null}

        {submitError ? (
          <Alert variant="destructive">
            <CircleAlertIcon />
            <AlertDescription>{submitError}</AlertDescription>
          </Alert>
        ) : null}
      </div>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={() => onOpenChange(false)}
        >
          Keep current status
        </Button>
        <Button
          type="button"
          variant={copy.destructive ? "destructive" : "default"}
          disabled={isPending}
          onClick={handleConfirm}
        >
          {isPending ? <Loader2Icon className="animate-spin" /> : null}
          {copy.confirmLabel}
        </Button>
      </DialogFooter>
    </>
  )
}

export function ExamLifecycleDialog({
  open,
  onOpenChange,
  exam,
  action,
  instituteTimezone,
}: ExamLifecycleDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {exam && action ? (
          <ExamLifecycleDialogBody
            key={`${exam.id}-${action}`}
            exam={exam}
            action={action}
            instituteTimezone={instituteTimezone}
            onOpenChange={onOpenChange}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
