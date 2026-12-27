"use client"

import { useState } from "react"
import { InfoIcon, Loader2Icon, PlayIcon } from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"

import { getCommunicationErrorMessage } from "../errors"
import { usePreviewTemplate } from "../hooks/use-templates"
import type {
  PreviewTemplateResult,
  SafeTemplate,
} from "../templates.types"

export function TemplatePreviewDialog({
  open,
  template,
  onOpenChange,
}: {
  open: boolean
  template: SafeTemplate
  onOpenChange: (open: boolean) => void
}) {
  const [overrides, setOverrides] = useState<Record<string, string>>({})
  const [result, setResult] = useState<PreviewTemplateResult | null>(null)
  const previewMutation = usePreviewTemplate()

  const handleRender = async () => {
    const variables: Record<string, string> = {}
    for (const [key, val] of Object.entries(overrides)) {
      if (val.trim().length > 0) {
        variables[key] = val.trim()
      }
    }
    try {
      const rendered = await previewMutation.mutateAsync({
        templateId: template.id,
        payload: {
          ...(Object.keys(variables).length > 0 ? { variables } : {}),
        },
      })
      setResult(rendered)
    } catch (error) {
      toast.error(
        getCommunicationErrorMessage(error, "Could not render preview.")
      )
    }
  }

  const rendered = result?.rendered ?? null
  const renderedHtml =
    rendered && typeof rendered.html === "string" ? rendered.html : null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Preview: {template.name}</DialogTitle>
          <DialogDescription>
            {template.channel.toUpperCase()} · {template.language} · v
            {template.version_number}. Uses backend template rendering with
            sample values only.
          </DialogDescription>
        </DialogHeader>

        <Alert>
          <InfoIcon />
          <AlertDescription className="text-xs">
            Informational preview only — sample values are not real recipient
            data, and no message or delivery record is created.
          </AlertDescription>
        </Alert>

        {template.variable_schema.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {template.variable_schema.map((key) => (
              <Field key={key}>
                <FieldLabel htmlFor={`preview-var-${key}`} className="font-mono text-xs">
                  {key}
                </FieldLabel>
                <Input
                  id={`preview-var-${key}`}
                  placeholder="Optional sample override"
                  value={overrides[key] ?? ""}
                  onChange={(event) =>
                    setOverrides((current) => ({
                      ...current,
                      [key]: event.target.value,
                    }))
                  }
                />
              </Field>
            ))}
          </div>
        ) : null}

        <div className="flex justify-end">
          <Button
            type="button"
            size="sm"
            disabled={previewMutation.isPending}
            onClick={() => void handleRender()}
          >
            {previewMutation.isPending ? (
              <Loader2Icon className="animate-spin" />
            ) : (
              <PlayIcon />
            )}
            Render preview
          </Button>
        </div>

        {rendered ? (
          <div className="space-y-3 rounded-lg border bg-muted/20 p-4 text-sm">
            {typeof rendered.title === "string" ? (
              <div>
                <p className="text-xs text-muted-foreground">Title</p>
                <p className="font-medium">{rendered.title}</p>
              </div>
            ) : null}
            {typeof rendered.subject === "string" ? (
              <div>
                <p className="text-xs text-muted-foreground">Subject</p>
                <p className="font-medium">{rendered.subject}</p>
              </div>
            ) : null}
            {typeof rendered.header === "string" ? (
              <div>
                <p className="text-xs text-muted-foreground">Header</p>
                <p className="font-medium">{rendered.header}</p>
              </div>
            ) : null}
            {typeof rendered.message === "string" ? (
              <div>
                <p className="text-xs text-muted-foreground">Message</p>
                <p className="whitespace-pre-wrap">{rendered.message}</p>
              </div>
            ) : null}
            {typeof rendered.text === "string" ? (
              <div>
                <p className="text-xs text-muted-foreground">Text</p>
                <p className="whitespace-pre-wrap">{rendered.text}</p>
              </div>
            ) : null}
            {typeof rendered.body === "string" ? (
              <div>
                <p className="text-xs text-muted-foreground">Body</p>
                <p className="whitespace-pre-wrap">{rendered.body}</p>
              </div>
            ) : null}
            {typeof rendered.footer === "string" ? (
              <div>
                <p className="text-xs text-muted-foreground">Footer</p>
                <p className="text-xs text-muted-foreground">
                  {rendered.footer}
                </p>
              </div>
            ) : null}
            {renderedHtml ? (
              <div className="space-y-1.5">
                <p className="text-xs text-muted-foreground">
                  Sandboxed HTML preview (scripts disabled)
                </p>
                <iframe
                  title="Email template preview"
                  sandbox=""
                  srcDoc={renderedHtml}
                  className="h-64 w-full rounded-md border bg-white"
                />
              </div>
            ) : null}
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
