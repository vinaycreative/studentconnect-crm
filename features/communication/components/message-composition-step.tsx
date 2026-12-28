"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  CircleAlertIcon,
  EyeIcon,
  InfoIcon,
  Loader2Icon,
  RefreshCwIcon,
  SearchIcon,
  SettingsIcon,
} from "lucide-react"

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
import { Textarea } from "@/components/ui/textarea"
import { useAuthorization } from "@/features/institutes"

import type { AudienceSelectionValue } from "../audience.types"
import { formatAudienceExclusionReason } from "../audience.utils"
import type {
  CommunicationCategory,
  CommunicationChannel,
} from "../communication.types"
import {
  COMMUNICATION_CATEGORIES,
  COMMUNICATION_PERMISSIONS,
} from "../constants"
import {
  formatContextualVariableLabel,
  formatContextualVariableValue,
} from "../contextual.utils"
import { getCommunicationErrorMessage } from "../errors"
import {
  useCommunicationEntitlements,
  useCommunicationSettings,
} from "../hooks/use-channel-settings"
import { useInstituteSenders, useSenderDefaults } from "../hooks/use-senders"
import { useTemplateVariables, useTemplatesList } from "../hooks/use-templates"
import {
  MAX_CUSTOM_CONTENT_LENGTH,
  MAX_CUSTOM_SUBJECT_LENGTH,
  MAX_CUSTOM_TITLE_LENGTH,
} from "../requests.schema"
import type {
  CommunicationCompositionMode,
  CommunicationPreviewResult,
  CommunicationRequestType,
  CompositionFormState,
} from "../requests.types"
import {
  canUseCustomComposition,
  getDefaultSenderForChannel,
  isAuthoritativeTemplateVariable,
} from "../requests.utils"
import type { SafeTemplate } from "../templates.types"

const CATEGORY_LABELS: Record<CommunicationCategory, string> = {
  announcement: "Announcement",
  enquiry: "Enquiry",
  student: "Student",
  fees: "Fees",
  attendance: "Attendance",
  academic: "Academic",
  exam: "Exam",
  website: "Website",
  subscription: "Subscription",
  communication: "Communication",
}

const CHANNEL_LABELS: Record<CommunicationChannel, string> = {
  in_app: "In-app",
  email: "Email",
  sms: "SMS",
  whatsapp: "WhatsApp",
}

function readStringField(
  record: Record<string, unknown> | null | undefined,
  key: string
): string | null {
  if (!record) return null
  const val = record[key]
  return typeof val === "string" && val.length > 0 ? val : null
}

function readBoolField(
  record: Record<string, unknown> | null | undefined,
  key: string
): boolean | null {
  if (!record) return null
  const val = record[key]
  return typeof val === "boolean" ? val : null
}

type MessageCompositionStepProps = {
  requestType: CommunicationRequestType
  category: CommunicationCategory
  audience: AudienceSelectionValue
  composition: CompositionFormState
  validationErrors: string[]
  previewResult: CommunicationPreviewResult | null
  isPreviewPending: boolean
  isPreviewStale: boolean
  previewError: unknown
  canPreview: boolean
  disabled?: boolean
  contextual?: boolean
  defaultTemplateKey?: string | null
  onRequestTypeChange: (next: CommunicationRequestType) => void
  onCategoryChange: (next: CommunicationCategory) => void
  onCompositionChange: (next: CompositionFormState) => void
  onEditAudience: () => void
  onRunPreview: () => void
}

export function MessageCompositionStep({
  requestType,
  category,
  audience,
  composition,
  validationErrors,
  previewResult,
  isPreviewPending,
  isPreviewStale,
  previewError,
  canPreview,
  disabled = false,
  contextual = false,
  defaultTemplateKey = null,
  onRequestTypeChange,
  onCategoryChange,
  onCompositionChange,
  onEditAudience,
  onRunPreview,
}: MessageCompositionStepProps) {
  const auth = useAuthorization()
  const canReadSettings =
    auth.isReady &&
    auth.hasPermission(COMMUNICATION_PERMISSIONS.settingsManage)
  const canReadProviders =
    auth.isReady &&
    auth.canAccess({
      anyPermissions: [
        COMMUNICATION_PERMISSIONS.providersRead,
        COMMUNICATION_PERMISSIONS.providersManage,
      ],
    })
  const canReadTemplates =
    auth.isReady &&
    auth.canAccess({
      anyPermissions: [
        COMMUNICATION_PERMISSIONS.templatesRead,
        COMMUNICATION_PERMISSIONS.templatesManage,
      ],
    })

  const settingsQuery = useCommunicationSettings({ enabled: canReadSettings })
  const entitlementsQuery = useCommunicationEntitlements({
    enabled: canReadSettings || canReadProviders,
  })
  const sendersQuery = useInstituteSenders(
    { limit: 100, offset: 0 },
    { enabled: canReadProviders }
  )
  const senderDefaultsQuery = useSenderDefaults({ enabled: canReadProviders })
  const templatesQuery = useTemplatesList(
    { status: "active", limit: 100, offset: 0 },
    { enabled: canReadTemplates }
  )
  const variableCatalogQuery = useTemplateVariables({
    enabled: canReadTemplates,
  })

  const [templateSearch, setTemplateSearch] = useState("")

  const customAllowed = canUseCustomComposition(audience.channels)
  const externalChannels = useMemo(
    () =>
      audience.channels.filter(
        (ch): ch is Exclude<CommunicationChannel, "in_app"> => ch !== "in_app"
      ),
    [audience.channels]
  )

  const senders = useMemo(
    () => sendersQuery.data?.sender_identities ?? [],
    [sendersQuery.data]
  )
  const senderDefaults = useMemo(
    () => senderDefaultsQuery.data ?? [],
    [senderDefaultsQuery.data]
  )

  const filteredTemplates = useMemo(() => {
    const all = templatesQuery.data?.templates ?? []
    const needle = templateSearch.trim().toLowerCase()
    return all.filter((tpl) => {
      if (!audience.channels.includes(tpl.channel)) return false
      if (needle.length === 0) return true
      return (
        tpl.name.toLowerCase().includes(needle) ||
        tpl.template_key.toLowerCase().includes(needle) ||
        tpl.category.toLowerCase().includes(needle)
      )
    })
  }, [audience.channels, templateSearch, templatesQuery.data])

  const variableCatalogById = useMemo(() => {
    const map = new Map<string, { type: string; sampleValue: string | number }>()
    for (const spec of variableCatalogQuery.data ?? []) {
      map.set(spec.id, { type: spec.type, sampleValue: spec.sampleValue })
    }
    return map
  }, [variableCatalogQuery.data])

  const handleModeChange = (nextMode: CommunicationCompositionMode) => {
    if (disabled) return
    if (nextMode === "custom" && !customAllowed) return
    onCompositionChange({ ...composition, mode: nextMode })
  }

  const handleSelectTemplate = (template: SafeTemplate) => {
    if (disabled) return
    onCompositionChange({
      ...composition,
      mode: "template",
      selectedTemplate: template,
      variables: {},
    })
  }

  const handleVariableChange = (key: string, value: string) => {
    if (disabled) return
    onCompositionChange({
      ...composition,
      variables: {
        ...composition.variables,
        [key]: value,
      },
    })
  }

  const selectedTemplate = composition.selectedTemplate
  const selectedTemplateContent = selectedTemplate?.content ?? null
  const editableVars = useMemo(
    () =>
      (selectedTemplate?.variable_schema ?? []).filter(
        (key) => !isAuthoritativeTemplateVariable(key)
      ),
    [selectedTemplate]
  )
  const authoritativeVars = useMemo(
    () =>
      (selectedTemplate?.variable_schema ?? []).filter((key) =>
        isAuthoritativeTemplateVariable(key)
      ),
    [selectedTemplate]
  )

  return (
    <div className="space-y-4">
      {!contextual ? (
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className="capitalize">
                {requestType}
              </Badge>
              <span className="text-sm font-medium">
                {audience.targets.length} target
                {audience.targets.length === 1 ? "" : "s"}
              </span>
              <span className="text-xs text-muted-foreground">
                · Categories: {audience.recipient_categories.join(", ")}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {audience.channels.map((ch) => (
                <Badge key={ch} variant="outline" className="text-xs font-normal">
                  {CHANNEL_LABELS[ch]}
                </Badge>
              ))}
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={onEditAudience}>
            Edit audience
          </Button>
        </CardContent>
      </Card>
      ) : null}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="text-base">
                Channel readiness &amp; active senders
              </CardTitle>
              <CardDescription>
                External channels automatically resolve the active default
                sender identity configured in Communication Settings.
              </CardDescription>
            </div>
            <Button nativeButton={false}
              variant="outline"
              size="xs"
              render={<Link href="/communication/settings/channels" />}
            >
              <SettingsIcon />
              Settings
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {audience.channels.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Select at least one channel in Step 1.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {audience.channels.map((ch) => {
                if (ch === "in_app") {
                  const enabled = settingsQuery.data?.channels.in_app
                  return (
                    <div key={ch} className="space-y-1.5 rounded-lg border p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium">In-app</span>
                        <Badge variant={enabled === false ? "destructive" : "secondary"}>
                          {enabled === false ? "Disabled" : "Built-in"}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Delivered to CRM &amp; student notifications; no sender
                        identity or external provider required.
                      </p>
                    </div>
                  )
                }

                const channelEnabled = settingsQuery.data?.channels[ch]
                const entitlement = entitlementsQuery.data?.channels.find(
                  (item) => item.channel === ch
                )
                const defaultSender = canReadProviders
                  ? getDefaultSenderForChannel(ch, senders, senderDefaults)
                  : null
                const isProviderReady = Boolean(
                  entitlement?.provider_account.available ||
                    entitlement?.provider_account.simulated_available
                )
                const isSimulated = Boolean(
                  entitlement?.provider_account.simulated_available &&
                    !entitlement?.provider_account.available
                )

                return (
                  <div key={ch} className="space-y-2 rounded-lg border p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-medium">
                        {CHANNEL_LABELS[ch]}
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {channelEnabled === false ? (
                          <Badge variant="destructive">Channel disabled</Badge>
                        ) : entitlement && !entitlement.enabled ? (
                          <Badge variant="destructive">
                            Subscription restricted
                          </Badge>
                        ) : isSimulated ? (
                          <Badge variant="outline">Simulated</Badge>
                        ) : isProviderReady ? (
                          <Badge variant="secondary">Provider ready</Badge>
                        ) : entitlement ? (
                          <Badge variant="outline">Setup needed</Badge>
                        ) : (
                          <Badge variant="outline">Checked on preview</Badge>
                        )}
                      </div>
                    </div>

                    {entitlement && entitlement.unavailable_reason ? (
                      <p className="text-xs text-destructive">
                        {entitlement.unavailable_reason}
                      </p>
                    ) : entitlement && !isProviderReady ? (
                      <p className="text-xs text-muted-foreground">
                        Provider status: {entitlement.provider_account.reason}
                      </p>
                    ) : null}

                    {canReadProviders ? (
                      sendersQuery.isPending || senderDefaultsQuery.isPending ? (
                        <Skeleton className="h-4 w-48" />
                      ) : defaultSender ? (
                        <p className="text-xs text-muted-foreground">
                          Default sender:{" "}
                          <span className="font-medium text-foreground">
                            {defaultSender.display_name}
                          </span>{" "}
                          ({defaultSender.sender_value}) ·{" "}
                          {defaultSender.verification_status}
                          {defaultSender.is_simulated ? " · simulated" : ""}
                        </p>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          No default sender assigned yet.{" "}
                          <Link
                            href="/communication/settings/channels/senders"
                            className="underline hover:text-foreground"
                          >
                            Manage senders
                          </Link>
                        </p>
                      )
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        Sender details are checked during backend preview.
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          {externalChannels.length > 0 ? (
            <p className="text-xs text-muted-foreground">
              The preview and request APIs resolve the active default sender per
              channel. To change which sender is used, update defaults in{" "}
              <Link
                href="/communication/settings/channels/senders"
                className="underline hover:text-foreground"
              >
                Sender identities
              </Link>
              .
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Purpose &amp; message type</CardTitle>
          <CardDescription>
            Choose the exact backend communication category. Changing category
            invalidates any previous preview.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel>Category</FieldLabel>
            <Select
              value={category}
              disabled={disabled || contextual}
              onValueChange={(value) => {
                if (value) {
                  onCategoryChange(value as CommunicationCategory)
                }
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {COMMUNICATION_CATEGORIES.filter(
                  (item) => item !== "subscription"
                ).map((item) => (
                  <SelectItem key={item} value={item}>
                    {CATEGORY_LABELS[item]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldDescription>
              {contextual
                ? "Locked to match the linked business record."
                : "Consent and policy rules are enforced server-side for this category."}
            </FieldDescription>
          </Field>

          <Field>
            <FieldLabel>Request type</FieldLabel>
            <Select
              value={requestType}
              disabled={disabled || contextual}
              onValueChange={(value) => {
                if (value === "individual" || value === "bulk") {
                  onRequestTypeChange(value)
                }
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="individual">Individual</SelectItem>
                <SelectItem value="bulk">Bulk</SelectItem>
              </SelectContent>
            </Select>
            <FieldDescription>
              {contextual
                ? "Derived from the linked business record."
                : "Uses one shared composer; bulk requests are capped at 500 base recipients on the backend."}
            </FieldDescription>
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">Compose content</CardTitle>
              <CardDescription>
                SMS and WhatsApp require approved templates; custom content is
                supported for in-app and email only.
              </CardDescription>
            </div>
            <div className="flex gap-1.5">
              <Button
                type="button"
                size="xs"
                variant={composition.mode === "template" ? "default" : "outline"}
                disabled={disabled}
                onClick={() => handleModeChange("template")}
              >
                Use template
              </Button>
              <Button
                type="button"
                size="xs"
                variant={composition.mode === "custom" ? "default" : "outline"}
                disabled={disabled || !customAllowed}
                onClick={() => handleModeChange("custom")}
              >
                Custom message
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {!customAllowed ? (
            <Alert>
              <InfoIcon />
              <AlertDescription className="text-xs">
                Custom content is disabled because SMS or WhatsApp is selected.
                The backend rejects custom SMS/WhatsApp payloads with{" "}
                <code className="font-mono">CUSTOM_CHANNEL_NOT_PERMITTED</code>.
              </AlertDescription>
            </Alert>
          ) : null}

          {composition.mode === "custom" ? (
            <div className="space-y-4">
              <Field>
                <FieldLabel htmlFor="composer-title">Title</FieldLabel>
                <Input
                  id="composer-title"
                  maxLength={MAX_CUSTOM_TITLE_LENGTH}
                  disabled={disabled}
                  placeholder="Enter a short message title"
                  value={composition.title}
                  onChange={(event) =>
                    onCompositionChange({
                      ...composition,
                      title: event.target.value,
                    })
                  }
                />
                <FieldDescription>
                  Required. Used as the in-app notification title (and email
                  subject fallback if no subject is entered).
                </FieldDescription>
              </Field>

              {audience.channels.includes("email") ? (
                <Field>
                  <FieldLabel htmlFor="composer-subject">
                    Email subject
                  </FieldLabel>
                  <Input
                    id="composer-subject"
                    maxLength={MAX_CUSTOM_SUBJECT_LENGTH}
                    disabled={disabled}
                    placeholder="Optional subject override for email"
                    value={composition.subject}
                    onChange={(event) =>
                      onCompositionChange({
                        ...composition,
                        subject: event.target.value,
                      })
                    }
                  />
                </Field>
              ) : null}

              <Field>
                <FieldLabel htmlFor="composer-content">Message body</FieldLabel>
                <Textarea
                  id="composer-content"
                  rows={6}
                  maxLength={MAX_CUSTOM_CONTENT_LENGTH}
                  disabled={disabled}
                  placeholder="Write your message content…"
                  value={composition.content}
                  onChange={(event) =>
                    onCompositionChange({
                      ...composition,
                      content: event.target.value,
                    })
                  }
                />
                <FieldDescription>
                  {composition.content.length} / {MAX_CUSTOM_CONTENT_LENGTH}{" "}
                  characters. Scripts and unsafe HTML markup are rejected.
                </FieldDescription>
              </Field>
            </div>
          ) : !canReadTemplates ? (
            <Alert>
              <InfoIcon />
              <AlertDescription className="text-xs">
                Template browsing requires{" "}
                <code className="font-mono">communication.templates.read</code>.
              </AlertDescription>
            </Alert>
          ) : (
            <div className="space-y-4">
              {defaultTemplateKey && !selectedTemplate ? (
                <Alert>
                  <CheckCircle2Icon />
                  <AlertTitle>System default template selected</AlertTitle>
                  <AlertDescription className="text-xs">
                    The backend automatically resolves{" "}
                    <code className="font-mono">{defaultTemplateKey}</code> with
                    authoritative record values on preview and submission.
                    Select another active template below only if you want to
                    override it.
                  </AlertDescription>
                </Alert>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative min-w-56 flex-1">
                  <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    className="pl-8"
                    disabled={disabled}
                    placeholder="Search active templates by name, key, or category…"
                    value={templateSearch}
                    onChange={(event) => setTemplateSearch(event.target.value)}
                  />
                </div>
                <Button nativeButton={false}
                  variant="outline"
                  size="sm"
                  render={<Link href="/communication/settings/templates" />}
                >
                  Manage templates
                </Button>
              </div>

              {templatesQuery.isPending ? (
                <div className="space-y-2">
                  <Skeleton className="h-14 w-full" />
                  <Skeleton className="h-14 w-full" />
                </div>
              ) : templatesQuery.isError ? (
                <Alert variant="destructive">
                  <CircleAlertIcon />
                  <AlertTitle>Couldn&apos;t load templates</AlertTitle>
                  <AlertDescription>
                    {getCommunicationErrorMessage(templatesQuery.error)}
                  </AlertDescription>
                </Alert>
              ) : filteredTemplates.length === 0 ? (
                <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                  No active templates match the selected channels and search.
                  Create or activate templates in{" "}
                  <Link
                    href="/communication/settings/templates"
                    className="underline hover:text-foreground"
                  >
                    Templates
                  </Link>
                  .
                </div>
              ) : (
                <div className="max-h-64 divide-y overflow-y-auto rounded-lg border">
                  {filteredTemplates.map((tpl) => {
                    const isSelected = selectedTemplate?.id === tpl.id
                    return (
                      <div
                        key={tpl.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 text-sm"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium">{tpl.name}</span>
                            <Badge variant="outline" className="text-xs">
                              {CHANNEL_LABELS[tpl.channel]}
                            </Badge>
                            <Badge variant="secondary" className="text-xs">
                              {tpl.ownership_model}
                            </Badge>
                            <span className="text-xs text-muted-foreground">
                              {tpl.language} · v{tpl.version_number}
                            </span>
                          </div>
                          <p className="truncate font-mono text-xs text-muted-foreground">
                            {tpl.template_key} · {tpl.category}
                          </p>
                        </div>
                        <Button
                          type="button"
                          size="xs"
                          variant={isSelected ? "secondary" : "outline"}
                          disabled={disabled}
                          onClick={() => handleSelectTemplate(tpl)}
                        >
                          {isSelected ? "Selected" : "Select"}
                        </Button>
                      </div>
                    )
                  })}
                </div>
              )}

              {selectedTemplate ? (
                <div className="space-y-4 rounded-lg border bg-muted/20 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium">
                        {selectedTemplate.name}
                      </p>
                      <p className="font-mono text-xs text-muted-foreground">
                        {selectedTemplate.template_key} ·{" "}
                        {selectedTemplate.language} · v
                        {selectedTemplate.version_number}
                      </p>
                    </div>
                    <Badge variant="outline">Read-only template</Badge>
                  </div>

                  {selectedTemplateContent ? (
                    <div className="space-y-2 rounded-md border bg-background p-3 text-xs">
                      {readStringField(selectedTemplateContent, "title") ? (
                        <p>
                          <span className="text-muted-foreground">Title: </span>
                          {readStringField(selectedTemplateContent, "title")}
                        </p>
                      ) : null}
                      {readStringField(selectedTemplateContent, "subject") ||
                      selectedTemplate.subject ? (
                        <p>
                          <span className="text-muted-foreground">
                            Subject:{" "}
                          </span>
                          {readStringField(selectedTemplateContent, "subject") ??
                            selectedTemplate.subject}
                        </p>
                      ) : null}
                      {readStringField(selectedTemplateContent, "message") ? (
                        <p className="whitespace-pre-wrap">
                          {readStringField(selectedTemplateContent, "message")}
                        </p>
                      ) : null}
                      {readStringField(selectedTemplateContent, "body") ? (
                        <p className="whitespace-pre-wrap">
                          {readStringField(selectedTemplateContent, "body")}
                        </p>
                      ) : null}
                      {readStringField(selectedTemplateContent, "text") ? (
                        <p className="whitespace-pre-wrap">
                          {readStringField(selectedTemplateContent, "text")}
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  {authoritativeVars.length > 0 ? (
                    <div className="space-y-1.5">
                      <p className="text-xs font-medium">
                        Auto-resolved by backend (read-only)
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {authoritativeVars.map((key) => (
                          <Badge
                            key={key}
                            variant="secondary"
                            className="font-mono text-xs font-normal"
                          >
                            {`{{${key}}}`}
                          </Badge>
                        ))}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Resolved per recipient from database records; client
                        overrides are ignored.
                      </p>
                    </div>
                  ) : null}

                  {editableVars.length > 0 ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {editableVars.map((key) => {
                        const isRequired =
                          selectedTemplate.mandatory_variables.includes(key)
                        const spec = variableCatalogById.get(key)
                        return (
                          <Field key={key}>
                            <FieldLabel
                              htmlFor={`var-${key}`}
                              className="font-mono text-xs"
                            >
                              {key}
                              {isRequired ? " *" : ""}
                            </FieldLabel>
                            <Input
                              id={`var-${key}`}
                              disabled={disabled}
                              placeholder={
                                spec
                                  ? `Example: ${String(spec.sampleValue)}`
                                  : `Enter value for ${key}`
                              }
                              value={composition.variables[key] ?? ""}
                              onChange={(event) =>
                                handleVariableChange(key, event.target.value)
                              }
                            />
                          </Field>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      This template has no manual input variables.
                    </p>
                  )}
                </div>
              ) : null}
            </div>
          )}

          {validationErrors.length > 0 ? (
            <Alert>
              <AlertTriangleIcon />
              <AlertTitle>Complete required composition fields</AlertTitle>
              <AlertDescription>
                <ul className="list-disc space-y-0.5 pl-4 text-xs">
                  {validationErrors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <EyeIcon className="size-4 text-muted-foreground" />
                Backend message preview
              </CardTitle>
              <CardDescription>
                Renders sample output and checks provider, sender, template, and
                recipient eligibility without creating deliveries.
              </CardDescription>
            </div>
            <Button
              type="button"
              size="sm"
              disabled={disabled || !canPreview || isPreviewPending}
              onClick={onRunPreview}
            >
              {isPreviewPending ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <RefreshCwIcon />
              )}
              {isPreviewPending ? "Previewing…" : "Preview message"}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {isPreviewPending ? (
            <div className="space-y-3" aria-busy="true">
              <Skeleton className="h-16 w-full rounded-lg" />
              <Skeleton className="h-32 w-full rounded-lg" />
            </div>
          ) : previewError ? (
            <Alert
              variant="destructive"
              className="border-destructive/30 bg-destructive/5"
            >
              <CircleAlertIcon />
              <AlertTitle>Couldn&apos;t generate preview</AlertTitle>
              <AlertDescription>
                {getCommunicationErrorMessage(previewError)}
              </AlertDescription>
            </Alert>
          ) : !previewResult || isPreviewStale ? (
            <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              {isPreviewStale
                ? "Your selection or message changed after the last preview. Run Preview message again to refresh."
                : "Click Preview message to validate channel readiness and inspect backend-rendered sample output."}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Total resolved</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums">
                    {previewResult.recipient_count}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Eligible</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums">
                    {previewResult.eligible_count}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Suppressed</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums">
                    {previewResult.suppressed_count}
                  </p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Invalid</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums">
                    {previewResult.invalid_count}
                  </p>
                </div>
              </div>

              {previewResult.context &&
              Object.keys(previewResult.context.variables).length > 0 ? (
                <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold">
                      Authoritative backend context values
                    </p>
                    <Badge variant="outline" className="text-[11px]">
                      Resolved by backend
                    </Badge>
                  </div>
                  <dl className="grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-3">
                    {Object.entries(previewResult.context.variables).map(
                      ([key, value]) => (
                        <div key={key} className="min-w-0">
                          <dt className="text-muted-foreground">
                            {formatContextualVariableLabel(key)}
                          </dt>
                          <dd className="truncate font-medium">
                            {formatContextualVariableValue(key, value)}
                          </dd>
                        </div>
                      )
                    )}
                  </dl>
                </div>
              ) : null}

              <div className="space-y-3">
                {previewResult.channels.map((ch) => {
                  const readiness = previewResult.channel_readiness[ch]
                  const sample = readiness?.sample_rendered ?? null
                  const html = readStringField(sample, "html")
                  const provAvailable = readBoolField(
                    readiness?.provider,
                    "available"
                  )
                  const provSim = readBoolField(
                    readiness?.provider,
                    "simulated_available"
                  )
                  const provReason = readStringField(
                    readiness?.provider,
                    "reason"
                  )
                  const senderReason = readStringField(
                    readiness?.sender,
                    "reason"
                  )
                  const tplReason = readStringField(
                    readiness?.template,
                    "reason"
                  )
                  const smsEstimate = readiness?.sms_estimate

                  return (
                    <div key={ch} className="space-y-3 rounded-lg border p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-semibold">
                          {CHANNEL_LABELS[ch]}
                        </span>
                        <div className="flex flex-wrap gap-1.5 text-xs">
                          {provAvailable ? (
                            <Badge variant="secondary">
                              <CheckCircle2Icon className="mr-1 size-3" />
                              Provider ready
                            </Badge>
                          ) : provSim ? (
                            <Badge variant="outline">Simulated</Badge>
                          ) : (
                            <Badge variant="destructive">
                              Provider: {provReason ?? "unavailable"}
                            </Badge>
                          )}
                          {readiness?.subscription_entitlement &&
                          !readiness.subscription_entitlement.enabled ? (
                            <Badge variant="destructive">
                              Entitlement disabled
                            </Badge>
                          ) : null}
                          {ch !== "in_app" && senderReason ? (
                            <Badge variant="outline">
                              Sender: {senderReason}
                            </Badge>
                          ) : null}
                          {tplReason ? (
                            <Badge variant="outline">
                              Template: {tplReason}
                            </Badge>
                          ) : null}
                        </div>
                      </div>

                      {sample ? (
                        <div className="space-y-2 rounded-md border bg-muted/20 p-3 text-sm">
                          {readStringField(sample, "title") ? (
                            <p className="font-medium">
                              {readStringField(sample, "title")}
                            </p>
                          ) : null}
                          {readStringField(sample, "subject") ? (
                            <p className="font-medium">
                              Subject: {readStringField(sample, "subject")}
                            </p>
                          ) : null}
                          {readStringField(sample, "header") ? (
                            <p className="font-medium">
                              {readStringField(sample, "header")}
                            </p>
                          ) : null}
                          {readStringField(sample, "message") ? (
                            <p className="whitespace-pre-wrap">
                              {readStringField(sample, "message")}
                            </p>
                          ) : null}
                          {readStringField(sample, "text") ? (
                            <p className="whitespace-pre-wrap">
                              {readStringField(sample, "text")}
                            </p>
                          ) : null}
                          {readStringField(sample, "body") ? (
                            <p className="whitespace-pre-wrap">
                              {readStringField(sample, "body")}
                            </p>
                          ) : null}
                          {readStringField(sample, "footer") ? (
                            <p className="text-xs text-muted-foreground">
                              {readStringField(sample, "footer")}
                            </p>
                          ) : null}
                          {html ? (
                            <div className="space-y-1">
                              <p className="text-xs text-muted-foreground">
                                Sandboxed HTML preview (scripts disabled)
                              </p>
                              <iframe
                                title={`${ch} message preview`}
                                sandbox=""
                                srcDoc={html}
                                className="h-56 w-full rounded-md border bg-white"
                              />
                            </div>
                          ) : null}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          No rendered sample returned for this channel.
                        </p>
                      )}

                      {smsEstimate ? (
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <Badge variant="outline">
                            {smsEstimate.encoding}
                          </Badge>
                          <span className="tabular-nums">
                            {smsEstimate.units} units · {smsEstimate.segments}{" "}
                            segment{smsEstimate.segments === 1 ? "" : "s"}
                          </span>
                          {smsEstimate.warnings.length > 0 ? (
                            <span className="text-foreground">
                              ({smsEstimate.warnings.join(", ")})
                            </span>
                          ) : null}
                          <span>· Informational only</span>
                        </div>
                      ) : null}
                    </div>
                  )
                })}
              </div>

              {Object.keys(previewResult.exclusion_reasons).length > 0 ? (
                <div className="space-y-2">
                  <p className="text-sm font-medium">Exclusion reasons</p>
                  <div className="divide-y rounded-lg border">
                    {Object.entries(previewResult.exclusion_reasons)
                      .sort((a, b) => b[1] - a[1])
                      .map(([code, count]) => (
                        <div
                          key={code}
                          className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                        >
                          <span>
                            {formatAudienceExclusionReason(code)}{" "}
                            <span className="font-mono text-muted-foreground">
                              ({code})
                            </span>
                          </span>
                          <Badge variant="secondary" className="tabular-nums">
                            {count}
                          </Badge>
                        </div>
                      ))}
                  </div>
                </div>
              ) : null}

              {previewResult.sample_recipients.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-sm font-medium">
                    Sample recipients (masked, up to 5)
                  </p>
                  <div className="divide-y rounded-lg border text-xs">
                    {previewResult.sample_recipients.map((rec, idx) => (
                      <div
                        key={`${rec.recipient_type}-${rec.destination_masked ?? idx}`}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                      >
                        <span>
                          <span className="font-medium capitalize">
                            {rec.recipient_type}
                          </span>{" "}
                          · {rec.destination_masked ?? "in-app / masked"}
                        </span>
                        <Badge variant="outline">
                          {rec.eligibility_status}
                          {rec.eligibility_reason
                            ? ` (${rec.eligibility_reason})`
                            : ""}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}

              <Alert>
                <InfoIcon />
                <AlertDescription className="text-xs">
                  Informational preview only — sample values are not real
                  recipient records, no delivery was created, and external
                  delivery is{" "}
                  {previewResult.external_delivery_enabled
                    ? "enabled"
                    : "disabled on the backend"}
                  .
                </AlertDescription>
              </Alert>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
