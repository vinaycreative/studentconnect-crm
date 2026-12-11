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

import { getBatchErrorMessage } from "../errors"
import {
  useActivateBatch,
  useArchiveBatch,
  useCancelBatch,
  useCompleteBatch,
} from "../hooks/use-batch-mutations"
import type { AcademicBatch, BatchLifecycleAction } from "../types"

type BatchLifecycleDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  batch: AcademicBatch | null
  action: BatchLifecycleAction | null
}

function getActionCopy(action: BatchLifecycleAction, batch: AcademicBatch) {
  switch (action) {
    case "activate":
      return {
        title: "Activate batch",
        description: `Activate "${batch.name}" (${batch.code}) in ${batch.branch.name} so it transitions from upcoming to active.`,
        confirmLabel: "Activate batch",
        destructive: false,
      }
    case "complete":
      return {
        title: "Complete batch",
        description: `Mark "${batch.name}" (${batch.code}) as completed. Completed batches cannot be modified or reactivated, can only be archived, and are not assignable to new academic operations.`,
        confirmLabel: "Complete batch",
        destructive: false,
      }
    case "cancel":
      return {
        title: "Cancel batch",
        description: `Cancel "${batch.name}" (${batch.code}) in ${batch.branch.name}. Cancelled batches cannot be modified, can only be archived, and cannot receive new academic assignments.`,
        confirmLabel: "Cancel batch",
        destructive: true,
      }
    case "archive":
      return {
        title: "Archive batch",
        description: `Archive "${batch.name}" (${batch.code}) in ${batch.branch.name}. Archived batches are excluded from default listings, become read-only, and cannot be restored.`,
        confirmLabel: "Archive batch",
        destructive: true,
      }
  }
}

function BatchLifecycleDialogBody({
  batch,
  action,
  onOpenChange,
}: {
  batch: AcademicBatch
  action: BatchLifecycleAction
  onOpenChange: (open: boolean) => void
}) {
  const [submitError, setSubmitError] = useState<string | null>(null)

  const activateMutation = useActivateBatch()
  const completeMutation = useCompleteBatch()
  const cancelMutation = useCancelBatch()
  const archiveMutation = useArchiveBatch()

  const isPending =
    activateMutation.isPending ||
    completeMutation.isPending ||
    cancelMutation.isPending ||
    archiveMutation.isPending

  const copy = getActionCopy(action, batch)

  async function handleConfirm() {
    setSubmitError(null)

    try {
      let updated: AcademicBatch
      if (action === "activate") {
        updated = await activateMutation.mutateAsync(batch.id)
        toast.success(`Activated "${updated.name}" (${updated.code})`)
      } else if (action === "complete") {
        updated = await completeMutation.mutateAsync(batch.id)
        toast.success(`Completed "${updated.name}" (${updated.code})`)
      } else if (action === "cancel") {
        updated = await cancelMutation.mutateAsync(batch.id)
        toast.success(`Cancelled "${updated.name}" (${updated.code})`)
      } else {
        updated = await archiveMutation.mutateAsync(batch.id)
        toast.success(`Archived "${updated.name}" (${updated.code})`)
      }
      onOpenChange(false)
    } catch (error) {
      const message = getBatchErrorMessage(
        error,
        "Couldn't update batch status."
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
          Close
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

export function BatchLifecycleDialog({
  open,
  onOpenChange,
  batch,
  action,
}: BatchLifecycleDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open && batch && action ? (
          <BatchLifecycleDialogBody
            key={`${action}:${batch.id}`}
            batch={batch}
            action={action}
            onOpenChange={onOpenChange}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
