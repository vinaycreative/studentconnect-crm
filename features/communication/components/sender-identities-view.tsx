"use client"

import { useState } from "react"
import Link from "next/link"
import {
  ArrowLeftIcon,
  CheckCircle2Icon,
  CircleAlertIcon,
  InfoIcon,
  Loader2Icon,
  PencilIcon,
  PlusIcon,
  PowerOffIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  StarIcon,
} from "lucide-react"
import { toast } from "sonner"

import { PageHeader } from "@/components/shared/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { useInstitute } from "@/features/institutes"
import { cn } from "@/lib/utils"

import type { ExternalCommunicationChannel } from "../channel-settings.types"
import {
  formatOwnershipModelLabel,
  formatProviderName,
} from "../channel-settings.utils"
import {
  COMMUNICATION_PERMISSIONS,
  COMMUNICATION_SETTINGS_ROUTES,
} from "../constants"
import { getCommunicationErrorCode, getCommunicationErrorMessage } from "../errors"
import { useCommunicationAccess } from "../hooks/use-communication-access"
import {
  useInstituteProviders,
  useManagedProviders,
} from "../hooks/use-providers"
import {
  useActivateSenderIdentity,
  useAvailableSenders,
  useDisableSenderIdentity,
  useSenderDefaults,
  useSetDefaultSenderIdentity,
  useSimulateSenderVerification,
} from "../hooks/use-senders"
import type { SafeProviderConfig } from "../providers.types"
import type { SafeSenderIdentity } from "../senders.types"
import {
  describeSenderReadiness,
  formatIdentityTypeLabel,
  getActivationStatusBadge,
  getVerificationStatusBadge,
} from "../senders.utils"
import { CommunicationSettingsSubNav } from "./communication-settings-sub-nav"
import { SenderFormDialog } from "./sender-form-dialog"

type ChannelFilter = "all" | ExternalCommunicationChannel

const CHANNEL_TABS: ReadonlyArray<{ value: ChannelFilter; label: string }> = [
  { value: "all", label: "All channels" },
  { value: "email", label: "Email" },
  { value: "sms", label: "SMS" },
  { value: "whatsapp", label: "WhatsApp" },
]

const TONE_BADGE_CLASSES = {
  success:
    "bg-emerald-50 text-emerald-700 border-emerald-200/70 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800/60",
  warning:
    "bg-amber-50 text-amber-700 border-amber-200/70 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800/60",
  danger:
    "bg-red-50 text-red-700 border-red-200/70 dark:bg-red-950 dark:text-red-300 dark:border-red-800/60",
  neutral: "bg-muted text-muted-foreground border-border",
} as const

export function SenderIdentitiesView() {
  const { activeInstitute } = useInstitute()
  const {
    authorization,
    hasPermissionAccess,
    isSubscriptionRestricted,
    isError: isAuthError,
    error: authError,
    refetchAuthorization,
  } = useCommunicationAccess(COMMUNICATION_SETTINGS_ROUTES.senders)

  const canManage =
    authorization.isReady &&
    authorization.hasPermission(COMMUNICATION_PERMISSIONS.providersManage)
  const canManageSettings =
    authorization.isReady &&
    authorization.hasPermission(COMMUNICATION_PERMISSIONS.settingsManage)

  const [channelFilter, setChannelFilter] = useState<ChannelFilter>("all")
  const [formState, setFormState] = useState<{
    open: boolean
    existing: SafeSenderIdentity | null
  }>({ open: false, existing: null })
  const [disableTarget, setDisableTarget] =
    useState<SafeSenderIdentity | null>(null)
  const [busySenderId, setBusySenderId] = useState<string | null>(null)

  const sendersQuery = useAvailableSenders(
    channelFilter === "all" ? { limit: 100 } : { channel: channelFilter, limit: 100 },
    { enabled: hasPermissionAccess }
  )
  const defaultsQuery = useSenderDefaults({ enabled: hasPermissionAccess })
  const managedProvidersQuery = useManagedProviders(undefined, {
    enabled: hasPermissionAccess,
  })
  const instituteProvidersQuery = useInstituteProviders(undefined, {
    enabled: hasPermissionAccess,
  })

  const simulateVerifyMutation = useSimulateSenderVerification()
  const activateMutation = useActivateSenderIdentity()
  const disableMutation = useDisableSenderIdentity()
  const setDefaultMutation = useSetDefaultSenderIdentity()

  if (authorization.isLoading || (!authorization.isReady && !isAuthError)) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading sender identities">
        <Skeleton className="h-7 w-52" />
        <Skeleton className="h-10 w-80 max-w-full" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    )
  }

  if (isAuthError) {
    return (
      <Alert
        variant="destructive"
        className="border-destructive/30 bg-destructive/5"
      >
        <CircleAlertIcon />
        <AlertTitle>Couldn&apos;t verify permissions</AlertTitle>
        <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
          <span>
            {authError instanceof Error && authError.message
              ? authError.message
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
              You don&apos;t have permission to view sender identities in{" "}
              {activeInstitute?.name ?? "this institute"}.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            render={<Link href="/settings" />}
          >
            Back to Settings
          </Button>
        </CardContent>
      </Card>
    )
  }

  const allProviders: SafeProviderConfig[] = [
    ...(managedProvidersQuery.data?.providers ?? []),
    ...(instituteProvidersQuery.data?.providers ?? []),
  ]
  const providerById = new Map(allProviders.map((entry) => [entry.id, entry]))
  const compatibleProviders = allProviders.filter(
    (entry) => entry.status !== "disabled" && entry.status !== "invalid"
  )

  const defaultByScope = new Set(
    (defaultsQuery.data ?? []).map(
      (entry) =>
        `${entry.channel}:${entry.provider_config_id}:${entry.sender_identity_id}`
    )
  )

  const senders = sendersQuery.data?.sender_identities ?? []
  const isLoading =
    sendersQuery.isPending ||
    defaultsQuery.isPending ||
    managedProvidersQuery.isPending ||
    instituteProvidersQuery.isPending

  const refreshAll = () => {
    void sendersQuery.refetch()
    void defaultsQuery.refetch()
    void managedProvidersQuery.refetch()
    void instituteProvidersQuery.refetch()
  }

  const handleSimulateVerify = async (sender: SafeSenderIdentity) => {
    if (busySenderId) {
      return
    }
    setBusySenderId(sender.id)
    try {
      await simulateVerifyMutation.mutateAsync({
        senderId: sender.id,
        payload: {
          expected_version: sender.version,
          outcome: "verified",
        },
      })
      toast.success(
        `${sender.display_name} marked verified (simulated only).`
      )
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(
          error,
          "Could not simulate sender verification."
        )
      )
      if (getCommunicationErrorCode(error) === "VERSION_CONFLICT") {
        refreshAll()
      }
    } finally {
      setBusySenderId(null)
    }
  }

  const handleActivate = async (sender: SafeSenderIdentity) => {
    if (busySenderId) {
      return
    }
    setBusySenderId(sender.id)
    try {
      await activateMutation.mutateAsync({
        senderId: sender.id,
        expectedVersion: sender.version,
      })
      toast.success(`${sender.display_name} activated.`)
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(error, "Could not activate sender identity.")
      )
      if (getCommunicationErrorCode(error) === "VERSION_CONFLICT") {
        refreshAll()
      }
    } finally {
      setBusySenderId(null)
    }
  }

  const handleSetDefault = async (sender: SafeSenderIdentity) => {
    if (busySenderId) {
      return
    }
    setBusySenderId(sender.id)
    try {
      await setDefaultMutation.mutateAsync({
        channel: sender.channel,
        provider_config_id: sender.provider_config_id,
        sender_identity_id: sender.id,
      })
      toast.success(
        `${sender.display_name} set as default for this ${sender.channel} provider.`
      )
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(
          error,
          "Could not set default sender identity."
        )
      )
    } finally {
      setBusySenderId(null)
    }
  }

  const handleConfirmDisable = async () => {
    if (!disableTarget) {
      return
    }
    try {
      await disableMutation.mutateAsync({
        senderId: disableTarget.id,
        expectedVersion: disableTarget.version,
      })
      toast.success(`${disableTarget.display_name} disabled.`)
      setDisableTarget(null)
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(error, "Could not disable sender identity.")
      )
      if (getCommunicationErrorCode(error) === "VERSION_CONFLICT") {
        refreshAll()
      }
    }
  }

  return (
    <div className="space-y-6">
      <Button
        variant="ghost"
        size="sm"
        className="-ml-2 text-muted-foreground"
        render={<Link href="/settings/communication" />}
      >
        <ArrowLeftIcon />
        Communication settings
      </Button>

      <PageHeader
        title="Sender identities"
        description="Manage email, SMS, and WhatsApp sender identities, simulated verification state, and per-provider defaults."
        actions={
          <>
            <Button
              variant="ghost"
              size="sm"
              disabled={sendersQuery.isFetching}
              onClick={refreshAll}
            >
              <RefreshCwIcon
                className={sendersQuery.isFetching ? "animate-spin" : undefined}
              />
              Refresh
            </Button>
            {canManage && !isSubscriptionRestricted ? (
              <Button
                size="sm"
                disabled={compatibleProviders.length === 0}
                onClick={() => setFormState({ open: true, existing: null })}
              >
                <PlusIcon />
                Add sender identity
              </Button>
            ) : null}
          </>
        }
      />

      <CommunicationSettingsSubNav
        active="senders"
        canManageSettings={canManageSettings}
        canViewProviders
      />

      {isSubscriptionRestricted ? (
        <Alert>
          <InfoIcon />
          <AlertTitle>Subscription inactive</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              An active subscription or trial is required to create or modify
              sender identities.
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

      <Alert>
        <InfoIcon />
        <AlertTitle>Verification &amp; external registration scope</AlertTitle>
        <AlertDescription>
          Creating a sender identity does not verify email DNS ownership,
          register DLT SMS headers, or activate WhatsApp numbers with Meta or
          MSG91. Remote verification is not yet available on the backend; only
          simulated verification is supported outside production. Defaults apply
          per channel and provider configuration.
        </AlertDescription>
      </Alert>

      {!isLoading && compatibleProviders.length === 0 ? (
        <Alert>
          <InfoIcon />
          <AlertTitle>No compatible provider available</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              Configure or select a non-disabled email, SMS, or WhatsApp
              provider before adding sender identities.
            </span>
            <Button
              variant="outline"
              size="sm"
              render={
                <Link href={COMMUNICATION_SETTINGS_ROUTES.providers.href} />
              }
            >
              Go to Providers
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <div
        role="tablist"
        aria-label="Filter sender identities by channel"
        className="inline-flex flex-wrap items-center gap-1 rounded-lg border bg-muted/40 p-1"
      >
        {CHANNEL_TABS.map((tab) => {
          const isActive = channelFilter === tab.value
          return (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setChannelFilter(tab.value)}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isActive
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      {sendersQuery.isError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertTitle>Couldn&apos;t load sender identities</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getCommunicationErrorMessage(
                sendersQuery.error,
                "Unable to load sender identities right now."
              )}
            </span>
            <Button variant="outline" size="sm" onClick={refreshAll}>
              <RefreshCwIcon />
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : isLoading ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading senders">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-28 w-full rounded-xl" />
          ))}
        </div>
      ) : senders.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <CardTitle className="text-base">No sender identities found</CardTitle>
            <CardDescription>
              {channelFilter === "all"
                ? "No institute-owned or assigned managed sender identities are configured yet."
                : `No ${channelFilter.toUpperCase()} sender identities match the current filter.`}
            </CardDescription>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden py-0">
          <div className="divide-y">
            {senders.map((sender) => {
              const provider = providerById.get(sender.provider_config_id)
              const verification = getVerificationStatusBadge(
                sender.verification_status
              )
              const activation = getActivationStatusBadge(
                sender.activation_status
              )
              const readiness = describeSenderReadiness(sender, provider)
              const isDefault = defaultByScope.has(
                `${sender.channel}:${sender.provider_config_id}:${sender.id}`
              )
              const isOwned = sender.ownership_model === "institute"
              const isBusy = busySenderId === sender.id
              const canSetDefault =
                canManage &&
                !isSubscriptionRestricted &&
                !isDefault &&
                sender.verification_status === "verified" &&
                sender.activation_status === "active"
              const canActivate =
                canManage &&
                isOwned &&
                !isSubscriptionRestricted &&
                sender.verification_status === "verified" &&
                sender.activation_status !== "active"
              const canSimulateVerify =
                canManage &&
                isOwned &&
                !isSubscriptionRestricted &&
                sender.is_simulated &&
                sender.activation_status !== "disabled"

              return (
                <div
                  key={sender.id}
                  className="flex flex-col gap-4 p-4 lg:flex-row lg:items-start lg:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">
                        {sender.display_name}
                      </span>
                      <Badge variant="secondary" className="uppercase text-[11px]">
                        {sender.channel}
                      </Badge>
                      <Badge variant="outline" className={TONE_BADGE_CLASSES[verification.tone]}>
                        {verification.label}
                      </Badge>
                      <Badge variant="outline" className={TONE_BADGE_CLASSES[activation.tone]}>
                        {activation.label}
                      </Badge>
                      <Badge variant="outline" className={TONE_BADGE_CLASSES[readiness.tone]}>
                        {readiness.label}
                      </Badge>
                      {sender.is_simulated || sender.verification_mode === "simulated" ? (
                        <Badge variant="outline" className={TONE_BADGE_CLASSES.warning}>
                          Simulated
                        </Badge>
                      ) : null}
                      {isDefault ? (
                        <Badge variant="outline" className={TONE_BADGE_CLASSES.success}>
                          <StarIcon className="mr-1 size-3 fill-current" />
                          Default
                        </Badge>
                      ) : null}
                    </div>

                    <div className="grid gap-1 text-xs text-muted-foreground sm:grid-cols-2 lg:grid-cols-3">
                      <p>
                        {formatIdentityTypeLabel(sender.identity_type)}:{" "}
                        <span className="font-mono text-foreground">
                          {sender.sender_value}
                        </span>
                      </p>
                      <p>
                        Provider:{" "}
                        <span className="text-foreground">
                          {provider?.account_label ?? formatProviderName(sender.provider)} (
                          {formatOwnershipModelLabel(sender.ownership_model)})
                        </span>
                      </p>
                      {sender.reply_to_email ? (
                        <p>
                          Reply-to:{" "}
                          <span className="font-mono text-foreground">
                            {sender.reply_to_email}
                          </span>
                        </p>
                      ) : null}
                      {sender.provider_identity_ref ? (
                        <p>
                          Ref:{" "}
                          <span className="font-mono text-foreground">
                            {sender.provider_identity_ref}
                          </span>
                        </p>
                      ) : null}
                    </div>

                    {sender.failure_reason ? (
                      <p className="text-xs text-destructive">
                        Reason: {sender.failure_reason}
                      </p>
                    ) : null}
                  </div>

                  {canManage && !isSubscriptionRestricted ? (
                    <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                      {isOwned ? (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isBusy}
                          onClick={() =>
                            setFormState({ open: true, existing: sender })
                          }
                        >
                          <PencilIcon />
                          Edit
                        </Button>
                      ) : null}
                      {canSimulateVerify ? (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void handleSimulateVerify(sender)}
                        >
                          {isBusy ? (
                            <Loader2Icon className="animate-spin" />
                          ) : (
                            <ShieldCheckIcon />
                          )}
                          Simulate verify
                        </Button>
                      ) : null}
                      {canActivate ? (
                        <Button
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void handleActivate(sender)}
                        >
                          <CheckCircle2Icon />
                          Activate
                        </Button>
                      ) : null}
                      {canSetDefault ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => void handleSetDefault(sender)}
                        >
                          <StarIcon />
                          Set default
                        </Button>
                      ) : null}
                      {isOwned && sender.activation_status !== "disabled" ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isBusy}
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDisableTarget(sender)}
                        >
                          <PowerOffIcon />
                          Disable
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        </Card>
      )}

      {formState.open ? (
        <SenderFormDialog
          key={`${formState.existing?.id ?? "new"}-${formState.existing?.version ?? 0}`}
          open={formState.open}
          providers={allProviders}
          existing={formState.existing}
          defaultChannel={channelFilter === "all" ? undefined : channelFilter}
          onOpenChange={(open) =>
            setFormState((current) => ({ ...current, open }))
          }
        />
      ) : null}

      <Dialog
        open={Boolean(disableTarget)}
        onOpenChange={(open) => {
          if (!open && !disableMutation.isPending) {
            setDisableTarget(null)
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Disable sender identity?</DialogTitle>
            <DialogDescription>
              Disabling {disableTarget?.display_name} prevents it from being
              used for new deliveries. Existing templates, scheduled messages,
              and automation rules are not automatically updated.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={disableMutation.isPending}
              onClick={() => setDisableTarget(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={disableMutation.isPending}
              onClick={() => void handleConfirmDisable()}
            >
              {disableMutation.isPending ? (
                <Loader2Icon className="animate-spin" />
              ) : null}
              Disable sender
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
