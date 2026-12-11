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
import { formatMemberFullName } from "@/features/members"

import { getProfessorErrorMessage } from "../errors"
import {
  useArchiveProfessor,
  useDeactivateProfessor,
  useReactivateProfessor,
} from "../hooks/use-professor-mutations"
import type {
  InstituteProfessorDetail,
  ProfessorLifecycleAction,
} from "../types"

type ProfessorLifecycleDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  professor: InstituteProfessorDetail | null
  action: ProfessorLifecycleAction | null
}

function getActionCopy(
  action: ProfessorLifecycleAction,
  professor: InstituteProfessorDetail,
) {
  const displayName = `${formatMemberFullName(professor.member)} (${professor.professor_code})`
  switch (action) {
    case "deactivate":
      return {
        title: "Deactivate professor profile",
        description: `Mark ${displayName} as inactive. This only updates the professor profile status and does not change the linked member status, employee status, or CRM login access.`,
        confirmLabel: "Deactivate professor",
        destructive: false,
      }
    case "reactivate":
      return {
        title: "Reactivate professor profile",
        description: `Restore ${displayName} to active professor status. Requires an active linked member profile and eligible subscription.`,
        confirmLabel: "Reactivate professor",
        destructive: false,
      }
    case "archive":
      return {
        title: "Archive professor profile",
        description: `Archive ${displayName}. Archived professor profiles are permanently read-only and cannot be edited or reactivated later.`,
        confirmLabel: "Archive professor",
        destructive: true,
      }
  }
}

function ProfessorLifecycleDialogBody({
  professor,
  action,
  onOpenChange,
}: {
  professor: InstituteProfessorDetail
  action: ProfessorLifecycleAction
  onOpenChange: (open: boolean) => void
}) {
  const [submitError, setSubmitError] = useState<string | null>(null)

  const deactivateMutation = useDeactivateProfessor()
  const reactivateMutation = useReactivateProfessor()
  const archiveMutation = useArchiveProfessor()

  const isPending =
    deactivateMutation.isPending ||
    reactivateMutation.isPending ||
    archiveMutation.isPending

  const copy = getActionCopy(action, professor)

  async function handleConfirm() {
    setSubmitError(null)

    try {
      let updated: InstituteProfessorDetail
      if (action === "deactivate") {
        updated = await deactivateMutation.mutateAsync(professor.id)
        toast.success(`Deactivated ${updated.professor_code}`)
      } else if (action === "reactivate") {
        updated = await reactivateMutation.mutateAsync(professor.id)
        toast.success(`Reactivated ${updated.professor_code}`)
      } else {
        updated = await archiveMutation.mutateAsync(professor.id)
        toast.success(`Archived ${updated.professor_code}`)
      }
      onOpenChange(false)
    } catch (error) {
      const message = getProfessorErrorMessage(
        error,
        "Couldn't update professor status.",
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

export function ProfessorLifecycleDialog({
  open,
  onOpenChange,
  professor,
  action,
}: ProfessorLifecycleDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open && professor && action ? (
          <ProfessorLifecycleDialogBody
            key={`${action}:${professor.id}`}
            professor={professor}
            action={action}
            onOpenChange={onOpenChange}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
