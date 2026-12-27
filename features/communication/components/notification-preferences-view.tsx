"use client"

import { useState } from "react"
import Link from "next/link"
import { format, isValid, parseISO } from "date-fns"
import {
  ArrowLeftIcon,
  CircleAlertIcon,
  InfoIcon,
  Loader2Icon,
  RefreshCwIcon,
  RotateCcwIcon,
  SaveIcon,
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
import { Skeleton } from "@/components/ui/skeleton"
import { useInstitute } from "@/features/institutes"

import type {
  CommunicationCategory,
  CommunicationChannel,
} from "../communication.types"
import {
  COMMUNICATION_CATEGORIES,
  COMMUNICATION_CHANNELS,
} from "../constants"
import { getCommunicationErrorMessage } from "../errors"
import {
  useMemberNotificationPreferences,
  useUpdateMemberNotificationPreferences,
} from "../hooks/use-notification-preferences"
import type {
  MemberNotificationPreferences,
  UpdateMemberNotificationPreferencesPayload,
} from "../preferences.types"

const CHANNEL_META: Record<
  CommunicationChannel,
  { label: string; description: string }
> = {
  in_app: {
    label: "In-app",
    description: "Notifications shown inside the CRM bell and notification center.",
  },
  email: {
    label: "Email",
    description:
      "Email notifications when enabled by your institute and verified for delivery.",
  },
  sms: {
    label: "SMS",
    description:
      "SMS notifications when enabled by your institute and verified for delivery.",
  },
  whatsapp: {
    label: "WhatsApp",
    description:
      "WhatsApp notifications when enabled by your institute and approved for delivery.",
  },
}

const CATEGORY_META: Record<
  CommunicationCategory,
  { label: string; description: string }
> = {
  announcement: {
    label: "Announcements",
    description: "Institute-wide and targeted announcements.",
  },
  enquiry: {
    label: "Enquiries",
    description: "New enquiries and follow-up activity.",
  },
  student: {
    label: "Students",
    description: "Admissions, enrollments, and batch updates.",
  },
  fees: {
    label: "Fees & finance",
    description: "Payments, receipts, adjustments, and fee reminders.",
  },
  attendance: {
    label: "Attendance",
    description: "Attendance alerts and updates.",
  },
  academic: {
    label: "Academics",
    description: "Materials, assignments, lectures, and holidays.",
  },
  exam: {
    label: "Examinations",
    description: "Exam schedules, results, and related updates.",
  },
  website: {
    label: "Website",
    description: "Institute website publication notices.",
  },
  communication: {
    label: "Communication",
    description: "Operational communication and credit purchase notices.",
  },
}

function buildDiffPayload(
  initial: MemberNotificationPreferences,
  draftChannels: MemberNotificationPreferences["channels"],
  draftCategories: MemberNotificationPreferences["categories"]
): UpdateMemberNotificationPreferencesPayload | null {
  const channels: Partial<MemberNotificationPreferences["channels"]> = {}
  const categories: Partial<MemberNotificationPreferences["categories"]> = {}

  for (const key of COMMUNICATION_CHANNELS) {
    const initialEnabled = initial.channels[key] !== false
    const draftEnabled = draftChannels[key] !== false
    if (draftEnabled !== initialEnabled) {
      channels[key] = draftEnabled
    }
  }
  for (const key of COMMUNICATION_CATEGORIES) {
    const initialEnabled = initial.categories[key] !== false
    const draftEnabled = draftCategories[key] !== false
    if (draftEnabled !== initialEnabled) {
      categories[key] = draftEnabled
    }
  }

  if (
    Object.keys(channels).length === 0 &&
    Object.keys(categories).length === 0
  ) {
    return null
  }

  return {
    ...(Object.keys(channels).length > 0 ? { channels } : {}),
    ...(Object.keys(categories).length > 0 ? { categories } : {}),
  }
}

function formatUpdatedAt(value: string | null): string | null {
  if (!value) {
    return null
  }
  const parsed = parseISO(value)
  return isValid(parsed) ? format(parsed, "PPp") : null
}

function PreferencesEditor({
  initial,
  instituteName,
}: {
  initial: MemberNotificationPreferences
  instituteName?: string
}) {
  const [draftChannels, setDraftChannels] = useState(initial.channels)
  const [draftCategories, setDraftCategories] = useState(initial.categories)
  const updateMutation = useUpdateMemberNotificationPreferences()

  const diffPayload = buildDiffPayload(initial, draftChannels, draftCategories)
  const isDirty = diffPayload !== null
  const isSaving = updateMutation.isPending
  const updatedLabel = formatUpdatedAt(initial.updated_at)

  const handleReset = () => {
    setDraftChannels(initial.channels)
    setDraftCategories(initial.categories)
  }

  const handleSave = async () => {
    if (!diffPayload || isSaving) {
      return
    }
    try {
      const updated = await updateMutation.mutateAsync(diffPayload)
      setDraftChannels(updated.channels)
      setDraftCategories(updated.categories)
      toast.success("Notification preferences saved.")
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(
          error,
          "Could not save your notification preferences."
        )
      )
    }
  }

  return (
    <div className="space-y-6">
      <Alert>
        <InfoIcon />
        <AlertTitle>Personal preferences only</AlertTitle>
        <AlertDescription>
          These settings apply only to your member account
          {instituteName ? ` in ${instituteName}` : ""}. They do not change
          institute-wide communication policies, student or guardian consent,
          or server external-delivery availability.
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Delivery channels</CardTitle>
          <CardDescription>
            Choose which channels you prefer to receive notifications on.
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y pt-0">
          {COMMUNICATION_CHANNELS.map((channel) => {
            const meta = CHANNEL_META[channel]
            const id = `pref-channel-${channel}`
            return (
              <label
                key={channel}
                htmlFor={id}
                className="flex cursor-pointer items-start justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-medium">{meta.label}</p>
                  <p className="text-xs text-muted-foreground">
                    {meta.description}
                  </p>
                </div>
                <Checkbox
                  id={id}
                  checked={draftChannels[channel] !== false}
                  disabled={isSaving}
                  onCheckedChange={(checked) =>
                    setDraftChannels((current) => ({
                      ...current,
                      [channel]: checked === true,
                    }))
                  }
                />
              </label>
            )
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Notification categories</CardTitle>
          <CardDescription>
            Choose which notification categories you want to receive.
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y pt-0">
          {COMMUNICATION_CATEGORIES.map((category) => {
            const meta = CATEGORY_META[category]
            const id = `pref-category-${category}`
            return (
              <label
                key={category}
                htmlFor={id}
                className="flex cursor-pointer items-start justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-medium">{meta.label}</p>
                  <p className="text-xs text-muted-foreground">
                    {meta.description}
                  </p>
                </div>
                <Checkbox
                  id={id}
                  checked={draftCategories[category] !== false}
                  disabled={isSaving}
                  onCheckedChange={(checked) =>
                    setDraftCategories((current) => ({
                      ...current,
                      [category]: checked === true,
                    }))
                  }
                />
              </label>
            )
          })}
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {isDirty ? (
            <Badge variant="secondary">Unsaved changes</Badge>
          ) : null}
          {updatedLabel ? <span>Last saved {updatedLabel}</span> : null}
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!isDirty || isSaving}
            onClick={handleReset}
          >
            <RotateCcwIcon />
            Reset
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!isDirty || isSaving}
            onClick={() => void handleSave()}
          >
            {isSaving ? (
              <Loader2Icon className="animate-spin" />
            ) : (
              <SaveIcon />
            )}
            Save preferences
          </Button>
        </div>
      </div>
    </div>
  )
}

export function NotificationPreferencesView() {
  const { activeInstitute, instituteId } = useInstitute()
  const preferencesQuery = useMemberNotificationPreferences()

  return (
    <div className="space-y-6">
      <Button
        variant="ghost"
        size="sm"
        className="-ml-2 text-muted-foreground"
        render={<Link href="/communication/notifications" />}
      >
        <ArrowLeftIcon />
        Notifications
      </Button>

      <PageHeader
        title="Notification preferences"
        description="Manage your personal notification channels and categories for this institute."
      />

      {preferencesQuery.isPending ? (
        <div
          className="space-y-4"
          aria-busy="true"
          aria-label="Loading notification preferences"
        >
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-56 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      ) : preferencesQuery.isError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertTitle>Couldn&apos;t load notification preferences</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getCommunicationErrorMessage(
                preferencesQuery.error,
                "Unable to load your saved preferences right now."
              )}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void preferencesQuery.refetch()}
            >
              <RefreshCwIcon />
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <PreferencesEditor
          key={`${instituteId ?? "none"}-${preferencesQuery.data.updated_at ?? "default"}`}
          initial={preferencesQuery.data}
          instituteName={activeInstitute?.name}
        />
      )}
    </div>
  )
}
