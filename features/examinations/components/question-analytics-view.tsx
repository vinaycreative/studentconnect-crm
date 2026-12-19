"use client"

import { useQuery } from "@tanstack/react-query"
import { useState, type ReactNode } from "react"
import { AlertCircleIcon, ChartNoAxesColumnIncreasingIcon, RefreshCwIcon, UsersIcon } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuthorization, useInstitute } from "@/features/institutes"
import { getQuestionAnalytics } from "../api"
import { examinationKeys } from "../keys"
import { questionText } from "../questions"
import { ChoiceCards } from "./choice-cards"

type AttemptBasis = "all" | "first" | "latest"
const attemptChoices = [
  { value: "all", label: "All attempts", description: "Every completed attempt" },
  { value: "first", label: "First attempt", description: "One attempt per student" },
  { value: "latest", label: "Latest attempt", description: "Most recent per student" },
]
const percent = (value: number, denominator: number) => denominator ? `${Math.round((value / denominator) * 100)}%` : "—"

export function QuestionAnalyticsView({ examId, active }: { examId: string; active: boolean }) {
  const { instituteId, isReady } = useInstitute()
  const { hasPermission } = useAuthorization()
  const canRead = hasPermission("academic.exams.read") || hasPermission("academic.exams.manage")
  const [attemptBasis, setAttemptBasis] = useState<AttemptBasis>("all")
  const analyticsQuery = useQuery({
    queryKey: examinationKeys.analytics(instituteId, examId, attemptBasis),
    queryFn: ({ signal }) => getQuestionAnalytics(instituteId!, examId, attemptBasis, signal),
    enabled: Boolean(instituteId && isReady && examId && canRead),
    staleTime: 15_000,
    refetchInterval: active ? 30_000 : false,
    refetchIntervalInBackground: false,
  })

  if (!canRead) return <Alert variant="destructive"><AlertCircleIcon/><AlertTitle>Access restricted</AlertTitle><AlertDescription>Question analytics requires examination read permission.</AlertDescription></Alert>

  const summary = analyticsQuery.data
  return <div className="space-y-4">
    <section className="space-y-3 rounded-xl border bg-card p-4">
      <ChoiceCards legend="Attempt basis" value={attemptBasis} options={attemptChoices} onChange={(value) => setAttemptBasis(value as AttemptBasis)} columns={3}/>
      <div className="flex items-center justify-end gap-2 text-xs text-muted-foreground">
        {analyticsQuery.dataUpdatedAt ? <span>Updated {new Date(analyticsQuery.dataUpdatedAt).toLocaleTimeString()}</span> : null}
        <Button variant="outline" size="sm" disabled={analyticsQuery.isFetching} onClick={() => void analyticsQuery.refetch()}>
          <RefreshCwIcon className={analyticsQuery.isFetching ? "animate-spin" : ""}/>{analyticsQuery.isFetching ? "Refreshing…" : "Refresh"}
        </Button>
      </div>
    </section>

    {analyticsQuery.isPending ? <div className="space-y-3"><div className="grid gap-3 sm:grid-cols-3">{[0, 1, 2].map((item) => <Skeleton key={item} className="h-20"/>)}</div><Skeleton className="h-64"/></div> : analyticsQuery.isError ? <Alert variant="destructive"><AlertCircleIcon/><AlertTitle>Question analytics could not be loaded</AlertTitle><AlertDescription className="flex flex-wrap items-center justify-between gap-2"><span>{analyticsQuery.error instanceof Error ? analyticsQuery.error.message : "The analytics request failed."}</span><Button size="sm" variant="outline" onClick={() => void analyticsQuery.refetch()}>Retry</Button></AlertDescription></Alert> : summary ? <>
      <div className="grid gap-3 sm:grid-cols-3">
        <Summary label="Unique students" value={summary.unique_participants} detail="Students with a completed attempt" icon={<UsersIcon/>}/>
        <Summary label="Students in this view" value={summary.participating_students} detail={attemptBasis === "all" ? "With a completed attempt" : `Included in their ${attemptBasis} attempt`} icon={<UsersIcon/>}/>
        <Summary label="Completed attempts" value={summary.completed_attempts} detail="Used in the question metrics below" icon={<ChartNoAxesColumnIncreasingIcon/>}/>
      </div>

      {summary.completed_attempts === 0 ? <div className="rounded-xl border border-dashed px-6 py-12 text-center"><ChartNoAxesColumnIncreasingIcon className="mx-auto size-8 text-muted-foreground"/><h2 className="mt-3 font-semibold">No completed attempts yet</h2><p className="mx-auto mt-1 max-w-lg text-sm text-muted-foreground">Question analytics will appear after students complete attempts and the backend evaluates them. Active attempts are not included in these results.</p></div> : <section className="space-y-3 rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="font-semibold">Question performance</h2><p className="mt-1 text-sm text-muted-foreground">Rates use completed attempts in the selected basis. Unique students and attempts are counted separately.</p></div><Badge variant="secondary">{summary.questions.length} questions</Badge></div>
        <div className="overflow-x-auto rounded-lg border"><table className="w-full min-w-[820px] text-sm"><thead className="bg-muted/50"><tr><th className="w-12 p-3 text-left font-medium">#</th><th className="p-3 text-left font-medium">Question preview</th><th className="p-3 text-right font-medium">Attempts</th><th className="p-3 text-right font-medium">Correct</th><th className="p-3 text-right font-medium">Incorrect</th><th className="p-3 text-right font-medium">Unanswered</th><th className="p-3 text-left font-medium">Option selections</th></tr></thead><tbody>{summary.questions.map((question) => { const options = questionOptions(question.question); return <tr key={question.question_id} className="border-t align-top"><td className="p-3 font-mono text-xs text-muted-foreground">Q{question.question_order + 1}</td><td className="max-w-[420px] p-3"><p className="line-clamp-2 font-medium">{questionText(question.question) || "Question text unavailable"}</p><p className="mt-1 text-xs text-muted-foreground">{question.question_type === "single_choice" ? "Single correct" : "Multiple correct"}</p></td><td className="p-3 text-right tabular-nums">{question.attempts}</td><RateCell count={question.correct} total={question.attempts} tone="success"/><RateCell count={question.incorrect} total={question.attempts} tone="danger"/><RateCell count={question.unanswered} total={question.attempts} tone="neutral"/><td className="p-3">{Object.keys(question.option_selection_counts).length ? <details><summary className="cursor-pointer text-xs font-medium text-primary">View counts</summary><ul className="mt-2 space-y-1">{Object.entries(question.option_selection_counts).map(([id, count]) => <li key={id} className="flex max-w-64 justify-between gap-3 text-xs"><span className="truncate">{options.find((option) => option.id === id)?.label ?? "Option"}</span><span className="font-medium tabular-nums">{count}</span></li>)}</ul></details> : <span className="text-xs text-muted-foreground">No option data</span>}</td></tr> })}</tbody></table></div>
        <p className="text-xs text-muted-foreground">Responses are aggregated from immutable published question snapshots. This view does not include students who have not started, active attempts, or student-level details.</p>
      </section>}
    </> : null}
  </div>
}
function Summary({ label, value, detail, icon }: { label: string; value: number; detail: string; icon: ReactNode }) {
  return <div className="flex items-center gap-3 rounded-xl border bg-card p-3"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">{icon}</span><div className="min-w-0"><p className="text-xs text-muted-foreground">{label}</p><p className="text-xl font-semibold tabular-nums">{value.toLocaleString()}</p><p className="text-xs text-muted-foreground">{detail}</p></div></div>
}

function RateCell({ count, total, tone }: { count: number; total: number; tone: "success" | "danger" | "neutral" }) {
  const classes = tone === "success" ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : tone === "danger" ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200" : "bg-muted text-muted-foreground"
  return <td className="p-3 text-right tabular-nums"><span className={`inline-flex min-w-16 justify-center gap-1 rounded-md px-2 py-1 text-xs font-medium ${classes}`}><span>{percent(count, total)}</span><span className="opacity-70">({count})</span></span></td>
}

function questionOptions(question: Record<string, unknown>) {
  const options = question.options
  if (!Array.isArray(options)) return []
  return options.flatMap((option) => {
    if (!option || typeof option !== "object") return []
    const value = option as { id?: unknown; content?: unknown }
    const content = value.content && typeof value.content === "object" ? value.content as { text?: unknown } : null
    if (typeof value.id !== "string") return []
    return [{ id: value.id, label: typeof content?.text === "string" ? content.text : "Option" }]
  })
}
