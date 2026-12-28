"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import {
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
import { COMMUNICATION_PERMISSIONS, COMMUNICATION_ROUTES } from "../constants"
import { useAudiencePreview } from "../hooks/use-audience-preview"
import { useCommunicationAccess } from "../hooks/use-communication-access"
import { AudienceSelector } from "./audience-selector"
import { AudienceSummary } from "./audience-summary"

const DEFAULT_SELECTION: AudienceSelectionValue = {
  targets: [],
  recipient_categories: ["student"],
  channels: ["in_app"],
}

function buildSelectionSignature(
  instituteId: string | null,
  selection: AudienceSelectionValue
): string {
  return JSON.stringify({
    instituteId,
    targets: selection.targets.map((item) => item.key).sort(),
    categories: [...selection.recipient_categories].sort(),
    channels: [...selection.channels].sort(),
  })
}

export function MessagesAudienceWorkspace() {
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

  const [selection, setSelection] =
    useState<AudienceSelectionValue>(DEFAULT_SELECTION)
  const preview = useAudiencePreview()

  const rawTargets = useMemo(
    () => selection.targets.map((item) => item.target),
    [selection.targets]
  )
  const canUseAnnouncementsPreview =
    authorization.isReady &&
    authorization.hasPermission(COMMUNICATION_PERMISSIONS.announcementsRead)
  const hasCompleteSelection =
    rawTargets.length > 0 &&
    selection.recipient_categories.length > 0 &&
    selection.channels.length > 0
  const isCompatible = isAudiencePreviewCompatible(
    rawTargets,
    selection.recipient_categories
  )
  const signature = useMemo(
    () => buildSelectionSignature(instituteId, selection),
    [instituteId, selection]
  )

  const isPreviewCurrent = preview.resolvedSignature === signature
  const isStale = Boolean(preview.data) && !isPreviewCurrent

  const unavailableReason = useMemo(() => {
    if (!hasCompleteSelection) return null
    if (!isCompatible) {
      return "Enquiry targets and enquiry categories require composition-backed preview via POST /communication/preview, which will be wired in the message composer (COM-FE-11/12)."
    }
    if (!canUseAnnouncementsPreview) {
      return "Stateless audience preview requires the communication.announcements.read permission. Your selected audience descriptors remain ready for composition-backed preview once messaging is enabled."
    }
    return null
  }, [canUseAnnouncementsPreview, hasCompleteSelection, isCompatible])

  const canResolve =
    hasCompleteSelection &&
    isCompatible &&
    canUseAnnouncementsPreview &&
    !isSubscriptionRestricted

  const handleResolve = () => {
    if (!canResolve) return
    const previewCategories = selection.recipient_categories.filter(
      (cat): cat is "student" | "member" | "guardian" => cat !== "enquiry"
    )
    void preview.resolve(
      {
        targets: rawTargets,
        recipient_categories: previewCategories,
        channels: selection.channels,
      },
      signature
    )
  }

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
    <div className="space-y-6">
      <PageHeader
        title="Messages"
        description="Build a reusable communication audience and inspect backend-resolved eligibility before composing messages."
        actions={
          <Button
            size="sm"
            disabled={!canResolve || preview.isPending}
            onClick={handleResolve}
          >
            <RefreshCwIcon />
            {preview.isPending ? "Resolving…" : "Resolve audience"}
          </Button>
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

      <Alert>
        <InfoIcon />
        <AlertTitle>Audience selection stage</AlertTitle>
        <AlertDescription>
          This workspace currently establishes reusable audience selection and
          backend eligibility preview. Message composition, template rendering,
          cost estimates, and sending will be added in the upcoming messaging
          releases.
        </AlertDescription>
      </Alert>

      <AudienceSelector
        value={selection}
        onChange={setSelection}
        allowEnquiries
        disabled={isSubscriptionRestricted}
      />

      <AudienceSummary
        result={isPreviewCurrent ? preview.data : null}
        selectedChannels={selection.channels}
        isPending={preview.isPending}
        isStale={isStale}
        error={isPreviewCurrent ? preview.error : null}
        hasSelection={hasCompleteSelection}
        unavailableReason={unavailableReason}
        onRetry={handleResolve}
        onResolve={handleResolve}
        canResolve={canResolve}
      />
    </div>
  )
}
