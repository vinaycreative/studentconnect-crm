"use client"

import { useState } from "react"
import { CircleAlertIcon, Loader2Icon } from "lucide-react"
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

import { getSubjectErrorMessage } from "../errors"
import {
  useArchiveSubject,
  useDeactivateSubject,
  useReactivateSubject,
} from "../hooks/use-subject-mutations"
import type { AcademicSubject, SubjectLifecycleAction } from "../types"

type SubjectLifecycleDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  subject: AcademicSubject | null
  action: SubjectLifecycleAction | null
}

function getActionCopy(
  action: SubjectLifecycleAction,
  subject: AcademicSubject
) {
  switch (action) {
    case "deactivate":
      return {
        title: "Deactivate subject",
        description: `Deactivate "${subject.name}" (${subject.code}). Inactive subjects remain visible in the catalog but cannot be assigned to new academic associations until reactivated.`,
        confirmLabel: "Deactivate subject",
        destructive: false,
      }
    case "reactivate":
      return {
        title: "Reactivate subject",
        description: `Reactivate "${subject.name}" (${subject.code}) so it returns to active status and can be used in academic associations.`,
        confirmLabel: "Reactivate subject",
        destructive: false,
      }
    case "archive":
      return {
        title: "Archive subject",
        description: `Archive "${subject.name}" (${subject.code}). Archived subjects are excluded from default listings, become read-only, and cannot be restored.`,
        confirmLabel: "Archive subject",
        destructive: true,
      }
  }
}

function SubjectLifecycleDialogBody({
  subject,
  action,
  onOpenChange,
}: {
  subject: AcademicSubject
  action: SubjectLifecycleAction
  onOpenChange: (open: boolean) => void
}) {
  const [submitError, setSubmitError] = useState<string | null>(null)

  const deactivateMutation = useDeactivateSubject()
  const reactivateMutation = useReactivateSubject()
  const archiveMutation = useArchiveSubject()

  const isPending =
    deactivateMutation.isPending ||
    reactivateMutation.isPending ||
    archiveMutation.isPending

  const copy = getActionCopy(action, subject)

  async function handleConfirm() {
    setSubmitError(null)

    try {
      let updated: AcademicSubject
      if (action === "deactivate") {
        updated = await deactivateMutation.mutateAsync(subject.id)
        toast.success(`Deactivated "${updated.name}" (${updated.code})`)
      } else if (action === "reactivate") {
        updated = await reactivateMutation.mutateAsync(subject.id)
        toast.success(`Reactivated "${updated.name}" (${updated.code})`)
      } else {
        updated = await archiveMutation.mutateAsync(subject.id)
        toast.success(`Archived "${updated.name}" (${updated.code})`)
      }
      onOpenChange(false)
    } catch (error) {
      const message = getSubjectErrorMessage(
        error,
        "Couldn't update subject status."
      )
      setSubmitError(message)
      toast.error(message)
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{copy.title}</DialogTitle>
        <DialogDescription>{copy.description}</DialogDescription>
      </DialogHeader>

      {submitError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertDescription>{submitError}</AlertDescription>
        </Alert>
      ) : null}

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={() => onOpenChange(false)}
        >
          Cancel
        </Button>
        <Button
          type="button"
          variant={copy.destructive ? "destructive" : "default"}
          disabled={isPending}
          onClick={() => void handleConfirm()}
        >
          {isPending ? (
            <>
              <Loader2Icon className="animate-spin" />
              Processing…
            </>
          ) : (
            copy.confirmLabel
          )}
        </Button>
      </DialogFooter>
    </>
  )
}

export function SubjectLifecycleDialog({
  open,
  onOpenChange,
  subject,
  action,
}: SubjectLifecycleDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open && subject && action ? (
          <SubjectLifecycleDialogBody
            key={`${action}:${subject.id}`}
            subject={subject}
            action={action}
            onOpenChange={onOpenChange}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
