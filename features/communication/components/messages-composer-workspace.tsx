"use client"

import { useMemo, useState } from "react"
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
import { useInstitute } from "@/features/institutes"

import type { AudienceSelectionValue } from "../audience.types"
import { isAudiencePreviewCompatible } from "../audience.utils"
import type { CommunicationCategory } from "../communication.types"
import { COMMUNICATION_PERMISSIONS, COMMUNICATION_ROUTES } from "../constants"
import { useAudiencePreview } from "../hooks/use-audience-preview"
import { useCommunicationAccess } from "../hooks/use-communication-access"
import { useCommunicationPreview } from "../hooks/use-communication-preview"
import type {
  CommunicationComposerDraft,
  CommunicationRequestType,
  CompositionFormState,
} from "../requests.types"
import {
  buildCommunicationPreviewPayload,
  canUseCustomComposition,
  deriveDefaultRequestType,
  validateCompositionState,
} from "../requests.utils"
import { AudienceSelector } from "./audience-selector"
import { AudienceSummary } from "./audience-summary"
import { MessageCompositionStep } from "./message-composition-step"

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
  /** Optional consumer hook for COM-FE-12 review & submission integration. */
  onDraftReady?: (draft: CommunicationComposerDraft) => void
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
  initialAudience,
  initialCategory,
  initialRequestType,
}: {
  instituteId: string | null
  isSubscriptionRestricted: boolean
  isLoading: boolean
  canUseAnnouncementsPreview: boolean
  canReadRequests: boolean
  initialAudience?: AudienceSelectionValue
  initialCategory?: CommunicationCategory
  initialRequestType?: CommunicationRequestType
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

  const audiencePreview = useAudiencePreview()
  const messagePreview = useCommunicationPreview()

  const requestType =
    requestTypeOverride ??
    deriveDefaultRequestType(audience.targets, audience.recipient_categories)

  const handleAudienceChange = (nextAudience: AudienceSelectionValue) => {
    setAudience(nextAudience)
    setComposition((current) => {
      let nextMode = current.mode
      if (nextMode === "custom" && !canUseCustomComposition(nextAudience.channels)) {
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
      return "Enquiry targets and categories are resolved with composition via POST /communication/preview in the Compose step."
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

  const canRunMessagePreview =
    validation.isValid &&
    Boolean(preparedPayload) &&
    canReadRequests &&
    !isSubscriptionRestricted

  const handleRunMessagePreview = () => {
    if (!canRunMessagePreview || !preparedPayload) return
    void messagePreview.runPreview(preparedPayload, compositionSignature)
  }

  const readyForReview =
    validation.isValid &&
    Boolean(preparedPayload) &&
    (!canReadRequests ||
      (isMessagePreviewCurrent && Boolean(messagePreview.data)))

  return (
    <div className="space-y-6">
      <PageHeader
        title="Messages"
        description="Unified individual and bulk composition workspace: Audience, Compose, and Review handoff."
        actions={
          step === "audience" ? (
            <div className="flex flex-wrap gap-2">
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
                onClick={() => setStep("review")}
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
        className="flex flex-wrap gap-2"
      >
        {(
          [
            { id: "audience", label: "1. Audience" },
            { id: "compose", label: "2. Compose" },
            { id: "review", label: "3. Review (COM-FE-12)" },
          ] as const
        ).map((item) => {
          const active = step === item.id
          const disabledTab =
            (item.id === "compose" && !hasCompleteAudience) ||
            (item.id === "review" && !validation.isValid)
          return (
            <Button
              key={item.id}
              type="button"
              size="sm"
              variant={active ? "default" : "outline"}
              disabled={disabledTab}
              aria-current={active ? "step" : undefined}
              onClick={() => setStep(item.id)}
            >
              {item.label}
            </Button>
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
          onCategoryChange={setCategory}
          onCompositionChange={setComposition}
          onEditAudience={() => setStep("audience")}
          onRunPreview={handleRunMessagePreview}
        />
      ) : (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-base">
                Review &amp; submission boundary
              </CardTitle>
              <Badge variant={readyForReview ? "secondary" : "outline"}>
                {readyForReview ? "Prepared for COM-FE-12" : "Preview pending"}
              </Badge>
            </div>
            <CardDescription>
              Final review, cost estimation, credit balance checks, scheduling,
              and message submission belong to COM-FE-12. No message can be
              submitted from this step yet.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Request type</p>
                <p className="mt-1 font-medium capitalize">{requestType}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Category</p>
                <p className="mt-1 font-medium capitalize">{category}</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Targets</p>
                <p className="mt-1 font-medium tabular-nums">
                  {audience.targets.length}
                </p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Composition</p>
                <p className="mt-1 font-medium capitalize">
                  {composition.mode}
                </p>
              </div>
            </div>

            {readyForReview ? (
              <Alert>
                <CheckCircle2Icon />
                <AlertTitle>Composition validated and prepared</AlertTitle>
                <AlertDescription className="text-xs">
                  The audience descriptor, category, channels, and composition
                  payload match the backend request contract and are ready for
                  COM-FE-12 cost estimation and submission integration.
                </AlertDescription>
              </Alert>
            ) : (
              <Alert>
                <InfoIcon />
                <AlertTitle>Run preview before handoff</AlertTitle>
                <AlertDescription className="text-xs">
                  Return to Compose and run Preview message with the current
                  selection to verify backend readiness before final review.
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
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
      initialAudience={props.initialAudience}
      initialCategory={props.initialCategory}
      initialRequestType={props.initialRequestType}
    />
  )
}
