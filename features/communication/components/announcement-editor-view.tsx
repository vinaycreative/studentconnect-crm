"use client"

import { useMemo, useState } from "react"
import {
  ArrowLeftIcon,
  EyeIcon,
  InfoIcon,
  Loader2Icon,
  RefreshCwIcon,
  SaveIcon,
} from "lucide-react"
import { toast } from "sonner"

import { PageHeader } from "@/components/shared/page-header"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { useInstitute } from "@/features/institutes"

import {
  MAX_ANNOUNCEMENT_CONTENT_LENGTH,
  MAX_ANNOUNCEMENT_TITLE_LENGTH,
} from "../announcements.schema"
import type {
  AnnouncementDetail,
  AnnouncementPriority,
  AnnouncementRecipientCategory,
} from "../announcements.types"
import {
  announcementTargetsToSelected,
  getAnnouncementPriorityBadge,
} from "../announcements.utils"
import type { AudienceSelectionValue } from "../audience.types"
import { isAudiencePreviewCompatible } from "../audience.utils"
import { getCommunicationErrorMessage } from "../errors"
import {
  useCreateAnnouncement,
  useUpdateAnnouncement,
} from "../hooks/use-announcements"
import { useAudiencePreview } from "../hooks/use-audience-preview"
import {
  extractDateAndTimeInTimezone,
  formatDateTimeInTimezone,
  isIsoTimestampInFuture,
  zonedDateTimeToIso,
} from "../requests.utils"
import { AudienceSelector } from "./audience-selector"
import { AudienceSummary } from "./audience-summary"

type AnnouncementEditorViewProps = {
  existing?: AnnouncementDetail | null
  instituteTimezone: string
  canPreviewAudience: boolean
  onCancel: () => void
  onSaved: (announcementId: string) => void
}

export function AnnouncementEditorView({
  existing,
  instituteTimezone,
  canPreviewAudience,
  onCancel,
  onSaved,
}: AnnouncementEditorViewProps) {
  const { instituteId } = useInstitute()
  const isEditing = Boolean(existing)

  const initialExpires = extractDateAndTimeInTimezone(
    existing?.expires_at,
    instituteTimezone
  )

  const [title, setTitle] = useState(existing?.title ?? "")
  const [content, setContent] = useState(existing?.content ?? "")
  const [priority, setPriority] = useState<AnnouncementPriority>(
    existing?.priority ?? "normal"
  )
  const [expiresDate, setExpiresDate] = useState(initialExpires.date)
  const [expiresTime, setExpiresTime] = useState(initialExpires.time || "23:59")
  const [audience, setAudience] = useState<AudienceSelectionValue>(() => ({
    targets: existing ? announcementTargetsToSelected(existing.targets) : [],
    recipient_categories: existing?.recipient_categories ?? [
      "student",
      "member",
    ],
    channels: existing?.channels ?? ["in_app"],
  }))
  const [formError, setFormError] = useState<string | null>(null)
  const [showPreview, setShowPreview] = useState(false)

  const createMutation = useCreateAnnouncement()
  const updateMutation = useUpdateAnnouncement()
  const audiencePreview = useAudiencePreview()

  const rawTargets = useMemo(
    () => audience.targets.map((item) => item.target),
    [audience.targets]
  )
  const audienceCategories = useMemo(
    () =>
      audience.recipient_categories.filter(
        (cat): cat is AnnouncementRecipientCategory => cat !== "enquiry"
      ),
    [audience.recipient_categories]
  )
  const hasCompletePreviewSelection =
    rawTargets.length > 0 &&
    audienceCategories.length > 0 &&
    audience.channels.length > 0 &&
    isAudiencePreviewCompatible(rawTargets, audience.recipient_categories)

  const previewSignature = useMemo(
    () =>
      JSON.stringify({
        instituteId,
        targets: audience.targets.map((item) => item.key).sort(),
        categories: [...audienceCategories].sort(),
        channels: [...audience.channels].sort(),
      }),
    [audience.channels, audience.targets, audienceCategories, instituteId]
  )
  const isPreviewCurrent =
    audiencePreview.resolvedSignature === previewSignature
  const isPreviewStale = Boolean(audiencePreview.data) && !isPreviewCurrent

  const handleResolveAudience = () => {
    if (!hasCompletePreviewSelection || !canPreviewAudience) return
    void audiencePreview.resolve(
      {
        targets: rawTargets,
        recipient_categories: audienceCategories,
        channels: audience.channels,
      },
      previewSignature
    )
  }

  const expiresIso =
    expiresDate.trim().length > 0
      ? zonedDateTimeToIso(expiresDate, expiresTime || "23:59", instituteTimezone)
      : null

  const isSaving = createMutation.isPending || updateMutation.isPending
  const hasExternalChannels = audience.channels.some((ch) => ch !== "in_app")

  const handleSave = async () => {
    const trimmedTitle = title.trim()
    const trimmedContent = content.trim()
    if (!trimmedTitle) {
      setFormError("Enter an announcement title.")
      return
    }
    if (!trimmedContent) {
      setFormError("Enter announcement content.")
      return
    }
    if (audience.channels.length === 0) {
      setFormError("Select at least one notification channel.")
      return
    }
    if (audienceCategories.length === 0) {
      setFormError("Select at least one recipient category.")
      return
    }
    if (expiresDate.trim().length > 0) {
      if (!expiresIso) {
        setFormError("Enter a valid expiration date and time.")
        return
      }
      if (!isIsoTimestampInFuture(expiresIso)) {
        setFormError("Expiration date and time must be in the future.")
        return
      }
    }

    setFormError(null)
    const cleanTargets = rawTargets.map((t) => ({
      audience_type: t.audience_type as
        | "all_students"
        | "all_staff"
        | "all_members"
        | "branch_students"
        | "branch_staff"
        | "course"
        | "batch"
        | "student"
        | "member",
      ...(t.branch_id ? { branch_id: t.branch_id } : {}),
      ...(t.course_id ? { course_id: t.course_id } : {}),
      ...(t.batch_id ? { batch_id: t.batch_id } : {}),
      ...(t.student_id ? { student_id: t.student_id } : {}),
      ...(t.member_id ? { member_id: t.member_id } : {}),
    }))

    try {
      if (isEditing && existing) {
        const updated = await updateMutation.mutateAsync({
          id: existing.id,
          payload: {
            expected_revision: existing.revision,
            title: trimmedTitle,
            content: trimmedContent,
            priority,
            channels: audience.channels,
            recipient_categories: audienceCategories,
            targets: cleanTargets,
            expires_at: expiresDate.trim().length > 0 ? expiresIso : null,
          },
        })
        toast.success("Announcement updated.")
        onSaved(updated.id)
      } else {
        const created = await createMutation.mutateAsync({
          title: trimmedTitle,
          content: trimmedContent,
          priority,
          channels: audience.channels,
          recipient_categories: audienceCategories,
          attachments: [],
          targets: cleanTargets,
          ...(expiresDate.trim().length > 0 && expiresIso
            ? { expires_at: expiresIso }
            : {}),
        })
        toast.success("Announcement saved as draft.")
        onSaved(created.id)
      }
    } catch (error) {
      setFormError(
        getCommunicationErrorMessage(error, "Could not save announcement.")
      )
    }
  }

  const priorityBadge = getAnnouncementPriorityBadge(priority)

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEditing ? "Edit announcement" : "Create announcement"}
        description={
          isEditing
            ? `Updating revision ${existing?.revision ?? 1}. Changes do not publish or notify recipients automatically.`
            : "Drafts remain hidden from recipients until published."
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={onCancel}>
              <ArrowLeftIcon />
              Back
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowPreview((prev) => !prev)}
            >
              <EyeIcon />
              {showPreview ? "Hide preview" : "Preview"}
            </Button>
            <Button size="sm" disabled={isSaving} onClick={() => void handleSave()}>
              {isSaving ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <SaveIcon />
              )}
              {isEditing ? "Save changes" : "Save draft"}
            </Button>
          </div>
        }
      />

      {formError ? (
        <Alert variant="destructive">
          <AlertDescription className="text-xs">{formError}</AlertDescription>
        </Alert>
      ) : null}

      {showPreview ? (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <CardTitle className="text-base">
                {title.trim() || "Untitled announcement"}
              </CardTitle>
              <Badge variant={priorityBadge.variant}>{priorityBadge.label}</Badge>
            </div>
            <CardDescription>
              Draft preview (plain text; scripts disabled). Does not publish or
              send notifications.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <p className="whitespace-pre-wrap">
              {content.trim() || "No content entered yet."}
            </p>
            <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
              <span>Channels: {audience.channels.join(", ")}</span>
              <span>· Targets: {audience.targets.length}</span>
              {expiresIso ? (
                <span>
                  · Expires:{" "}
                  {formatDateTimeInTimezone(expiresIso, instituteTimezone)} (
                  {instituteTimezone})
                </span>
              ) : null}
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Announcement content</CardTitle>
          <CardDescription>
            Plain-text announcements with optional priority and expiration time.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field>
            <FieldLabel htmlFor="announcement-title">Title</FieldLabel>
            <Input
              id="announcement-title"
              maxLength={MAX_ANNOUNCEMENT_TITLE_LENGTH}
              disabled={isSaving}
              placeholder="Enter announcement title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="announcement-content">Content</FieldLabel>
            <Textarea
              id="announcement-content"
              rows={6}
              maxLength={MAX_ANNOUNCEMENT_CONTENT_LENGTH}
              disabled={isSaving}
              placeholder="Write your announcement…"
              value={content}
              onChange={(event) => setContent(event.target.value)}
            />
            <FieldDescription>
              {content.length} / {MAX_ANNOUNCEMENT_CONTENT_LENGTH} characters.
            </FieldDescription>
          </Field>

          <div className="grid gap-4 md:grid-cols-3">
            <Field>
              <FieldLabel>Priority</FieldLabel>
              <Select
                value={priority}
                disabled={isSaving}
                onValueChange={(value) => {
                  if (value === "normal" || value === "important") {
                    setPriority(value)
                  }
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="important">Important</SelectItem>
                </SelectContent>
              </Select>
              <FieldDescription>
                Priority never bypasses recipient preferences or consent.
              </FieldDescription>
            </Field>

            <Field>
              <FieldLabel htmlFor="announcement-expires-date">
                Expiration date (optional)
              </FieldLabel>
              <Input
                id="announcement-expires-date"
                type="date"
                disabled={isSaving}
                value={expiresDate}
                onChange={(event) => setExpiresDate(event.target.value)}
              />
            </Field>

            <Field>
              <FieldLabel htmlFor="announcement-expires-time">
                Expiration time ({instituteTimezone})
              </FieldLabel>
              <Input
                id="announcement-expires-time"
                type="time"
                disabled={isSaving || !expiresDate}
                value={expiresTime}
                onChange={(event) => setExpiresTime(event.target.value)}
              />
            </Field>
          </div>
        </CardContent>
      </Card>

      {hasExternalChannels ? (
        <Alert>
          <InfoIcon />
          <AlertDescription className="text-xs">
            External channels (email, SMS, WhatsApp) are currently disabled on
            the backend — publishing reports{" "}
            <code className="font-mono">
              external_delivery_status: &quot;not_enabled&quot;
            </code>
            . In-app notifications work normally.
          </AlertDescription>
        </Alert>
      ) : null}

      <AudienceSelector
        value={audience}
        onChange={setAudience}
        allowEnquiries={false}
        disabled={isSaving}
      />

      <div className="space-y-2">
        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={
              !hasCompletePreviewSelection ||
              !canPreviewAudience ||
              audiencePreview.isPending
            }
            onClick={handleResolveAudience}
          >
            <RefreshCwIcon />
            {audiencePreview.isPending ? "Resolving…" : "Preview audience"}
          </Button>
        </div>
        <AudienceSummary
          result={isPreviewCurrent ? audiencePreview.data : null}
          selectedChannels={audience.channels}
          isPending={audiencePreview.isPending}
          isStale={isPreviewStale}
          error={isPreviewCurrent ? audiencePreview.error : null}
          hasSelection={hasCompletePreviewSelection}
          onRetry={handleResolveAudience}
          onResolve={handleResolveAudience}
          canResolve={canPreviewAudience && hasCompletePreviewSelection}
        />
      </div>
    </div>
  )
}
