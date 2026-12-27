"use client"

import { useState } from "react"
import Link from "next/link"
import { format, isValid, parseISO } from "date-fns"
import {
  ArrowLeftIcon,
  CheckCircle2Icon,
  CircleAlertIcon,
  InfoIcon,
  KeyRoundIcon,
  Loader2Icon,
  MailIcon,
  MessageCircleIcon,
  MessageSquareTextIcon,
  PencilIcon,
  PlusIcon,
  PowerOffIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  type LucideIcon,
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
  CardHeader,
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

import type {
  CommunicationChannelEntitlement,
  ExternalCommunicationChannel,
} from "../channel-settings.types"
import {
  formatOwnershipModelLabel,
  formatProviderName,
  formatProviderReason,
} from "../channel-settings.utils"
import {
  COMMUNICATION_PERMISSIONS,
  COMMUNICATION_SETTINGS_ROUTES,
} from "../constants"
import { getCommunicationErrorCode, getCommunicationErrorMessage } from "../errors"
import {
  useCommunicationEntitlements,
  useCommunicationSettings,
} from "../hooks/use-channel-settings"
import { useCommunicationAccess } from "../hooks/use-communication-access"
import {
  useActivateInstituteProvider,
  useDisableInstituteProvider,
  useInstituteProviders,
  useManagedProviders,
  useSelectChannelProvider,
  useValidateInstituteProvider,
} from "../hooks/use-providers"
import type { SafeProviderConfig } from "../providers.types"
import { getProviderStatusBadge } from "../providers.utils"
import { CommunicationSettingsSubNav } from "./communication-settings-sub-nav"
import { ProviderCredentialsDialog } from "./provider-credentials-dialog"
import { ProviderFormDialog } from "./provider-form-dialog"

const EXTERNAL_CHANNEL_META: ReadonlyArray<{
  channel: ExternalCommunicationChannel
  label: string
  description: string
  icon: LucideIcon
}> = [
  {
    channel: "email",
    label: "Email",
    description:
      "StudentConnect-managed Resend or institute-owned Resend/SMTP provider accounts.",
    icon: MailIcon,
  },
  {
    channel: "sms",
    label: "SMS",
    description: "MSG91 provider accounts for transactional or promotional SMS.",
    icon: MessageSquareTextIcon,
  },
  {
    channel: "whatsapp",
    label: "WhatsApp",
    description:
      "Meta Cloud API or MSG91 WhatsApp Business provider accounts.",
    icon: MessageCircleIcon,
  },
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

function formatDate(value: string | null): string | null {
  if (!value) {
    return null
  }
  const parsed = parseISO(value)
  return isValid(parsed) ? format(parsed, "PPp") : null
}

type ConfirmAction =
  | {
      kind: "select"
      channel: ExternalCommunicationChannel
      target: SafeProviderConfig | null
    }
  | {
      kind: "disable"
      target: SafeProviderConfig
    }

export function ProvidersSettingsView() {
  const { activeInstitute } = useInstitute()
  const {
    authorization,
    hasPermissionAccess,
    isSubscriptionRestricted,
    isError: isAuthError,
    error: authError,
    refetchAuthorization,
  } = useCommunicationAccess(COMMUNICATION_SETTINGS_ROUTES.providers)

  const canManageProviders =
    authorization.isReady &&
    authorization.hasPermission(COMMUNICATION_PERMISSIONS.providersManage)
  const canManageSettings =
    authorization.isReady &&
    authorization.hasPermission(COMMUNICATION_PERMISSIONS.settingsManage)
  const canReadEntitlements =
    authorization.isReady &&
    authorization.hasPermission(COMMUNICATION_PERMISSIONS.requestsRead)

  const managedQuery = useManagedProviders(undefined, {
    enabled: hasPermissionAccess,
  })
  const instituteQuery = useInstituteProviders(undefined, {
    enabled: hasPermissionAccess,
  })
  const entitlementsQuery = useCommunicationEntitlements({
    enabled: hasPermissionAccess && canReadEntitlements,
  })
  const settingsQuery = useCommunicationSettings({
    enabled: hasPermissionAccess && canManageSettings,
  })

  const validateMutation = useValidateInstituteProvider()
  const activateMutation = useActivateInstituteProvider()
  const disableMutation = useDisableInstituteProvider()
  const selectMutation = useSelectChannelProvider()

  const [formState, setFormState] = useState<{
    open: boolean
    channel: ExternalCommunicationChannel
    existing: SafeProviderConfig | null
  }>({ open: false, channel: "email", existing: null })

  const [credentialsTarget, setCredentialsTarget] =
    useState<SafeProviderConfig | null>(null)
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null)
  const [busyProviderId, setBusyProviderId] = useState<string | null>(null)

  if (authorization.isLoading || (!authorization.isReady && !isAuthError)) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading providers">
        <Skeleton className="h-7 w-48" />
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
              You don&apos;t have permission to view communication providers in{" "}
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

  const managedProviders = managedQuery.data?.providers ?? []
  const instituteProviders = instituteQuery.data?.providers ?? []
  const entitlementByChannel = new Map<
    ExternalCommunicationChannel,
    CommunicationChannelEntitlement
  >(entitlementsQuery.data?.channels.map((entry) => [entry.channel, entry]) ?? [])

  const canSelectChannelProvider =
    canManageProviders &&
    canManageSettings &&
    typeof settingsQuery.data?.version === "number" &&
    !isSubscriptionRestricted

  const refreshAll = () => {
    void managedQuery.refetch()
    void instituteQuery.refetch()
    if (canReadEntitlements) {
      void entitlementsQuery.refetch()
    }
    if (canManageSettings) {
      void settingsQuery.refetch()
    }
  }

  const handleValidate = async (
    config: SafeProviderConfig,
    simulateVerification: boolean
  ) => {
    if (busyProviderId) {
      return
    }
    setBusyProviderId(config.id)
    try {
      const result = await validateMutation.mutateAsync({
        providerConfigId: config.id,
        payload: {
          expected_version: config.version,
          ...(simulateVerification ? { simulate_verification: true } : {}),
        },
      })
      toast.success(result.note || `Validation outcome: ${result.validation_outcome}.`)
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(error, "Provider validation failed.")
      )
      if (getCommunicationErrorCode(error) === "VERSION_CONFLICT") {
        void instituteQuery.refetch()
      }
    } finally {
      setBusyProviderId(null)
    }
  }

  const handleActivate = async (config: SafeProviderConfig) => {
    if (busyProviderId) {
      return
    }
    setBusyProviderId(config.id)
    try {
      await activateMutation.mutateAsync({
        providerConfigId: config.id,
        expectedVersion: config.version,
      })
      toast.success(`${config.account_label} activated.`)
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(error, "Could not activate provider.")
      )
      if (getCommunicationErrorCode(error) === "VERSION_CONFLICT") {
        void instituteQuery.refetch()
      }
    } finally {
      setBusyProviderId(null)
    }
  }

  const handleConfirmAction = async () => {
    if (!confirmAction) {
      return
    }
    try {
      if (confirmAction.kind === "disable") {
        await disableMutation.mutateAsync({
          providerConfigId: confirmAction.target.id,
          expectedVersion: confirmAction.target.version,
        })
        toast.success(`${confirmAction.target.account_label} disabled.`)
      } else {
        if (typeof settingsQuery.data?.version !== "number") {
          toast.error("Communication settings version is unavailable. Refresh and retry.")
          return
        }
        await selectMutation.mutateAsync({
          expected_version: settingsQuery.data.version,
          channel: confirmAction.channel,
          provider_config_id: confirmAction.target?.id ?? null,
        })
        toast.success(
          confirmAction.target
            ? `Selected ${confirmAction.target.account_label} for ${confirmAction.channel}.`
            : `Cleared active provider for ${confirmAction.channel}.`
        )
      }
      setConfirmAction(null)
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(
          error,
          "Could not complete provider action."
        )
      )
      if (getCommunicationErrorCode(error) === "VERSION_CONFLICT") {
        refreshAll()
      }
    }
  }

  const isConfirmPending = disableMutation.isPending || selectMutation.isPending
  const isLoading = managedQuery.isPending || instituteQuery.isPending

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
        title="Providers"
        description="View StudentConnect-managed providers and manage institute-owned email, SMS, and WhatsApp provider configurations."
        actions={
          <Button
            variant="ghost"
            size="sm"
            disabled={managedQuery.isFetching || instituteQuery.isFetching}
            onClick={refreshAll}
          >
            <RefreshCwIcon
              className={
                managedQuery.isFetching || instituteQuery.isFetching
                  ? "animate-spin"
                  : undefined
              }
            />
            Refresh
          </Button>
        }
      />

      <CommunicationSettingsSubNav
        active="providers"
        canManageSettings={canManageSettings}
        canViewProviders
      />

      {isSubscriptionRestricted ? (
        <Alert>
          <InfoIcon />
          <AlertTitle>Subscription inactive</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              An active subscription or trial is required to configure or select
              external communication providers.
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
        <AlertTitle>Managed vs institute-owned providers</AlertTitle>
        <AlertDescription>
          StudentConnect-managed providers are operated by the platform without
          exposing platform credentials. Institute-owned providers store your
          own credentials encrypted on the backend. Saving a configuration does
          not enable live external dispatch, and sender identities must be
          configured separately.
        </AlertDescription>
      </Alert>

      {managedQuery.isError || instituteQuery.isError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertTitle>Couldn&apos;t load provider configurations</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getCommunicationErrorMessage(
                instituteQuery.error ?? managedQuery.error,
                "Unable to load communication providers right now."
              )}
            </span>
            <Button variant="outline" size="sm" onClick={refreshAll}>
              <RefreshCwIcon />
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {isLoading ? (
        <div className="space-y-4" aria-busy="true" aria-label="Loading providers">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-56 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {EXTERNAL_CHANNEL_META.map(({ channel, label, description, icon: Icon }) => {
            const entitlement = entitlementByChannel.get(channel)
            const channelManaged = managedProviders.filter(
              (entry) => entry.channel === channel
            )
            const channelInstitute = instituteProviders.filter(
              (entry) => entry.channel === channel
            )
            const canAddInstitute =
              canManageProviders &&
              !isSubscriptionRestricted &&
              (!entitlement || entitlement.ownership.institute)

            return (
              <Card key={channel}>
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                        <Icon className="size-4" />
                      </span>
                      <div className="space-y-1">
                        <CardTitle className="text-base">{label}</CardTitle>
                        <CardDescription>{description}</CardDescription>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        render={
                          <Link
                            href={COMMUNICATION_SETTINGS_ROUTES.senders.href}
                          />
                        }
                      >
                        Sender identities
                      </Button>
                      {canAddInstitute ? (
                        <Button
                          size="sm"
                          onClick={() =>
                            setFormState({
                              open: true,
                              channel,
                              existing: null,
                            })
                          }
                        >
                          <PlusIcon />
                          Add institute provider
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-5 pt-0">
                  {entitlement ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/20 p-3 text-xs">
                      <div className="space-y-1">
                        <p className="text-muted-foreground">
                          Active channel selection &amp; readiness
                        </p>
                        <p className="font-medium text-foreground">
                          {entitlement.provider_account.provider
                            ? `${formatProviderName(entitlement.provider_account.provider)} · ${formatOwnershipModelLabel(entitlement.provider_account.ownership_model)}`
                            : "No provider selected"}
                        </p>
                        <p className="text-muted-foreground">
                          {entitlement.unavailable_reason
                            ? entitlement.unavailable_reason ===
                              "SUBSCRIPTION_INACTIVE"
                              ? "Subscription inactive."
                              : "Channel is restricted by current subscription plan."
                            : formatProviderReason(
                                entitlement.provider_account.reason
                              )}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {entitlement.provider_account.simulated_available ? (
                          <Badge
                            variant="outline"
                            className={TONE_BADGE_CLASSES.warning}
                          >
                            Simulated only
                          </Badge>
                        ) : null}
                        {entitlement.provider_account.provider &&
                        canSelectChannelProvider ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setConfirmAction({
                                kind: "select",
                                channel,
                                target: null,
                              })
                            }
                          >
                            Clear selection
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ) : canReadEntitlements ? null : (
                    <p className="text-xs text-muted-foreground">
                      Active channel selection summary requires{" "}
                      <code>communication.requests.read</code>.
                    </p>
                  )}

                  {!canManageSettings && canManageProviders ? (
                    <p className="text-xs text-muted-foreground">
                      Switching the active provider for this channel also
                      requires <code>communication.settings.manage</code>.
                    </p>
                  ) : null}

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-medium">
                        StudentConnect-managed providers
                      </h3>
                      {entitlement ? (
                        <Badge
                          variant="outline"
                          className={
                            entitlement.ownership.managed
                              ? TONE_BADGE_CLASSES.success
                              : TONE_BADGE_CLASSES.neutral
                          }
                        >
                          {entitlement.ownership.managed
                            ? "Allowed by plan"
                            : "Restricted"}
                        </Badge>
                      ) : null}
                    </div>

                    {channelManaged.length === 0 ? (
                      <p className="rounded-lg border border-dashed px-3 py-4 text-xs text-muted-foreground">
                        No active StudentConnect-managed providers are available
                        for {label.toLowerCase()}.
                      </p>
                    ) : (
                      <div className="divide-y rounded-lg border">
                        {channelManaged.map((item) => {
                          const statusBadge = getProviderStatusBadge(item.status)
                          const canUseManaged =
                            canSelectChannelProvider &&
                            (!entitlement || entitlement.ownership.managed)
                          return (
                            <div
                              key={item.id}
                              className="flex flex-wrap items-center justify-between gap-3 p-3"
                            >
                              <div className="min-w-0 space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-sm font-medium">
                                    {item.account_label}
                                  </span>
                                  <Badge variant="secondary" className="font-normal">
                                    {formatProviderName(item.provider)}
                                  </Badge>
                                  <Badge
                                    variant="outline"
                                    className={TONE_BADGE_CLASSES[statusBadge.tone]}
                                  >
                                    {statusBadge.label}
                                  </Badge>
                                  {item.is_simulated ||
                                  item.verification_mode === "simulated" ? (
                                    <Badge
                                      variant="outline"
                                      className={TONE_BADGE_CLASSES.warning}
                                    >
                                      Simulated
                                    </Badge>
                                  ) : null}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                  Platform-managed account · Credentials hidden
                                </p>
                              </div>
                              {canUseManaged ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() =>
                                    setConfirmAction({
                                      kind: "select",
                                      channel,
                                      target: item,
                                    })
                                  }
                                >
                                  Use for {label}
                                </Button>
                              ) : null}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-medium">
                        Institute-owned providers
                      </h3>
                      {entitlement ? (
                        <Badge
                          variant="outline"
                          className={
                            entitlement.ownership.institute
                              ? TONE_BADGE_CLASSES.success
                              : TONE_BADGE_CLASSES.neutral
                          }
                        >
                          {entitlement.ownership.institute
                            ? "Allowed by plan"
                            : "Restricted"}
                        </Badge>
                      ) : null}
                    </div>

                    {channelInstitute.length === 0 ? (
                      <p className="rounded-lg border border-dashed px-3 py-4 text-xs text-muted-foreground">
                        No institute-owned {label.toLowerCase()} providers
                        configured yet.
                      </p>
                    ) : (
                      <div className="divide-y rounded-lg border">
                        {channelInstitute.map((item) => {
                          const statusBadge = getProviderStatusBadge(item.status)
                          const isBusy = busyProviderId === item.id
                          const credsDate = formatDate(
                            item.credentials_updated_at
                          )
                          const canActivate =
                            canManageProviders &&
                            !isSubscriptionRestricted &&
                            item.credentials_configured &&
                            item.status !== "active" &&
                            item.status !== "disabled" &&
                            item.status !== "invalid" &&
                            (item.is_simulated ||
                              item.verification_mode === "remote")
                          const canSelectOwned =
                            canSelectChannelProvider &&
                            item.status !== "disabled" &&
                            item.status !== "invalid" &&
                            (!entitlement || entitlement.ownership.institute)

                          return (
                            <div key={item.id} className="space-y-3 p-3">
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="min-w-0 space-y-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-sm font-medium">
                                      {item.account_label}
                                    </span>
                                    <Badge
                                      variant="secondary"
                                      className="font-normal"
                                    >
                                      {formatProviderName(item.provider)}
                                    </Badge>
                                    <Badge
                                      variant="outline"
                                      className={
                                        TONE_BADGE_CLASSES[statusBadge.tone]
                                      }
                                    >
                                      {statusBadge.label}
                                    </Badge>
                                    {item.is_simulated ||
                                    item.verification_mode === "simulated" ? (
                                      <Badge
                                        variant="outline"
                                        className={TONE_BADGE_CLASSES.warning}
                                      >
                                        Simulated
                                      </Badge>
                                    ) : null}
                                  </div>
                                  <p className="text-xs text-muted-foreground">
                                    Account ID:{" "}
                                    <span className="font-mono">
                                      {item.provider_account_id}
                                    </span>{" "}
                                    · v{item.version} ·{" "}
                                    {item.credentials_configured
                                      ? `Credentials configured${credsDate ? ` (${credsDate})` : ""}`
                                      : "Missing credentials"}
                                  </p>
                                  {item.last_error_code ? (
                                    <p className="text-xs text-destructive">
                                      Last status code: {item.last_error_code}
                                    </p>
                                  ) : null}
                                  {!item.is_simulated &&
                                  item.verification_mode !== "remote" &&
                                  item.status !== "disabled" ? (
                                    <p className="text-xs text-muted-foreground">
                                      Live remote verification is not yet
                                      available on the backend; real providers
                                      cannot be activated yet.
                                    </p>
                                  ) : null}
                                </div>
                              </div>

                              {canManageProviders && !isSubscriptionRestricted ? (
                                <div className="flex flex-wrap items-center gap-2">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={isBusy}
                                    onClick={() =>
                                      setFormState({
                                        open: true,
                                        channel,
                                        existing: item,
                                      })
                                    }
                                  >
                                    <PencilIcon />
                                    Edit
                                  </Button>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    disabled={isBusy}
                                    onClick={() => setCredentialsTarget(item)}
                                  >
                                    <KeyRoundIcon />
                                    {item.credentials_configured
                                      ? "Replace credentials"
                                      : "Set credentials"}
                                  </Button>
                                  {item.status !== "disabled" ? (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      disabled={isBusy}
                                      onClick={() =>
                                        void handleValidate(
                                          item,
                                          item.is_simulated
                                        )
                                      }
                                    >
                                      {isBusy ? (
                                        <Loader2Icon className="animate-spin" />
                                      ) : (
                                        <ShieldCheckIcon />
                                      )}
                                      {item.is_simulated
                                        ? "Simulate verify"
                                        : "Validate"}
                                    </Button>
                                  ) : null}
                                  {canActivate ? (
                                    <Button
                                      size="sm"
                                      disabled={isBusy}
                                      onClick={() => void handleActivate(item)}
                                    >
                                      <CheckCircle2Icon />
                                      Activate
                                    </Button>
                                  ) : null}
                                  {canSelectOwned ? (
                                    <Button
                                      variant="secondary"
                                      size="sm"
                                      disabled={isBusy}
                                      onClick={() =>
                                        setConfirmAction({
                                          kind: "select",
                                          channel,
                                          target: item,
                                        })
                                      }
                                    >
                                      Use for {label}
                                    </Button>
                                  ) : null}
                                  {item.status !== "disabled" ? (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      disabled={isBusy}
                                      className="text-destructive hover:text-destructive"
                                      onClick={() =>
                                        setConfirmAction({
                                          kind: "disable",
                                          target: item,
                                        })
                                      }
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
                    )}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {formState.open ? (
        <ProviderFormDialog
          key={`${formState.channel}-${formState.existing?.id ?? "new"}-${formState.existing?.version ?? 0}`}
          open={formState.open}
          channel={formState.channel}
          existing={formState.existing}
          onOpenChange={(open) =>
            setFormState((current) => ({ ...current, open }))
          }
        />
      ) : null}

      <ProviderCredentialsDialog
        key={credentialsTarget?.id ?? "no-creds-target"}
        provider={credentialsTarget}
        open={Boolean(credentialsTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setCredentialsTarget(null)
          }
        }}
      />

      <Dialog
        open={Boolean(confirmAction)}
        onOpenChange={(open) => {
          if (!open && !isConfirmPending) {
            setConfirmAction(null)
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {confirmAction?.kind === "disable"
                ? "Disable provider configuration?"
                : confirmAction?.target
                  ? `Select ${confirmAction.target.account_label}?`
                  : `Clear active ${confirmAction?.channel ?? ""} provider?`}
            </DialogTitle>
            <DialogDescription>
              {confirmAction?.kind === "disable"
                ? "Disabling prevents this provider from being used for new deliveries. You must re-validate it before activating again."
                : confirmAction?.target
                  ? `Switches the active ${confirmAction.channel} provider to ${formatOwnershipModelLabel(confirmAction.target.ownership_model)} (${formatProviderName(confirmAction.target.provider)}). Sender identities, template approvals, subscription eligibility, and billing responsibility are not automatically migrated.`
                  : "Removes the active provider selection for this channel. External sends will remain blocked until another provider is selected."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={isConfirmPending}
              onClick={() => setConfirmAction(null)}
            >
              Cancel
            </Button>
            <Button
              variant={
                confirmAction?.kind === "disable" ? "destructive" : "default"
              }
              disabled={isConfirmPending}
              onClick={() => void handleConfirmAction()}
            >
              {isConfirmPending ? (
                <Loader2Icon className="animate-spin" />
              ) : null}
              {confirmAction?.kind === "disable"
                ? "Disable provider"
                : "Confirm"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
