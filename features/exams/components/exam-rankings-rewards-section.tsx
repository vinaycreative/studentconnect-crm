"use client"

import { useMemo, useState } from "react"
import {
  BanIcon,
  CircleAlertIcon,
  Loader2Icon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
  TrophyIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { useBranchesList } from "@/features/branches"

import { getExamErrorMessage, isRouteUnavailableError } from "../errors"
import { useExamLeaderboard, useExamRewards } from "../hooks/use-exam-details"
import {
  useCancelExamReward,
  useConfigureExamRankings,
  useCreateExamReward,
  useDeleteExamReward,
  useFinalizeExamRankings,
} from "../hooks/use-exam-mutations"
import type { ExamCapabilities } from "../permissions"
import {
  RANKING_SCOPES,
  RANKING_VISIBILITIES,
  createExamRewardPayloadSchema,
  rankingConfigPayloadSchema,
} from "../schema"
import {
  RANKING_SCOPE_LABELS,
  RANKING_VISIBILITY_LABELS,
  type AcademicExam,
  type ExamReward,
  type LeaderboardParams,
  type RankingScope,
  type RankingVisibility,
} from "../types"
import {
  RewardStatusBadge,
  formatExamTimestamp,
  formatMarks,
  formatRankingScopes,
  formatRankingVisibility,
} from "./exam-status-badge"

type Props = {
  exam: AcademicExam
  capabilities: ExamCapabilities
  instituteTimezone: string
}

export function ExamRankingsRewardsSection({
  exam,
  capabilities,
  instituteTimezone,
}: Props) {
  const isDraft = exam.status === "draft"
  const canEditConfig = capabilities.canEditDraft(exam)

  // Ranking config state
  const [enabled, setEnabled] = useState(exam.rankings_enabled)
  const [scopes, setScopes] = useState<RankingScope[]>(exam.ranking_scopes)
  const [visibility, setVisibility] = useState<RankingVisibility>(
    exam.ranking_visibility
  )
  const [configError, setConfigError] = useState<string | null>(null)
  const [isDirty, setIsDirty] = useState(false)

  // Finalize dialog state
  const [finalizeOpen, setFinalizeOpen] = useState(false)
  const [finalizeReason, setFinalizeReason] = useState("")
  const [finalizeError, setFinalizeError] = useState<string | null>(null)

  // Reward creation state
  const [rewardDialogOpen, setRewardDialogOpen] = useState(false)
  const [rewardScope, setRewardScope] = useState<RankingScope>(
    exam.ranking_scopes[0] ?? "institute"
  )
  const [rewardScopeId, setRewardScopeId] = useState("")
  const [rewardName, setRewardName] = useState("")
  const [rewardRankFrom, setRewardRankFrom] = useState("1")
  const [rewardRankThrough, setRewardRankThrough] = useState("1")
  const [rewardDescription, setRewardDescription] = useState("")
  const [rewardValue, setRewardValue] = useState("")
  const [rewardCurrency, setRewardCurrency] = useState("")
  const [rewardError, setRewardError] = useState<string | null>(null)

  // Cancel / delete reward confirmation
  const [cancelTarget, setCancelTarget] = useState<ExamReward | null>(null)
  const [cancelReason, setCancelReason] = useState("")
  const [deleteTarget, setDeleteTarget] = useState<ExamReward | null>(null)

  // Leaderboard filters
  const [lbScope, setLbScope] = useState<RankingScope>(
    exam.ranking_scopes[0] ?? "institute"
  )
  const [lbScopeId, setLbScopeId] = useState("")
  const [lbSearch, setLbSearch] = useState("")

  const branchesQuery = useBranchesList(
    { limit: 100 },
    { enabled: capabilities.canReadBranches }
  )
  const branchNameMap = useMemo(() => {
    const map = new Map<string, string>()
    for (const branch of branchesQuery.data?.data.branches ?? []) {
      map.set(branch.id, branch.name)
    }
    return map
  }, [branchesQuery.data?.data.branches])

  const examBranchIds = useMemo(
    () => [...new Set(exam.batches.map((batch) => batch.branch_id))],
    [exam.batches]
  )

  const rewardsQuery = useExamRewards(exam.id, {
    enabled: exam.rankings_enabled || !isDraft,
  })

  const leaderboardParams: LeaderboardParams | null = useMemo(() => {
    if (exam.status === "draft" || !exam.rankings_enabled) return null
    if (lbScope === "institute") {
      return {
        scope_type: "institute",
        search: lbSearch.trim() || undefined,
        limit: 50,
        offset: 0,
      }
    }
    if (!lbScopeId) return null
    return {
      scope_type: lbScope,
      scope_id: lbScopeId,
      search: lbSearch.trim() || undefined,
      limit: 50,
      offset: 0,
    }
  }, [exam.rankings_enabled, exam.status, lbScope, lbScopeId, lbSearch])

  const leaderboardQuery = useExamLeaderboard(exam.id, leaderboardParams, {
    enabled: Boolean(leaderboardParams),
  })

  const configureRankingsMutation = useConfigureExamRankings()
  const finalizeMutation = useFinalizeExamRankings()
  const createRewardMutation = useCreateExamReward()
  const deleteRewardMutation = useDeleteExamReward()
  const cancelRewardMutation = useCancelExamReward()

  function toggleScope(scope: RankingScope, checked: boolean) {
    setIsDirty(true)
    setConfigError(null)
    setScopes((prev) =>
      checked
        ? prev.includes(scope)
          ? prev
          : [...prev, scope]
        : prev.filter((item) => item !== scope)
    )
  }

  async function handleSaveRankingConfig() {
    setConfigError(null)
    const parsed = rankingConfigPayloadSchema.safeParse({
      enabled,
      scopes: enabled ? scopes : [],
      visibility,
    })
    if (!parsed.success) {
      setConfigError(
        parsed.error.issues[0]?.message ?? "Check ranking configuration."
      )
      return
    }
    try {
      await configureRankingsMutation.mutateAsync({
        examId: exam.id,
        input: parsed.data,
      })
      setIsDirty(false)
      toast.success("Ranking configuration saved.")
    } catch (error) {
      setConfigError(getExamErrorMessage(error))
    }
  }

  async function handleFinalize() {
    setFinalizeError(null)
    try {
      const trimmed = finalizeReason.trim()
      await finalizeMutation.mutateAsync({
        examId: exam.id,
        input: trimmed ? { reason: trimmed } : {},
      })
      setFinalizeOpen(false)
      setFinalizeReason("")
      toast.success("Rankings finalized.")
    } catch (error) {
      setFinalizeError(getExamErrorMessage(error))
    }
  }

  async function handleCreateReward() {
    setRewardError(null)
    const parsedValue = rewardValue.trim() ? Number(rewardValue) : null
    const parsedCurrency = rewardCurrency.trim()
      ? rewardCurrency.trim().toUpperCase()
      : null

    const parsed = createExamRewardPayloadSchema.safeParse({
      scope_type: rewardScope,
      ...(rewardScope === "institute" ? {} : { scope_id: rewardScopeId }),
      rank_from: Number(rewardRankFrom),
      rank_through: Number(rewardRankThrough),
      name: rewardName.trim(),
      description: rewardDescription.trim() || null,
      value_amount: parsedValue,
      currency: parsedCurrency,
    })
    if (!parsed.success) {
      setRewardError(parsed.error.issues[0]?.message ?? "Check reward fields.")
      return
    }

    try {
      await createRewardMutation.mutateAsync({
        examId: exam.id,
        input: parsed.data,
      })
      setRewardDialogOpen(false)
      setRewardName("")
      setRewardDescription("")
      setRewardValue("")
      setRewardCurrency("")
      toast.success("Reward added.")
    } catch (error) {
      setRewardError(getExamErrorMessage(error))
    }
  }

  async function handleConfirmDeleteReward() {
    if (!deleteTarget) return
    try {
      await deleteRewardMutation.mutateAsync({
        examId: exam.id,
        rewardId: deleteTarget.id,
      })
      setDeleteTarget(null)
      toast.success("Draft reward deleted.")
    } catch (error) {
      toast.error(getExamErrorMessage(error))
    }
  }

  async function handleConfirmCancelReward() {
    if (!cancelTarget || !cancelReason.trim()) return
    try {
      await cancelRewardMutation.mutateAsync({
        examId: exam.id,
        rewardId: cancelTarget.id,
        reason: cancelReason.trim(),
      })
      setCancelTarget(null)
      setCancelReason("")
      toast.success("Reward cancelled.")
    } catch (error) {
      toast.error(getExamErrorMessage(error))
    }
  }

  const rewards = rewardsQuery.data ?? []

  // Never allow ranking or reward UI for practice exams.
  if (exam.purpose === "practice") {
    return null
  }

  return (
    <div className="space-y-6">
      {/* Ranking Configuration */}
      <section className="space-y-4 rounded-lg border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-medium">Ranking configuration</h3>
            <p className="text-xs text-muted-foreground">
              Finalized rankings use equal-score shared ranks and exclude
              absent/incomplete results.
            </p>
          </div>
          {!isDraft && exam.rankings_enabled && capabilities.canMutate ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setFinalizeOpen(true)}
            >
              <TrophyIcon />
              Finalize rankings
            </Button>
          ) : null}
        </div>

        {configError ? (
          <Alert variant="destructive">
            <CircleAlertIcon />
            <AlertDescription>{configError}</AlertDescription>
          </Alert>
        ) : null}

        {canEditConfig ? (
          <div className="space-y-4">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
              <Checkbox
                checked={enabled}
                disabled={configureRankingsMutation.isPending}
                onCheckedChange={(checked) => {
                  const next = Boolean(checked)
                  setEnabled(next)
                  if (!next) setScopes([])
                  setIsDirty(true)
                  setConfigError(null)
                }}
              />
              Enable rankings for this examination
            </label>

            {enabled ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">
                    Ranking scopes
                  </p>
                  <div className="flex flex-wrap gap-4">
                    {RANKING_SCOPES.map((scope) => (
                      <label
                        key={scope}
                        className="flex cursor-pointer items-center gap-2 text-sm"
                      >
                        <Checkbox
                          checked={scopes.includes(scope)}
                          disabled={configureRankingsMutation.isPending}
                          onCheckedChange={(checked) =>
                            toggleScope(scope, Boolean(checked))
                          }
                        />
                        {RANKING_SCOPE_LABELS[scope]}
                      </label>
                    ))}
                  </div>
                </div>
                <Field>
                  <FieldLabel htmlFor="ranking-vis">Student visibility</FieldLabel>
                  <Select
                    value={visibility}
                    onValueChange={(value) => {
                      if (value) {
                        setVisibility(value as RankingVisibility)
                        setIsDirty(true)
                      }
                    }}
                    disabled={configureRankingsMutation.isPending}
                  >
                    <SelectTrigger id="ranking-vis" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {RANKING_VISIBILITIES.map((option) => (
                        <SelectItem key={option} value={option}>
                          {RANKING_VISIBILITY_LABELS[option]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>
            ) : null}

            <div className="flex justify-end">
              <Button
                type="button"
                size="sm"
                disabled={!isDirty || configureRankingsMutation.isPending}
                onClick={handleSaveRankingConfig}
              >
                {configureRankingsMutation.isPending ? (
                  <Loader2Icon className="animate-spin" />
                ) : null}
                Save ranking config
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-xs font-medium text-muted-foreground">Status</p>
              <p className="mt-1 text-sm">
                {exam.rankings_enabled ? "Enabled" : "Disabled"}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">Scopes</p>
              <p className="mt-1 text-sm">
                {formatRankingScopes(exam.ranking_scopes)}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-muted-foreground">
                Visibility
              </p>
              <p className="mt-1 text-sm">
                {formatRankingVisibility(exam.ranking_visibility)}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Rewards */}
      <section className="space-y-4 rounded-lg border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-medium">Rewards</h3>
            <p className="text-xs text-muted-foreground">
              Draft rewards publish automatically when the exam is scheduled.
              Tied winners each receive the full configured reward.
            </p>
          </div>
          {canEditConfig && exam.rankings_enabled && exam.ranking_scopes.length > 0 ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setRewardScope(exam.ranking_scopes[0])
                setRewardScopeId("")
                setRewardError(null)
                setRewardDialogOpen(true)
              }}
            >
              <PlusIcon />
              Add reward
            </Button>
          ) : null}
        </div>

        {!exam.rankings_enabled ? (
          <p className="text-sm text-muted-foreground">
            Enable rankings above to configure rank-based rewards.
          </p>
        ) : rewardsQuery.isPending ? (
          <Skeleton className="h-20 w-full" />
        ) : rewardsQuery.isError ? (
          <Alert
            variant={
              isRouteUnavailableError(rewardsQuery.error) ? "default" : "destructive"
            }
          >
            <CircleAlertIcon />
            <AlertDescription>
              {getExamErrorMessage(rewardsQuery.error)}
            </AlertDescription>
          </Alert>
        ) : rewards.length === 0 ? (
          <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
            No rewards configured for this examination.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Reward</TableHead>
                  <TableHead>Scope</TableHead>
                  <TableHead>Ranks</TableHead>
                  <TableHead className="text-right">Value</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-20 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rewards.map((reward) => (
                  <TableRow key={reward.id}>
                    <TableCell>
                      <p className="font-medium">{reward.name}</p>
                      {reward.description ? (
                        <p className="text-xs text-muted-foreground">
                          {reward.description}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-sm">
                      {RANKING_SCOPE_LABELS[reward.scope_type]}
                      {reward.batch_id
                        ? ` · ${exam.batches.find((b) => b.id === reward.batch_id)?.name ?? reward.batch_id.slice(0, 8)}`
                        : reward.branch_id
                          ? ` · ${branchNameMap.get(reward.branch_id) ?? reward.branch_id.slice(0, 8)}`
                          : ""}
                    </TableCell>
                    <TableCell className="tabular-nums text-sm">
                      {reward.rank_from === reward.rank_through
                        ? `#${reward.rank_from}`
                        : `#${reward.rank_from}–#${reward.rank_through}`}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-sm">
                      {reward.value_amount !== null && reward.currency
                        ? `${reward.currency} ${formatMarks(reward.value_amount)}`
                        : "—"}
                    </TableCell>
                    <TableCell>
                      <RewardStatusBadge status={reward.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      {reward.status === "draft" && canEditConfig ? (
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`Delete ${reward.name}`}
                          onClick={() => setDeleteTarget(reward)}
                        >
                          <Trash2Icon />
                        </Button>
                      ) : reward.status === "published" && capabilities.canCorrect ? (
                        <Button
                          type="button"
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`Cancel ${reward.name}`}
                          onClick={() => {
                            setCancelReason("")
                            setCancelTarget(reward)
                          }}
                        >
                          <BanIcon />
                        </Button>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>

      {/* Finalized Leaderboard */}
      {!isDraft && exam.rankings_enabled ? (
        <section className="space-y-4 rounded-lg border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-medium">Finalized leaderboard</h3>
              <p className="text-xs text-muted-foreground">
                Displays persisted finalized snapshots only; search does not
                recalculate rank.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!leaderboardParams || leaderboardQuery.isFetching}
              onClick={() => leaderboardQuery.refetch()}
            >
              <RefreshCwIcon
                className={leaderboardQuery.isFetching ? "animate-spin" : undefined}
              />
              Refresh
            </Button>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Select
              value={lbScope}
              onValueChange={(value) => {
                if (value) {
                  setLbScope(value as RankingScope)
                  setLbScopeId("")
                }
              }}
            >
              <SelectTrigger aria-label="Leaderboard scope" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {exam.ranking_scopes.map((scope) => (
                  <SelectItem key={scope} value={scope}>
                    {RANKING_SCOPE_LABELS[scope]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {lbScope === "batch" ? (
              <Select
                value={lbScopeId || "none"}
                onValueChange={(value) =>
                  setLbScopeId(!value || value === "none" ? "" : value)
                }
              >
                <SelectTrigger aria-label="Select batch" className="w-full">
                  <SelectValue placeholder="Select batch" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Select batch</SelectItem>
                  {exam.batches.map((batch) => (
                    <SelectItem key={batch.id} value={batch.id}>
                      {batch.name} ({batch.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : lbScope === "branch" ? (
              <Select
                value={lbScopeId || "none"}
                onValueChange={(value) =>
                  setLbScopeId(!value || value === "none" ? "" : value)
                }
              >
                <SelectTrigger aria-label="Select branch" className="w-full">
                  <SelectValue placeholder="Select branch" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Select branch</SelectItem>
                  {examBranchIds.map((branchId) => (
                    <SelectItem key={branchId} value={branchId}>
                      {branchNameMap.get(branchId) ?? branchId.slice(0, 8)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}

            <Input
              placeholder="Search student or code"
              value={lbSearch}
              onChange={(event) => setLbSearch(event.target.value)}
            />
          </div>

          {!leaderboardParams ? (
            <p className="text-sm text-muted-foreground">
              Select a target {lbScope} to load its finalized leaderboard.
            </p>
          ) : leaderboardQuery.isPending ? (
            <Skeleton className="h-28 w-full" />
          ) : leaderboardQuery.isError ? (
            <Alert
              variant={
                isRouteUnavailableError(leaderboardQuery.error)
                  ? "default"
                  : "destructive"
              }
            >
              <CircleAlertIcon />
              <AlertDescription>
                {getExamErrorMessage(leaderboardQuery.error)}
              </AlertDescription>
            </Alert>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground tabular-nums">
                Version {leaderboardQuery.data.data.ranking.version} ·{" "}
                {leaderboardQuery.data.data.ranking.participant_count} participants ·
                Finalized{" "}
                {formatExamTimestamp(
                  leaderboardQuery.data.data.ranking.finalized_at,
                  instituteTimezone
                )}
              </p>
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-16">Rank</TableHead>
                      <TableHead>Student</TableHead>
                      <TableHead className="text-right">Score</TableHead>
                      <TableHead className="text-right">%</TableHead>
                      <TableHead>Rewards</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {leaderboardQuery.data.data.entries.map((entry) => (
                      <TableRow key={entry.id}>
                        <TableCell className="font-semibold tabular-nums">
                          #{entry.rank}
                        </TableCell>
                        <TableCell>
                          <p className="font-medium">
                            {entry.students.first_name} {entry.students.last_name}
                          </p>
                          {entry.students.student_code ? (
                            <p className="font-mono text-xs text-muted-foreground">
                              {entry.students.student_code}
                            </p>
                          ) : null}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatMarks(entry.obtained_marks)} /{" "}
                          {formatMarks(entry.maximum_marks)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {entry.percentage.toFixed(2)}%
                        </TableCell>
                        <TableCell>
                          {entry.rewards.length === 0 ? (
                            <span className="text-xs text-muted-foreground">—</span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {entry.rewards.map((award) => (
                                <Badge
                                  key={`${award.ranking_entry_id}-${award.academic_exam_rewards.id}`}
                                  variant="secondary"
                                  className="text-xs"
                                >
                                  {award.academic_exam_rewards.name} ({award.status})
                                </Badge>
                              ))}
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </section>
      ) : null}

      {/* Add Reward Dialog */}
      <Dialog open={rewardDialogOpen} onOpenChange={setRewardDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Add examination reward</DialogTitle>
            <DialogDescription>
              Rewards are tied to enabled ranking scopes on this draft exam.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {rewardError ? (
              <Alert variant="destructive">
                <CircleAlertIcon />
                <AlertDescription>{rewardError}</AlertDescription>
              </Alert>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="rew-scope">Scope</FieldLabel>
                <Select
                  value={rewardScope}
                  onValueChange={(value) => {
                    if (value) {
                      setRewardScope(value as RankingScope)
                      setRewardScopeId("")
                    }
                  }}
                >
                  <SelectTrigger id="rew-scope" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {exam.ranking_scopes.map((scope) => (
                      <SelectItem key={scope} value={scope}>
                        {RANKING_SCOPE_LABELS[scope]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              {rewardScope !== "institute" ? (
                <Field>
                  <FieldLabel htmlFor="rew-target">
                    Target {RANKING_SCOPE_LABELS[rewardScope]}
                  </FieldLabel>
                  <Select
                    value={rewardScopeId || "none"}
                    onValueChange={(value) =>
                      setRewardScopeId(!value || value === "none" ? "" : value)
                    }
                  >
                    <SelectTrigger id="rew-target" className="w-full">
                      <SelectValue placeholder={`Select ${rewardScope}`} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Select target</SelectItem>
                      {rewardScope === "batch"
                        ? exam.batches.map((batch) => (
                            <SelectItem key={batch.id} value={batch.id}>
                              {batch.name} ({batch.code})
                            </SelectItem>
                          ))
                        : examBranchIds.map((branchId) => (
                            <SelectItem key={branchId} value={branchId}>
                              {branchNameMap.get(branchId) ?? branchId.slice(0, 8)}
                            </SelectItem>
                          ))}
                    </SelectContent>
                  </Select>
                </Field>
              ) : null}
            </div>
            <Field>
              <FieldLabel htmlFor="rew-name">Reward name</FieldLabel>
              <Input
                id="rew-name"
                placeholder="e.g. Gold Medal Scholarship"
                value={rewardName}
                onChange={(event) => setRewardName(event.target.value)}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="rew-from">Rank from</FieldLabel>
                <Input
                  id="rew-from"
                  type="number"
                  min="1"
                  step="1"
                  value={rewardRankFrom}
                  onChange={(event) => setRewardRankFrom(event.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="rew-through">Rank through</FieldLabel>
                <Input
                  id="rew-through"
                  type="number"
                  min="1"
                  step="1"
                  value={rewardRankThrough}
                  onChange={(event) => setRewardRankThrough(event.target.value)}
                />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="rew-value">Value amount (optional)</FieldLabel>
                <Input
                  id="rew-value"
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="e.g. 5000"
                  value={rewardValue}
                  onChange={(event) => setRewardValue(event.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="rew-curr">Currency (3-letter ISO)</FieldLabel>
                <Input
                  id="rew-curr"
                  maxLength={3}
                  placeholder="e.g. INR"
                  value={rewardCurrency}
                  onChange={(event) =>
                    setRewardCurrency(event.target.value.toUpperCase())
                  }
                />
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="rew-desc">Description (optional)</FieldLabel>
              <Textarea
                id="rew-desc"
                rows={2}
                value={rewardDescription}
                onChange={(event) => setRewardDescription(event.target.value)}
              />
            </Field>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRewardDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={createRewardMutation.isPending}
              onClick={handleCreateReward}
            >
              {createRewardMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : null}
              Add reward
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Finalize Rankings Dialog */}
      <Dialog open={finalizeOpen} onOpenChange={setFinalizeOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Finalize rankings</DialogTitle>
            <DialogDescription>
              Creates finalized ranking snapshots for enabled scopes. Refinalizing
              after result corrections requires a reason.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {finalizeError ? (
              <Alert variant="destructive">
                <CircleAlertIcon />
                <AlertDescription>{finalizeError}</AlertDescription>
              </Alert>
            ) : null}
            <Field>
              <FieldLabel htmlFor="finalize-reason">
                Reason (required for refinalization)
              </FieldLabel>
              <Textarea
                id="finalize-reason"
                rows={3}
                value={finalizeReason}
                onChange={(event) => setFinalizeReason(event.target.value)}
              />
            </Field>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setFinalizeOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={finalizeMutation.isPending}
              onClick={handleFinalize}
            >
              {finalizeMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : null}
              Finalize
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Draft Reward Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete draft reward</DialogTitle>
            <DialogDescription>
              Remove &ldquo;{deleteTarget?.name}&rdquo; from this draft
              examination?
            </DialogDescription>
          </DialogHeader>
          <Separator />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
            >
              Keep reward
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleteRewardMutation.isPending}
              onClick={handleConfirmDeleteReward}
            >
              {deleteRewardMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : null}
              Delete reward
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel Published Reward Dialog */}
      <Dialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel reward</DialogTitle>
            <DialogDescription>
              Cancelling &ldquo;{cancelTarget?.name}&rdquo; also cancels pending
              or confirmed awards. A reason is required.
            </DialogDescription>
          </DialogHeader>
          <Field>
            <FieldLabel htmlFor="cancel-rew-reason">Reason</FieldLabel>
            <Textarea
              id="cancel-rew-reason"
              rows={3}
              value={cancelReason}
              onChange={(event) => setCancelReason(event.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setCancelTarget(null)}
            >
              Keep reward
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={!cancelReason.trim() || cancelRewardMutation.isPending}
              onClick={handleConfirmCancelReward}
            >
              {cancelRewardMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : null}
              Cancel reward
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
