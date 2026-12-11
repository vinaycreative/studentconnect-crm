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
import { Textarea } from "@/components/ui/textarea"

import { getSubjectErrorMessage, isSubjectConflictError } from "../errors"
import {
  useCreateSubject,
  useUpdateSubject,
} from "../hooks/use-subject-mutations"
import {
  SUBJECT_DESCRIPTION_MAX_LENGTH,
  SUBJECT_NAME_MAX_LENGTH,
  buildUpdateSubjectPatch,
  subjectFormSchema,
  toCreateSubjectPayload,
} from "../schema"
import type { AcademicSubject, SubjectFormValues } from "../types"
import { SubjectCodeBadge, SubjectStatusBadge } from "./subject-status-badge"

type SubjectFormSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: "create" | "edit"
  subject?: AcademicSubject | null
}

function getDefaultValues(
  mode: "create" | "edit",
  subject?: AcademicSubject | null
): SubjectFormValues {
  if (mode === "edit" && subject) {
    return {
      name: subject.name,
      description: subject.description ?? "",
    }
  }
  return {
    name: "",
    description: "",
  }
}

function SubjectFormContent({
  mode,
  subject,
  onOpenChange,
}: {
  mode: "create" | "edit"
  subject?: AcademicSubject | null
  onOpenChange: (open: boolean) => void
}) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const createMutation = useCreateSubject()
  const updateMutation = useUpdateSubject()

  const isPending = createMutation.isPending || updateMutation.isPending
  const isEdit = mode === "edit" && Boolean(subject)

  const form = useForm<SubjectFormValues>({
    resolver: zodResolver(subjectFormSchema),
    defaultValues: getDefaultValues(mode, subject),
  })

  async function onSubmit(values: SubjectFormValues) {
    setSubmitError(null)
    form.clearErrors()

    try {
      if (isEdit && subject) {
        const patchResult = buildUpdateSubjectPatch(values, subject)
        if (patchResult.kind === "no_changes") {
          setSubmitError("Make at least one change before saving.")
          return
        }
        const updated = await updateMutation.mutateAsync({
          subjectId: subject.id,
          input: patchResult.payload,
        })
        toast.success(`Updated "${updated.name}" (${updated.code})`)
        onOpenChange(false)
        return
      }

      const payload = toCreateSubjectPayload(values)
      const created = await createMutation.mutateAsync(payload)
      toast.success(`Created "${created.name}" (${created.code})`)
      onOpenChange(false)
    } catch (error) {
      const message = getSubjectErrorMessage(
        error,
        isEdit ? "Couldn't update subject." : "Couldn't create subject."
      )
      if (isSubjectConflictError(error)) {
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
              {isEdit ? "Edit subject" : "Create subject"}
            </SheetTitle>
            {isEdit && subject ? (
              <>
                <SubjectCodeBadge code={subject.code} />
                <SubjectStatusBadge status={subject.status} />
              </>
            ) : null}
          </div>
          <SheetDescription>
            {isEdit
              ? "Update subject name or description. Generated subject codes and lifecycle status are managed by the backend."
              : "Subjects belong to the institute-wide academic catalog. A subject code is automatically generated on creation."}
          </SheetDescription>
        </div>
      </SheetHeader>

      <form
        id="subject-form"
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
            <FieldLabel htmlFor="subject-name">Subject name</FieldLabel>
            <Input
              id="subject-name"
              maxLength={SUBJECT_NAME_MAX_LENGTH}
              placeholder="e.g. Organic Chemistry"
              aria-invalid={form.formState.errors.name ? true : undefined}
              disabled={isPending}
              {...form.register("name")}
            />
            <FieldDescription>
              Must be unique within the selected institute (1–160 characters).
            </FieldDescription>
            <FieldError errors={[form.formState.errors.name]} />
          </Field>

          <Field
            data-invalid={form.formState.errors.description ? true : undefined}
          >
            <FieldLabel htmlFor="subject-description">
              Description (optional)
            </FieldLabel>
            <Textarea
              id="subject-description"
              rows={4}
              maxLength={SUBJECT_DESCRIPTION_MAX_LENGTH}
              placeholder="Syllabus scope, learning focus, or catalog notes…"
              aria-invalid={
                form.formState.errors.description ? true : undefined
              }
              disabled={isPending}
              {...form.register("description")}
            />
            <FieldDescription>
              Up to {SUBJECT_DESCRIPTION_MAX_LENGTH} characters. Leave blank to{" "}
              {isEdit ? "clear" : "omit"} the description.
            </FieldDescription>
            <FieldError errors={[form.formState.errors.description]} />
          </Field>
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
              {isEdit ? "Save changes" : "Create subject"}
            </Button>
          </div>
        </SheetFooter>
      </form>
    </>
  )
}

export function SubjectFormSheet({
  open,
  onOpenChange,
  mode,
  subject,
}: SubjectFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg">
        {open ? (
          <SubjectFormContent
            key={`${mode}-${subject?.id ?? "new"}`}
            mode={mode}
            subject={subject}
            onOpenChange={onOpenChange}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
