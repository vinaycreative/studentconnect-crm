"use client"

import { useState } from "react"
import Link from "next/link"
import { format, isValid, parseISO } from "date-fns"
import {
  ArrowLeftIcon,
  BellIcon,
  CircleAlertIcon,
  InfoIcon,
  Loader2Icon,
  MailIcon,
  MessageCircleIcon,
  MessageSquareTextIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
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
import { Skeleton } from "@/components/ui/skeleton"
import { useInstitute } from "@/features/institutes"
import { cn } from "@/lib/utils"

import type {
  CommunicationChannelEntitlement,
  ExternalCommunicationChannel,
  SupportedCommunicationProvider,
} from "../channel-settings.types"
import {
  describeExternalChannelAvailability,
  describeSubscriptionEntitlement,
  formatIntegrationStatus,
  formatOwnershipModelLabel,
  formatProviderName,
} from "../channel-settings.utils"
import type { CommunicationChannel } from "../communication.types"
import {
  COMMUNICATION_CHANNELS,
  COMMUNICATION_PERMISSIONS,
  COMMUNICATION_SETTINGS_ROUTES,
} from "../constants"
import { getCommunicationErrorCode, getCommunicationErrorMessage } from "../errors"
import {
  useCommunicationEntitlements,
  useCommunicationSettings,
  useSupportedCommunicationProviders,
  useUpdateCommunicationChannelSettings,
} from "../hooks/use-channel-settings"
import { useCommunicationAccess } from "../hooks/use-communication-access"

const CHANNEL_INFO: Record<
  CommunicationChannel,
  { label: string; description: string; icon: LucideIcon }
> = {
  in_app: {
    label: "In-app notifications",
    description:
      "Built-in notifications delivered inside StudentConnect CRM and the Student Portal.",
    icon: BellIcon,
  },
  email: {
    label: "Email",
    description:
      "External email delivery through a configured StudentConnect-managed or institute-owned provider.",
    icon: MailIcon,
  },
  sms: {
    label: "SMS",
    description:
      "Transactional SMS delivery through a configured provider and verified sender ID.",
    icon: MessageSquareTextIcon,
  },
  whatsapp: {
    label: "WhatsApp",
    description:
      "Template-based WhatsApp messaging through Meta Cloud API or MSG91.",
    icon: MessageCircleIcon,
  },
}

const TONE_BADGE_CLASSES = {
  success:
    "bg-emerald-50 text-emerald-700 border-emerald-200/70 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800/60",
  warning:
    "bg-amber-50 text-amber-700 border-amber-200/70 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800/60",
  danger:
    "bg-red-50 text-red-700 border-red-200/70 dark:bg-red-950 dark:text-red-300 dark:border-red-800/60",
  neutral: "bg-muted text-muted-foreground border-border",
} as const

function ChannelSwitch({
  checked,
  disabled,
  loading,
  label,
  onToggle,
}: {
  checked: boolean
  disabled: boolean
  loading: boolean
  label: string
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled || loading}
      onClick={onToggle}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
        checked
          ? "border-brand bg-brand"
          : "border-input bg-muted"
      )}
    >
      <span
        className={cn(
          "pointer-events-none flex size-4 items-center justify-center rounded-full bg-background shadow-xs transition-transform",
          checked ? "translate-x-5.5" : "translate-x-0.5"
        )}
      >
        {loading ? (
          <Loader2Icon className="size-2.5 animate-spin text-muted-foreground" />
        ) : null}
      </span>
    </button>
  )
}

function formatUpdatedAt(value: string | null): string | null {
  if (!value) {
    return null
  }
  const parsed = parseISO(value)
  return isValid(parsed) ? format(parsed, "PPp") : null
}

function SettingsSubNav({
  canViewProviders,
}: {
  canViewProviders: boolean
}) {
  const items = [
    {
      label: COMMUNICATION_SETTINGS_ROUTES.channels.title,
      href: COMMUNICATION_SETTINGS_ROUTES.channels.href,
      active: true,
      visible: true,
    },
    {
      label: COMMUNICATION_SETTINGS_ROUTES.providers.title,
      href: COMMUNICATION_SETTINGS_ROUTES.providers.href,
      active: false,
      visible: canViewProviders,
    },
    {
      label: COMMUNICATION_SETTINGS_ROUTES.senders.title,
      href: COMMUNICATION_SETTINGS_ROUTES.senders.href,
      active: false,
      visible: canViewProviders,
    },
    {
      label: COMMUNICATION_SETTINGS_ROUTES.preferences.title,
      href: COMMUNICATION_SETTINGS_ROUTES.preferences.href,
      active: false,
      visible: true,
    },
  ].filter((item) => item.visible)

  return (
    <nav
      aria-label="Communication settings sections"
      className="flex flex-wrap items-center gap-1 border-b pb-3"
    >
      {items.map((item) => (
        <Button
          key={item.href}
          variant={item.active ? "secondary" : "ghost"}
          size="sm"
          render={<Link href={item.href} />}
          aria-current={item.active ? "page" : undefined}
        >
          {item.label}
        </Button>
      ))}
    </nav>
  )
}

export function ChannelSettingsView() {
  const { activeInstitute } = useInstitute()
  const {
    authorization,
    hasPermissionAccess,
    isSubscriptionRestricted,
    isError: isAuthError,
    error: authError,
    refetchAuthorization,
  } = useCommunicationAccess(COMMUNICATION_SETTINGS_ROUTES.channels)

  const [pendingChannel, setPendingChannel] =
    useState<CommunicationChannel | null>(null)

  const canManageSettings =
    authorization.isReady &&
    authorization.hasPermission(COMMUNICATION_PERMISSIONS.settingsManage)
  const canReadEntitlements =
    authorization.isReady &&
    authorization.hasPermission(COMMUNICATION_PERMISSIONS.requestsRead)
  const canViewProviders =
    authorization.isReady &&
    authorization.hasAnyPermission([
      COMMUNICATION_PERMISSIONS.providersRead,
      COMMUNICATION_PERMISSIONS.providersManage,
    ])

  const settingsQuery = useCommunicationSettings({
    enabled: hasPermissionAccess && canManageSettings,
  })
  const entitlementsQuery = useCommunicationEntitlements({
    enabled: hasPermissionAccess && canReadEntitlements,
  })
  const supportedProvidersQuery = useSupportedCommunicationProviders({
    enabled: hasPermissionAccess && canViewProviders,
  })
  const updateMutation = useUpdateCommunicationChannelSettings()

  if (authorization.isLoading || (!authorization.isReady && !isAuthError)) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading channel settings">
        <Skeleton className="h-7 w-56" />
        <Skeleton className="h-10 w-80 max-w-full" />
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-56 w-full rounded-xl" />
          ))}
        </div>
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
              You don&apos;t have permission to manage communication channels in{" "}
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

  const settings = settingsQuery.data
  const entitlements = entitlementsQuery.data
  const entitlementByChannel = new Map<
    ExternalCommunicationChannel,
    CommunicationChannelEntitlement
  >(entitlements?.channels.map((entry) => [entry.channel, entry]) ?? [])

  const providersByChannel = new Map<
    ExternalCommunicationChannel,
    SupportedCommunicationProvider[]
  >()
  for (const entry of supportedProvidersQuery.data ?? []) {
    const existing = providersByChannel.get(entry.channel) ?? []
    existing.push(entry)
    providersByChannel.set(entry.channel, existing)
  }

  const handleToggleChannel = async (
    channel: CommunicationChannel,
    nextEnabled: boolean
  ) => {
    if (!settings || updateMutation.isPending || pendingChannel !== null) {
      return
    }

    setPendingChannel(channel)
    try {
      await updateMutation.mutateAsync({
        expected_version: settings.version,
        channels: { [channel]: nextEnabled },
      })
      toast.success(
        `${CHANNEL_INFO[channel].label} ${nextEnabled ? "enabled" : "disabled"}.`
      )
    } catch (error) {
      const code = getCommunicationErrorCode(error)
      toast.error(
        getCommunicationErrorMessage(
          error,
          `Could not update ${CHANNEL_INFO[channel].label}.`
        )
      )
      if (code === "VERSION_CONFLICT") {
        void settingsQuery.refetch()
      }
    } finally {
      setPendingChannel(null)
    }
  }

  const updatedLabel = formatUpdatedAt(settings?.updated_at ?? null)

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
        title="Channels"
        description="Manage institute communication channel settings and inspect effective availability, subscription access, and provider readiness."
        actions={
          <Button
            variant="ghost"
            size="sm"
            disabled={settingsQuery.isFetching || entitlementsQuery.isFetching}
            onClick={() => {
              void settingsQuery.refetch()
              if (canReadEntitlements) {
                void entitlementsQuery.refetch()
              }
              if (canViewProviders) {
                void supportedProvidersQuery.refetch()
              }
            }}
          >
            <RefreshCwIcon
              className={cn(
                (settingsQuery.isFetching || entitlementsQuery.isFetching) &&
                  "animate-spin"
              )}
            />
            Refresh
          </Button>
        }
      />

      <SettingsSubNav canViewProviders={canViewProviders} />

      {isSubscriptionRestricted ? (
        <Alert>
          <InfoIcon />
          <AlertTitle>Subscription inactive</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              An active subscription or trial is required to update institute
              channel settings and enable external communication channels. Your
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

      <Alert>
        <InfoIcon />
        <AlertTitle>Enablement is separate from delivery readiness</AlertTitle>
        <AlertDescription>
          Turning a channel on does not automatically configure a provider,
          verify sender identities, or enable live external dispatch. Disabling a
          channel blocks new deliveries on that channel without cancelling
          existing scheduled messages or automation rules.
        </AlertDescription>
      </Alert>

      {canReadEntitlements && entitlementsQuery.isError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertTitle>Channel availability could not be loaded</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getCommunicationErrorMessage(
                entitlementsQuery.error,
                "Subscription entitlement and provider readiness data is temporarily unavailable."
              )}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void entitlementsQuery.refetch()}
            >
              <RefreshCwIcon />
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      {settingsQuery.isPending ? (
        <div
          className="grid gap-4 lg:grid-cols-2"
          aria-busy="true"
          aria-label="Loading communication channel settings"
        >
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-60 w-full rounded-xl" />
          ))}
        </div>
      ) : settingsQuery.isError || !settings ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertTitle>Couldn&apos;t load channel settings</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getCommunicationErrorMessage(
                settingsQuery.error,
                "Unable to load communication channel settings right now."
              )}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void settingsQuery.refetch()}
            >
              <RefreshCwIcon />
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            {COMMUNICATION_CHANNELS.map((channel) => {
              const info = CHANNEL_INFO[channel]
              const Icon = info.icon
              const instituteEnabled = settings.channels[channel]
              const isSaving = pendingChannel === channel
              const isExternal = channel !== "in_app"
              const entitlement = isExternal
                ? entitlementByChannel.get(channel)
                : null

              const availability = isExternal
                ? describeExternalChannelAvailability(
                    instituteEnabled,
                    entitlement
                  )
                : {
                    label: instituteEnabled ? "Available (built-in)" : "Disabled",
                    tone: instituteEnabled ? ("success" as const) : ("neutral" as const),
                    explanation: instituteEnabled
                      ? "Built-in CRM and Student Portal notifications require no external provider or sender identity."
                      : "New in-app notifications are currently turned off for this institute.",
                  }

              const subscriptionSummary = isExternal
                ? describeSubscriptionEntitlement(
                    entitlement,
                    canReadEntitlements
                  )
                : { label: "Built-in", tone: "success" as const }

              const isRestrictedForEnable =
                isExternal &&
                !instituteEnabled &&
                Boolean(entitlement?.unavailable_reason)
              const switchDisabled =
                !canManageSettings ||
                updateMutation.isPending ||
                isSubscriptionRestricted ||
                isRestrictedForEnable

              const supportedProviders = isExternal
                ? providersByChannel.get(channel) ?? []
                : []

              return (
                <Card key={channel} className="flex flex-col">
                  <CardHeader className="pb-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                          <Icon className="size-4" />
                        </span>
                        <div className="min-w-0 space-y-1">
                          <CardTitle className="text-base">
                            {info.label}
                          </CardTitle>
                          <CardDescription>{info.description}</CardDescription>
                        </div>
                      </div>
                      <ChannelSwitch
                        checked={instituteEnabled}
                        disabled={switchDisabled}
                        loading={isSaving}
                        label={`${instituteEnabled ? "Disable" : "Enable"} ${info.label}`}
                        onToggle={() =>
                          void handleToggleChannel(channel, !instituteEnabled)
                        }
                      />
                    </div>
                  </CardHeader>

                  <CardContent className="flex flex-1 flex-col gap-4 pt-0">
                    <div className="grid grid-cols-1 gap-2 rounded-lg border bg-muted/20 p-3 text-sm sm:grid-cols-2">
                      <div className="space-y-1">
                        <p className="text-xs text-muted-foreground">
                          Institute setting
                        </p>
                        <Badge
                          variant="outline"
                          className={
                            instituteEnabled
                              ? TONE_BADGE_CLASSES.success
                              : TONE_BADGE_CLASSES.neutral
                          }
                        >
                          {instituteEnabled ? "Enabled" : "Disabled"}
                        </Badge>
                      </div>

                      <div className="space-y-1">
                        <p className="text-xs text-muted-foreground">
                          Effective availability
                        </p>
                        <Badge
                          variant="outline"
                          className={TONE_BADGE_CLASSES[availability.tone]}
                        >
                          {availability.label}
                        </Badge>
                      </div>

                      <div className="space-y-1">
                        <p className="text-xs text-muted-foreground">
                          Subscription
                        </p>
                        <Badge
                          variant="outline"
                          className={
                            TONE_BADGE_CLASSES[subscriptionSummary.tone]
                          }
                        >
                          {subscriptionSummary.label}
                        </Badge>
                      </div>

                      {isExternal ? (
                        <div className="space-y-1">
                          <p className="text-xs text-muted-foreground">
                            Selected provider
                          </p>
                          <p className="text-xs font-medium text-foreground">
                            {entitlement?.provider_account.provider
                              ? `${formatProviderName(entitlement.provider_account.provider)} · ${formatOwnershipModelLabel(entitlement.provider_account.ownership_model)}`
                              : canReadEntitlements
                                ? "Not selected"
                                : "Requires requests.read"}
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          <p className="text-xs text-muted-foreground">
                            Provider
                          </p>
                          <p className="text-xs font-medium text-foreground">
                            Built-in (no setup required)
                          </p>
                        </div>
                      )}
                    </div>

                    <p className="text-xs text-muted-foreground">
                      {availability.explanation}
                      {isExternal &&
                      entitlement &&
                      instituteEnabled &&
                      !entitlement.unavailable_reason &&
                      entitlement.provider_account.reason ===
                        "SIMULATED_ONLY" ? (
                        <span className="block pt-1">
                          Simulated mode does not deliver messages to real
                          external recipients.
                        </span>
                      ) : null}
                    </p>

                    {isExternal && entitlement && !entitlement.unavailable_reason ? (
                      <div className="space-y-1.5 text-xs">
                        <p className="font-medium text-foreground">
                          Allowed provider ownership
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          <Badge
                            variant="outline"
                            className={
                              entitlement.ownership.managed
                                ? TONE_BADGE_CLASSES.success
                                : TONE_BADGE_CLASSES.neutral
                            }
                          >
                            StudentConnect-managed:{" "}
                            {entitlement.ownership.managed ? "Allowed" : "Restricted"}
                          </Badge>
                          <Badge
                            variant="outline"
                            className={
                              entitlement.ownership.institute
                                ? TONE_BADGE_CLASSES.success
                                : TONE_BADGE_CLASSES.neutral
                            }
                          >
                            Institute-owned:{" "}
                            {entitlement.ownership.institute ? "Allowed" : "Restricted"}
                          </Badge>
                        </div>
                      </div>
                    ) : null}

                    {isExternal && supportedProviders.length > 0 ? (
                      <div className="space-y-1.5 text-xs">
                        <p className="font-medium text-foreground">
                          Supported providers
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {supportedProviders.map((entry) => (
                            <Badge
                              key={`${entry.channel}-${entry.provider}`}
                              variant="secondary"
                              className="font-normal"
                            >
                              {formatProviderName(entry.provider)} (
                              {formatIntegrationStatus(entry.integration_status)}
                              )
                            </Badge>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    <div className="mt-auto flex flex-wrap items-center gap-2 border-t pt-3">
                      {isExternal && canViewProviders ? (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            render={
                              <Link
                                href={
                                  COMMUNICATION_SETTINGS_ROUTES.providers.href
                                }
                              />
                            }
                          >
                            Configure provider
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            render={
                              <Link
                                href={
                                  COMMUNICATION_SETTINGS_ROUTES.senders.href
                                }
                              />
                            }
                          >
                            Manage sender identities
                          </Button>
                        </>
                      ) : null}
                      {isExternal && entitlement?.unavailable_reason ? (
                        <Button
                          variant="outline"
                          size="sm"
                          render={<Link href="/settings/subscription" />}
                        >
                          View subscription
                        </Button>
                      ) : null}
                      {!isExternal ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          render={
                            <Link
                              href={
                                COMMUNICATION_SETTINGS_ROUTES.preferences.href
                              }
                            />
                          }
                        >
                          Personal preferences
                        </Button>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>

          <p className="text-xs text-muted-foreground">
            {settings.version === 0
              ? "Using default institute communication settings (version 0)."
              : `Policy version ${settings.version}${updatedLabel ? ` · Last updated ${updatedLabel}` : ""}.`}{" "}
            Timezone: {settings.timezone}.
          </p>
        </>
      )}
    </div>
  )
}
