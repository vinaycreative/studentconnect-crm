"use client"

import {
  AlertTriangleIcon,
  CircleAlertIcon,
  InfoIcon,
  Loader2Icon,
  RefreshCwIcon,
  UsersIcon,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"

import type { AudiencePreviewResult } from "../audience.types"
import { formatAudienceExclusionReason } from "../audience.utils"
import type { CommunicationChannel } from "../communication.types"
import { getCommunicationErrorMessage } from "../errors"

const CHANNEL_LABELS: Record<CommunicationChannel, string> = {
  in_app: "In-app",
  email: "Email",
  sms: "SMS",
  whatsapp: "WhatsApp",
}

type AudienceSummaryProps = {
  result: AudiencePreviewResult | null
  selectedChannels: readonly CommunicationChannel[]
  isPending: boolean
  isStale: boolean
  error: unknown
  hasSelection: boolean
  unavailableReason?: string | null
  onRetry?: () => void
  onResolve?: () => void
  canResolve?: boolean
}

export function AudienceSummary({
  result,
  selectedChannels,
  isPending,
  isStale,
  error,
  hasSelection,
  unavailableReason,
  onRetry,
  onResolve,
  canResolve = false,
}: AudienceSummaryProps) {
  if (!hasSelection) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UsersIcon className="size-4 text-muted-foreground" />
            Audience summary
          </CardTitle>
          <CardDescription>
            Select at least one target, recipient category, and channel to
            resolve eligible recipients through the backend.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            No audience selected yet.
          </div>
        </CardContent>
      </Card>
    )
  }

  if (unavailableReason) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UsersIcon className="size-4 text-muted-foreground" />
            Audience summary
          </CardTitle>
          <CardDescription>
            Live resolution is unavailable for the current selection.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Alert>
            <InfoIcon />
            <AlertTitle>Resolution deferred</AlertTitle>
            <AlertDescription>{unavailableReason}</AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    )
  }

  if (isPending) {
    return (
      <Card aria-busy="true" aria-label="Resolving audience">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Loader2Icon className="size-4 animate-spin text-muted-foreground" />
            Resolving audience…
          </CardTitle>
          <CardDescription>
            Checking deduplicated recipients, preferences, and consent on the
            server.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-16 rounded-lg" />
            <Skeleton className="h-16 rounded-lg" />
            <Skeleton className="h-16 rounded-lg" />
            <Skeleton className="h-16 rounded-lg" />
          </div>
          <Skeleton className="h-20 rounded-lg" />
        </CardContent>
      </Card>
    )
  }

  if (error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UsersIcon className="size-4 text-muted-foreground" />
            Audience summary
          </CardTitle>
          <CardDescription>
            Audience resolution failed. No recipient count is shown.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Alert
            variant="destructive"
            className="border-destructive/30 bg-destructive/5"
          >
            <CircleAlertIcon />
            <AlertTitle>Couldn&apos;t resolve audience</AlertTitle>
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
              <span>{getCommunicationErrorMessage(error)}</span>
              {onRetry ? (
                <Button variant="outline" size="sm" onClick={onRetry}>
                  <RefreshCwIcon />
                  Retry
                </Button>
              ) : null}
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    )
  }

  if (!result || isStale) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UsersIcon className="size-4 text-muted-foreground" />
            Audience summary
          </CardTitle>
          <CardDescription>
            {isStale
              ? "Your selection changed after the last preview. Resolve again for current counts."
              : "Run backend resolution to inspect eligible and excluded recipient counts."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-muted-foreground">
            {isStale
              ? "Previous results are hidden so outdated counts are not shown as current."
              : "Backend resolution applies deduplication, branch scope, preferences, and consent."}
          </div>
          {canResolve && onResolve ? (
            <Button size="sm" onClick={onResolve}>
              <RefreshCwIcon />
              Resolve audience
            </Button>
          ) : null}
        </CardContent>
      </Card>
    )
  }

  const exclusionEntries = Object.entries(result.exclusion_reasons).sort(
    (a, b) => b[1] - a[1]
  )
  const channelKeys = Object.keys(result.channel_summary)
  const channelsToDisplay =
    channelKeys.length > 0 ? channelKeys : [...selectedChannels]

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2 text-base">
              <UsersIcon className="size-4 text-muted-foreground" />
              Audience summary
              <Badge variant="outline" className="text-xs font-normal">
                {result.semantics} semantics
              </Badge>
            </CardTitle>
            <CardDescription>
              Authoritative deduplicated counts returned by the backend.
            </CardDescription>
          </div>
          {canResolve && onResolve ? (
            <Button variant="outline" size="sm" onClick={onResolve}>
              <RefreshCwIcon />
              Refresh
            </Button>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        {result.recipient_count === 0 ? (
          <Alert>
            <InfoIcon />
            <AlertTitle>No matching recipients</AlertTitle>
            <AlertDescription>
              The selected targets and recipient categories matched 0 recipients
              within your authorized scope.
            </AlertDescription>
          </Alert>
        ) : result.eligible_count === 0 ? (
          <Alert>
            <AlertTriangleIcon />
            <AlertTitle>No eligible recipients</AlertTitle>
            <AlertDescription>
              {result.recipient_count} recipient
              {result.recipient_count === 1 ? "" : "s"} resolved, but none are
              currently eligible on the selected channels. Review the exclusion
              reasons below.
            </AlertDescription>
          </Alert>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Total resolved</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {result.recipient_count}
            </p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Eligible</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {result.eligible_count}
            </p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Suppressed</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {result.suppressed_count}
            </p>
          </div>
          <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">Invalid</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {result.invalid_count}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
          <Badge variant="secondary">
            Students: {result.student_count}
          </Badge>
          <Badge variant="secondary">
            Staff/members: {result.member_count}
          </Badge>
          <Badge variant="secondary">
            Guardians: {result.guardian_count}
          </Badge>
          <Badge variant="secondary">
            Eligible in-app: {result.eligible_in_app_count}
          </Badge>
        </div>

        {channelsToDisplay.length > 0 ? (
          <div className="space-y-2">
            <h3 className="text-sm font-medium">Channel breakdown</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {channelsToDisplay.map((channel) => {
                const summary = result.channel_summary[channel]
                const label =
                  channel in CHANNEL_LABELS
                    ? CHANNEL_LABELS[channel as CommunicationChannel]
                    : channel
                if (!summary) {
                  return (
                    <div
                      key={channel}
                      className="rounded-lg border p-3 text-sm text-muted-foreground"
                    >
                      <span className="font-medium text-foreground">
                        {label}
                      </span>{" "}
                      — no breakdown returned.
                    </div>
                  )
                }
                return (
                  <div key={channel} className="space-y-2 rounded-lg border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium">{label}</span>
                      <Badge variant="outline" className="tabular-nums">
                        {summary.eligible} eligible
                      </Badge>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground tabular-nums">
                      <span>Deferred: {summary.deferred}</span>
                      <span>Suppressed: {summary.suppressed}</span>
                      <span>Invalid: {summary.invalid}</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ) : null}

        {exclusionEntries.length > 0 ? (
          <div className="space-y-2">
            <h3 className="text-sm font-medium">Exclusion reasons</h3>
            <div className="divide-y rounded-lg border">
              {exclusionEntries.map(([code, count]) => (
                <div
                  key={code}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium">
                      {formatAudienceExclusionReason(code)}
                    </p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {code}
                    </p>
                  </div>
                  <Badge variant="secondary" className="tabular-nums">
                    {count}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {result.informational_only ? (
          <Alert>
            <InfoIcon />
            <AlertTitle>Informational preview only</AlertTitle>
            <AlertDescription>
              Counts are based on aggregate backend resolution and do not expose
              individual recipient contact details or reserve credits. Final
              eligibility is revalidated when a communication request is
              submitted.
            </AlertDescription>
          </Alert>
        ) : null}
      </CardContent>
    </Card>
  )
}
