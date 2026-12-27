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
  ShieldAlertIcon,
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
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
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

import type { CommunicationSettings } from "../channel-settings.types"
import type { CommunicationCategory } from "../communication.types"
import {
  COMMUNICATION_CATEGORIES,
  COMMUNICATION_PERMISSIONS,
  COMMUNICATION_SETTINGS_ROUTES,
} from "../constants"
import { getCommunicationErrorCode, getCommunicationErrorMessage } from "../errors"
import { useCommunicationSettings } from "../hooks/use-channel-settings"
import { useCommunicationAccess } from "../hooks/use-communication-access"
import { useUpdateInstitutePolicies } from "../hooks/use-policies-consent"
import type { UpdateInstitutePoliciesPayload } from "../policies-consent.types"
import { CommunicationSettingsSubNav } from "./communication-settings-sub-nav"

const CATEGORY_LABELS: Record<
  CommunicationCategory,
  { label: string; description: string }
> = {
  announcement: {
    label: "Announcements",
    description: "Institute announcements sent to eligible students and staff.",
  },
  enquiry: {
    label: "Enquiries",
    description: "Enquiry intake and follow-up operational alerts (staff only).",
  },
  student: {
    label: "Students",
    description: "Admissions, enrollment, and batch updates.",
  },
  fees: {
    label: "Fees & finance",
    description: "Payment confirmations, receipts, adjustments, and reminders.",
  },
  attendance: {
    label: "Attendance",
    description: "Attendance updates and alerts.",
  },
  academic: {
    label: "Academics",
    description: "Materials, assignments, lectures, and holidays.",
  },
  exam: {
    label: "Examinations",
    description: "Exam schedules, results, and related notices.",
  },
  website: {
    label: "Website",
    description: "Website publication notifications (staff only).",
  },
  communication: {
    label: "Communication",
    description: "Credit purchase and operational communication notices (staff only).",
  },
}

function parseGuardians(raw: Record<string, unknown>): {
  enabled: boolean
  targeting: "primary" | "all"
} {
  return {
    enabled: raw.enabled === true,
    targeting: raw.targeting === "all" ? "all" : "primary",
  }
}

function parseQuietHours(raw: Record<string, unknown>): {
  enabled: boolean
  start: string
  end: string
} {
  return {
    enabled: raw.enabled !== false,
    start: typeof raw.start === "string" ? raw.start : "21:00",
    end: typeof raw.end === "string" ? raw.end : "08:00",
  }
}

function formatUpdatedAt(value: string | null): string | null {
  if (!value) {
    return null
  }
  const parsed = parseISO(value)
  return isValid(parsed) ? format(parsed, "PPp") : null
}

function PoliciesEditor({
  initial,
  disabled,
  onConflict,
}: {
  initial: CommunicationSettings
  disabled: boolean
  onConflict: () => void
}) {
  const initialCategories = Object.fromEntries(
    COMMUNICATION_CATEGORIES.map((key) => [
      key,
      initial.categories[key] !== false,
    ])
  ) as Record<CommunicationCategory, boolean>
  const initialGuardians = parseGuardians(initial.guardians)
  const initialQuietHours = parseQuietHours(initial.quiet_hours)

  const [categories, setCategories] = useState(initialCategories)
  const [guardians, setGuardians] = useState(initialGuardians)
  const [quietHours, setQuietHours] = useState(initialQuietHours)

  const updateMutation = useUpdateInstitutePolicies()
  const isSaving = updateMutation.isPending

  const changedCategories: Partial<Record<CommunicationCategory, boolean>> = {}
  for (const key of COMMUNICATION_CATEGORIES) {
    if (categories[key] !== initialCategories[key]) {
      changedCategories[key] = categories[key]
    }
  }

  const changedGuardians: { enabled?: boolean; targeting?: "primary" | "all" } =
    {}
  if (guardians.enabled !== initialGuardians.enabled) {
    changedGuardians.enabled = guardians.enabled
  }
  if (guardians.targeting !== initialGuardians.targeting) {
    changedGuardians.targeting = guardians.targeting
  }

  const changedQuietHours: {
    enabled?: boolean
    start?: string
    end?: string
  } = {}
  if (quietHours.enabled !== initialQuietHours.enabled) {
    changedQuietHours.enabled = quietHours.enabled
  }
  if (quietHours.start !== initialQuietHours.start) {
    changedQuietHours.start = quietHours.start
  }
  if (quietHours.end !== initialQuietHours.end) {
    changedQuietHours.end = quietHours.end
  }

  const isDirty =
    Object.keys(changedCategories).length > 0 ||
    Object.keys(changedGuardians).length > 0 ||
    Object.keys(changedQuietHours).length > 0

  const quietHoursInvalid = quietHours.start === quietHours.end
  const updatedLabel = formatUpdatedAt(initial.updated_at)

  const handleReset = () => {
    setCategories(initialCategories)
    setGuardians(initialGuardians)
    setQuietHours(initialQuietHours)
  }

  const handleSave = async () => {
    if (!isDirty || isSaving || disabled) {
      return
    }
    if (quietHoursInvalid) {
      toast.error("Quiet hours start and end times must be different.")
      return
    }

    const payload: UpdateInstitutePoliciesPayload = {
      expected_version: initial.version,
      ...(Object.keys(changedCategories).length > 0
        ? { categories: changedCategories }
        : {}),
      ...(Object.keys(changedGuardians).length > 0
        ? { guardians: changedGuardians }
        : {}),
      ...(Object.keys(changedQuietHours).length > 0
        ? {
            quiet_hours: {
              ...changedQuietHours,
              start: quietHours.start,
              end: quietHours.end,
            },
          }
        : {}),
    }

    try {
      await updateMutation.mutateAsync(payload)
      toast.success("Institute communication policies saved.")
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(
          error,
          "Could not save institute communication policies."
        )
      )
      if (getCommunicationErrorCode(error) === "VERSION_CONFLICT") {
        onConflict()
      }
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Communication categories</CardTitle>
          <CardDescription>
            Enable or disable communication categories institute-wide. Turning a
            category on does not override recipient preferences, consent, or
            channel availability.
          </CardDescription>
        </CardHeader>
        <CardContent className="divide-y pt-0">
          {COMMUNICATION_CATEGORIES.map((category) => {
            const meta = CATEGORY_LABELS[category]
            const id = `policy-category-${category}`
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
                  checked={categories[category]}
                  disabled={disabled || isSaving}
                  onCheckedChange={(checked) =>
                    setCategories((current) => ({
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

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Guardian targeting</CardTitle>
          <CardDescription>
            Controls whether eligible external communication may include student
            guardians. Guardians never receive in-app notifications, and valid
            consent is still required for external channels.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-0">
          <label className="flex cursor-pointer items-start gap-2.5 text-sm">
            <Checkbox
              checked={guardians.enabled}
              disabled={disabled || isSaving}
              onCheckedChange={(checked) =>
                setGuardians((current) => ({
                  ...current,
                  enabled: checked === true,
                }))
              }
            />
            <span className="space-y-0.5">
              <span className="block font-medium">
                Allow guardian communication
              </span>
              <span className="block text-xs text-muted-foreground">
                Applies only to categories that permit guardian recipients
                (student, fees, and attendance).
              </span>
            </span>
          </label>

          <Field className="max-w-xs">
            <FieldLabel htmlFor="guardian-targeting">
              Guardian targeting scope
            </FieldLabel>
            <Select
              value={guardians.targeting}
              disabled={disabled || isSaving || !guardians.enabled}
              onValueChange={(value) => {
                if (value === "primary" || value === "all") {
                  setGuardians((current) => ({ ...current, targeting: value }))
                }
              }}
            >
              <SelectTrigger id="guardian-targeting">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="primary">Primary guardian only</SelectItem>
                <SelectItem value="all">All recorded guardians</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Quiet hours</CardTitle>
          <CardDescription>
            Evaluated in the institute timezone ({initial.timezone}). Eligible
            messages falling inside quiet hours are deferred rather than
            dropped.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 pt-0">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm">
            <Checkbox
              checked={quietHours.enabled}
              disabled={disabled || isSaving}
              onCheckedChange={(checked) =>
                setQuietHours((current) => ({
                  ...current,
                  enabled: checked === true,
                }))
              }
            />
            <span className="font-medium">Enforce quiet hours</span>
          </label>

          <div className="grid max-w-md gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="quiet-hours-start">Start time</FieldLabel>
              <Input
                id="quiet-hours-start"
                type="time"
                value={quietHours.start}
                disabled={disabled || isSaving || !quietHours.enabled}
                onChange={(event) =>
                  setQuietHours((current) => ({
                    ...current,
                    start: event.target.value,
                  }))
                }
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="quiet-hours-end">End time</FieldLabel>
              <Input
                id="quiet-hours-end"
                type="time"
                value={quietHours.end}
                disabled={disabled || isSaving || !quietHours.enabled}
                onChange={(event) =>
                  setQuietHours((current) => ({
                    ...current,
                    end: event.target.value,
                  }))
                }
              />
            </Field>
          </div>
          {quietHoursInvalid ? (
            <FieldDescription className="text-destructive">
              Start and end times must be different.
            </FieldDescription>
          ) : null}
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          {isDirty ? <Badge variant="secondary">Unsaved changes</Badge> : null}
          <span>
            {initial.version === 0
              ? "Using institute defaults (version 0)"
              : `Policy version ${initial.version}${updatedLabel ? ` · Last updated ${updatedLabel}` : ""}`}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!isDirty || isSaving || disabled}
            onClick={handleReset}
          >
            <RotateCcwIcon />
            Reset
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!isDirty || isSaving || disabled || quietHoursInvalid}
            onClick={() => void handleSave()}
          >
            {isSaving ? <Loader2Icon className="animate-spin" /> : <SaveIcon />}
            Save policies
          </Button>
        </div>
      </div>
    </div>
  )
}

export function InstitutePoliciesView() {
  const { activeInstitute } = useInstitute()
  const {
    authorization,
    hasPermissionAccess,
    isSubscriptionRestricted,
    isError: isAuthError,
    error: authError,
    refetchAuthorization,
  } = useCommunicationAccess(COMMUNICATION_SETTINGS_ROUTES.policies)

  const canViewProviders =
    authorization.isReady &&
    authorization.hasAnyPermission([
      COMMUNICATION_PERMISSIONS.providersRead,
      COMMUNICATION_PERMISSIONS.providersManage,
    ])

  const settingsQuery = useCommunicationSettings({
    enabled: hasPermissionAccess,
  })

  if (authorization.isLoading || (!authorization.isReady && !isAuthError)) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Loading institute policies">
        <Skeleton className="h-7 w-56" />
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
              You don&apos;t have permission to manage institute communication
              policies in {activeInstitute?.name ?? "this institute"}.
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
        title="Institute policies"
        description="Manage institute-wide communication categories, guardian targeting, and quiet hours."
      />

      <CommunicationSettingsSubNav
        active="policies"
        canManageSettings
        canViewProviders={canViewProviders}
      />

      <Alert>
        <InfoIcon />
        <AlertTitle>Distinct from personal preferences &amp; consent</AlertTitle>
        <AlertDescription>
          These institute-wide defaults are separate from your{" "}
          <Link
            href={COMMUNICATION_SETTINGS_ROUTES.preferences.href}
            className="font-medium underline underline-offset-4"
          >
            personal notification preferences
          </Link>{" "}
          and individual student/guardian consent records managed on student
          profiles.
        </AlertDescription>
      </Alert>

      {isSubscriptionRestricted ? (
        <Alert>
          <InfoIcon />
          <AlertTitle>Subscription inactive</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              An active subscription or trial is required to update institute
              communication policies.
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

      {settingsQuery.isPending ? (
        <div className="space-y-4" aria-busy="true">
          <Skeleton className="h-64 w-full rounded-xl" />
          <Skeleton className="h-44 w-full rounded-xl" />
          <Skeleton className="h-44 w-full rounded-xl" />
        </div>
      ) : settingsQuery.isError || !settingsQuery.data ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertTitle>Couldn&apos;t load institute policies</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
            <span>
              {getCommunicationErrorMessage(
                settingsQuery.error,
                "Unable to load communication policies right now."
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
        <PoliciesEditor
          key={`${activeInstitute?.id ?? "none"}-${settingsQuery.data.version}`}
          initial={settingsQuery.data}
          disabled={isSubscriptionRestricted}
          onConflict={() => void settingsQuery.refetch()}
        />
      )}
    </div>
  )
}
