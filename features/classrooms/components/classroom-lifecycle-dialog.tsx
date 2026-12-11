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

import { getClassroomErrorMessage } from "../errors"
import {
  useArchiveClassroom,
  useDeactivateClassroom,
  useReactivateClassroom,
} from "../hooks/use-classroom-mutations"
import type { ClassroomLifecycleAction, InstituteClassroom } from "../types"

type ClassroomLifecycleDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  classroom: InstituteClassroom | null
  action: ClassroomLifecycleAction | null
}

function getActionCopy(
  action: ClassroomLifecycleAction,
  classroom: InstituteClassroom
) {
  switch (action) {
    case "deactivate":
      return {
        title: "Deactivate classroom",
        description: `Deactivate "${classroom.name}" (${classroom.code}) in ${classroom.branch.name}. Inactive classrooms remain visible but are excluded from active lecture scheduling until reactivated.`,
        confirmLabel: "Deactivate classroom",
        destructive: false,
      }
    case "reactivate":
      return {
        title: "Reactivate classroom",
        description: `Reactivate "${classroom.name}" (${classroom.code}) in ${classroom.branch.name} so it returns to active status.`,
        confirmLabel: "Reactivate classroom",
        destructive: false,
      }
    case "archive":
      return {
        title: "Archive classroom",
        description: `Archive "${classroom.name}" (${classroom.code}) in ${classroom.branch.name}. Archived classrooms are excluded from default listings, become read-only, and cannot be restored.`,
        confirmLabel: "Archive classroom",
        destructive: true,
      }
  }
}

function ClassroomLifecycleDialogBody({
  classroom,
  action,
  onOpenChange,
}: {
  classroom: InstituteClassroom
  action: ClassroomLifecycleAction
  onOpenChange: (open: boolean) => void
}) {
  const [submitError, setSubmitError] = useState<string | null>(null)

  const deactivateMutation = useDeactivateClassroom()
  const reactivateMutation = useReactivateClassroom()
  const archiveMutation = useArchiveClassroom()

  const isPending =
    deactivateMutation.isPending ||
    reactivateMutation.isPending ||
    archiveMutation.isPending

  const copy = getActionCopy(action, classroom)

  async function handleConfirm() {
    setSubmitError(null)

    try {
      let updated: InstituteClassroom
      if (action === "deactivate") {
        updated = await deactivateMutation.mutateAsync(classroom.id)
        toast.success(`Deactivated "${updated.name}" (${updated.code})`)
      } else if (action === "reactivate") {
        updated = await reactivateMutation.mutateAsync(classroom.id)
        toast.success(`Reactivated "${updated.name}" (${updated.code})`)
      } else {
        updated = await archiveMutation.mutateAsync(classroom.id)
        toast.success(`Archived "${updated.name}" (${updated.code})`)
      }
      onOpenChange(false)
    } catch (error) {
      const message = getClassroomErrorMessage(
        error,
        "Couldn't update classroom status."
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

export function ClassroomLifecycleDialog({
  open,
  onOpenChange,
  classroom,
  action,
}: ClassroomLifecycleDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open && classroom && action ? (
          <ClassroomLifecycleDialogBody
            key={`${action}:${classroom.id}`}
            classroom={classroom}
            action={action}
            onOpenChange={onOpenChange}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
