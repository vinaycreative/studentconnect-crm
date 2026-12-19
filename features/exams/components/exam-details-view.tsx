"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import {
  ArrowLeftIcon,
  BanIcon,
  CalendarCheck2Icon,
  CheckCircle2Icon,
  CircleAlertIcon,
  CopyIcon,
  PencilIcon,
  PlayIcon,
  RefreshCwIcon,
} from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

import {
  useAuthorization,
  useInstitute,
  useInstituteEntitlements,
} from "@/features/institutes"

import { getExamErrorMessage } from "../errors"
import { useExamDetails } from "../hooks/use-exam-details"
import {
  ACADEMIC_ENABLED_FEATURE_KEY,
  resolveExamCapabilities,
} from "../permissions"
import { getExamKind } from "../schema"
import type { ExamLifecycleAction } from "../types"
import { ExamBatchesSection } from "./exam-batches-section"
import { ExamEligibilitySection } from "./exam-eligibility-section"
import { ExamLifecycleDialog } from "./exam-lifecycle-dialog"
import { ExamOnlineConfigSection } from "./exam-online-config-section"
import { ExamPapersSection } from "./exam-papers-section"
import { ExamQuestionsSection } from "./exam-questions-section"
import { ExamRankingsRewardsSection } from "./exam-rankings-rewards-section"
import {
  ExamKindBadge,
  ExamStatusBadge,
  ExamTypeBadge,
  formatAttempts,
  formatDuration,
  formatExamDateRange,
  formatExamTimestamp,
  formatRankingScopes,
  formatRankingVisibility,
} from "./exam-status-badge"

export type ExamDetailTab =
  | "overview"
  | "config"
  | "batches"
  | "papers"
  | "questions"
  | "eligibility"
  | "rankings"

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="break-words text-sm text-foreground">{value}</p>
    </div>
  )
}

export function ExamDetailsView({ examId }: { examId: string }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { activeInstitute } = useInstitute()
  const auth = useAuthorization()
  const entitlements = useInstituteEntitlements()

  const timezone = activeInstitute?.timezone || "UTC"
  const timezoneLabel = timezone.replaceAll("_", " ")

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

  const initialTabParam = searchParams.get("tab") as ExamDetailTab | null
  const [activeTab, setActiveTab] = useState<ExamDetailTab>(
    initialTabParam ?? "overview"
  )
  const [lifecycleAction, setLifecycleAction] =
    useState<ExamLifecycleAction | null>(null)

  const detailQuery = useExamDetails(examId, {
    enabled: capabilities.canRead,
  })
  const exam = detailQuery.data

  if (auth.isLoading || detailQuery.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-72 w-full" />
      </div>
    )
  }

  if (!capabilities.canRead) {
    return (
      <Alert variant="destructive">
        <CircleAlertIcon />
        <AlertDescription>
          You do not have permission to view examinations.
        </AlertDescription>
      </Alert>
    )
  }

  if (detailQuery.isError || !exam) {
    return (
      <div className="space-y-4">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          render={<Link href="/exams" />}
        >
          <ArrowLeftIcon />
          Examinations
        </Button>
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {detailQuery.isError
                ? getExamErrorMessage(detailQuery.error)
                : "Examination not found."}
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => detailQuery.refetch()}
            >
              <RefreshCwIcon />
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  const kind = getExamKind(exam)
  const isOnline = kind !== "offline"
  const isPractice = kind === "practice"

  const tabs: Array<{ id: ExamDetailTab; label: string }> = [
    { id: "overview", label: "Overview" },
    ...(isOnline ? [{ id: "config" as const, label: "Configuration" }] : []),
    { id: "batches", label: `Batches (${exam.batches.length})` },
    {
      id: "papers",
      label: isOnline
        ? `Papers (${exam.papers.length})`
        : `Papers & Schedule (${exam.papers.length})`,
    },
    ...(isOnline ? [{ id: "questions" as const, label: "Questions" }] : []),
    {
      id: "eligibility",
      label: exam.status === "draft" ? "Eligibility" : "Frozen Roster",
    },
    // Rankings & rewards are strictly excluded for practice tests.
    ...(!isPractice
      ? [{ id: "rankings" as const, label: "Rankings & Rewards" }]
      : []),
  ]

  const safeTab = tabs.some((t) => t.id === activeTab) ? activeTab : "overview"
  const allowedActions = capabilities.getAllowedActions(exam)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-ml-2 h-7"
            render={<Link href="/exams" />}
          >
            <ArrowLeftIcon />
            Examinations
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight">{exam.name}</h1>
            <ExamKindBadge kind={kind} />
            <ExamTypeBadge examType={exam.exam_type} />
            <ExamStatusBadge status={exam.status} />
            {exam.results_published_at ? (
              <Badge variant="outline" className="text-xs">
                Results published
              </Badge>
            ) : null}
          </div>
          <p className="text-sm text-muted-foreground tabular-nums">
            {formatExamDateRange(exam.start_date, exam.end_date)} · {timezoneLabel}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {capabilities.canMutate ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => router.push(`/exams/new?duplicate=${exam.id}`)}
            >
              <CopyIcon />
              Duplicate as draft
            </Button>
          ) : null}
          {capabilities.canEditDraft(exam) ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => router.push(`/exams/new?draft=${exam.id}`)}
            >
              <PencilIcon />
              Edit draft
            </Button>
          ) : null}
          {allowedActions.includes("schedule") ? (
            <Button
              type="button"
              size="sm"
              onClick={() => setLifecycleAction("schedule")}
            >
              <CalendarCheck2Icon />
              Schedule exam
            </Button>
          ) : null}
          {allowedActions.includes("publish_online") ? (
            <Button
              type="button"
              size="sm"
              onClick={() => setLifecycleAction("publish_online")}
            >
              <CalendarCheck2Icon />
              Publish online
            </Button>
          ) : null}
          {allowedActions.includes("start") ? (
            <Button
              type="button"
              size="sm"
              onClick={() => setLifecycleAction("start")}
            >
              <PlayIcon />
              Start exam
            </Button>
          ) : null}
          {allowedActions.includes("complete") ? (
            <Button
              type="button"
              size="sm"
              onClick={() => setLifecycleAction("complete")}
            >
              <CheckCircle2Icon />
              Complete exam
            </Button>
          ) : null}
          {allowedActions.includes("cancel") ? (
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={() => setLifecycleAction("cancel")}
            >
              <BanIcon />
              Cancel exam
            </Button>
          ) : null}
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex flex-wrap gap-1 border-b pb-2">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              safeTab === tab.id
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Active Tab Content */}
      {safeTab === "overview" ? (
        <div className="space-y-5">
          {capabilities.mutationsBlockedReason &&
          exam.status !== "completed" &&
          exam.status !== "cancelled" ? (
            <Alert>
              <CircleAlertIcon />
              <AlertDescription>
                {capabilities.mutationsBlockedReason}
              </AlertDescription>
            </Alert>
          ) : null}

          {exam.status !== "draft" &&
          exam.status !== "completed" &&
          exam.status !== "cancelled" ? (
            <Alert>
              <CircleAlertIcon />
              <AlertDescription>
                This examination is locked after scheduling. Rescheduling,
                reopening, and deleting are not supported by the backend; only
                status progression or cancellation is available.
              </AlertDescription>
            </Alert>
          ) : null}

          <div className="grid gap-4 rounded-xl border bg-card p-5 sm:grid-cols-2 lg:grid-cols-4">
            <DetailField
              label="Date range"
              value={formatExamDateRange(exam.start_date, exam.end_date)}
            />
            <DetailField
              label="Participating batches"
              value={String(exam.batches.length)}
            />
            <DetailField
              label="Papers configured"
              value={String(exam.papers.length)}
            />
            <DetailField
              label="Timezone"
              value={timezoneLabel}
            />
            {isOnline ? (
              <>
                <DetailField
                  label="Availability opens"
                  value={formatExamTimestamp(
                    exam.availability_starts_at,
                    timezone
                  )}
                />
                <DetailField
                  label="Availability closes"
                  value={formatExamTimestamp(
                    exam.availability_ends_at,
                    timezone
                  )}
                />
                <DetailField
                  label="Duration"
                  value={formatDuration(exam.duration_minutes)}
                />
                <DetailField
                  label="Attempts"
                  value={formatAttempts(
                    exam.max_attempts,
                    kind === "online_competitive"
                  )}
                />
              </>
            ) : null}
            {!isPractice ? (
              <>
                <DetailField
                  label="Rankings"
                  value={
                    exam.rankings_enabled
                      ? `Enabled (${formatRankingScopes(exam.ranking_scopes)})`
                      : "Disabled"
                  }
                />
                <DetailField
                  label="Ranking visibility"
                  value={formatRankingVisibility(exam.ranking_visibility)}
                />
              </>
            ) : null}
          </div>

          <div className="space-y-4 rounded-xl border bg-card p-5">
            <DetailField
              label="Description / instructions"
              value={exam.description || "No description provided."}
            />
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                Derived courses
              </p>
              {exam.courses.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Assigned automatically once participating batches are added.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {exam.courses.map((course) => (
                    <Badge key={course.id} variant="secondary">
                      {course.name} ({course.code})
                    </Badge>
                  ))}
                </div>
              )}
            </div>
            <Separator />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <DetailField
                label="Created"
                value={formatExamTimestamp(exam.created_at, timezone)}
              />
              <DetailField
                label="Scheduled"
                value={formatExamTimestamp(exam.scheduled_at, timezone)}
              />
              <DetailField
                label="Started"
                value={formatExamTimestamp(exam.started_at, timezone)}
              />
              <DetailField
                label="Completed"
                value={formatExamTimestamp(exam.completed_at, timezone)}
              />
              {exam.results_published_at ? (
                <DetailField
                  label="Results published"
                  value={formatExamTimestamp(
                    exam.results_published_at,
                    timezone
                  )}
                />
              ) : null}
              {exam.cancelled_at ? (
                <>
                  <DetailField
                    label="Cancelled"
                    value={formatExamTimestamp(exam.cancelled_at, timezone)}
                  />
                  <DetailField
                    label="Cancellation reason"
                    value={exam.cancellation_reason || "No reason recorded."}
                  />
                </>
              ) : null}
            </div>
          </div>
        </div>
      ) : safeTab === "config" ? (
        <ExamOnlineConfigSection
          key={`${exam.id}:${exam.updated_at}:cfg`}
          exam={exam}
          capabilities={capabilities}
          instituteTimezone={timezone}
        />
      ) : safeTab === "batches" ? (
        <ExamBatchesSection
          key={`${exam.id}:${exam.batches.map((b) => b.id).sort().join(",")}`}
          exam={exam}
          capabilities={capabilities}
        />
      ) : safeTab === "papers" ? (
        <ExamPapersSection
          key={`${exam.id}:${timezone}:${exam.papers.map((p) => `${p.id}:${p.updated_at}`).join("|")}`}
          exam={exam}
          capabilities={capabilities}
          instituteTimezone={timezone}
        />
      ) : safeTab === "questions" ? (
        <ExamQuestionsSection exam={exam} capabilities={capabilities} />
      ) : safeTab === "eligibility" ? (
        <ExamEligibilitySection exam={exam} />
      ) : (
        <ExamRankingsRewardsSection
          key={`${exam.id}:${exam.updated_at}:rank`}
          exam={exam}
          capabilities={capabilities}
          instituteTimezone={timezone}
        />
      )}

      <ExamLifecycleDialog
        open={Boolean(lifecycleAction)}
        onOpenChange={(open) => {
          if (!open) setLifecycleAction(null)
        }}
        exam={exam}
        action={lifecycleAction}
        instituteTimezone={timezone}
      />
    </div>
  )
}
