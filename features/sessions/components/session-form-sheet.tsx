"use client"

import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlertIcon, Loader2Icon } from "lucide-react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"

import {
  getAcademicSessionErrorMessage,
  isSessionNameConflictError,
} from "../errors"
import {
  useCreateAcademicSession,
  useUpdateAcademicSession,
} from "../hooks/use-academic-session-mutations"
import {
  SESSION_NAME_MAX_LENGTH,
  buildUpdateSessionPatch,
  sessionFormSchema,
  toCreateSessionPayload,
} from "../schema"
import type { AcademicSession, AcademicSessionFormValues } from "../types"
import { AcademicSessionStatusBadge } from "./session-status-badge"

type AcademicSessionFormSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: "create" | "edit"
  session?: AcademicSession | null
}

function getDefaultValues(
  mode: "create" | "edit",
  session?: AcademicSession | null
): AcademicSessionFormValues {
  if (mode === "edit" && session) {
    return {
      name: session.name,
      start_date: session.start_date,
      end_date: session.end_date,
    }
  }
  return {
    name: "",
    start_date: "",
    end_date: "",
  }
}

function AcademicSessionFormContent({
  mode,
  session,
  onOpenChange,
}: {
  mode: "create" | "edit"
  session?: AcademicSession | null
  onOpenChange: (open: boolean) => void
}) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const createMutation = useCreateAcademicSession()
  const updateMutation = useUpdateAcademicSession()

  const isPending = createMutation.isPending || updateMutation.isPending
  const isEdit = mode === "edit" && Boolean(session)

  const form = useForm<AcademicSessionFormValues>({
    resolver: zodResolver(sessionFormSchema),
    defaultValues: getDefaultValues(mode, session),
  })

  async function onSubmit(values: AcademicSessionFormValues) {
    setSubmitError(null)
    form.clearErrors()

    try {
      if (isEdit && session) {
        const patchResult = buildUpdateSessionPatch(values, session)
        if (patchResult.kind === "no_changes") {
          setSubmitError("Make at least one change before saving.")
          return
        }
        const updated = await updateMutation.mutateAsync({
          sessionId: session.id,
          input: patchResult.payload,
        })
        toast.success(`Updated "${updated.name}"`)
        onOpenChange(false)
        return
      }

      const payload = toCreateSessionPayload(values)
      const created = await createMutation.mutateAsync(payload)
      toast.success(`Created "${created.name}" (${created.status})`)
      onOpenChange(false)
    } catch (error) {
      const message = getAcademicSessionErrorMessage(
        error,
        isEdit
          ? "Couldn't update academic session."
          : "Couldn't create academic session."
      )
      if (isSessionNameConflictError(error)) {
        form.setError("name", { type: "server", message })
        form.setFocus("name")
        toast.error(message)
        return
      }
      setSubmitError(message)
      toast.error(message)
    }
  }

  return (
    <>
      <SheetHeader className="border-b pb-4">
        <div className="space-y-1.5 pr-8">
          <div className="flex flex-wrap items-center gap-2">
            <SheetTitle>
              {isEdit ? "Edit academic session" : "Create academic session"}
            </SheetTitle>
            {isEdit && session ? (
              <AcademicSessionStatusBadge status={session.status} />
            ) : null}
          </div>
          <SheetDescription>
            {isEdit
              ? "Update session name or dates. Lifecycle status is managed through dedicated actions."
              : "Academic sessions are institute-wide and may overlap with existing sessions. Initial status is assigned by the server."}
          </SheetDescription>
        </div>
      </SheetHeader>

      <form
        id="academic-session-form"
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-1 flex-col overflow-hidden"
        noValidate
      >
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-2">
          {submitError ? (
            <Alert
              variant="destructive"
              className="border-destructive/30 bg-destructive/5"
            >
              <CircleAlertIcon />
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}

          <Field data-invalid={form.formState.errors.name ? true : undefined}>
            <FieldLabel htmlFor="academic-session-name">Session name</FieldLabel>
            <Input
              id="academic-session-name"
              maxLength={SESSION_NAME_MAX_LENGTH}
              placeholder="e.g. Academic Year 2026–27"
              aria-invalid={form.formState.errors.name ? true : undefined}
              disabled={isPending}
              {...form.register("name")}
            />
            <FieldDescription>
              Must be unique within the selected institute (1–160 characters).
            </FieldDescription>
            <FieldError errors={[form.formState.errors.name]} />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              data-invalid={
                form.formState.errors.start_date ? true : undefined
              }
            >
              <FieldLabel htmlFor="academic-session-start-date">
                Start date
              </FieldLabel>
              <Input
                id="academic-session-start-date"
                type="date"
                aria-invalid={
                  form.formState.errors.start_date ? true : undefined
                }
                disabled={isPending}
                {...form.register("start_date")}
              />
              <FieldError errors={[form.formState.errors.start_date]} />
            </Field>

            <Field
              data-invalid={form.formState.errors.end_date ? true : undefined}
            >
              <FieldLabel htmlFor="academic-session-end-date">
                End date
              </FieldLabel>
              <Input
                id="academic-session-end-date"
                type="date"
                aria-invalid={
                  form.formState.errors.end_date ? true : undefined
                }
                disabled={isPending}
                {...form.register("end_date")}
              />
              <FieldDescription>
                Must be on or after the start date.
              </FieldDescription>
              <FieldError errors={[form.formState.errors.end_date]} />
            </Field>
          </div>
        </div>

        <SheetFooter className="border-t pt-4">
          <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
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
              {isEdit ? "Save changes" : "Create session"}
            </Button>
          </div>
        </SheetFooter>
      </form>
    </>
  )
}

export function AcademicSessionFormSheet({
  open,
  onOpenChange,
  mode,
  session,
}: AcademicSessionFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg">
        {open ? (
          <AcademicSessionFormContent
            key={`${mode}-${session?.id ?? "new"}`}
            mode={mode}
            session={session}
            onOpenChange={onOpenChange}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
