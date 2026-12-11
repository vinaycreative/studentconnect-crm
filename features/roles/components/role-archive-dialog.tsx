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

import { getRoleErrorMessage } from "../errors"
import { useArchiveRole } from "../hooks/use-role-mutations"
import type { InstituteRoleWithPermissions } from "../types"

type RoleArchiveDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  role: InstituteRoleWithPermissions | null
  onSuccess?: (role: InstituteRoleWithPermissions) => void
}

function RoleArchiveDialogBody({
  role,
  onOpenChange,
  onSuccess,
}: {
  role: InstituteRoleWithPermissions
  onOpenChange: (open: boolean) => void
  onSuccess?: (role: InstituteRoleWithPermissions) => void
}) {
  const [actionError, setActionError] = useState<string | null>(null)
  const archiveMutation = useArchiveRole()

  async function handleConfirm() {
    setActionError(null)
    try {
      const archived = await archiveMutation.mutateAsync(role.id)
      toast.success(`Archived role ${archived.name}`)
      onSuccess?.(archived)
      onOpenChange(false)
    } catch (error) {
      const message = getRoleErrorMessage(error, "Couldn't archive role.")
      setActionError(message)
      toast.error(message)
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Archive role</DialogTitle>
        <DialogDescription>
          Archive <strong>{role.name}</strong>? Archived custom roles cannot be
          edited or assigned to members, and roles currently assigned to active
          members cannot be archived.
        </DialogDescription>
      </DialogHeader>

      {actionError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertDescription>{actionError}</AlertDescription>
        </Alert>
      ) : null}

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={archiveMutation.isPending}
          onClick={() => onOpenChange(false)}
        >
          Cancel
        </Button>
        <Button
          type="button"
          variant="destructive"
          disabled={archiveMutation.isPending}
          onClick={() => void handleConfirm()}
        >
          {archiveMutation.isPending ? (
            <Loader2Icon className="animate-spin" />
          ) : null}
          Archive role
        </Button>
      </DialogFooter>
    </>
  )
}

export function RoleArchiveDialog({
  open,
  onOpenChange,
  role,
  onSuccess,
}: RoleArchiveDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {open && role ? (
          <RoleArchiveDialogBody
            key={role.id}
            role={role}
            onOpenChange={onOpenChange}
            onSuccess={onSuccess}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
