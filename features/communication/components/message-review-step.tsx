"use client"

import { useState } from "react"
import Link from "next/link"
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  ChevronUpIcon,
  CircleAlertIcon,
  ClockIcon,
  InfoIcon,
  Loader2Icon,
  RefreshCwIcon,
  SendIcon,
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
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"

import type { AudienceSelectionValue } from "../audience.types"
import { formatAudienceExclusionReason } from "../audience.utils"
import type {
  CommunicationCategory,
  CommunicationChannel,
} from "../communication.types"
import {
  formatContextualVariableLabel,
  formatContextualVariableValue,
} from "../contextual.utils"
import { getCommunicationErrorMessage } from "../errors"
import type {
  CommunicationCostEstimateResult,
  CommunicationPreviewResult,
  CommunicationRequestType,
  CompositionFormState,
  SubmitCommunicationRequestResult,
} from "../requests.types"
import {
  calculateRemainingCreditsMicroPaise,
  formatDateTimeInTimezone,
  formatMicroPaiseInr,
  getDeviceTimezone,
  hasUnfundedCredits,
  isAmbiguousSubmissionError,
  isIsoTimestampInFuture,
  zonedDateTimeToIso,
} from "../requests.utils"

const CHANNEL_LABELS: Record<CommunicationChannel, string> = {
  in_app: "In-app",
  email: "Email",
  sms: "SMS",
  whatsapp: "WhatsApp",
}

const OWNERSHIP_LABELS: Record<string, string> = {
  managed: "Platform-managed",
  studentconnect: "Platform-managed",
  institute: "Institute-owned",
}

function readStringField(
  record: Record<string, unknown> | null | undefined,
  key: string
): string | null {
  if (!record) return null
  const val = record[key]
  return typeof val === "string" && val.length > 0 ? val : null
}

type MessageReviewStepProps = {
  requestType: CommunicationRequestType
  category: CommunicationCategory
  audience: AudienceSelectionValue
  composition: CompositionFormState
  previewResult: CommunicationPreviewResult | null
  isPreviewPending: boolean
  isPreviewCurrent: boolean
  previewError: unknown
  estimateResult: CommunicationCostEstimateResult | null
  isEstimatePending: boolean
  isEstimateCurrent: boolean
  estimateError: unknown
  simulateExternal: boolean
  allowPartialChannels: boolean
  deliveryTiming: "now" | "schedule"
  scheduleDate: string
  scheduleTime: string
  instituteTimezone: string
  canReadRequests: boolean
  canSendRequests: boolean
  isSubscriptionRestricted: boolean
  isSubmitting: boolean
  submitError: unknown
  submitResult: SubmitCommunicationRequestResult | null
  lastIdempotencyKey: string | null
  defaultTemplateKey?: string | null
  returnLabel?: string | null
  onSimulateExternalChange: (checked: boolean) => void
  onAllowPartialChannelsChange: (checked: boolean) => void
  onDeliveryTimingChange: (timing: "now" | "schedule") => void
  onScheduleDateChange: (date: string) => void
  onScheduleTimeChange: (time: string) => void
  onRefreshReview: () => void
  onEditAudience: () => void
  onEditCompose: () => void
  onConfirmSubmit: () => void
  onComposeAnother: () => void
  onReturnToMessages?: () => void
}

export function MessageReviewStep({
  category,
  audience,
  composition,
  previewResult,
  isPreviewPending,
  isPreviewCurrent,
  previewError,
  estimateResult,
  isEstimatePending,
  isEstimateCurrent,
  estimateError,
  simulateExternal,
  allowPartialChannels,
  deliveryTiming,
  scheduleDate,
  scheduleTime,
  instituteTimezone,
  canReadRequests,
  canSendRequests,
  isSubscriptionRestricted,
  isSubmitting,
  submitError,
  submitResult,
  lastIdempotencyKey,
  defaultTemplateKey = null,
  returnLabel = null,
  onSimulateExternalChange,
  onAllowPartialChannelsChange,
  onDeliveryTimingChange,
  onScheduleDateChange,
  onScheduleTimeChange,
  onRefreshReview,
  onEditCompose,
  onConfirmSubmit,
  onComposeAnother,
  onReturnToMessages,
}: MessageReviewStepProps) {
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [showExclusionDetails, setShowExclusionDetails] = useState(false)
  const [scheduleValidationError, setScheduleValidationError] = useState<
    string | null
  >(null)

  const hasExternal = audience.channels.some((ch) => ch !== "in_app")
  const hasInApp = audience.channels.includes("in_app")
  const activePreview = isPreviewCurrent ? previewResult : null
  const activeEstimate = isEstimateCurrent ? estimateResult : null
  const activePreviewError = isPreviewCurrent ? previewError : null
  const activeEstimateError = isEstimateCurrent ? estimateError : null
  const isRefreshing = isPreviewPending || isEstimatePending

  const excludedCount = activePreview
    ? activePreview.suppressed_count +
      activePreview.deferred_count +
      activePreview.invalid_count
    : 0
  const eligibleCount = activePreview?.eligible_count ?? 0
  const totalCount = activePreview?.recipient_count ?? 0

  const exclusionEntries = activePreview
    ? Object.entries(activePreview.exclusion_reasons).sort((a, b) => b[1] - a[1])
    : []

  const externalExecutionChoiceSatisfied =
    !hasExternal || simulateExternal || (hasInApp && allowPartialChannels)

  const unfunded = hasUnfundedCredits(activeEstimate)
  const remainingCreditsRaw = calculateRemainingCreditsMicroPaise(
    activeEstimate?.available_prepaid_credit_micro_paise,
    activeEstimate?.estimated_cost_after_allowance_micro_paise
  )
  const remainingCreditsLabel = formatMicroPaiseInr(remainingCreditsRaw)
  const hasSufficientBalance =
    Boolean(activeEstimate?.prepaid_credit_balance_available) &&
    remainingCreditsRaw !== null &&
    !unfunded

  const estimatedChargeLabel =
    formatMicroPaiseInr(
      activeEstimate?.estimated_cost_after_allowance_micro_paise
    ) ?? null
  const availableBalanceLabel =
    formatMicroPaiseInr(activeEstimate?.available_prepaid_credit_micro_paise) ??
    null

  const isScheduledMode = deliveryTiming === "schedule"
  const scheduledIso = isScheduledMode
    ? zonedDateTimeToIso(scheduleDate, scheduleTime, instituteTimezone)
    : null
  const deviceTz = getDeviceTimezone()
  const showDeviceTz = deviceTz !== instituteTimezone

  const blockedReasons: string[] = []
  if (isSubscriptionRestricted) {
    blockedReasons.push("An active subscription or trial is required.")
  }
  if (!canSendRequests) {
    blockedReasons.push(
      "Submitting requires the communication.requests.send permission."
    )
  }
  if (!activePreview) {
    blockedReasons.push("Validate recipients before submitting.")
  } else if (eligibleCount === 0) {
    blockedReasons.push(
      "No eligible recipients remain for the selected channels and category."
    )
  }
  if (hasExternal && !externalExecutionChoiceSatisfied) {
    blockedReasons.push(
      "Choose simulation (non-production) or in-app only to proceed."
    )
  }
  if (isScheduledMode && !scheduledIso) {
    blockedReasons.push("Choose a valid scheduled date and time.")
  }

  const handleOpenConfirm = () => {
    if (isScheduledMode && scheduledIso) {
      if (!isIsoTimestampInFuture(scheduledIso)) {
        setScheduleValidationError(
          "Scheduled execution time must be in the future."
        )
        return
      }
    }
    setScheduleValidationError(null)
    setConfirmOpen(true)
  }

  const canOpenConfirm =
    !submitResult &&
    !isRefreshing &&
    !isSubmitting &&
    blockedReasons.length === 0

  const ambiguousError = submitError
    ? isAmbiguousSubmissionError(submitError)
    : false

  // Derive concise provider & ownership summary from fresh preview readiness.
  const primaryChannel = audience.channels[0]
  const primaryReadiness = primaryChannel
    ? activePreview?.channel_readiness[primaryChannel]
    : undefined
  const providerName =
    audience.channels.length === 1
      ? primaryChannel === "in_app"
        ? "Built-in"
        : readStringField(primaryReadiness?.provider, "provider") ?? "—"
      : "Multiple"
  const rawOwnership =
    primaryChannel === "in_app"
      ? "studentconnect"
      : readStringField(primaryReadiness?.provider, "ownership_model")
  const ownershipLabel =
    audience.channels.length === 1
      ? rawOwnership
        ? (OWNERSHIP_LABELS[rawOwnership] ?? rawOwnership)
        : "—"
      : "Per channel"

  // Extract rendered sample preview directly for the left-column preview box.
  const sampleRendered = primaryReadiness?.sample_rendered ?? null
  const sampleHtml = readStringField(sampleRendered, "html")
  const sampleSubject = readStringField(sampleRendered, "subject")
  const sampleTitle = readStringField(sampleRendered, "title")
  const sampleBody =
    readStringField(sampleRendered, "body") ??
    readStringField(sampleRendered, "message") ??
    readStringField(sampleRendered, "text")
  const sampleFooter = readStringField(sampleRendered, "footer")

  const channelSummaryLabel = audience.channels
    .map((ch) => CHANNEL_LABELS[ch])
    .join(", ")

  if (submitResult) {
    return (
      <Card>
        <CardContent className="mx-auto flex max-w-xl flex-col items-center py-10 text-center">
          <div className="mb-4 flex size-12 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-600">
            <CheckCircle2Icon className="size-6" />
          </div>
          <h2 className="text-xl font-semibold tracking-tight">
            {submitResult.already_exists
              ? "Request already accepted"
              : submitResult.status === "scheduled"
                ? "Message scheduled"
                : "Request accepted for processing"}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {submitResult.status === "scheduled"
              ? "Your message is scheduled and will be revalidated at execution time."
              : "Your communication request has been accepted and queued for processing."}
          </p>

          <div className="mt-6 grid w-full grid-cols-3 divide-x rounded-lg border py-4">
            <div className="px-3">
              <p className="text-xl font-semibold tabular-nums">
                {submitResult.recipient_count}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">Accepted</p>
            </div>
            <div className="px-3">
              <p className="text-xl font-semibold tabular-nums">
                {activePreview ? excludedCount : "—"}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">Excluded</p>
            </div>
            <div className="px-3">
              <p className="text-xl font-semibold capitalize">
                {submitResult.status}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">Status</p>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground">
            <ClockIcon className="size-3.5 shrink-0" />
            <span>
              Delivery results will become available as communication is
              processed.
            </span>
          </div>

          {submitResult.external_simulation_only ? (
            <Badge variant="outline" className="mt-3">
              Simulated external only — no real message sent
            </Badge>
          ) : null}

          <p className="mt-2 font-mono text-[11px] text-muted-foreground">
            ID: {submitResult.request_id}
          </p>

          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button variant="outline" onClick={onComposeAnother}>
              Compose another message
            </Button>
            {returnLabel ? (
              <Button nativeButton={false} variant="outline" render={<Link href="/communication/history" />}>
                View history
              </Button>
            ) : null}
            {onReturnToMessages ? (
              <Button onClick={onReturnToMessages}>
                {returnLabel ?? "Return to messages"}
              </Button>
            ) : (
              <Button nativeButton={false} render={<Link href="/communication/messages" />}>
                Return to messages
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold tracking-tight">
            Review your message
          </h2>
          <p className="text-sm text-muted-foreground">
            Confirm your audience, message content and estimated charges before
            submitting.
          </p>
        </div>
        {canReadRequests ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isRefreshing}
            onClick={onRefreshReview}
          >
            {isRefreshing ? (
              <Loader2Icon className="animate-spin" />
            ) : (
              <RefreshCwIcon />
            )}
            {isRefreshing ? "Validating…" : "Refresh"}
          </Button>
        ) : null}
      </div>

      {activePreviewError ? (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>Couldn&apos;t revalidate recipients</AlertTitle>
          <AlertDescription className="text-xs">
            {getCommunicationErrorMessage(activePreviewError)}
          </AlertDescription>
        </Alert>
      ) : null}

      {activeEstimateError ? (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>Couldn&apos;t load cost estimate</AlertTitle>
          <AlertDescription className="text-xs">
            {getCommunicationErrorMessage(activeEstimateError)}
          </AlertDescription>
        </Alert>
      ) : null}

      {/* Top 3-column recipient summary strip */}
      {isPreviewPending ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <Skeleton className="h-20 rounded-xl" />
          <Skeleton className="h-20 rounded-xl" />
          <Skeleton className="h-20 rounded-xl" />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Total recipients</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">
                {activePreview ? totalCount : "—"}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">
                Eligible recipients
              </p>
              <p className="mt-1 text-2xl font-semibold text-emerald-600 tabular-nums">
                {activePreview ? eligibleCount : "—"}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">
                Excluded recipients
              </p>
              <p className="mt-1 text-2xl font-semibold text-amber-600 tabular-nums">
                {activePreview ? excludedCount : "—"}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Excluded recipients expandable banner */}
      {activePreview && excludedCount > 0 ? (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 px-4 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
              <AlertTriangleIcon className="size-4 shrink-0" />
              <span>
                {excludedCount} recipient{excludedCount === 1 ? " is" : "s are"}{" "}
                excluded from this communication.
              </span>
            </div>
            {exclusionEntries.length > 0 ? (
              <button
                type="button"
                className="inline-flex items-center gap-1 text-xs font-medium text-foreground hover:underline"
                onClick={() => setShowExclusionDetails((prev) => !prev)}
              >
                {showExclusionDetails ? "Hide details" : "View details"}
                {showExclusionDetails ? (
                  <ChevronUpIcon className="size-3.5" />
                ) : (
                  <ChevronDownIcon className="size-3.5" />
                )}
              </button>
            ) : null}
          </div>
          {showExclusionDetails && exclusionEntries.length > 0 ? (
            <div className="mt-3 divide-y rounded-md border bg-background text-xs">
              {exclusionEntries.map(([code, count]) => (
                <div
                  key={code}
                  className="flex items-center justify-between gap-2 px-3 py-2"
                >
                  <span>
                    {formatAudienceExclusionReason(code)}{" "}
                    <span className="font-mono text-muted-foreground">
                      ({code})
                    </span>
                  </span>
                  <Badge variant="secondary" className="tabular-nums">
                    {count}
                  </Badge>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Main 2-column review grid */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Left: Message details & preview */}
        <Card className="flex flex-col">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
            <CardTitle className="text-base">Message details</CardTitle>
            <button
              type="button"
              onClick={onEditCompose}
              className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
            >
              Edit
            </button>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col gap-5">
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Channel</dt>
                <dd className="font-medium">{channelSummaryLabel}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Provider</dt>
                <dd className="font-medium capitalize">{providerName}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Ownership</dt>
                <dd className="font-medium">{ownershipLabel}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Purpose</dt>
                <dd className="font-medium capitalize">{category}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">
                  {composition.mode === "template" ? "Template" : "Mode"}
                </dt>
                <dd className="font-medium">
                  {composition.mode === "template"
                    ? (composition.selectedTemplate?.name ??
                      (defaultTemplateKey
                        ? `System default (${defaultTemplateKey})`
                        : "—"))
                    : "Custom message"}
                </dd>
              </div>
              {activePreview?.context &&
              Object.keys(activePreview.context.variables).length > 0 ? (
                <div className="rounded-lg border bg-muted/20 p-3">
                  <dt className="mb-1.5 text-xs font-medium text-muted-foreground">
                    Authoritative record values (
                    {activePreview.context.source_reference.resource_type.replaceAll(
                      "_",
                      " "
                    )}
                    )
                  </dt>
                  <dd className="grid gap-1.5 text-xs sm:grid-cols-2">
                    {Object.entries(activePreview.context.variables).map(
                      ([key, value]) => (
                        <div key={key} className="min-w-0">
                          <span className="text-muted-foreground">
                            {formatContextualVariableLabel(key)}:{" "}
                          </span>
                          <span className="font-medium">
                            {formatContextualVariableValue(key, value)}
                          </span>
                        </div>
                      )
                    )}
                  </dd>
                </div>
              ) : null}
            </dl>

            <div className="mt-auto space-y-2">
              <p className="text-sm font-medium">Message preview</p>
              <div className="space-y-2 rounded-lg border bg-muted/30 p-3.5 text-sm">
                {sampleRendered ? (
                  <>
                    {sampleTitle ? (
                      <p className="font-medium">{sampleTitle}</p>
                    ) : null}
                    {sampleSubject ? (
                      <p className="font-medium">Subject: {sampleSubject}</p>
                    ) : null}
                    {sampleBody ? (
                      <p className="whitespace-pre-wrap">{sampleBody}</p>
                    ) : null}
                    {sampleFooter ? (
                      <p className="text-xs text-muted-foreground">
                        {sampleFooter}
                      </p>
                    ) : null}
                    {sampleHtml ? (
                      <iframe
                        title="Email preview"
                        sandbox=""
                        srcDoc={sampleHtml}
                        className="h-44 w-full rounded border bg-white"
                      />
                    ) : null}
                    <p className="pt-1 text-xs text-muted-foreground">
                      Sample recipient preview
                    </p>
                  </>
                ) : composition.mode === "custom" ? (
                  <>
                    <p className="font-medium">{composition.title}</p>
                    {composition.subject ? (
                      <p className="text-xs font-medium text-muted-foreground">
                        Subject: {composition.subject}
                      </p>
                    ) : null}
                    <p className="whitespace-pre-wrap text-muted-foreground">
                      {composition.content}
                    </p>
                  </>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    Click Refresh to render the backend sample preview.
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Right: Cost estimation & prepaid balance */}
        <Card className="flex flex-col">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Cost estimation</CardTitle>
            <CardDescription>
              {activePreview
                ? `Estimated charges for ${eligibleCount} eligible recipient${eligibleCount === 1 ? "" : "s"}.`
                : "Estimated charges will appear after validation."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col gap-5">
            {isEstimatePending ? (
              <div className="space-y-3">
                <Skeleton className="h-24 w-full rounded-lg" />
                <Skeleton className="h-20 w-full rounded-lg" />
              </div>
            ) : !activeEstimate ? (
              <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                {canReadRequests
                  ? "Estimate unavailable — click Refresh above."
                  : "Cost estimation requires communication.requests.read."}
              </div>
            ) : (
              <>
                <div className="space-y-3">
                  {activeEstimate.channels.map((ch) => {
                    const ce = activeEstimate.channel_estimates[ch]
                    if (!ce) return null
                    const isInstituteOwned =
                      ce.provider_ownership_model === "institute"
                    return (
                      <div key={ch} className="space-y-1.5 text-sm">
                        {activeEstimate.channels.length > 1 ? (
                          <p className="text-xs font-medium text-muted-foreground">
                            {CHANNEL_LABELS[ch]}
                          </p>
                        ) : null}
                        <div className="flex justify-between gap-2">
                          <span className="text-muted-foreground">
                            Communication units
                          </span>
                          <span className="tabular-nums">
                            {ce.estimated_billable_units ?? "—"}
                          </span>
                        </div>
                        {ce.allowance_units_applied != null ? (
                          <div className="flex justify-between gap-2">
                            <span className="text-muted-foreground">
                              Monthly allowance applied
                            </span>
                            <span className="tabular-nums">
                              {ce.allowance_units_applied} units
                            </span>
                          </div>
                        ) : null}
                        {ce.estimated_paid_units != null ? (
                          <div className="flex justify-between gap-2">
                            <span className="text-muted-foreground">
                              Billable units
                            </span>
                            <span className="tabular-nums">
                              {ce.estimated_paid_units}
                            </span>
                          </div>
                        ) : null}
                        {isInstituteOwned ? (
                          <p className="text-xs text-muted-foreground">
                            External billing handled by institute; StudentConnect
                            unit rate does not apply.
                          </p>
                        ) : ce.pricing_available ? (
                          <div className="flex justify-between gap-2">
                            <span className="text-muted-foreground">
                              Unit rate
                            </span>
                            <span className="tabular-nums">
                              {formatMicroPaiseInr(ce.unit_price_micro_paise) ??
                                "—"}
                            </span>
                          </div>
                        ) : (
                          <p className="text-xs text-destructive">
                            Pricing unavailable (
                            {ce.unavailable_reason ?? "UNAVAILABLE"})
                          </p>
                        )}
                      </div>
                    )
                  })}
                </div>

                <div className="border-t pt-4">
                  <p className="text-xs text-muted-foreground">
                    Estimated charge
                  </p>
                  <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">
                    {estimatedChargeLabel ?? "Unavailable"}
                  </p>
                </div>

                <div className="space-y-2.5 border-t pt-4 text-sm">
                  <p className="font-medium">Prepaid balance</p>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">
                      Available balance
                    </span>
                    <span className="tabular-nums">
                      {availableBalanceLabel ?? "Unavailable"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">
                      Estimated remaining
                    </span>
                    <span className="tabular-nums">
                      {remainingCreditsLabel ?? "Unavailable"}
                    </span>
                  </div>
                  {hasSufficientBalance ? (
                    <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600">
                      <CheckCircle2Icon className="size-3.5" />
                      Sufficient balance
                    </p>
                  ) : unfunded ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="inline-flex items-center gap-1.5 text-xs font-medium text-destructive">
                        <AlertTriangleIcon className="size-3.5" />
                        Insufficient prepaid credits
                      </p>
                      <Link
                        href="/communication/settings/usage/credits"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-medium text-primary underline underline-offset-4 hover:opacity-80"
                      >
                        Add credits
                      </Link>
                    </div>
                  ) : null}
                </div>

                <p className="mt-auto text-xs text-muted-foreground">
                  Final charges depend on backend billing and processing rules.
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Delivery timing: Send now vs Schedule for later */}
      <div className="space-y-3 rounded-lg border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-sm font-medium">Delivery timing</p>
            <p className="text-xs text-muted-foreground">
              Institute timezone: {instituteTimezone}
            </p>
          </div>
          <div className="flex gap-1.5">
            <Button
              type="button"
              size="xs"
              variant={deliveryTiming === "now" ? "default" : "outline"}
              disabled={isSubmitting}
              onClick={() => onDeliveryTimingChange("now")}
            >
              Send now
            </Button>
            <Button
              type="button"
              size="xs"
              variant={deliveryTiming === "schedule" ? "default" : "outline"}
              disabled={isSubmitting}
              onClick={() => onDeliveryTimingChange("schedule")}
            >
              Schedule for later
            </Button>
          </div>
        </div>

        {isScheduledMode ? (
          <div className="space-y-2 border-t pt-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label
                  htmlFor="schedule-date"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Date ({instituteTimezone})
                </label>
                <Input
                  id="schedule-date"
                  type="date"
                  disabled={isSubmitting}
                  value={scheduleDate}
                  onChange={(event) => {
                    setScheduleValidationError(null)
                    onScheduleDateChange(event.target.value)
                  }}
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="schedule-time"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Time ({instituteTimezone})
                </label>
                <Input
                  id="schedule-time"
                  type="time"
                  disabled={isSubmitting}
                  value={scheduleTime}
                  onChange={(event) => {
                    setScheduleValidationError(null)
                    onScheduleTimeChange(event.target.value)
                  }}
                />
              </div>
            </div>
            {scheduledIso && showDeviceTz ? (
              <p className="text-xs text-muted-foreground">
                Device time ({deviceTz}):{" "}
                {formatDateTimeInTimezone(scheduledIso, deviceTz)}
              </p>
            ) : null}
            {scheduleValidationError ? (
              <p className="text-xs text-destructive">
                {scheduleValidationError}
              </p>
            ) : null}
            <p className="text-xs text-muted-foreground">
              Scheduled recipients are re-resolved at execution time using your
              pinned template version. Current counts and estimates are
              informational only.
            </p>
          </div>
        ) : null}
      </div>

      {/* Required backend execution mode opt-in when external channels are selected */}
      {hasExternal ? (
        <div className="flex flex-wrap items-center gap-4 rounded-lg border bg-muted/20 px-4 py-3 text-xs">
          <div className="flex items-center gap-1.5 text-muted-foreground">
            <InfoIcon className="size-3.5 shrink-0" />
            <span>External delivery is disabled on backend:</span>
          </div>
          <label className="flex cursor-pointer items-center gap-2 font-medium">
            <Checkbox
              checked={simulateExternal}
              disabled={isSubmitting}
              onCheckedChange={(checked) =>
                onSimulateExternalChange(checked === true)
              }
              aria-label="Simulate external channels"
            />
            <span>Simulate external (non-production)</span>
          </label>
          {hasInApp ? (
            <label className="flex cursor-pointer items-center gap-2 font-medium">
              <Checkbox
                checked={allowPartialChannels}
                disabled={isSubmitting}
                onCheckedChange={(checked) =>
                  onAllowPartialChannelsChange(checked === true)
                }
                aria-label="Deliver in-app only"
              />
              <span>In-app only</span>
            </label>
          ) : null}
        </div>
      ) : null}

      {submitError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertTitle>
            {ambiguousError
              ? "Submission outcome unknown"
              : "Submission failed"}
          </AlertTitle>
          <AlertDescription className="space-y-1 text-xs">
            <p>{getCommunicationErrorMessage(submitError)}</p>
            {ambiguousError && lastIdempotencyKey ? (
              <p>
                Retrying with this unchanged message reuses idempotency key{" "}
                <code className="font-mono">{lastIdempotencyKey}</code>.
              </p>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : null}

      {blockedReasons.length > 0 ? (
        <p className="text-xs text-muted-foreground">
          {blockedReasons.join(" ")}
        </p>
      ) : null}

      {/* Clean bottom action bar matching reference */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <Button type="button" variant="outline" onClick={onEditCompose}>
          <ArrowLeftIcon />
          Back
        </Button>
        <Button
          type="button"
          disabled={!canOpenConfirm}
          onClick={handleOpenConfirm}
        >
          {isSubmitting ? (
            <Loader2Icon className="animate-spin" />
          ) : (
            <SendIcon />
          )}
          {isSubmitting
            ? "Submitting…"
            : isScheduledMode
              ? "Schedule message"
              : activePreview
                ? `Submit to ${eligibleCount} recipient${eligibleCount === 1 ? "" : "s"}`
                : "Review & submit"}
        </Button>
      </div>

      {/* Single final confirmation modal */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {isScheduledMode
                ? "Confirm scheduled communication"
                : "Confirm communication"}
            </DialogTitle>
            <DialogDescription>
              {isScheduledMode && scheduledIso
                ? `Schedule this ${channelSummaryLabel} message for ${formatDateTimeInTimezone(scheduledIso, instituteTimezone)} (${instituteTimezone}).`
                : `You are about to submit a ${channelSummaryLabel} message to ${eligibleCount} eligible recipient${eligibleCount === 1 ? "" : "s"}.`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2.5 py-2 text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Eligible recipients</span>
              <span className="font-medium tabular-nums">{eligibleCount}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Excluded recipients</span>
              <span className="font-medium tabular-nums">{excludedCount}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-muted-foreground">Estimated charge</span>
              <span className="font-medium tabular-nums">
                {estimatedChargeLabel ?? "Unavailable"}
              </span>
            </div>
            {hasExternal ? (
              <p className="border-t pt-2 text-xs text-muted-foreground">
                {simulateExternal
                  ? "Simulated external only — no real email, SMS, or WhatsApp will be sent."
                  : "In-app only — external channels will be skipped."}
              </p>
            ) : null}
          </div>

          <p className="text-xs text-muted-foreground">
            Communication will be processed by the backend after submission.
            Delivery is not guaranteed immediately.
          </p>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => setConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                setConfirmOpen(false)
                onConfirmSubmit()
              }}
            >
              {isSubmitting ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <SendIcon />
              )}
              {isScheduledMode ? "Confirm & schedule" : "Confirm & submit"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
