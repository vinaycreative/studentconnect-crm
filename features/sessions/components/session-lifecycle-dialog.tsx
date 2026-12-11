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

import { getAcademicSessionErrorMessage } from "../errors"
import {
  useActivateAcademicSession,
  useArchiveAcademicSession,
  useCompleteAcademicSession,
} from "../hooks/use-academic-session-mutations"
import type {
  AcademicSession,
  AcademicSessionLifecycleAction,
} from "../types"

type AcademicSessionLifecycleDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  session: AcademicSession | null
  action: AcademicSessionLifecycleAction | null
}

function getActionCopy(
  action: AcademicSessionLifecycleAction,
  session: AcademicSession
) {
  switch (action) {
    case "activate":
      return {
        title: "Activate academic session",
        description: `Request activation for "${session.name}". Other active sessions in this institute will remain untouched.`,
        confirmLabel: "Activate session",
        destructive: false,
      }
    case "complete":
      return {
        title: "Complete academic session",
        description: `Mark "${session.name}" as completed. Completed sessions cannot transition back to active or upcoming and cannot be assigned to new batches.`,
        confirmLabel: "Complete session",
        destructive: false,
      }
    case "archive":
      return {
        title: "Archive academic session",
        description: `Archive "${session.name}". Archived sessions are excluded from the default listing, cannot be modified, and cannot be restored.`,
        confirmLabel: "Archive session",
        destructive: true,
      }
  }
}

function AcademicSessionLifecycleDialogBody({
  session,
  action,
  onOpenChange,
}: {
  session: AcademicSession
  action: AcademicSessionLifecycleAction
  onOpenChange: (open: boolean) => void
}) {
  const [submitError, setSubmitError] = useState<string | null>(null)

  const activateMutation = useActivateAcademicSession()
  const completeMutation = useCompleteAcademicSession()
  const archiveMutation = useArchiveAcademicSession()

  const isPending =
    activateMutation.isPending ||
    completeMutation.isPending ||
    archiveMutation.isPending

  const copy = getActionCopy(action, session)

  async function handleConfirm() {
    setSubmitError(null)

    try {
      let updated: AcademicSession
      if (action === "activate") {
        updated = await activateMutation.mutateAsync(session.id)
        toast.success(`Activated "${updated.name}"`)
      } else if (action === "complete") {
        updated = await completeMutation.mutateAsync(session.id)
        toast.success(`Completed "${updated.name}"`)
      } else {
        updated = await archiveMutation.mutateAsync(session.id)
        toast.success(`Archived "${updated.name}"`)
      }
      onOpenChange(false)
    } catch (error) {
      const message = getAcademicSessionErrorMessage(
        error,
        "Couldn't update academic session status."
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

export function AcademicSessionLifecycleDialog({
  open,
  onOpenChange,
  session,
  action,
}: AcademicSessionLifecycleDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open && session && action ? (
          <AcademicSessionLifecycleDialogBody
            key={`${action}:${session.id}`}
            session={session}
            action={action}
            onOpenChange={onOpenChange}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
