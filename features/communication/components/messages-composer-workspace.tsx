"use client"

import { useMemo, useRef, useState } from "react"
import Link from "next/link"
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CircleAlertIcon,
  ClockIcon,
  InfoIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
} from "lucide-react"

import { PageHeader } from "@/components/shared/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { useInstitute } from "@/features/institutes"

import type { AudienceSelectionValue } from "../audience.types"
import { isAudiencePreviewCompatible } from "../audience.utils"
import type {
  CommunicationCategory,
  CommunicationChannel,
} from "../communication.types"
import {
  COMMUNICATION_CHANNELS,
  COMMUNICATION_PERMISSIONS,
  COMMUNICATION_ROUTES,
} from "../constants"
import {
  CONTEXTUAL_RESOURCE_METADATA,
  type ContextualComposerContext,
} from "../contextual.utils"
import { useAudiencePreview } from "../hooks/use-audience-preview"
import { useCommunicationSettings } from "../hooks/use-channel-settings"
import { useCommunicationAccess } from "../hooks/use-communication-access"
import { useCommunicationEstimate } from "../hooks/use-communication-estimate"
import { useCommunicationPreview } from "../hooks/use-communication-preview"
import { useSubmitCommunication } from "../hooks/use-submit-communication"
import type {
  CommunicationComposerDraft,
  CommunicationRequestType,
  CommunicationSourceReference,
  CompositionFormState,
  SubmitCommunicationRequestResult,
} from "../requests.types"
import {
  buildCommunicationPreviewPayload,
  canUseCustomComposition,
  deriveDefaultRequestType,
  formatDateTimeInTimezone,
  generateIdempotencyKey,
  getDeviceTimezone,
  isIsoTimestampInFuture,
  validateCompositionState,
  zonedDateTimeToIso,
} from "../requests.utils"
import { AudienceSelector } from "./audience-selector"
import { AudienceSummary } from "./audience-summary"
import { MessageCompositionStep } from "./message-composition-step"
import { MessageReviewStep } from "./message-review-step"

type ComposerView = "compose" | "review"

const DEFAULT_AUDIENCE: AudienceSelectionValue = {
  targets: [],
  recipient_categories: ["student"],
  channels: ["in_app"],
}

const DEFAULT_COMPOSITION: CompositionFormState = {
  mode: "custom",
  title: "",
  subject: "",
  content: "",
  selectedTemplate: null,
  variables: {},
}

export type MessagesComposerWorkspaceProps = {
  /** Contextual initialization boundary (reused by COM-FE-27). */
  initialAudience?: AudienceSelectionValue
  initialCategory?: CommunicationCategory
  initialRequestType?: CommunicationRequestType
  initialSourceReference?: CommunicationSourceReference | null
  /** Full contextual business summary when launched from a CRM record. */
  contextual?: ContextualComposerContext | null
  /** Omits the full-page header when rendered inside a sheet or dialog. */
  embedded?: boolean
  /** Optional consumer hook for review/submission observers. */
  onDraftReady?: (draft: CommunicationComposerDraft) => void
  /** Optional callback to return to the Messages list view. */
  onReturnToMessages?: () => void
  /** Optional callback invoked after backend accepts the request. */
  onSubmitted?: (result: SubmitCommunicationRequestResult) => void
  /** Optional callback to close the embedded contextual sheet/dialog. */
  onClose?: () => void
  /** Optional contextual back navigation when launched from another CRM module. */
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
  composition: CompositionFormState,
  sourceReference: CommunicationSourceReference | null
): string {
  return JSON.stringify({
    instituteId,
    requestType,
    category,
    sourceReference: sourceReference ?? null,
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

const COMPOSER_CHANNEL_LABELS: Record<CommunicationChannel, string> = {
  in_app: "In-app",
  email: "Email",
  sms: "SMS",
  whatsapp: "WhatsApp",
}

function buildInitialContextualAudience(
  contextual: ContextualComposerContext
): AudienceSelectionValue {
  const meta = CONTEXTUAL_RESOURCE_METADATA[contextual.sourceReference.resource_type]
  const recipients = contextual.initialRecipientCategories?.length
    ? [...contextual.initialRecipientCategories]
    : [...meta.defaultRecipientCategories]
  const onlyExternalRecipients =
    recipients.includes("enquiry") ||
    (recipients.includes("guardian") && !recipients.includes("student"))
  const channels: CommunicationChannel[] = onlyExternalRecipients
    ? ["email"]
    : [...meta.defaultChannels]
  return {
    targets: [],
    recipient_categories: recipients,
    channels,
  }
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
  initialSourceReference,
  contextual,
  embedded = false,
  onReturnToMessages,
  onSubmitted,
  onClose,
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
  initialSourceReference?: CommunicationSourceReference | null
  contextual?: ContextualComposerContext | null
  embedded?: boolean
  onReturnToMessages?: () => void
  onSubmitted?: (result: SubmitCommunicationRequestResult) => void
  onClose?: () => void
  returnTo?: string | null
  sourceLabel?: string | null
}) {
  const sourceReference =
    contextual?.sourceReference ?? initialSourceReference ?? null
  const contextMeta = sourceReference
    ? CONTEXTUAL_RESOURCE_METADATA[sourceReference.resource_type]
    : null
  const startAudience = contextual
    ? buildInitialContextualAudience(contextual)
    : (initialAudience ?? DEFAULT_AUDIENCE)

  const [view, setView] = useState<ComposerView>("compose")
  const [audience, setAudience] = useState<AudienceSelectionValue>(startAudience)
  const [category, setCategory] = useState<CommunicationCategory>(
    contextMeta?.category ?? initialCategory ?? "communication"
  )
  const [requestTypeOverride, setRequestTypeOverride] =
    useState<CommunicationRequestType | null>(
      contextMeta?.defaultRequestType ?? initialRequestType ?? null
    )
  const [composition, setComposition] = useState<CompositionFormState>(() => {
    if (contextMeta?.defaultTemplateKey) {
      return { ...DEFAULT_COMPOSITION, mode: "template" }
    }
    if (!canUseCustomComposition(startAudience.channels)) {
      return { ...DEFAULT_COMPOSITION, mode: "template" }
    }
    return DEFAULT_COMPOSITION
  })
  const [simulateExternal, setSimulateExternal] = useState(false)
  const [allowPartialChannels, setAllowPartialChannels] = useState(false)
  const [deliveryTiming, setDeliveryTiming] = useState<"now" | "schedule">(
    "now"
  )
  const [scheduleDate, setScheduleDate] = useState("")
  const [scheduleTime, setScheduleTime] = useState("10:00")
  const [scheduleError, setScheduleError] = useState<string | null>(null)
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
      return "Enquiry recipients are resolved with composition during message preview."
    }
    if (!canUseAnnouncementsPreview) {
      return "Stateless audience preview requires communication.announcements.read. Use Review message for full eligibility preview."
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
        sourceReference,
      }),
    [audience, category, composition, requestType, sourceReference]
  )
  const preparedPayload = useMemo(
    () =>
      buildCommunicationPreviewPayload({
        requestType,
        category,
        audience,
        composition,
        sourceReference,
      }),
    [audience, category, composition, requestType, sourceReference]
  )

  const compositionSignature = useMemo(
    () =>
      buildCompositionSignature(
        instituteId,
        requestType,
        category,
        audience,
        composition,
        sourceReference
      ),
    [audience, category, composition, instituteId, requestType, sourceReference]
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

  const scheduledIso =
    deliveryTiming === "schedule"
      ? zonedDateTimeToIso(scheduleDate, scheduleTime, instituteTimezone)
      : null
  const deviceTz = getDeviceTimezone()
  const showDeviceTz = Boolean(deviceTz && deviceTz !== instituteTimezone)

  const handleRunMessagePreview = () => {
    if (!canRunMessagePreview || !preparedPayload) return
    void messagePreview.runPreview(preparedPayload, compositionSignature)
  }

  const handleRefreshReview = () => {
    if (!canRunMessagePreview || !preparedPayload) return
    void messagePreview.runPreview(preparedPayload, compositionSignature)
    void costEstimate.runEstimate(preparedPayload, compositionSignature)
  }

  const handleReviewMessage = () => {
    if (deliveryTiming === "schedule") {
      if (!scheduleDate || !scheduleTime || !scheduledIso) {
        setScheduleError("Choose a valid date and time to schedule.")
        return
      }
      if (!isIsoTimestampInFuture(scheduledIso)) {
        setScheduleError("Scheduled time must be in the future.")
        return
      }
    }
    setScheduleError(null)
    setView("review")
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
    const finalScheduledIso =
      deliveryTiming === "schedule"
        ? zonedDateTimeToIso(scheduleDate, scheduleTime, instituteTimezone)
        : undefined
    if (deliveryTiming === "schedule" && !finalScheduledIso) return

    const submissionSignature = JSON.stringify({
      compositionSignature,
      simulateExternal,
      allowPartialChannels,
      deliveryTiming,
      scheduledIso: finalScheduledIso ?? null,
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
        ...(finalScheduledIso ? { scheduled_at: finalScheduledIso } : {}),
        simulate_external: simulateExternal,
        allow_partial_channels: allowPartialChannels,
      },
      {
        onSuccess: (result) => {
          setSubmitResult(result)
          onSubmitted?.(result)
        },
      }
    )
  }

  const handleComposeAnother = () => {
    if (contextual) {
      setAudience(buildInitialContextualAudience(contextual))
      setCategory(contextMeta?.category ?? "communication")
      setRequestTypeOverride(contextMeta?.defaultRequestType ?? null)
      setComposition({
        ...DEFAULT_COMPOSITION,
        mode: contextMeta?.defaultTemplateKey ? "template" : "custom",
      })
    } else {
      setAudience(DEFAULT_AUDIENCE)
      setCategory("communication")
      setRequestTypeOverride(null)
      setComposition(DEFAULT_COMPOSITION)
    }
    setSimulateExternal(false)
    setAllowPartialChannels(false)
    setDeliveryTiming("now")
    setScheduleDate("")
    setScheduleTime("10:00")
    setScheduleError(null)
    setSubmitResult(null)
    setLastIdempotencyKey(null)
    idempotencyRef.current = null
    audiencePreview.reset()
    messagePreview.reset()
    costEstimate.reset()
    submitMutation.reset()
    setView("compose")
  }

  const canGoToReview = validation.isValid && !isSubscriptionRestricted

  const toggleContextualChannel = (ch: CommunicationChannel) => {
    if (contextMeta && !contextMeta.allowsInApp && ch === "in_app") {
      return
    }
    const exists = audience.channels.includes(ch)
    const nextChannels = exists
      ? audience.channels.filter((item) => item !== ch)
      : [...audience.channels, ch]
    handleAudienceChange({ ...audience, channels: nextChannels })
  }

  const toggleIncludeGuardians = (checked: boolean) => {
    const base = audience.recipient_categories.filter((c) => c !== "guardian")
    const nextCategories: AudienceSelectionValue["recipient_categories"] = checked
      ? [...base, "guardian"]
      : base
    if (nextCategories.length === 0) return
    const nextChannels: AudienceSelectionValue["channels"] =
      checked && !audience.channels.some((ch) => ch !== "in_app")
        ? [...audience.channels, "email"]
        : audience.channels
    handleAudienceChange({
      ...audience,
      recipient_categories: nextCategories,
      channels: nextChannels,
    })
  }

  return (
    <div className="space-y-5">
      {!embedded ? (
        <PageHeader
          title={
            view === "review"
              ? "Review message"
              : (contextMeta?.title ?? "Send message")
          }
          description={
            view === "review"
              ? "Verify eligible recipients, rendered preview, and estimated cost before submitting."
              : (contextMeta?.description ??
                "Send an individual, bulk, or scheduled message using one unified composer.")
          }
          actions={
            view === "compose" ? (
              <div className="flex flex-wrap gap-2">
                {returnTo ? (
                  <Button nativeButton={false}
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
                  size="sm"
                  disabled={!canGoToReview}
                  onClick={handleReviewMessage}
                >
                  Review message
                  <ArrowRightIcon />
                </Button>
              </div>
            ) : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setView("compose")}
              >
                <ArrowLeftIcon />
                Edit message
              </Button>
            )
          }
        />
      ) : view === "review" ? (
        <div className="flex items-center justify-between gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setView("compose")}
          >
            <ArrowLeftIcon />
            Edit message
          </Button>
          {onClose ? (
            <Button variant="ghost" size="sm" onClick={onClose}>
              Close
            </Button>
          ) : null}
        </div>
      ) : null}

      {!isLoading && isSubscriptionRestricted ? (
        <Alert>
          <InfoIcon />
          <AlertTitle>Subscription required</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              An active subscription or trial is required to send or schedule
              messages. Your role permissions remain unaffected.
            </span>
            <Button nativeButton={false}
              variant="outline"
              size="sm"
              render={<Link href="/settings/subscription" />}
            >
              View subscription
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {view === "compose" ? (
        <div className="space-y-5">
          {/* 1. Contextual business summary OR manual audience selector */}
          {sourceReference && contextMeta ? (
            <>
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <CardTitle className="text-base">
                        {contextual?.resourceTitle ?? contextMeta.title}
                      </CardTitle>
                      {contextual?.resourceSubtitle ? (
                        <CardDescription>
                          {contextual.resourceSubtitle}
                        </CardDescription>
                      ) : (
                        <CardDescription>
                          {contextMeta.description}
                        </CardDescription>
                      )}
                    </div>
                    <Badge variant="outline" className="capitalize">
                      {sourceReference.resource_type.replaceAll("_", " ")}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 pt-0">
                  {contextual?.details?.length ? (
                    <dl className="grid gap-3 rounded-lg border bg-muted/20 p-3 text-xs sm:grid-cols-2">
                      {contextual.details.map((item) => (
                        <div key={item.label} className="min-w-0">
                          <dt className="text-muted-foreground">
                            {item.label}
                          </dt>
                          <dd className="mt-0.5 truncate font-medium text-foreground">
                            {item.value}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                  {contextual?.note ? (
                    <p className="text-xs text-muted-foreground">
                      {contextual.note}
                    </p>
                  ) : null}
                  <p className="text-xs text-muted-foreground">
                    Source resource is locked for this request. Final recipients
                    and record variables are resolved authoritatively by the
                    backend.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">
                    Channels &amp; recipients
                  </CardTitle>
                  <CardDescription>
                    Select eligible channels for this{" "}
                    {sourceReference.resource_type.replaceAll("_", " ")}.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 pt-0">
                  <div className="flex flex-wrap gap-2">
                    {COMMUNICATION_CHANNELS.map((ch) => {
                      const active = audience.channels.includes(ch)
                      const disabledChannel =
                        isSubscriptionRestricted ||
                        (ch === "in_app" && !contextMeta.allowsInApp)
                      return (
                        <Button
                          key={ch}
                          type="button"
                          size="sm"
                          variant={active ? "default" : "outline"}
                          disabled={disabledChannel}
                          onClick={() => toggleContextualChannel(ch)}
                        >
                          {COMPOSER_CHANNEL_LABELS[ch]}
                        </Button>
                      )
                    })}
                  </div>
                  {!contextMeta.allowsInApp ? (
                    <p className="text-xs text-muted-foreground">
                      In-app notifications are not supported for enquiry
                      contacts. External delivery requires valid consent and
                      enabled provider readiness.
                    </p>
                  ) : audience.channels.some((ch) => ch !== "in_app") ? (
                    <p className="text-xs text-muted-foreground">
                      External channels (Email, SMS, WhatsApp) enforce consent,
                      provider readiness, and credit checks on preview.
                    </p>
                  ) : null}
                  {contextMeta.allowsGuardian ? (
                    <label className="flex items-start gap-2.5 text-sm">
                      <Checkbox
                        checked={audience.recipient_categories.includes(
                          "guardian"
                        )}
                        disabled={isSubscriptionRestricted}
                        onCheckedChange={(checked) =>
                          toggleIncludeGuardians(checked === true)
                        }
                      />
                      <span>
                        <span className="font-medium">
                          Include eligible guardians
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          Guardians receive external channels only (never
                          in-app) and require valid contact details and consent.
                        </span>
                      </span>
                    </label>
                  ) : null}
                </CardContent>
              </Card>
            </>
          ) : (
            <>
              <AudienceSelector
                value={audience}
                onChange={handleAudienceChange}
                allowEnquiries
                disabled={isSubscriptionRestricted}
              />

              {hasCompleteAudience ? (
                <AudienceSummary
                  result={isAudiencePreviewCurrent ? audiencePreview.data : null}
                  selectedChannels={audience.channels}
                  isPending={audiencePreview.isPending}
                  isStale={isAudiencePreviewStale}
                  error={
                    isAudiencePreviewCurrent ? audiencePreview.error : null
                  }
                  hasSelection={hasCompleteAudience}
                  unavailableReason={audienceUnavailableReason}
                  onRetry={handleResolveAudience}
                  onResolve={handleResolveAudience}
                  canResolve={canResolveAudience}
                />
              ) : null}
            </>
          )}

          {/* 2. Message content & optional template */}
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
            contextual={Boolean(sourceReference)}
            defaultTemplateKey={contextMeta?.defaultTemplateKey ?? null}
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
            onEditAudience={() => {
              window.scrollTo({ top: 0, behavior: "smooth" })
            }}
            onRunPreview={handleRunMessagePreview}
          />

          {/* 3. Delivery timing (date/time shown only when scheduling) */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <ClockIcon className="size-4 text-muted-foreground" />
                    When to send
                  </CardTitle>
                  <CardDescription>
                    Queue for immediate processing or schedule for a future date
                    and time ({instituteTimezone}).
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4 pt-0">
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Delivery timing">
                <Button
                  type="button"
                  size="sm"
                  role="radio"
                  aria-checked={deliveryTiming === "now"}
                  variant={deliveryTiming === "now" ? "default" : "outline"}
                  disabled={isSubscriptionRestricted}
                  onClick={() => {
                    setDeliveryTiming("now")
                    setScheduleError(null)
                    submitMutation.reset()
                  }}
                >
                  Send now
                </Button>
                <Button
                  type="button"
                  size="sm"
                  role="radio"
                  aria-checked={deliveryTiming === "schedule"}
                  variant={deliveryTiming === "schedule" ? "default" : "outline"}
                  disabled={isSubscriptionRestricted}
                  onClick={() => {
                    setDeliveryTiming("schedule")
                    submitMutation.reset()
                  }}
                >
                  Schedule for later
                </Button>
              </div>

              {deliveryTiming === "schedule" ? (
                <div className="space-y-2 border-t pt-4">
                  <div className="grid max-w-md gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label
                        htmlFor="composer-schedule-date"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        Date ({instituteTimezone})
                      </label>
                      <Input
                        id="composer-schedule-date"
                        type="date"
                        disabled={isSubscriptionRestricted}
                        value={scheduleDate}
                        onChange={(event) => {
                          setScheduleDate(event.target.value)
                          setScheduleError(null)
                          submitMutation.reset()
                        }}
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor="composer-schedule-time"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        Time ({instituteTimezone})
                      </label>
                      <Input
                        id="composer-schedule-time"
                        type="time"
                        disabled={isSubscriptionRestricted}
                        value={scheduleTime}
                        onChange={(event) => {
                          setScheduleTime(event.target.value)
                          setScheduleError(null)
                          submitMutation.reset()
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
                  {scheduleError ? (
                    <p className="text-xs text-destructive">{scheduleError}</p>
                  ) : null}
                  <p className="text-xs text-muted-foreground">
                    Scheduled recipients are re-resolved at execution time using
                    your pinned template version.
                  </p>
                </div>
              ) : null}
            </CardContent>
          </Card>

          {/* Compact bottom primary CTA */}
          <div className="flex flex-wrap items-center justify-end gap-2">
            {onClose ? (
              <Button variant="outline" size="sm" onClick={onClose}>
                Cancel
              </Button>
            ) : onReturnToMessages ? (
              <Button
                variant="outline"
                size="sm"
                onClick={onReturnToMessages}
              >
                Cancel
              </Button>
            ) : null}
            <Button
              size="sm"
              disabled={!canGoToReview}
              onClick={handleReviewMessage}
            >
              Review message
              <ArrowRightIcon />
            </Button>
          </div>
        </div>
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
          defaultTemplateKey={contextMeta?.defaultTemplateKey ?? null}
          returnLabel={onClose ? "Done" : null}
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
          onEditAudience={() => setView("compose")}
          onEditCompose={() => setView("compose")}
          onConfirmSubmit={handleConfirmSubmit}
          onComposeAnother={handleComposeAnother}
          onReturnToMessages={onClose ?? onReturnToMessages}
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
      <div className="space-y-6" aria-busy="true" aria-label="Loading composer">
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
          <Button nativeButton={false}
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
      initialSourceReference={props.initialSourceReference}
      contextual={props.contextual}
      embedded={props.embedded}
      onReturnToMessages={props.onReturnToMessages}
      onSubmitted={props.onSubmitted}
      onClose={props.onClose}
      returnTo={props.returnTo}
      sourceLabel={props.sourceLabel}
    />
  )
}
