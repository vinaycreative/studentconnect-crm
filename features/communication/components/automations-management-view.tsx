"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import {
  ArrowLeftIcon,
  BellIcon,
  BookOpenIcon,
  CalendarClockIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  CircleAlertIcon,
  ClipboardCheckIcon,
  ClipboardListIcon,
  CreditCardIcon,
  GlobeIcon,
  GraduationCapIcon,
  InfoIcon,
  Loader2Icon,
  MailIcon,
  MegaphoneIcon,
  MessageSquareIcon,
  MessageSquareTextIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  ShieldAlertIcon,
  SmartphoneIcon,
  WalletIcon,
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
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { useInstitute } from "@/features/institutes"
import { cn } from "@/lib/utils"

import type {
  AutomationRecipientType,
  AutomationTargetPolicy,
  ReminderPolicyKey,
  RemindersPolicyMap,
} from "../automations.types"
import {
  CONFIGURABLE_EVENTS_CATALOG,
  DEFAULT_REMINDER_POLICIES,
  REMINDER_DEFINITIONS,
  formatOffsetSummary,
  getAllowedRecipientsForCategory,
  parseIntegerOffsetList,
  validateAutomationTargetPolicy,
  type EventDefinition,
  type ReminderDefinition,
} from "../automations.utils"
import type {
  CommunicationCategory,
  CommunicationChannel,
} from "../communication.types"
import {
  COMMUNICATION_CATEGORIES,
  COMMUNICATION_CATEGORY_META,
  COMMUNICATION_CHANNELS,
  COMMUNICATION_ROUTES,
} from "../constants"
import { getCommunicationErrorCode, getCommunicationErrorMessage } from "../errors"
import {
  useCommunicationEvents,
  useCommunicationReminders,
  usePatchCommunicationEvents,
  usePutCommunicationReminders,
} from "../hooks/use-automations"
import {
  useCommunicationEntitlements,
  useCommunicationSettings,
} from "../hooks/use-channel-settings"
import { useCommunicationAccess } from "../hooks/use-communication-access"
import { useUpdateInstitutePolicies } from "../hooks/use-policies-consent"

const CATEGORY_ICONS: Record<CommunicationCategory, LucideIcon> = {
  enquiry: MessageSquareTextIcon,
  student: GraduationCapIcon,
  fees: WalletIcon,
  attendance: ClipboardCheckIcon,
  academic: BookOpenIcon,
  exam: ClipboardListIcon,
  announcement: MegaphoneIcon,
  website: GlobeIcon,
  subscription: CreditCardIcon,
  communication: BellIcon,
}

const CHANNEL_META: Record<
  CommunicationChannel,
  { label: string; icon: LucideIcon }
> = {
  in_app: { label: "In-app", icon: BellIcon },
  email: { label: "Email", icon: MailIcon },
  sms: { label: "SMS", icon: SmartphoneIcon },
  whatsapp: { label: "WhatsApp", icon: MessageSquareIcon },
}

const RECIPIENT_LABELS: Record<AutomationRecipientType, string> = {
  student: "Students",
  guardian: "Guardians",
  member: "Staff & owners",
}

// Excludes manual request submission event so manual communication is never labeled automatic.
const AUTOMATIC_EVENTS_BY_CATEGORY: Partial<
  Record<CommunicationCategory, EventDefinition[]>
> = {}

for (const def of CONFIGURABLE_EVENTS_CATALOG) {
  if (def.key === "communication.request_submitted") {
    continue
  }
  const list = AUTOMATIC_EVENTS_BY_CATEGORY[def.category] ?? []
  list.push(def)
  AUTOMATIC_EVENTS_BY_CATEGORY[def.category] = list
}

type EditorTarget =
  | { kind: "event"; def: EventDefinition }
  | { kind: "reminder"; def: ReminderDefinition }

function ToggleSwitch({
  checked,
  disabled,
  label,
  onToggle,
}: {
  checked: boolean
  disabled?: boolean
  label: string
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={(event) => {
        event.stopPropagation()
        onToggle()
      }}
      className={cn(
        "relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50",
        checked ? "bg-brand" : "bg-muted-foreground/30"
      )}
    >
      <span
        className={cn(
          "inline-block size-4 rounded-full bg-background shadow-sm transition-transform",
          checked ? "translate-x-4.5" : "translate-x-0.5"
        )}
      />
    </button>
  )
}

function toggleInList<T extends string>(
  list: T[],
  value: T,
  checked: boolean
): T[] {
  return checked
    ? Array.from(new Set([...list, value]))
    : list.filter((item) => item !== value)
}

function getEffectiveReminderScheduleLabel(
  def: ReminderDefinition,
  remindersMap: RemindersPolicyMap
): { text: string; isCustomized: boolean; enabled: boolean } {
  const override = remindersMap[def.key]
  const isCustomized = Boolean(override)

  if (def.key === "enquiry_follow_up") {
    const enabled = override?.enabled ?? DEFAULT_REMINDER_POLICIES.enquiry_follow_up.enabled
    return {
      text: "At scheduled follow-up time",
      isCustomized,
      enabled,
    }
  }
  if (def.key === "fee_upcoming") {
    const entry = remindersMap.fee_upcoming
    const days = entry?.days_before ?? DEFAULT_REMINDER_POLICIES.fee_upcoming.days_before
    return {
      text: formatOffsetSummary(days, "day", "before"),
      isCustomized,
      enabled: entry?.enabled ?? true,
    }
  }
  if (def.key === "fee_overdue") {
    const entry = remindersMap.fee_overdue
    const days = entry?.days_after ?? DEFAULT_REMINDER_POLICIES.fee_overdue.days_after
    return {
      text: formatOffsetSummary(days, "day", "after"),
      isCustomized,
      enabled: entry?.enabled ?? true,
    }
  }
  if (def.key === "assignment_deadline") {
    const entry = remindersMap.assignment_deadline
    const hours =
      entry?.hours_before ?? DEFAULT_REMINDER_POLICIES.assignment_deadline.hours_before
    return {
      text: formatOffsetSummary(hours, "hour", "before"),
      isCustomized,
      enabled: entry?.enabled ?? true,
    }
  }
  if (def.key === "subscription_expiry") {
    const entry = remindersMap.subscription_expiry
    const days =
      entry?.days_before ?? DEFAULT_REMINDER_POLICIES.subscription_expiry.days_before
    return {
      text: formatOffsetSummary(days, "day", "before"),
      isCustomized,
      enabled: entry?.enabled ?? true,
    }
  }
  const entry = remindersMap.exam_schedule
  const hours = entry?.hours_before ?? DEFAULT_REMINDER_POLICIES.exam_schedule.hours_before
  return {
    text: `${hours} ${hours === 1 ? "hour" : "hours"} before`,
    isCustomized,
    enabled: entry?.enabled ?? true,
  }
}

export function AutomationsManagementView() {
  const { activeInstitute } = useInstitute()
  const {
    authorization,
    hasPermissionAccess,
    isSubscriptionRestricted,
    isLoading,
    isError,
    error,
    refetchAuthorization,
  } = useCommunicationAccess(COMMUNICATION_ROUTES.automations)

  const enabledQueries = hasPermissionAccess && !isSubscriptionRestricted
  const settingsQuery = useCommunicationSettings({ enabled: enabledQueries })
  const eventsQuery = useCommunicationEvents({ enabled: enabledQueries })
  const remindersQuery = useCommunicationReminders({ enabled: enabledQueries })
  const entitlementsQuery = useCommunicationEntitlements({
    enabled: enabledQueries,
  })

  const updatePoliciesMutation = useUpdateInstitutePolicies()
  const patchEventsMutation = usePatchCommunicationEvents()
  const putRemindersMutation = usePutCommunicationReminders()

  const [expandedCategories, setExpandedCategories] = useState<
    Partial<Record<CommunicationCategory, boolean>>
  >({})
  const [pendingCategory, setPendingCategory] =
    useState<CommunicationCategory | null>(null)
  const [editorTarget, setEditorTarget] = useState<EditorTarget | null>(null)

  // Editor form state
  const [cfgEnabled, setCfgEnabled] = useState(true)
  const [cfgChannels, setCfgChannels] = useState<CommunicationChannel[]>([
    "in_app",
  ])
  const [cfgRecipients, setCfgRecipients] = useState<AutomationRecipientType[]>(
    ["student"]
  )
  const [offsetsInput, setOffsetsInput] = useState("")
  const [singleHoursInput, setSingleHoursInput] = useState("24")
  const [cfgError, setCfgError] = useState<string | null>(null)

  const settings = settingsQuery.data
  const eventsData = eventsQuery.data
  const remindersData = remindersQuery.data

  const eventsMap = useMemo(() => eventsData?.events ?? {}, [eventsData?.events])
  const remindersMap = useMemo(
    () => (remindersData?.reminders ?? {}) as RemindersPolicyMap,
    [remindersData?.reminders]
  )

  const isSaving =
    updatePoliciesMutation.isPending ||
    patchEventsMutation.isPending ||
    putRemindersMutation.isPending

  const refetchAll = () => {
    void settingsQuery.refetch()
    void eventsQuery.refetch()
    void remindersQuery.refetch()
    void entitlementsQuery.refetch()
  }

  if (authorization.isLoading || (!authorization.isReady && !isError)) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading Automation">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    )
  }

  if (isError) {
    return (
      <Alert variant="destructive">
        <CircleAlertIcon />
        <AlertTitle>Couldn&apos;t verify permissions</AlertTitle>
        <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
          <span>
            {error instanceof Error ? error.message : "Please try again."}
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
              You don&apos;t have permission to manage Automation in{" "}
              {activeInstitute?.name ?? "this institute"}.
            </p>
          </div>
          <Button nativeButton={false} variant="outline" size="sm" render={<Link href="/dashboard" />}>
            Return to Dashboard
          </Button>
        </CardContent>
      </Card>
    )
  }

  const handleToggleCategory = async (category: CommunicationCategory) => {
    if (!settings || isSaving || pendingCategory !== null) {
      return
    }
    const currentEnabled = settings.categories[category] !== false
    const nextEnabled = !currentEnabled
    setPendingCategory(category)
    try {
      await updatePoliciesMutation.mutateAsync({
        expected_version: settings.version,
        categories: { [category]: nextEnabled },
      })
      toast.success(
        `${COMMUNICATION_CATEGORY_META[category].label} notifications turned ${nextEnabled ? "on" : "off"}.`
      )
    } catch (err) {
      toast.error(
        getCommunicationErrorMessage(
          err,
          `Could not update ${COMMUNICATION_CATEGORY_META[category].label}.`
        )
      )
      if (getCommunicationErrorCode(err) === "VERSION_CONFLICT") {
        refetchAll()
      }
    } finally {
      setPendingCategory(null)
    }
  }

  const openEventEditor = (def: EventDefinition) => {
    const existing = eventsMap[def.key]
    const allowed = getAllowedRecipientsForCategory(def.category)
    setEditorTarget({ kind: "event", def })
    setCfgEnabled(existing?.enabled ?? true)
    setCfgChannels(existing?.channels ?? ["in_app"])
    setCfgRecipients(existing?.recipients ?? [allowed[0]!])
    setCfgError(null)
  }

  const openReminderEditor = (def: ReminderDefinition) => {
    const existing = remindersMap[def.key]
    const defaults = DEFAULT_REMINDER_POLICIES[def.key]
    setEditorTarget({ kind: "reminder", def })
    setCfgEnabled(existing?.enabled ?? defaults.enabled)
    setCfgChannels(existing?.channels ?? [...defaults.channels])
    setCfgRecipients(existing?.recipients ?? [...defaults.recipients])
    setCfgError(null)

    if (def.key === "fee_upcoming") {
      const days =
        remindersMap.fee_upcoming?.days_before ??
        DEFAULT_REMINDER_POLICIES.fee_upcoming.days_before
      setOffsetsInput(days.join(", "))
    } else if (def.key === "fee_overdue") {
      const days =
        remindersMap.fee_overdue?.days_after ??
        DEFAULT_REMINDER_POLICIES.fee_overdue.days_after
      setOffsetsInput(days.join(", "))
    } else if (def.key === "assignment_deadline") {
      const hours =
        remindersMap.assignment_deadline?.hours_before ??
        DEFAULT_REMINDER_POLICIES.assignment_deadline.hours_before
      setOffsetsInput(hours.join(", "))
    } else if (def.key === "subscription_expiry") {
      const days =
        remindersMap.subscription_expiry?.days_before ??
        DEFAULT_REMINDER_POLICIES.subscription_expiry.days_before
      setOffsetsInput(days.join(", "))
    } else if (def.key === "exam_schedule") {
      const hours =
        remindersMap.exam_schedule?.hours_before ??
        DEFAULT_REMINDER_POLICIES.exam_schedule.hours_before
      setSingleHoursInput(String(hours))
    }
  }

  const handleSaveEditor = async () => {
    if (!editorTarget || isSaving) {
      return
    }
    const category = editorTarget.def.category
    const basePolicy: AutomationTargetPolicy = {
      enabled: cfgEnabled,
      recipients: cfgRecipients,
      channels: cfgChannels,
    }
    const validationError = validateAutomationTargetPolicy(category, basePolicy)
    if (validationError) {
      setCfgError(validationError)
      return
    }

    setCfgError(null)
    try {
      if (editorTarget.kind === "event") {
        if (!eventsData) return
        await patchEventsMutation.mutateAsync({
          expected_version: eventsData.version,
          events: { [editorTarget.def.key]: basePolicy },
        })
        toast.success(`${editorTarget.def.label} updated.`)
      } else {
        if (!remindersData) return
        const nextMap: RemindersPolicyMap = { ...remindersMap }
        const key: ReminderPolicyKey = editorTarget.def.key

        if (key === "enquiry_follow_up") {
          nextMap.enquiry_follow_up = { ...basePolicy, at_due: true }
        } else if (key === "fee_upcoming") {
          const parsed = parseIntegerOffsetList(offsetsInput, 0, 90)
          if (parsed.error) {
            setCfgError(parsed.error)
            return
          }
          nextMap.fee_upcoming = { ...basePolicy, days_before: parsed.values }
        } else if (key === "fee_overdue") {
          const parsed = parseIntegerOffsetList(offsetsInput, 1, 90)
          if (parsed.error) {
            setCfgError(parsed.error)
            return
          }
          nextMap.fee_overdue = { ...basePolicy, days_after: parsed.values }
        } else if (key === "assignment_deadline") {
          const parsed = parseIntegerOffsetList(offsetsInput, 1, 168)
          if (parsed.error) {
            setCfgError(parsed.error)
            return
          }
          nextMap.assignment_deadline = {
            ...basePolicy,
            hours_before: parsed.values,
          }
        } else if (key === "subscription_expiry") {
          const parsed = parseIntegerOffsetList(offsetsInput, 1, 90)
          if (parsed.error) {
            setCfgError(parsed.error)
            return
          }
          nextMap.subscription_expiry = {
            ...basePolicy,
            days_before: parsed.values,
          }
        } else if (key === "exam_schedule") {
          if (!/^\d+$/.test(singleHoursInput.trim())) {
            setCfgError("Enter a whole number between 1 and 168 hours.")
            return
          }
          const hours = Number(singleHoursInput.trim())
          if (hours < 1 || hours > 168) {
            setCfgError("Hours before exam must be between 1 and 168.")
            return
          }
          nextMap.exam_schedule = { ...basePolicy, hours_before: hours }
        }

        await putRemindersMutation.mutateAsync({
          expected_version: remindersData.version,
          reminders: nextMap,
        })
        toast.success(`${editorTarget.def.label} schedule saved.`)
      }
      setEditorTarget(null)
    } catch (err) {
      setCfgError(getCommunicationErrorMessage(err, "Could not save changes."))
      if (getCommunicationErrorCode(err) === "VERSION_CONFLICT") {
        refetchAll()
      }
    }
  }

  const handleRestoreDefault = async () => {
    if (!editorTarget || isSaving) {
      return
    }
    setCfgError(null)
    try {
      if (editorTarget.kind === "event") {
        if (!eventsData) return
        await patchEventsMutation.mutateAsync({
          expected_version: eventsData.version,
          events: { [editorTarget.def.key]: null },
        })
        toast.success(`${editorTarget.def.label} restored to default.`)
      } else {
        if (!remindersData) return
        const nextMap: RemindersPolicyMap = { ...remindersMap }
        delete nextMap[editorTarget.def.key]
        await putRemindersMutation.mutateAsync({
          expected_version: remindersData.version,
          reminders: nextMap,
        })
        toast.success(`${editorTarget.def.label} restored to default schedule.`)
      }
      setEditorTarget(null)
    } catch (err) {
      setCfgError(
        getCommunicationErrorMessage(err, "Could not restore default setting.")
      )
      if (getCommunicationErrorCode(err) === "VERSION_CONFLICT") {
        refetchAll()
      }
    }
  }

  // Detail editor for either a single event override or a reminder schedule
  if (editorTarget) {
    const allowedRecipients = getAllowedRecipientsForCategory(
      editorTarget.def.category
    )
    const isCustomized =
      editorTarget.kind === "event"
        ? Boolean(eventsMap[editorTarget.def.key])
        : Boolean(remindersMap[editorTarget.def.key])
    const categoryEnabled =
      settings?.categories[editorTarget.def.category] !== false
    const categoryLabel =
      COMMUNICATION_CATEGORY_META[editorTarget.def.category].label

    return (
      <div className="max-w-2xl space-y-5">
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 text-muted-foreground"
          onClick={() => setEditorTarget(null)}
        >
          <ArrowLeftIcon />
          Back to Automation
        </Button>

        <Card>
          <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-lg">
                  {editorTarget.def.label}
                </CardTitle>
                <Badge variant={isCustomized ? "secondary" : "outline"}>
                  {isCustomized ? "Customized" : "Default"}
                </Badge>
              </div>
              <CardDescription>{editorTarget.def.description}</CardDescription>
            </div>
            <div className="flex shrink-0 items-center gap-2 pt-0.5">
              <ToggleSwitch
                checked={cfgEnabled}
                disabled={isSaving}
                label={`Enable ${editorTarget.def.label}`}
                onToggle={() => setCfgEnabled((prev) => !prev)}
              />
              <span className="text-xs font-medium">
                {cfgEnabled ? "On" : "Off"}
              </span>
            </div>
          </CardHeader>

          <CardContent className="space-y-6">
            {!categoryEnabled ? (
              <Alert>
                <InfoIcon />
                <AlertTitle>{categoryLabel} category is turned off</AlertTitle>
                <AlertDescription className="text-xs">
                  This preference is saved, but notifications remain paused
                  until {categoryLabel} is enabled on the Automation screen.
                </AlertDescription>
              </Alert>
            ) : null}

            {editorTarget.kind === "reminder" ? (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold">Reminder timing</h3>
                <div className="rounded-xl border p-4 text-sm">
                  {editorTarget.def.timingKind === "at_due" ? (
                    <p className="text-muted-foreground">
                      Triggered automatically at the scheduled follow-up due
                      time.
                    </p>
                  ) : editorTarget.def.timingKind === "hours_before_single" ? (
                    <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
                      <Input
                        id="reminder-single-hours"
                        type="number"
                        min={1}
                        max={168}
                        className="w-24"
                        value={singleHoursInput}
                        disabled={isSaving}
                        onChange={(e) => setSingleHoursInput(e.target.value)}
                      />
                      <label htmlFor="reminder-single-hours">
                        hours before the examination starts (1–168)
                      </label>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <label
                        htmlFor="reminder-offsets"
                        className="block text-xs font-medium text-muted-foreground"
                      >
                        {editorTarget.def.unitLabel} (comma-separated,{" "}
                        {editorTarget.def.min}–{editorTarget.def.max}, max 10)
                      </label>
                      <Input
                        id="reminder-offsets"
                        value={offsetsInput}
                        disabled={isSaving}
                        placeholder={
                          editorTarget.def.key === "fee_upcoming"
                            ? "3, 0"
                            : editorTarget.def.key === "fee_overdue"
                              ? "3, 6, 9, 12, 15"
                              : editorTarget.def.key === "subscription_expiry"
                                ? "7, 1"
                                : "24"
                        }
                        onChange={(e) => setOffsetsInput(e.target.value)}
                      />
                      {editorTarget.def.key === "fee_upcoming" ? (
                        <p className="text-xs text-muted-foreground">
                          Use 0 to include a reminder on the due date itself.
                        </p>
                      ) : null}
                    </div>
                  )}
                </div>
              </div>
            ) : null}

            <div className="space-y-2.5">
              <h3 className="text-sm font-semibold">Recipients</h3>
              <div className="flex flex-wrap gap-2.5">
                {allowedRecipients.map((rec) => (
                  <label
                    key={rec}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-2 text-sm hover:bg-muted/40"
                  >
                    <Checkbox
                      checked={cfgRecipients.includes(rec)}
                      disabled={isSaving}
                      onCheckedChange={(v) =>
                        setCfgRecipients((curr) =>
                          toggleInList(curr, rec, v === true)
                        )
                      }
                    />
                    <span>{RECIPIENT_LABELS[rec]}</span>
                  </label>
                ))}
              </div>
              {allowedRecipients.includes("guardian") ? (
                <p className="text-xs text-muted-foreground">
                  Guardian delivery requires at least one external channel,
                  guardian targeting enabled, and individual recipient consent.
                </p>
              ) : null}
            </div>

            <div className="space-y-2.5">
              <h3 className="text-sm font-semibold">Channels</h3>
              <div className="divide-y rounded-xl border">
                {COMMUNICATION_CHANNELS.map((ch) => {
                  const meta = CHANNEL_META[ch]
                  const ChIcon = meta.icon
                  const checked = cfgChannels.includes(ch)
                  const chOn = settings?.channels[ch] !== false
                  const ent =
                    ch === "in_app"
                      ? null
                      : entitlementsQuery.data?.channels.find(
                          (item) => item.channel === ch
                        )
                  const ready =
                    ch === "in_app"
                      ? chOn
                      : Boolean(
                          chOn &&
                            ent?.enabled &&
                            (ent.provider_account.available ||
                              ent.provider_account.simulated_available)
                        )

                  return (
                    <label
                      key={ch}
                      className="flex cursor-pointer items-center justify-between gap-3 p-3.5 hover:bg-muted/30"
                    >
                      <span className="flex items-center gap-2.5 text-sm font-medium">
                        <Checkbox
                          checked={checked}
                          disabled={isSaving}
                          onCheckedChange={(v) =>
                            setCfgChannels((curr) =>
                              toggleInList(curr, ch, v === true)
                            )
                          }
                        />
                        <ChIcon className="size-4 text-muted-foreground" />
                        <span>{meta.label}</span>
                      </span>
                      <span
                        className={cn(
                          "text-xs font-medium",
                          ready
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-muted-foreground"
                        )}
                      >
                        {ch === "in_app"
                          ? chOn
                            ? "Built-in"
                            : "Disabled globally"
                          : ready
                            ? ent?.provider_account.available
                              ? "Available"
                              : "Simulated only"
                            : !chOn
                              ? "Off in Channels"
                              : "Not configured"}
                      </span>
                    </label>
                  )
                })}
              </div>
              <p className="text-xs text-muted-foreground">
                Turning a channel on here does not activate external providers
                or bypass consent. Manage readiness in{" "}
                <Link
                  href="/communication/settings/channels"
                  className="underline hover:text-foreground"
                >
                  Channels
                </Link>
                .
              </p>
            </div>

            <div className="rounded-xl border bg-muted/20 p-4 text-xs text-muted-foreground">
              <p className="flex items-center gap-1.5 font-medium text-foreground">
                <CheckCircle2Icon
                  className={cn(
                    "size-3.5",
                    cfgEnabled ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"
                  )}
                />
                {cfgEnabled ? "Enabled when eligible" : "Disabled"}
              </p>
              <p className="mt-1">
                Reminders and notices are suppressed automatically if the record
                is already settled/completed, schedules change, or the recipient
                opts out.
              </p>
            </div>

            {cfgError ? (
              <Alert variant="destructive">
                <AlertDescription className="text-xs">
                  {cfgError}
                </AlertDescription>
              </Alert>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
              {isCustomized ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isSaving}
                  onClick={() => void handleRestoreDefault()}
                >
                  <RotateCcwIcon />
                  Restore default
                </Button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  disabled={isSaving}
                  onClick={() => setEditorTarget(null)}
                >
                  Cancel
                </Button>
                <Button disabled={isSaving} onClick={() => void handleSaveEditor()}>
                  {isSaving ? <Loader2Icon className="animate-spin" /> : null}
                  Save changes
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Automation"
        description="Choose which business activities automatically notify relevant people."
        actions={
          <Button
            variant="outline"
            size="sm"
            disabled={
              settingsQuery.isFetching ||
              eventsQuery.isFetching ||
              remindersQuery.isFetching
            }
            onClick={refetchAll}
          >
            <RefreshCwIcon
              className={cn(
                (settingsQuery.isFetching ||
                  eventsQuery.isFetching ||
                  remindersQuery.isFetching) &&
                  "animate-spin"
              )}
            />
            Refresh
          </Button>
        }
      />

      {!isLoading && isSubscriptionRestricted ? (
        <Alert>
          <InfoIcon />
          <AlertTitle>Subscription required</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              An active subscription or trial is required to customize
              automatic communication rules.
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

      {isSubscriptionRestricted ? null : settingsQuery.isPending ||
        eventsQuery.isPending ||
        remindersQuery.isPending ? (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <Skeleton className="h-[460px] w-full rounded-xl" />
          <Skeleton className="h-[360px] w-full rounded-xl" />
        </div>
      ) : settingsQuery.isError ||
        eventsQuery.isError ||
        remindersQuery.isError ? (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>Couldn&apos;t load automation settings</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getCommunicationErrorMessage(
                settingsQuery.error ?? eventsQuery.error ?? remindersQuery.error
              )}
            </span>
            <Button variant="outline" size="sm" onClick={refetchAll}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px] xl:items-start">
          {/* Left: Business Categories with collapsible advanced event overrides */}
          <Card className="overflow-hidden py-0">
            <div className="divide-y">
              {COMMUNICATION_CATEGORIES.map((category) => {
                const meta = COMMUNICATION_CATEGORY_META[category]
                const Icon = CATEGORY_ICONS[category]
                const enabled = settings?.categories[category] !== false
                const categoryEvents = AUTOMATIC_EVENTS_BY_CATEGORY[category] ?? []
                const customizedCount = categoryEvents.filter((ev) =>
                  Boolean(eventsMap[ev.key])
                ).length
                const isExpanded = Boolean(expandedCategories[category])

                return (
                  <div key={category}>
                    <div className="flex items-start justify-between gap-4 p-4">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                          <Icon className="size-4" />
                        </span>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium">
                              {meta.label}
                            </span>
                            {customizedCount > 0 ? (
                              <Badge variant="secondary" className="text-[11px]">
                                {customizedCount} customized
                              </Badge>
                            ) : null}
                            {!enabled ? (
                              <Badge variant="outline" className="text-[11px]">
                                Disabled
                              </Badge>
                            ) : null}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {meta.description}
                          </p>
                          {categoryEvents.length > 0 ? (
                            <button
                              type="button"
                              aria-expanded={isExpanded}
                              onClick={() =>
                                setExpandedCategories((prev) => ({
                                  ...prev,
                                  [category]: !prev[category],
                                }))
                              }
                              className="inline-flex items-center gap-1 pt-0.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              {isExpanded ? (
                                <ChevronUpIcon className="size-3.5" />
                              ) : (
                                <ChevronDownIcon className="size-3.5" />
                              )}
                              <span>
                                {isExpanded
                                  ? "Hide events"
                                  : `Customize events (${categoryEvents.length})`}
                              </span>
                            </button>
                          ) : null}
                        </div>
                      </div>

                      <div className="shrink-0 pt-1">
                        <ToggleSwitch
                          checked={enabled}
                          disabled={isSaving || pendingCategory === category}
                          label={`${enabled ? "Disable" : "Enable"} ${meta.label} notifications`}
                          onToggle={() => void handleToggleCategory(category)}
                        />
                      </div>
                    </div>

                    {isExpanded && categoryEvents.length > 0 ? (
                      <div className="divide-y border-t bg-muted/20 pl-14 pr-4">
                        {categoryEvents.map((ev) => {
                          const override = eventsMap[ev.key]
                          const evEnabled = override?.enabled ?? true
                          return (
                            <button
                              key={ev.key}
                              type="button"
                              onClick={() => openEventEditor(ev)}
                              className="flex w-full items-center justify-between gap-3 py-3 text-left transition-colors hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-xs font-medium text-foreground">
                                    {ev.label}
                                  </span>
                                  <Badge
                                    variant={override ? "secondary" : "outline"}
                                    className="text-[10px]"
                                  >
                                    {override ? "Customized" : "Default"}
                                  </Badge>
                                  {!enabled ? (
                                    <span className="text-[10px] text-muted-foreground">
                                      Paused by category
                                    </span>
                                  ) : !evEnabled ? (
                                    <span className="text-[10px] text-muted-foreground">
                                      Off
                                    </span>
                                  ) : null}
                                </div>
                                <p className="truncate text-[11px] text-muted-foreground">
                                  {ev.description}
                                </p>
                              </div>
                              <ChevronRightIcon className="size-3.5 shrink-0 text-muted-foreground" />
                            </button>
                          )
                        })}
                      </div>
                    ) : null}
                  </div>
                )
              })}
            </div>
          </Card>

          {/* Right: Reminder Schedules summary card */}
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <CalendarClockIcon className="size-4 text-muted-foreground" />
                  Reminder Schedules
                </CardTitle>
              </CardHeader>
              <CardContent className="divide-y pt-0">
                {REMINDER_DEFINITIONS.map((def) => {
                  const summary = getEffectiveReminderScheduleLabel(
                    def,
                    remindersMap
                  )
                  return (
                    <button
                      key={def.key}
                      type="button"
                      onClick={() => openReminderEditor(def)}
                      className="flex w-full items-start justify-between gap-3 py-3 text-left transition-colors first:pt-0 last:pb-0 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-medium text-foreground">
                            {def.label}
                          </span>
                          {summary.isCustomized ? (
                            <Badge variant="secondary" className="text-[10px]">
                              Customized
                            </Badge>
                          ) : null}
                          {!summary.enabled ? (
                            <Badge variant="outline" className="text-[10px]">
                              Off
                            </Badge>
                          ) : null}
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          {summary.text}
                        </p>
                      </div>
                      <ChevronRightIcon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" />
                    </button>
                  )
                })}
              </CardContent>
            </Card>

            <Alert>
              <InfoIcon />
              <AlertDescription className="text-xs">
                These are built-in defaults (in-app notifications need no setup).
                Reminders are automatically suppressed when installments are
                paid, follow-ups are completed, or schedules change. External
                channels still require provider setup and recipient consent.
              </AlertDescription>
            </Alert>
          </div>
        </div>
      )}
    </div>
  )
}
