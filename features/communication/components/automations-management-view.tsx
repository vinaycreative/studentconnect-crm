"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import {
  ArrowLeftIcon,
  BellIcon,
  BookOpenIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  CircleAlertIcon,
  GraduationCapIcon,
  InfoIcon,
  Loader2Icon,
  MailIcon,
  MessageSquareIcon,
  RefreshCwIcon,
  SearchIcon,
  ShieldAlertIcon,
  SmartphoneIcon,
  WalletIcon,
  ZapIcon,
} from "lucide-react"
import { toast } from "sonner"

import { PageHeader } from "@/components/shared/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { useInstitute } from "@/features/institutes"

import type {
  AutomationRecipientType,
  AutomationTargetPolicy,
  ConfigurableEventType,
  RemindersPolicyMap,
} from "../automations.types"
import {
  CONFIGURABLE_EVENTS_CATALOG,
  getAllowedRecipientsForCategory,
  validateAutomationTargetPolicy,
  type EventDefinition,
} from "../automations.utils"
import type {
  CommunicationCategory,
  CommunicationChannel,
} from "../communication.types"
import { COMMUNICATION_CHANNELS, COMMUNICATION_ROUTES } from "../constants"
import { getCommunicationErrorMessage } from "../errors"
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

type SectionId = "fees" | "student_lifecycle" | "academic" | "more"

type SimpleAutomationItem =
  | {
      id: "fee_reminders"
      kind: "fee_bundle"
      section: "fees"
      title: string
      subtitle: string
      category: "fees"
    }
  | {
      id: "reminder_enquiry_follow_up"
      kind: "single_reminder"
      reminderKey: "enquiry_follow_up"
      section: "student_lifecycle"
      title: string
      subtitle: string
      category: "enquiry"
    }
  | {
      id: "reminder_exam_schedule"
      kind: "single_reminder"
      reminderKey: "exam_schedule"
      section: "academic"
      title: string
      subtitle: string
      category: "exam"
    }
  | {
      id: "reminder_assignment_deadline"
      kind: "single_reminder"
      reminderKey: "assignment_deadline"
      section: "more"
      title: string
      subtitle: string
      category: "academic"
    }
  | {
      id: string
      kind: "event"
      section: SectionId
      title: string
      subtitle: string
      category: CommunicationCategory
      def: EventDefinition
    }

const SECTION_META: Record<
  Exclude<SectionId, "more">,
  { label: string; icon: typeof WalletIcon }
> = {
  fees: { label: "Fees & payments", icon: WalletIcon },
  student_lifecycle: { label: "Student lifecycle", icon: GraduationCapIcon },
  academic: { label: "Academic operations", icon: BookOpenIcon },
}

const CHANNEL_META: Record<
  CommunicationChannel,
  { label: string; icon: typeof MailIcon }
> = {
  whatsapp: { label: "WhatsApp", icon: MessageSquareIcon },
  email: { label: "Email", icon: MailIcon },
  sms: { label: "SMS", icon: SmartphoneIcon },
  in_app: { label: "In-app", icon: BellIcon },
}

const RECIPIENT_LABELS: Record<AutomationRecipientType, string> = {
  student: "Student",
  guardian: "Guardian",
  member: "Staff",
}

// Primary everyday events shown by default (keeps the screen calm & simple!)
const PRIMARY_EVENT_CONFIG: Partial<
  Record<
    ConfigurableEventType,
    { section: Exclude<SectionId, "more">; title: string; subtitle: string }
  >
> = {
  "fees.payment_confirmed": {
    section: "fees",
    title: "Payment confirmation",
    subtitle: "When payment is recorded",
  },
  "fees.receipt_available": {
    section: "fees",
    title: "Receipt ready",
    subtitle: "When a fee receipt is created",
  },
  "student.admission_confirmed": {
    section: "student_lifecycle",
    title: "Admission confirmation",
    subtitle: "When admission is completed",
  },
  "enquiry.created": {
    section: "student_lifecycle",
    title: "New enquiry alert",
    subtitle: "When a new enquiry comes in",
  },
  "attendance.absence_finalized": {
    section: "academic",
    title: "Student absence notification",
    subtitle: "When student is marked absent",
  },
  "exam.results_published": {
    section: "academic",
    title: "Result publication",
    subtitle: "When results are published",
  },
}

function buildItems(): SimpleAutomationItem[] {
  const core: SimpleAutomationItem[] = [
    {
      id: "fee_reminders",
      kind: "fee_bundle",
      section: "fees",
      title: "Fee payment reminders",
      subtitle: "Before, on, or after installment due date",
      category: "fees",
    },
    {
      id: "reminder_enquiry_follow_up",
      kind: "single_reminder",
      reminderKey: "enquiry_follow_up",
      section: "student_lifecycle",
      title: "Enquiry follow-up",
      subtitle: "When a follow-up is due",
      category: "enquiry",
    },
    {
      id: "reminder_exam_schedule",
      kind: "single_reminder",
      reminderKey: "exam_schedule",
      section: "academic",
      title: "Exam reminder",
      subtitle: "Before examination date",
      category: "exam",
    },
    {
      id: "reminder_assignment_deadline",
      kind: "single_reminder",
      reminderKey: "assignment_deadline",
      section: "more",
      title: "Assignment deadline reminder",
      subtitle: "Before an assignment is due",
      category: "academic",
    },
  ]

  for (const def of CONFIGURABLE_EVENTS_CATALOG) {
    // Internal trigger paired with fee reminders bundle
    if (
      def.key === "fees.installment_reminder_due" ||
      def.key === "enquiry.follow_up_due" ||
      def.key === "exam.approaching"
    ) {
      continue
    }
    const primary = PRIMARY_EVENT_CONFIG[def.key]
    core.push({
      id: `event:${def.key}`,
      kind: "event",
      section: primary ? primary.section : "more",
      title: primary ? primary.title : def.label,
      subtitle: primary ? primary.subtitle : def.description,
      category: def.category,
      def,
    })
  }
  return core
}

const ALL_ITEMS = buildItems()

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
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 ${
        checked ? "bg-emerald-500" : "bg-muted-foreground/30"
      }`}
    >
      <span
        className={`inline-block size-4 transform rounded-full bg-background shadow-sm transition-transform ${
          checked ? "translate-x-4.5" : "translate-x-0.5"
        }`}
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
  const eventsQuery = useCommunicationEvents({ enabled: enabledQueries })
  const remindersQuery = useCommunicationReminders({ enabled: enabledQueries })
  const settingsQuery = useCommunicationSettings({ enabled: enabledQueries })
  const entitlementsQuery = useCommunicationEntitlements({
    enabled: enabledQueries,
  })
  const patchEventsMutation = usePatchCommunicationEvents()
  const putRemindersMutation = usePutCommunicationReminders()

  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<
    "all" | "on" | "off" | "unset"
  >("all")
  const [showMore, setShowMore] = useState(false)
  const [selected, setSelected] = useState<SimpleAutomationItem | null>(null)

  // Shared friendly editor state
  const [cfgEnabled, setCfgEnabled] = useState(true)
  const [cfgChannels, setCfgChannels] = useState<CommunicationChannel[]>([
    "in_app",
  ])
  const [cfgRecipients, setCfgRecipients] = useState<AutomationRecipientType[]>(
    ["student"]
  )
  // Fee reminder simple checkboxes + single numbers (matches reference!)
  const [feeBeforeOn, setFeeBeforeOn] = useState(true)
  const [feeBeforeDays, setFeeBeforeDays] = useState("3")
  const [feeOnDueOn, setFeeOnDueOn] = useState(true)
  const [feeAfterOn, setFeeAfterOn] = useState(true)
  const [feeAfterDays, setFeeAfterDays] = useState("2")
  // Single offset for exam/assignment reminders
  const [singleHours, setSingleHours] = useState("24")
  const [cfgError, setCfgError] = useState<string | null>(null)

  const eventsData = eventsQuery.data
  const remindersData = remindersQuery.data
  const eventsMap = useMemo(() => eventsData?.events ?? {}, [eventsData?.events])
  const remindersMap = useMemo(
    () => (remindersData?.reminders ?? {}) as RemindersPolicyMap,
    [remindersData?.reminders]
  )

  const getItemSummary = (item: SimpleAutomationItem) => {
    if (item.kind === "fee_bundle") {
      const up = remindersMap.fee_upcoming
      const over = remindersMap.fee_overdue
      const any = up ?? over
      if (!any) {
        return { state: "unset" as const, enabled: false, channelText: "Not set up" }
      }
      const enabled = Boolean(up?.enabled || over?.enabled)
      const chs = Array.from(
        new Set([...(up?.channels ?? []), ...(over?.channels ?? [])])
      )
      return {
        state: enabled ? ("on" as const) : ("off" as const),
        enabled,
        channelText: chs.map((c) => CHANNEL_META[c].label).join(" · "),
      }
    }
    if (item.kind === "single_reminder") {
      const entry = remindersMap[item.reminderKey]
      if (!entry) {
        return { state: "unset" as const, enabled: false, channelText: "Not set up" }
      }
      return {
        state: entry.enabled ? ("on" as const) : ("off" as const),
        enabled: entry.enabled,
        channelText: entry.channels.map((c) => CHANNEL_META[c].label).join(" · "),
      }
    }
    const entry = eventsMap[item.def.key]
    if (!entry) {
      return { state: "unset" as const, enabled: false, channelText: "Not set up" }
    }
    return {
      state: entry.enabled ? ("on" as const) : ("off" as const),
      enabled: entry.enabled,
      channelText: entry.channels.map((c) => CHANNEL_META[c].label).join(" · "),
    }
  }

  if (authorization.isLoading || (!authorization.isReady && !isError)) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading Automations">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    )
  }

  if (isError) {
    return (
      <Alert variant="destructive">
        <CircleAlertIcon />
        <AlertTitle>Couldn&apos;t load page</AlertTitle>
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
              You don&apos;t have permission to manage Automations in{" "}
              {activeInstitute?.name ?? "this institute"}.
            </p>
          </div>
          <Button variant="outline" size="sm" render={<Link href="/dashboard" />}>
            Return to Dashboard
          </Button>
        </CardContent>
      </Card>
    )
  }

  const openEditor = (item: SimpleAutomationItem) => {
    setSelected(item)
    setCfgError(null)
    const allowed = getAllowedRecipientsForCategory(item.category)

    if (item.kind === "fee_bundle") {
      const up = remindersMap.fee_upcoming
      const over = remindersMap.fee_overdue
      const base = up ?? over
      setCfgEnabled(Boolean(up?.enabled || over?.enabled || !base))
      setCfgChannels(base?.channels ?? ["in_app"])
      setCfgRecipients(base?.recipients ?? ["student", "guardian"])
      const beforeNums = (up?.days_before ?? []).filter((d) => d > 0)
      setFeeBeforeOn(up ? beforeNums.length > 0 : true)
      setFeeBeforeDays(String(beforeNums[0] ?? 3))
      setFeeOnDueOn(up ? up.days_before.includes(0) : true)
      setFeeAfterOn(over ? over.days_after.length > 0 : true)
      setFeeAfterDays(String(over?.days_after[0] ?? 2))
      return
    }

    if (item.kind === "single_reminder") {
      const entry = remindersMap[item.reminderKey]
      setCfgEnabled(entry?.enabled ?? true)
      setCfgChannels(entry?.channels ?? ["in_app"])
      setCfgRecipients(entry?.recipients ?? [allowed[0]!])
      if (item.reminderKey === "exam_schedule") {
        setSingleHours(String(remindersMap.exam_schedule?.hours_before ?? 24))
      } else if (item.reminderKey === "assignment_deadline") {
        setSingleHours(
          String(remindersMap.assignment_deadline?.hours_before[0] ?? 24)
        )
      }
      return
    }

    const entry = eventsMap[item.def.key]
    setCfgEnabled(entry?.enabled ?? true)
    setCfgChannels(entry?.channels ?? ["in_app"])
    setCfgRecipients(entry?.recipients ?? [allowed[0]!])
  }

  const handleQuickToggle = async (item: SimpleAutomationItem) => {
    const info = getItemSummary(item)
    if (info.state === "unset") {
      openEditor(item)
      return
    }
    const nextEnabled = !info.enabled
    try {
      if (item.kind === "fee_bundle" && remindersData) {
        const next: RemindersPolicyMap = { ...remindersMap }
        if (next.fee_upcoming) {
          next.fee_upcoming = { ...next.fee_upcoming, enabled: nextEnabled }
        }
        if (next.fee_overdue) {
          next.fee_overdue = { ...next.fee_overdue, enabled: nextEnabled }
        }
        await putRemindersMutation.mutateAsync({
          expected_version: remindersData.version,
          reminders: next,
        })
      } else if (item.kind === "single_reminder" && remindersData) {
        const next: RemindersPolicyMap = { ...remindersMap }
        const curr = next[item.reminderKey]
        if (!curr) return
        ;(next as Record<string, unknown>)[item.reminderKey] = {
          ...curr,
          enabled: nextEnabled,
        }
        await putRemindersMutation.mutateAsync({
          expected_version: remindersData.version,
          reminders: next,
        })
      } else if (item.kind === "event" && eventsData) {
        const curr = eventsMap[item.def.key]
        if (!curr) return
        await patchEventsMutation.mutateAsync({
          expected_version: eventsData.version,
          events: { [item.def.key]: { ...curr, enabled: nextEnabled } },
        })
      }
      toast.success(`${item.title} turned ${nextEnabled ? "on" : "off"}.`)
    } catch (err) {
      toast.error(getCommunicationErrorMessage(err, "Could not update."))
    }
  }

  const handleSave = async () => {
    if (!selected) return
    const base: AutomationTargetPolicy = {
      enabled: cfgEnabled,
      channels: cfgChannels,
      recipients: cfgRecipients,
    }
    const policyErr = validateAutomationTargetPolicy(selected.category, base)
    if (policyErr) {
      setCfgError(policyErr)
      return
    }

    setCfgError(null)
    try {
      if (selected.kind === "fee_bundle") {
        if (!remindersData) return
        const daysBefore: number[] = []
        if (feeBeforeOn) {
          const n = Number(feeBeforeDays)
          if (!Number.isInteger(n) || n < 1 || n > 90) {
            setCfgError("Enter 1 to 90 days before the due date.")
            return
          }
          daysBefore.push(n)
        }
        if (feeOnDueOn) {
          daysBefore.push(0)
        }
        let daysAfter: number[] | null = null
        if (feeAfterOn) {
          const n = Number(feeAfterDays)
          if (!Number.isInteger(n) || n < 1 || n > 90) {
            setCfgError("Enter 1 to 90 days after the due date.")
            return
          }
          daysAfter = [n]
        }
        if (daysBefore.length === 0 && !daysAfter) {
          setCfgError("Choose at least one reminder timing option.")
          return
        }
        const next: RemindersPolicyMap = { ...remindersMap }
        if (daysBefore.length > 0) {
          next.fee_upcoming = { ...base, days_before: daysBefore }
        } else {
          delete next.fee_upcoming
        }
        if (daysAfter) {
          next.fee_overdue = { ...base, days_after: daysAfter }
        } else {
          delete next.fee_overdue
        }
        await putRemindersMutation.mutateAsync({
          expected_version: remindersData.version,
          reminders: next,
        })
      } else if (selected.kind === "single_reminder") {
        if (!remindersData) return
        const next: RemindersPolicyMap = { ...remindersMap }
        if (selected.reminderKey === "enquiry_follow_up") {
          next.enquiry_follow_up = { ...base, at_due: true }
        } else {
          const hours = Number(singleHours)
          if (!Number.isInteger(hours) || hours < 1 || hours > 168) {
            setCfgError("Enter between 1 and 168 hours.")
            return
          }
          if (selected.reminderKey === "exam_schedule") {
            next.exam_schedule = { ...base, hours_before: hours }
          } else {
            next.assignment_deadline = { ...base, hours_before: [hours] }
          }
        }
        await putRemindersMutation.mutateAsync({
          expected_version: remindersData.version,
          reminders: next,
        })
      } else {
        if (!eventsData) return
        await patchEventsMutation.mutateAsync({
          expected_version: eventsData.version,
          events: { [selected.def.key]: base },
        })
      }
      toast.success("Saved.")
      setSelected(null)
    } catch (err) {
      setCfgError(getCommunicationErrorMessage(err, "Could not save."))
    }
  }

  const isSaving =
    patchEventsMutation.isPending || putRemindersMutation.isPending

  // Clean, simple configuration screen (matches reference screenshots 2 & 3!)
  if (selected) {
    const allowedRecipients = getAllowedRecipientsForCategory(selected.category)
    const isFeeBundle = selected.kind === "fee_bundle"
    const isSingleReminder = selected.kind === "single_reminder"
    const Icon =
      selected.section === "more"
        ? BellIcon
        : SECTION_META[selected.section].icon

    const summaryLines: string[] = []
    if (isFeeBundle) {
      if (feeBeforeOn && feeBeforeDays) {
        summaryLines.push(`${feeBeforeDays} days before the due date`)
      }
      if (feeOnDueOn) summaryLines.push("On the due date")
      if (feeAfterOn && feeAfterDays) {
        summaryLines.push(`${feeAfterDays} days after the due date`)
      }
    } else if (isSingleReminder) {
      summaryLines.push(
        selected.reminderKey === "enquiry_follow_up"
          ? "At the scheduled follow-up time"
          : `${singleHours} hours before`
      )
    }

    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <Button
          variant="ghost"
          size="sm"
          className="-ml-2 text-muted-foreground"
          onClick={() => setSelected(null)}
        >
          <ArrowLeftIcon />
          Back to Automations
        </Button>

        <Card>
          <CardHeader className="flex-row items-center justify-between gap-4 space-y-0">
            <div className="flex items-center gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border bg-muted/40">
                <Icon className="size-5" />
              </div>
              <div>
                <CardTitle className="text-lg">{selected.title}</CardTitle>
                <CardDescription>{selected.subtitle}</CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <ToggleSwitch
                checked={cfgEnabled}
                label={`Turn ${selected.title} on or off`}
                onToggle={() => setCfgEnabled((prev) => !prev)}
              />
              <span className="text-xs font-medium">
                {cfgEnabled ? "Enabled" : "Off"}
              </span>
            </div>
          </CardHeader>

          <CardContent className="space-y-6">
            {/* Step 1: When should it send? */}
            {isFeeBundle ? (
              <div className="space-y-3">
                <div>
                  <h3 className="text-sm font-semibold">Reminder timing</h3>
                  <p className="text-xs text-muted-foreground">
                    Choose when to remind about unpaid installments.
                  </p>
                </div>
                <div className="divide-y rounded-xl border">
                  <div className="space-y-2.5 p-4">
                    <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
                      <Checkbox
                        checked={feeBeforeOn}
                        onCheckedChange={(v) => setFeeBeforeOn(v === true)}
                      />
                      <span>Before due date</span>
                    </label>
                    {feeBeforeOn ? (
                      <div className="flex items-center gap-2 pl-6 text-sm text-muted-foreground">
                        <Input
                          type="number"
                          min={1}
                          max={90}
                          className="w-20"
                          value={feeBeforeDays}
                          onChange={(e) => setFeeBeforeDays(e.target.value)}
                        />
                        <span>days before the installment due date</span>
                      </div>
                    ) : null}
                  </div>

                  <div className="p-4">
                    <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
                      <Checkbox
                        checked={feeOnDueOn}
                        onCheckedChange={(v) => setFeeOnDueOn(v === true)}
                      />
                      <span>On due date</span>
                    </label>
                  </div>

                  <div className="space-y-2.5 p-4">
                    <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
                      <Checkbox
                        checked={feeAfterOn}
                        onCheckedChange={(v) => setFeeAfterOn(v === true)}
                      />
                      <span>After due date</span>
                    </label>
                    {feeAfterOn ? (
                      <div className="flex items-center gap-2 pl-6 text-sm text-muted-foreground">
                        <Input
                          type="number"
                          min={1}
                          max={90}
                          className="w-20"
                          value={feeAfterDays}
                          onChange={(e) => setFeeAfterDays(e.target.value)}
                        />
                        <span>days after the installment due date</span>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : isSingleReminder ? (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold">Reminder timing</h3>
                <div className="rounded-xl border p-4 text-sm">
                  {selected.reminderKey === "enquiry_follow_up" ? (
                    <p className="text-muted-foreground">
                      Sends automatically at the scheduled follow-up time.
                    </p>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 text-muted-foreground">
                      <Input
                        type="number"
                        min={1}
                        max={168}
                        className="w-24"
                        value={singleHours}
                        onChange={(e) => setSingleHours(e.target.value)}
                      />
                      <span>
                        hours before the{" "}
                        {selected.reminderKey === "exam_schedule"
                          ? "exam starts"
                          : "assignment deadline"}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold">Trigger</h3>
                <div className="flex items-center gap-3 rounded-xl border bg-muted/20 p-3.5 text-sm">
                  <ZapIcon className="size-4 shrink-0 text-amber-500" />
                  <div>
                    <p className="font-medium">{selected.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {selected.subtitle}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Step 2: Who gets it? */}
            <div className="space-y-2.5">
              <h3 className="text-sm font-semibold">Recipients</h3>
              <div className="flex flex-wrap gap-2.5">
                {allowedRecipients.map((rec) => {
                  const checked = cfgRecipients.includes(rec)
                  return (
                    <label
                      key={rec}
                      className="flex cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-2 text-sm hover:bg-muted/40"
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(v) =>
                          setCfgRecipients((curr) =>
                            toggleInList(curr, rec, v === true)
                          )
                        }
                      />
                      <span>{RECIPIENT_LABELS[rec]}</span>
                    </label>
                  )
                })}
              </div>
            </div>

            {/* Step 3: How to send it? */}
            <div className="space-y-2.5">
              <h3 className="text-sm font-semibold">Communication channels</h3>
              <div className="divide-y rounded-xl border">
                {COMMUNICATION_CHANNELS.map((ch) => {
                  const meta = CHANNEL_META[ch]
                  const ChIcon = meta.icon
                  const checked = cfgChannels.includes(ch)
                  const chOn = settingsQuery.data?.channels[ch] !== false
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
                          onCheckedChange={(v) =>
                            setCfgChannels((curr) =>
                              toggleInList(curr, ch, v === true)
                            )
                          }
                        />
                        <ChIcon className="size-4 text-muted-foreground" />
                        <span>{meta.label}</span>
                      </span>
                      {ready ? (
                        <span className="text-xs font-medium text-emerald-600">
                          Available
                        </span>
                      ) : (
                        <Link
                          href="/communication/settings/channels"
                          onClick={(e) => e.stopPropagation()}
                          className="text-xs text-amber-600 hover:underline"
                        >
                          Needs setup
                        </Link>
                      )}
                    </label>
                  )
                })}
              </div>
              <p className="text-xs text-muted-foreground">
                Uses your default message templates and sender settings from{" "}
                <Link
                  href="/communication/settings/templates"
                  className="underline hover:text-foreground"
                >
                  Templates
                </Link>{" "}
                and{" "}
                <Link
                  href="/communication/settings/channels/senders"
                  className="underline hover:text-foreground"
                >
                  Senders
                </Link>
                .
              </p>
            </div>

            {/* Step 4: Plain-English summary */}
            <div className="space-y-2 rounded-xl border bg-muted/20 p-4 text-xs">
              <p className="text-sm font-semibold">Configuration summary</p>
              <p className="flex items-center gap-1.5 font-medium">
                <CheckCircle2Icon
                  className={`size-3.5 ${cfgEnabled ? "text-emerald-600" : "text-muted-foreground"}`}
                />
                {cfgEnabled ? "Automation enabled" : "Automation off"}
              </p>
              {summaryLines.length > 0 ? (
                <ul className="list-disc space-y-0.5 pl-5 text-muted-foreground">
                  {summaryLines.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              ) : null}
              <p className="flex items-start gap-1.5 pt-1 text-muted-foreground">
                <InfoIcon className="mt-0.5 size-3.5 shrink-0" />
                <span>
                  Messages only go out when the student is eligible and hasn&apos;t
                  opted out.
                </span>
              </p>
            </div>

            {cfgError ? (
              <Alert variant="destructive">
                <AlertDescription className="text-xs">
                  {cfgError}
                </AlertDescription>
              </Alert>
            ) : null}

            <div className="flex justify-end gap-2 border-t pt-4">
              <Button
                variant="outline"
                disabled={isSaving}
                onClick={() => setSelected(null)}
              >
                Cancel
              </Button>
              <Button disabled={isSaving} onClick={() => void handleSave()}>
                {isSaving ? <Loader2Icon className="animate-spin" /> : null}
                Save configuration
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Filter items cleanly
  const needle = search.trim().toLowerCase()
  const visibleItems = ALL_ITEMS.filter((item) => {
    const summary = getItemSummary(item)
    if (statusFilter !== "all" && summary.state !== statusFilter) return false
    if (needle.length > 0) {
      return `${item.title} ${item.subtitle}`.toLowerCase().includes(needle)
    }
    return true
  })

  const moreItems = visibleItems.filter((i) => i.section === "more")
  const primarySections: Array<Exclude<SectionId, "more">> = [
    "fees",
    "student_lifecycle",
    "academic",
  ]

  const renderRow = (item: SimpleAutomationItem) => {
    const summary = getItemSummary(item)
    return (
      <div
        key={item.id}
        role="button"
        tabIndex={0}
        onClick={() => openEditor(item)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault()
            openEditor(item)
          }
        }}
        className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div className="min-w-0 space-y-0.5">
          <p className="text-sm font-medium">{item.title}</p>
          <p className="truncate text-xs text-muted-foreground">
            {item.subtitle}
          </p>
          <p className="text-xs text-muted-foreground">{summary.channelText}</p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <ToggleSwitch
            checked={summary.enabled}
            disabled={isSaving}
            label={`Turn ${item.title} on or off`}
            onToggle={() => void handleQuickToggle(item)}
          />
          <ChevronRightIcon className="size-4 text-muted-foreground" />
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Automations"
        description="Configure automatic communication for institute activities."
        actions={
          <Button
            variant="outline"
            size="sm"
            disabled={eventsQuery.isFetching || remindersQuery.isFetching}
            onClick={() => {
              void eventsQuery.refetch()
              void remindersQuery.refetch()
            }}
          >
            <RefreshCwIcon />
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
              An active subscription or trial is required to turn on automatic
              messages.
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

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search automations…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <Select
          value={statusFilter}
          onValueChange={(value) =>
            setStatusFilter(
              (value ?? "all") as "all" | "on" | "off" | "unset"
            )
          }
        >
          <SelectTrigger className="w-36">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="on">On</SelectItem>
            <SelectItem value="off">Off</SelectItem>
            <SelectItem value="unset">Not set up</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isSubscriptionRestricted ? null : eventsQuery.isPending ||
        remindersQuery.isPending ? (
        <div className="space-y-3">
          <Skeleton className="h-36 w-full rounded-xl" />
          <Skeleton className="h-36 w-full rounded-xl" />
        </div>
      ) : eventsQuery.isError || remindersQuery.isError ? (
        <Alert variant="destructive">
          <CircleAlertIcon />
          <AlertTitle>Couldn&apos;t load automations</AlertTitle>
          <AlertDescription>
            {getCommunicationErrorMessage(
              eventsQuery.error ?? remindersQuery.error
            )}
          </AlertDescription>
        </Alert>
      ) : (
        <div className="space-y-6">
          {primarySections.map((sectionId) => {
            const rows = visibleItems.filter((i) => i.section === sectionId)
            if (rows.length === 0) return null
            const meta = SECTION_META[sectionId]
            const Icon = meta.icon
            return (
              <section key={sectionId} className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Icon className="size-4 text-muted-foreground" />
                  <h2>{meta.label}</h2>
                </div>
                <div className="divide-y rounded-xl border bg-card">
                  {rows.map(renderRow)}
                </div>
              </section>
            )
          })}

          {moreItems.length > 0 ? (
            <section className="space-y-2">
              <button
                type="button"
                onClick={() => setShowMore((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
              >
                {showMore || needle.length > 0 ? (
                  <ChevronUpIcon className="size-4" />
                ) : (
                  <ChevronDownIcon className="size-4" />
                )}
                <span>
                  {showMore || needle.length > 0
                    ? "Hide additional alerts"
                    : `Show more automations (${moreItems.length})`}
                </span>
              </button>
              {showMore || needle.length > 0 ? (
                <div className="divide-y rounded-xl border bg-card">
                  {moreItems.map(renderRow)}
                </div>
              ) : null}
            </section>
          ) : null}

          {visibleItems.length === 0 ? (
            <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
              No automations found.
            </div>
          ) : null}
        </div>
      )}
    </div>
  )
}
