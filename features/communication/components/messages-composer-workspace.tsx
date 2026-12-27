"use client"

import { useMemo, useRef, useState } from "react"
import Link from "next/link"
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckCircle2Icon,
  CircleAlertIcon,
  InfoIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
} from "lucide-react"

import { PageHeader } from "@/components/shared/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { useInstitute } from "@/features/institutes"

import type { AudienceSelectionValue } from "../audience.types"
import { isAudiencePreviewCompatible } from "../audience.utils"
import type { CommunicationCategory } from "../communication.types"
import { COMMUNICATION_PERMISSIONS, COMMUNICATION_ROUTES } from "../constants"
import { useAudiencePreview } from "../hooks/use-audience-preview"
import { useCommunicationSettings } from "../hooks/use-channel-settings"
import { useCommunicationAccess } from "../hooks/use-communication-access"
import { useCommunicationEstimate } from "../hooks/use-communication-estimate"
import { useCommunicationPreview } from "../hooks/use-communication-preview"
import { useSubmitCommunication } from "../hooks/use-submit-communication"
import type {
  CommunicationComposerDraft,
  CommunicationRequestType,
  CompositionFormState,
  SubmitCommunicationRequestResult,
} from "../requests.types"
import {
  buildCommunicationPreviewPayload,
  canUseCustomComposition,
  deriveDefaultRequestType,
  generateIdempotencyKey,
  validateCompositionState,
  zonedDateTimeToIso,
} from "../requests.utils"
import { AudienceSelector } from "./audience-selector"
import { AudienceSummary } from "./audience-summary"
import { MessageCompositionStep } from "./message-composition-step"
import { MessageReviewStep } from "./message-review-step"

type ComposerStep = "audience" | "compose" | "review"

const DEFAULT_AUDIENCE: AudienceSelectionValue = {
  targets: [],
  recipient_categories: ["student"],
  channels: ["in_app"],
}

const DEFAULT_COMPOSITION: CompositionFormState = {
  mode: "template",
  title: "",
  subject: "",
  content: "",
  selectedTemplate: null,
  variables: {},
}

export type MessagesComposerWorkspaceProps = {
  /** Future contextual initialization boundary (COM-FE-21). */
  initialAudience?: AudienceSelectionValue
  initialCategory?: CommunicationCategory
  initialRequestType?: CommunicationRequestType
  /** Optional consumer hook for review/submission observers. */
  onDraftReady?: (draft: CommunicationComposerDraft) => void
  /** Optional callback to return to the Messages list view. */
  onReturnToMessages?: () => void
  /** Optional contextual back navigation when launched from another CRM module (COM-FE-21). */
  returnTo?: string | null
  sourceLabel?: string | null
}

function buildAudienceSignature(
  instituteId: string | null,
  audience: AudienceSelectionValue
): string {
  return JSON.stringify({
    instituteId,
    targets: audience.targets.map((item) => item.key).sort(),
    categories: [...audience.recipient_categories].sort(),
    channels: [...audience.channels].sort(),
  })
}

function buildCompositionSignature(
  instituteId: string | null,
  requestType: CommunicationRequestType,
  category: CommunicationCategory,
  audience: AudienceSelectionValue,
  composition: CompositionFormState
): string {
  return JSON.stringify({
    instituteId,
    requestType,
    category,
    targets: audience.targets.map((item) => item.key).sort(),
    categories: [...audience.recipient_categories].sort(),
    channels: [...audience.channels].sort(),
    mode: composition.mode,
    title: composition.title,
    subject: composition.subject,
    content: composition.content,
    templateId: composition.selectedTemplate?.id ?? null,
    variables: composition.variables,
  })
}

function MessagesComposerInner({
  instituteId,
  isSubscriptionRestricted,
  isLoading,
  canUseAnnouncementsPreview,
  canReadRequests,
  canSendRequests,
  instituteTimezone,
  initialAudience,
  initialCategory,
  initialRequestType,
  onReturnToMessages,
  returnTo,
  sourceLabel,
}: {
  instituteId: string | null
  isSubscriptionRestricted: boolean
  isLoading: boolean
  canUseAnnouncementsPreview: boolean
  canReadRequests: boolean
  canSendRequests: boolean
  instituteTimezone: string
  initialAudience?: AudienceSelectionValue
  initialCategory?: CommunicationCategory
  initialRequestType?: CommunicationRequestType
  onReturnToMessages?: () => void
  returnTo?: string | null
  sourceLabel?: string | null
}) {
  const [step, setStep] = useState<ComposerStep>("audience")
  const [audience, setAudience] = useState<AudienceSelectionValue>(
    initialAudience ?? DEFAULT_AUDIENCE
  )
  const [category, setCategory] = useState<CommunicationCategory>(
    initialCategory ?? "communication"
  )
  const [requestTypeOverride, setRequestTypeOverride] =
    useState<CommunicationRequestType | null>(initialRequestType ?? null)
  const [composition, setComposition] =
    useState<CompositionFormState>(DEFAULT_COMPOSITION)
  const [simulateExternal, setSimulateExternal] = useState(false)
  const [allowPartialChannels, setAllowPartialChannels] = useState(false)
  const [deliveryTiming, setDeliveryTiming] = useState<"now" | "schedule">(
    "now"
  )
  const [scheduleDate, setScheduleDate] = useState("")
  const [scheduleTime, setScheduleTime] = useState("10:00")
  const [submitResult, setSubmitResult] =
    useState<SubmitCommunicationRequestResult | null>(null)
  const [lastIdempotencyKey, setLastIdempotencyKey] = useState<string | null>(
    null
  )

  const idempotencyRef = useRef<{ signature: string; key: string } | null>(null)

  const audiencePreview = useAudiencePreview()
  const messagePreview = useCommunicationPreview()
  const costEstimate = useCommunicationEstimate()
  const submitMutation = useSubmitCommunication()

  const requestType =
    requestTypeOverride ??
    deriveDefaultRequestType(audience.targets, audience.recipient_categories)

  const handleAudienceChange = (nextAudience: AudienceSelectionValue) => {
    setAudience(nextAudience)
    setSubmitResult(null)
    submitMutation.reset()
    setComposition((current) => {
      let nextMode = current.mode
      if (
        nextMode === "custom" &&
        !canUseCustomComposition(nextAudience.channels)
      ) {
        nextMode = "template"
      }
      const nextTemplate =
        current.selectedTemplate &&
        nextAudience.channels.includes(current.selectedTemplate.channel)
          ? current.selectedTemplate
          : null
      if (
        nextMode === current.mode &&
        nextTemplate === current.selectedTemplate
      ) {
        return current
      }
      return {
        ...current,
        mode: nextMode,
        selectedTemplate: nextTemplate,
        variables: nextTemplate ? current.variables : {},
      }
    })
  }

  const rawTargets = useMemo(
    () => audience.targets.map((item) => item.target),
    [audience.targets]
  )
  const hasCompleteAudience =
    rawTargets.length > 0 &&
    audience.recipient_categories.length > 0 &&
    audience.channels.length > 0
  const isAudienceStatelessCompatible = isAudiencePreviewCompatible(
    rawTargets,
    audience.recipient_categories
  )
  const audienceSignature = useMemo(
    () => buildAudienceSignature(instituteId, audience),
    [instituteId, audience]
  )
  const isAudiencePreviewCurrent =
    audiencePreview.resolvedSignature === audienceSignature
  const isAudiencePreviewStale =
    Boolean(audiencePreview.data) && !isAudiencePreviewCurrent

  const audienceUnavailableReason = useMemo(() => {
    if (!hasCompleteAudience) return null
    if (!isAudienceStatelessCompatible) {
      return "Enquiry targets and categories are resolved with composition via POST /communication/preview in the Compose and Review steps."
    }
    if (!canUseAnnouncementsPreview) {
      return "Stateless audience preview requires communication.announcements.read. Continue to Compose to preview via POST /communication/preview."
    }
    return null
  }, [
    canUseAnnouncementsPreview,
    hasCompleteAudience,
    isAudienceStatelessCompatible,
  ])

  const canResolveAudience =
    hasCompleteAudience &&
    isAudienceStatelessCompatible &&
    canUseAnnouncementsPreview &&
    !isSubscriptionRestricted

  const handleResolveAudience = () => {
    if (!canResolveAudience) return
    const previewCategories = audience.recipient_categories.filter(
      (cat): cat is "student" | "member" | "guardian" => cat !== "enquiry"
    )
    void audiencePreview.resolve(
      {
        targets: rawTargets,
        recipient_categories: previewCategories,
        channels: audience.channels,
      },
      audienceSignature
    )
  }

  const validation = useMemo(
    () =>
      validateCompositionState({
        requestType,
        category,
        audience,
        composition,
      }),
    [audience, category, composition, requestType]
  )
  const preparedPayload = useMemo(
    () =>
      buildCommunicationPreviewPayload({
        requestType,
        category,
        audience,
        composition,
      }),
    [audience, category, composition, requestType]
  )

  const compositionSignature = useMemo(
    () =>
      buildCompositionSignature(
        instituteId,
        requestType,
        category,
        audience,
        composition
      ),
    [audience, category, composition, instituteId, requestType]
  )
  const isMessagePreviewCurrent =
    messagePreview.resolvedSignature === compositionSignature
  const isMessagePreviewStale =
    Boolean(messagePreview.data) && !isMessagePreviewCurrent
  const isEstimateCurrent =
    costEstimate.resolvedSignature === compositionSignature

  const canRunMessagePreview =
    validation.isValid &&
    Boolean(preparedPayload) &&
    canReadRequests &&
    !isSubscriptionRestricted

  const handleRunMessagePreview = () => {
    if (!canRunMessagePreview || !preparedPayload) return
    void messagePreview.runPreview(preparedPayload, compositionSignature)
  }

  const handleRefreshReview = () => {
    if (!canRunMessagePreview || !preparedPayload) return
    void messagePreview.runPreview(preparedPayload, compositionSignature)
    void costEstimate.runEstimate(preparedPayload, compositionSignature)
  }

  const handleGoToReview = () => {
    setStep("review")
    if (
      canRunMessagePreview &&
      preparedPayload &&
      (!isMessagePreviewCurrent || !isEstimateCurrent)
    ) {
      void messagePreview.runPreview(preparedPayload, compositionSignature)
      void costEstimate.runEstimate(preparedPayload, compositionSignature)
    }
  }

  const handleConfirmSubmit = () => {
    if (!preparedPayload || !canSendRequests || isSubscriptionRestricted) return
    const scheduledIso =
      deliveryTiming === "schedule"
        ? zonedDateTimeToIso(scheduleDate, scheduleTime, instituteTimezone)
        : undefined
    if (deliveryTiming === "schedule" && !scheduledIso) return

    const submissionSignature = JSON.stringify({
      compositionSignature,
      simulateExternal,
      allowPartialChannels,
      deliveryTiming,
      scheduledIso: scheduledIso ?? null,
    })
    if (
      !idempotencyRef.current ||
      idempotencyRef.current.signature !== submissionSignature
    ) {
      idempotencyRef.current = {
        signature: submissionSignature,
        key: generateIdempotencyKey(),
      }
    }
    const idempotencyKey = idempotencyRef.current.key
    setLastIdempotencyKey(idempotencyKey)

    submitMutation.mutate(
      {
        ...preparedPayload,
        idempotency_key: idempotencyKey,
        ...(scheduledIso ? { scheduled_at: scheduledIso } : {}),
        simulate_external: simulateExternal,
        allow_partial_channels: allowPartialChannels,
      },
      {
        onSuccess: (result) => {
          setSubmitResult(result)
        },
      }
    )
  }

  const handleComposeAnother = () => {
    setAudience(DEFAULT_AUDIENCE)
    setCategory("communication")
    setRequestTypeOverride(null)
    setComposition(DEFAULT_COMPOSITION)
    setSimulateExternal(false)
    setAllowPartialChannels(false)
    setDeliveryTiming("now")
    setScheduleDate("")
    setScheduleTime("10:00")
    setSubmitResult(null)
    setLastIdempotencyKey(null)
    idempotencyRef.current = null
    audiencePreview.reset()
    messagePreview.reset()
    costEstimate.reset()
    submitMutation.reset()
    setStep("audience")
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Messages"
        description="Unified individual and bulk communication workspace: Audience, Compose, and Review."
        actions={
          step === "audience" ? (
            <div className="flex flex-wrap gap-2">
              {returnTo ? (
                <Button
                  variant="ghost"
                  size="sm"
                  render={<Link href={returnTo} />}
                >
                  <ArrowLeftIcon />
                  {sourceLabel ? `Back to ${sourceLabel}` : "Back"}
                </Button>
              ) : onReturnToMessages ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onReturnToMessages}
                >
                  <ArrowLeftIcon />
                  Messages
                </Button>
              ) : null}
              <Button
                variant="outline"
                size="sm"
                disabled={!canResolveAudience || audiencePreview.isPending}
                onClick={handleResolveAudience}
              >
                <RefreshCwIcon />
                {audiencePreview.isPending ? "Resolving…" : "Resolve audience"}
              </Button>
              <Button
                size="sm"
                disabled={!hasCompleteAudience || isSubscriptionRestricted}
                onClick={() => setStep("compose")}
              >
                Continue to Compose
                <ArrowRightIcon />
              </Button>
            </div>
          ) : step === "compose" ? (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setStep("audience")}
              >
                <ArrowLeftIcon />
                Audience
              </Button>
              <Button
                size="sm"
                disabled={!validation.isValid || isSubscriptionRestricted}
                onClick={handleGoToReview}
              >
                Continue to Review
                <ArrowRightIcon />
              </Button>
            </div>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setStep("compose")}
            >
              <ArrowLeftIcon />
              Back to Compose
            </Button>
          )
        }
      />

      {!isLoading && isSubscriptionRestricted ? (
        <Alert>
          <InfoIcon />
          <AlertTitle>Subscription required</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              An active subscription or trial is required to use Messages. Your
              role permissions remain unaffected.
            </span>
            <Button
              variant="outline"
              size="sm"
              render={<Link href="/settings/subscription" />}
            >
              View subscription
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <nav
        aria-label="Message composition steps"
        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-4 py-2.5"
      >
        {(
          [
            { id: "audience", index: 1, label: "Audience" },
            { id: "compose", index: 2, label: "Compose" },
            { id: "review", index: 3, label: "Review" },
          ] as const
        ).map((item) => {
          const active = step === item.id
          const completed =
            (item.id === "audience" && step !== "audience") ||
            (item.id === "compose" && step === "review")
          const disabledTab =
            (item.id === "compose" && !hasCompleteAudience) ||
            (item.id === "review" && !validation.isValid)
          return (
            <button
              key={item.id}
              type="button"
              disabled={disabledTab}
              aria-current={active ? "step" : undefined}
              onClick={() =>
                item.id === "review" ? handleGoToReview() : setStep(item.id)
              }
              className={`inline-flex items-center gap-2 rounded-md px-2 py-1 text-sm transition-colors disabled:opacity-50 ${
                active
                  ? "font-semibold text-foreground"
                  : completed
                    ? "font-medium text-foreground"
                    : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {completed ? (
                <CheckCircle2Icon className="size-4 text-emerald-600" />
              ) : (
                <span
                  className={`flex size-5 items-center justify-center rounded-full border text-xs ${
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-muted-foreground/40 text-muted-foreground"
                  }`}
                >
                  {item.index}
                </span>
              )}
              <span>{item.label}</span>
            </button>
          )
        })}
      </nav>

      {step === "audience" ? (
        <div className="space-y-4">
          <AudienceSelector
            value={audience}
            onChange={handleAudienceChange}
            allowEnquiries
            disabled={isSubscriptionRestricted}
          />
          <AudienceSummary
            result={isAudiencePreviewCurrent ? audiencePreview.data : null}
            selectedChannels={audience.channels}
            isPending={audiencePreview.isPending}
            isStale={isAudiencePreviewStale}
            error={isAudiencePreviewCurrent ? audiencePreview.error : null}
            hasSelection={hasCompleteAudience}
            unavailableReason={audienceUnavailableReason}
            onRetry={handleResolveAudience}
            onResolve={handleResolveAudience}
            canResolve={canResolveAudience}
          />
        </div>
      ) : step === "compose" ? (
        <MessageCompositionStep
          requestType={requestType}
          category={category}
          audience={audience}
          composition={composition}
          validationErrors={validation.errors}
          previewResult={isMessagePreviewCurrent ? messagePreview.data : null}
          isPreviewPending={messagePreview.isPending}
          isPreviewStale={isMessagePreviewStale}
          previewError={isMessagePreviewCurrent ? messagePreview.error : null}
          canPreview={canRunMessagePreview}
          disabled={isSubscriptionRestricted}
          onRequestTypeChange={setRequestTypeOverride}
          onCategoryChange={(next) => {
            setCategory(next)
            setSubmitResult(null)
            submitMutation.reset()
          }}
          onCompositionChange={(next) => {
            setComposition(next)
            setSubmitResult(null)
            submitMutation.reset()
          }}
          onEditAudience={() => setStep("audience")}
          onRunPreview={handleRunMessagePreview}
        />
      ) : (
        <MessageReviewStep
          requestType={requestType}
          category={category}
          audience={audience}
          composition={composition}
          previewResult={messagePreview.data}
          isPreviewPending={messagePreview.isPending}
          isPreviewCurrent={isMessagePreviewCurrent}
          previewError={messagePreview.error}
          estimateResult={costEstimate.data}
          isEstimatePending={costEstimate.isPending}
          isEstimateCurrent={isEstimateCurrent}
          estimateError={costEstimate.error}
          simulateExternal={simulateExternal}
          allowPartialChannels={allowPartialChannels}
          deliveryTiming={deliveryTiming}
          scheduleDate={scheduleDate}
          scheduleTime={scheduleTime}
          instituteTimezone={instituteTimezone}
          canReadRequests={canReadRequests}
          canSendRequests={canSendRequests}
          isSubscriptionRestricted={isSubscriptionRestricted}
          isSubmitting={submitMutation.isPending}
          submitError={submitMutation.error}
          submitResult={submitResult}
          lastIdempotencyKey={lastIdempotencyKey}
          onSimulateExternalChange={(checked) => {
            setSimulateExternal(checked)
            if (checked) setAllowPartialChannels(false)
            submitMutation.reset()
          }}
          onAllowPartialChannelsChange={(checked) => {
            setAllowPartialChannels(checked)
            if (checked) setSimulateExternal(false)
            submitMutation.reset()
          }}
          onDeliveryTimingChange={(timing) => {
            setDeliveryTiming(timing)
            submitMutation.reset()
          }}
          onScheduleDateChange={(date) => {
            setScheduleDate(date)
            submitMutation.reset()
          }}
          onScheduleTimeChange={(time) => {
            setScheduleTime(time)
            submitMutation.reset()
          }}
          onRefreshReview={handleRefreshReview}
          onEditAudience={() => setStep("audience")}
          onEditCompose={() => setStep("compose")}
          onConfirmSubmit={handleConfirmSubmit}
          onComposeAnother={handleComposeAnother}
          onReturnToMessages={onReturnToMessages}
        />
      )}
    </div>
  )
}

export function MessagesComposerWorkspace(
  props: MessagesComposerWorkspaceProps
) {
  const { activeInstitute, instituteId } = useInstitute()
  const {
    authorization,
    hasPermissionAccess,
    isSubscriptionRestricted,
    isLoading,
    isError,
    error,
    refetchAuthorization,
  } = useCommunicationAccess(COMMUNICATION_ROUTES.messages)
  const canReadSettings =
    authorization.isReady &&
    authorization.hasPermission(COMMUNICATION_PERMISSIONS.settingsManage)
  const settingsQuery = useCommunicationSettings({ enabled: canReadSettings })
  const instituteTimezone = settingsQuery.data?.timezone || "Asia/Kolkata"

  if (authorization.isLoading || (!authorization.isReady && !isError)) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading Messages">
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    )
  }

  if (isError) {
    return (
      <Alert
        variant="destructive"
        className="border-destructive/30 bg-destructive/5"
      >
        <CircleAlertIcon />
        <AlertTitle>Couldn&apos;t verify permissions</AlertTitle>
        <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
          <span>
            {error instanceof Error && error.message
              ? error.message
              : "Unable to verify your permissions for this institute."}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refetchAuthorization()}
          >
            <RefreshCwIcon />
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  if (!hasPermissionAccess) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <ShieldAlertIcon className="size-6" />
          </div>
          <div className="max-w-md space-y-1">
            <h2 className="text-base font-semibold">Access restricted</h2>
            <p className="text-sm text-muted-foreground">
              You don&apos;t have permission to access Messages in{" "}
              {activeInstitute?.name ?? "this institute"}.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            render={<Link href="/dashboard" />}
          >
            Return to Dashboard
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <MessagesComposerInner
      key={instituteId ?? "none"}
      instituteId={instituteId}
      isSubscriptionRestricted={isSubscriptionRestricted}
      isLoading={isLoading}
      canUseAnnouncementsPreview={authorization.hasPermission(
        COMMUNICATION_PERMISSIONS.announcementsRead
      )}
      canReadRequests={authorization.hasPermission(
        COMMUNICATION_PERMISSIONS.requestsRead
      )}
      canSendRequests={authorization.hasPermission(
        COMMUNICATION_PERMISSIONS.requestsSend
      )}
      instituteTimezone={instituteTimezone}
      initialAudience={props.initialAudience}
      initialCategory={props.initialCategory}
      initialRequestType={props.initialRequestType}
      onReturnToMessages={props.onReturnToMessages}
      returnTo={props.returnTo}
      sourceLabel={props.sourceLabel}
    />
  )
}
