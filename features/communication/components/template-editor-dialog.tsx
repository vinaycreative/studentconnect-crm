"use client"

import { useState } from "react"
import { InfoIcon, Loader2Icon } from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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

import { getCommunicationErrorMessage } from "../errors"
import {
  useCreateTemplateVersion,
  useCustomizeTemplate,
  useUpdateDraftTemplate,
} from "../hooks/use-templates"
import type { SafeTemplate, TemplateVariableSpec } from "../templates.types"
import { formatTemplatePlaceholder } from "../templates.utils"

export type TemplateEditorMode = "customize" | "edit" | "new_version"

function readString(content: Record<string, unknown>, key: string): string {
  const val = content[key]
  return typeof val === "string" ? val : ""
}

export function TemplateEditorDialog({
  open,
  mode,
  template,
  variableCatalog,
  onOpenChange,
}: {
  open: boolean
  mode: TemplateEditorMode
  template: SafeTemplate
  variableCatalog: readonly TemplateVariableSpec[]
  onOpenChange: (open: boolean) => void
}) {
  const content = template.content ?? {}

  const [name, setName] = useState(template.name)
  const [language, setLanguage] = useState(template.language)
  const [inAppTitle, setInAppTitle] = useState(readString(content, "title"))
  const [inAppMessage, setInAppMessage] = useState(
    readString(content, "message")
  )
  const [emailSubject, setEmailSubject] = useState(
    readString(content, "subject") || template.subject || ""
  )
  const [emailText, setEmailText] = useState(readString(content, "text"))
  const [emailHtml, setEmailHtml] = useState(readString(content, "html"))
  const [emailPreheader, setEmailPreheader] = useState(
    readString(content, "preheader")
  )
  const [emailHeading, setEmailHeading] = useState(
    readString(content, "heading")
  )
  const [emailUseLayout, setEmailUseLayout] = useState(
    content.use_layout !== false
  )
  const [smsBody, setSmsBody] = useState(readString(content, "body"))
  const [waCategory, setWaCategory] = useState<
    "utility" | "authentication" | "marketing" | "service"
  >(() => {
    const raw = content.category
    return raw === "authentication" || raw === "marketing" || raw === "service"
      ? raw
      : "utility"
  })
  const [waHeader, setWaHeader] = useState(readString(content, "header"))
  const [waBody, setWaBody] = useState(readString(content, "body"))
  const [waFooter, setWaFooter] = useState(readString(content, "footer"))

  const customizeMutation = useCustomizeTemplate()
  const updateMutation = useUpdateDraftTemplate()
  const versionMutation = useCreateTemplateVersion()
  const isPending =
    customizeMutation.isPending ||
    updateMutation.isPending ||
    versionMutation.isPending

  const allowedVars = template.variable_schema
  const mandatorySet = new Set(template.mandatory_variables)

  const handleInsertVariable = (variableId: string) => {
    const token = formatTemplatePlaceholder(variableId)
    if (template.channel === "in_app") {
      setInAppMessage((prev) => `${prev}${prev && !prev.endsWith(" ") ? " " : ""}${token}`)
    } else if (template.channel === "email") {
      setEmailText((prev) => `${prev}${prev && !prev.endsWith(" ") ? " " : ""}${token}`)
    } else if (template.channel === "sms") {
      setSmsBody((prev) => `${prev}${prev && !prev.endsWith(" ") ? " " : ""}${token}`)
    } else {
      setWaBody((prev) => `${prev}${prev && !prev.endsWith(" ") ? " " : ""}${token}`)
    }
  }

  const buildContent = (): {
    content: Record<string, unknown>
    subject: string | null
  } => {
    if (template.channel === "in_app") {
      const actionData = content.action_data
      return {
        subject: null,
        content: {
          title: inAppTitle.trim(),
          message: inAppMessage.trim(),
          ...(actionData ? { action_data: actionData } : {}),
        },
      }
    }
    if (template.channel === "email") {
      return {
        subject: emailSubject.trim() || null,
        content: {
          subject: emailSubject.trim(),
          text: emailText.trim(),
          ...(emailHtml.trim() ? { html: emailHtml } : {}),
          ...(emailPreheader.trim() ? { preheader: emailPreheader.trim() } : {}),
          ...(emailHeading.trim() ? { heading: emailHeading.trim() } : {}),
          use_layout: emailUseLayout,
        },
      }
    }
    if (template.channel === "sms") {
      return {
        subject: null,
        content: {
          body: smsBody.trim(),
          ...(content.variable_mapping
            ? { variable_mapping: content.variable_mapping }
            : {}),
        },
      }
    }
    return {
      subject: null,
      content: {
        category: waCategory,
        ...(waHeader.trim() ? { header: waHeader.trim() } : {}),
        body: waBody.trim(),
        ...(waFooter.trim() ? { footer: waFooter.trim() } : {}),
        ...(Array.isArray(content.buttons) ? { buttons: content.buttons } : {}),
        ...(content.variable_mapping
          ? { variable_mapping: content.variable_mapping }
          : {}),
      },
    }
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (isPending) {
      return
    }
    const { content: nextContent, subject } = buildContent()

    try {
      if (mode === "customize") {
        await customizeMutation.mutateAsync({
          system_template_id: template.id,
          language: language.trim() || "en",
          name: name.trim(),
          subject,
          content: nextContent,
        })
        toast.success("Custom draft created from system template.")
      } else if (mode === "edit") {
        await updateMutation.mutateAsync({
          templateId: template.id,
          payload: {
            expected_revision: template.revision,
            name: name.trim(),
            subject,
            content: nextContent,
          },
        })
        toast.success("Draft template updated.")
      } else {
        await versionMutation.mutateAsync({
          templateId: template.id,
          payload: {
            name: name.trim(),
            subject,
            content: nextContent,
          },
        })
        toast.success("New draft version created. Approvals are not inherited.")
      }
      onOpenChange(false)
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(error, "Could not save template.")
      )
    }
  }

  const titleText =
    mode === "customize"
      ? `Customize: ${template.name}`
      : mode === "edit"
        ? `Edit draft: ${template.name}`
        : `New version: ${template.name}`

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{titleText}</DialogTitle>
          <DialogDescription>
            {mode === "customize"
              ? "Creates an institute-owned draft override without modifying the system template."
              : mode === "new_version"
                ? "Creates a new draft version. Activated templates remain immutable, and provider approvals are never inherited."
                : "Update this draft template before activating it."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field>
              <FieldLabel htmlFor="tpl-name">Template name</FieldLabel>
              <Input
                id="tpl-name"
                required
                maxLength={120}
                disabled={isPending}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
            {mode === "customize" ? (
              <Field>
                <FieldLabel htmlFor="tpl-language">Language</FieldLabel>
                <Input
                  id="tpl-language"
                  required
                  maxLength={5}
                  disabled={isPending}
                  value={language}
                  onChange={(event) => setLanguage(event.target.value)}
                  placeholder="en"
                />
              </Field>
            ) : (
              <Field>
                <FieldLabel>Channel / language</FieldLabel>
                <p className="py-2 text-sm text-muted-foreground">
                  {template.channel.toUpperCase()} · {template.language} · v
                  {template.version_number}
                </p>
              </Field>
            )}
          </div>

          {allowedVars.length > 0 ? (
            <div className="space-y-1.5 rounded-lg border bg-muted/20 p-3">
              <p className="text-xs font-medium text-foreground">
                Insert allowed variables
              </p>
              <div className="flex flex-wrap gap-1.5">
                {allowedVars.map((varId) => {
                  const spec = variableCatalog.find((v) => v.id === varId)
                  const required = mandatorySet.has(varId)
                  return (
                    <button
                      key={varId}
                      type="button"
                      onClick={() => handleInsertVariable(varId)}
                      className="inline-flex items-center gap-1 rounded-md border bg-background px-2 py-1 font-mono text-xs transition-colors hover:bg-accent"
                      title={
                        spec
                          ? `Type: ${spec.type} · Sample: ${spec.sampleValue}`
                          : undefined
                      }
                    >
                      {formatTemplatePlaceholder(varId)}
                      {required ? (
                        <Badge variant="secondary" className="h-4 px-1 text-[10px]">
                          req
                        </Badge>
                      ) : null}
                    </button>
                  )
                })}
              </div>
            </div>
          ) : null}

          {template.channel === "in_app" ? (
            <>
              <Field>
                <FieldLabel htmlFor="tpl-inapp-title">Title</FieldLabel>
                <Input
                  id="tpl-inapp-title"
                  required
                  maxLength={200}
                  disabled={isPending}
                  value={inAppTitle}
                  onChange={(event) => setInAppTitle(event.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="tpl-inapp-message">Message</FieldLabel>
                <Textarea
                  id="tpl-inapp-message"
                  required
                  rows={5}
                  maxLength={2000}
                  disabled={isPending}
                  value={inAppMessage}
                  onChange={(event) => setInAppMessage(event.target.value)}
                />
              </Field>
            </>
          ) : null}

          {template.channel === "email" ? (
            <>
              <Field>
                <FieldLabel htmlFor="tpl-email-subject">Subject</FieldLabel>
                <Input
                  id="tpl-email-subject"
                  required
                  maxLength={200}
                  disabled={isPending}
                  value={emailSubject}
                  onChange={(event) => setEmailSubject(event.target.value)}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="tpl-email-heading">
                    Heading (optional)
                  </FieldLabel>
                  <Input
                    id="tpl-email-heading"
                    maxLength={160}
                    disabled={isPending}
                    value={emailHeading}
                    onChange={(event) => setEmailHeading(event.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="tpl-email-preheader">
                    Preheader (optional)
                  </FieldLabel>
                  <Input
                    id="tpl-email-preheader"
                    maxLength={180}
                    disabled={isPending}
                    value={emailPreheader}
                    onChange={(event) => setEmailPreheader(event.target.value)}
                  />
                </Field>
              </div>
              <Field>
                <FieldLabel htmlFor="tpl-email-text">Plain-text body</FieldLabel>
                <Textarea
                  id="tpl-email-text"
                  required
                  rows={6}
                  maxLength={10000}
                  disabled={isPending}
                  value={emailText}
                  onChange={(event) => setEmailText(event.target.value)}
                />
              </Field>
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <Checkbox
                  checked={emailUseLayout}
                  disabled={isPending}
                  onCheckedChange={(checked) =>
                    setEmailUseLayout(checked === true)
                  }
                />
                <span>Use standard StudentConnect email layout</span>
              </label>
              <Field>
                <FieldLabel htmlFor="tpl-email-html">
                  Custom HTML (optional)
                </FieldLabel>
                <Textarea
                  id="tpl-email-html"
                  rows={4}
                  maxLength={25000}
                  disabled={isPending}
                  value={emailHtml}
                  onChange={(event) => setEmailHtml(event.target.value)}
                  className="font-mono text-xs"
                />
                <FieldDescription>
                  Unsafe tags, scripts, event handlers, and javascript: links
                  are rejected by the backend.
                </FieldDescription>
              </Field>
            </>
          ) : null}

          {template.channel === "sms" ? (
            <Field>
              <FieldLabel htmlFor="tpl-sms-body">SMS body</FieldLabel>
              <Textarea
                id="tpl-sms-body"
                required
                rows={5}
                maxLength={1000}
                disabled={isPending}
                value={smsBody}
                onChange={(event) => setSmsBody(event.target.value)}
              />
              <FieldDescription>
                {smsBody.length} / 1000 characters. Saving locally does not
                register or approve this template with MSG91 or DLT.
              </FieldDescription>
            </Field>
          ) : null}

          {template.channel === "whatsapp" ? (
            <>
              <Field>
                <FieldLabel htmlFor="tpl-wa-cat">WhatsApp category</FieldLabel>
                <Select
                  value={waCategory}
                  disabled={isPending}
                  onValueChange={(value) => {
                    if (
                      value === "utility" ||
                      value === "authentication" ||
                      value === "marketing" ||
                      value === "service"
                    ) {
                      setWaCategory(value)
                    }
                  }}
                >
                  <SelectTrigger id="tpl-wa-cat">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="utility">Utility</SelectItem>
                    <SelectItem value="authentication">Authentication</SelectItem>
                    <SelectItem value="marketing">Marketing</SelectItem>
                    <SelectItem value="service">Service</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field>
                <FieldLabel htmlFor="tpl-wa-header">Header (optional)</FieldLabel>
                <Input
                  id="tpl-wa-header"
                  maxLength={60}
                  disabled={isPending}
                  value={waHeader}
                  onChange={(event) => setWaHeader(event.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="tpl-wa-body">Body</FieldLabel>
                <Textarea
                  id="tpl-wa-body"
                  required
                  rows={5}
                  maxLength={1024}
                  disabled={isPending}
                  value={waBody}
                  onChange={(event) => setWaBody(event.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="tpl-wa-footer">Footer (optional)</FieldLabel>
                <Input
                  id="tpl-wa-footer"
                  maxLength={60}
                  disabled={isPending}
                  value={waFooter}
                  onChange={(event) => setWaFooter(event.target.value)}
                />
              </Field>
              <Alert>
                <InfoIcon />
                <AlertDescription className="text-xs">
                  Saving a local WhatsApp template does not submit or approve it
                  with Meta Cloud API or MSG91.
                </AlertDescription>
              </Alert>
            </>
          ) : null}

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? <Loader2Icon className="animate-spin" /> : null}
              {mode === "customize"
                ? "Create draft override"
                : mode === "edit"
                  ? "Save draft"
                  : "Create version"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
