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

import { getMemberErrorMessage } from "../errors"
import {
  useArchiveMember,
  useDeactivateMember,
  useReactivateMember,
} from "../hooks/use-member-mutations"
import type { InstituteMemberDetail, MemberLifecycleAction } from "../types"
import { formatMemberFullName } from "./member-status-badge"

type MemberLifecycleDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  member: InstituteMemberDetail | null
  action: MemberLifecycleAction | null
  onSuccess?: (updated: InstituteMemberDetail) => void
}

const ACTION_COPY: Record<
  MemberLifecycleAction,
  {
    title: string
    confirmLabel: string
    pendingLabel: string
    description: (name: string) => string
    successMessage: (name: string) => string
    destructive?: boolean
  }
> = {
  deactivate: {
    title: "Deactivate member",
    confirmLabel: "Deactivate member",
    pendingLabel: "Deactivating…",
    description: (name) =>
      `${name} will lose CRM access in this institute until reactivated. Their profile and global authentication account are preserved.`,
    successMessage: (name) => `Deactivated ${name}`,
  },
  reactivate: {
    title: "Reactivate member",
    confirmLabel: "Reactivate member",
    pendingLabel: "Reactivating…",
    description: (name) =>
      `${name} will return to active status and regain authorized CRM access if linked.`,
    successMessage: (name) => `Reactivated ${name}`,
  },
  archive: {
    title: "Archive member",
    confirmLabel: "Archive member",
    pendingLabel: "Archiving…",
    description: (name) =>
      `Archiving ${name} is permanent. Archived members cannot be edited, reactivated, or invited again.`,
    successMessage: (name) => `Archived ${name}`,
    destructive: true,
  },
}

function MemberLifecycleDialogBody({
  member,
  action,
  onOpenChange,
  onSuccess,
}: {
  member: InstituteMemberDetail
  action: MemberLifecycleAction
  onOpenChange: (open: boolean) => void
  onSuccess?: (updated: InstituteMemberDetail) => void
}) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const deactivateMutation = useDeactivateMember()
  const reactivateMutation = useReactivateMember()
  const archiveMutation = useArchiveMember()

  const isPending =
    deactivateMutation.isPending ||
    reactivateMutation.isPending ||
    archiveMutation.isPending

  const copy = ACTION_COPY[action]
  const memberName = formatMemberFullName(member)

  async function handleConfirm() {
    setSubmitError(null)
    try {
      let updated: InstituteMemberDetail
      if (action === "deactivate") {
        updated = await deactivateMutation.mutateAsync(member.id)
      } else if (action === "reactivate") {
        updated = await reactivateMutation.mutateAsync(member.id)
      } else {
        updated = await archiveMutation.mutateAsync(member.id)
      }

      toast.success(copy.successMessage(memberName))
      onOpenChange(false)
      onSuccess?.(updated)
    } catch (error) {
      const message = getMemberErrorMessage(error)
      setSubmitError(message)
      toast.error(message)
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{copy.title}</DialogTitle>
        <DialogDescription>{copy.description(memberName)}</DialogDescription>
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
              {copy.pendingLabel}
            </>
          ) : (
            copy.confirmLabel
          )}
        </Button>
      </DialogFooter>
    </>
  )
}

export function MemberLifecycleDialog({
  open,
  onOpenChange,
  member,
  action,
  onSuccess,
}: MemberLifecycleDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {member && action ? (
          <MemberLifecycleDialogBody
            key={`${member.id}:${action}`}
            member={member}
            action={action}
            onOpenChange={onOpenChange}
            onSuccess={onSuccess}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
