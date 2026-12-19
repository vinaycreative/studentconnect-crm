import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

import {
  ANSWER_VISIBILITY_LABELS,
  EXAM_ATTENDANCE_LABELS,
  EXAM_KIND_LABELS,
  EXAM_STATUS_LABELS,
  EXAM_TYPE_LABELS,
  RANKING_SCOPE_LABELS,
  RANKING_VISIBILITY_LABELS,
  RESULT_VISIBILITY_LABELS,
  REWARD_AWARD_STATUS_LABELS,
  REWARD_STATUS_LABELS,
  type AnswerVisibility,
  type ExamAttendanceStatus,
  type ExamKind,
  type ExamStatus,
  type ExamType,
  type RankingScope,
  type RankingVisibility,
  type ResultVisibility,
  type RewardAwardStatus,
  type RewardStatus,
} from "../types"

const STATUS_STYLES: Record<ExamStatus, string> = {
  draft: "bg-muted text-muted-foreground",
  scheduled: "bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
  in_progress:
    "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  completed:
    "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  cancelled: "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300",
}

const KIND_STYLES: Record<ExamKind, string> = {
  offline: "bg-muted text-foreground",
  online_competitive:
    "bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
  practice:
    "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
}

const ATTENDANCE_STYLES: Record<ExamAttendanceStatus, string> = {
  pending: "bg-muted text-muted-foreground",
  present:
    "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  absent: "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300",
  excused: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
}

const REWARD_STATUS_STYLES: Record<RewardStatus, string> = {
  draft: "bg-muted text-muted-foreground",
  published:
    "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  cancelled: "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300",
}

const REWARD_AWARD_STYLES: Record<RewardAwardStatus, string> = {
  pending: "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  confirmed: "bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
  distributed:
    "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  cancelled: "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300",
}

export function ExamStatusBadge({ status }: { status: ExamStatus }) {
  return (
    <Badge className={cn("font-medium", STATUS_STYLES[status])}>
      {EXAM_STATUS_LABELS[status]}
    </Badge>
  )
}

export function ExamKindBadge({ kind }: { kind: ExamKind }) {
  return (
    <Badge className={cn("font-medium", KIND_STYLES[kind])}>
      {EXAM_KIND_LABELS[kind]}
    </Badge>
  )
}

export function ExamTypeBadge({ examType }: { examType: ExamType }) {
  return (
    <Badge variant="outline" className="font-normal">
      {EXAM_TYPE_LABELS[examType]}
    </Badge>
  )
}

export function ExamAttendanceBadge({
  status,
}: {
  status: ExamAttendanceStatus
}) {
  return (
    <Badge className={cn("font-medium", ATTENDANCE_STYLES[status])}>
      {EXAM_ATTENDANCE_LABELS[status]}
    </Badge>
  )
}

export function RewardStatusBadge({ status }: { status: RewardStatus }) {
  return (
    <Badge className={cn("font-medium", REWARD_STATUS_STYLES[status])}>
      {REWARD_STATUS_LABELS[status]}
    </Badge>
  )
}

export function RewardAwardStatusBadge({ status }: { status: RewardAwardStatus }) {
  return (
    <Badge className={cn("font-medium", REWARD_AWARD_STYLES[status])}>
      {REWARD_AWARD_STATUS_LABELS[status]}
    </Badge>
  )
}

export function formatExamDate(value: string): string {
  const date = new Date(`${value}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(undefined, {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date)
}

export function formatExamDateRange(startDate: string, endDate: string): string {
  if (startDate === endDate) return formatExamDate(startDate)
  return `${formatExamDate(startDate)} – ${formatExamDate(endDate)}`
}

export function formatExamTimestamp(
  value: string | null | undefined,
  timezone?: string
): string {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
      ...(timezone ? { timeZone: timezone } : {}),
    }).format(date)
  } catch {
    return date.toLocaleString()
  }
}

export function formatMarks(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—"
  return Number.isInteger(value) ? String(value) : value.toFixed(2)
}

export function formatDuration(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined) return "Untimed"
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const remaining = minutes % 60
  return remaining === 0 ? `${hours} hr` : `${hours} hr ${remaining} min`
}

export function formatAttempts(maxAttempts: number, isCompetitive: boolean): string {
  if (isCompetitive) return "1 attempt (fixed)"
  if (maxAttempts === 0) return "Unlimited"
  return maxAttempts === 1 ? "1 attempt" : `${maxAttempts} attempts`
}

export function formatResultVisibility(value: ResultVisibility): string {
  return RESULT_VISIBILITY_LABELS[value]
}

export function formatAnswerVisibility(value: AnswerVisibility): string {
  return ANSWER_VISIBILITY_LABELS[value]
}

export function formatRankingVisibility(value: RankingVisibility): string {
  return RANKING_VISIBILITY_LABELS[value]
}

export function formatRankingScopes(scopes: RankingScope[]): string {
  if (scopes.length === 0) return "None"
  return scopes.map((scope) => RANKING_SCOPE_LABELS[scope]).join(", ")
}
