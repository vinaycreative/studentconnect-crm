"use client"

import { useMemo, useState } from "react"
import {
  CircleAlertIcon,
  Loader2Icon,
  LockIcon,
  ShieldCheckIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"

import { getMemberErrorMessage } from "../errors"
import { useMemberRoles } from "../hooks/use-member-details"
import { useReplaceMemberRoles } from "../hooks/use-member-mutations"
import type { MemberCapabilities } from "../permissions"
import type {
  InstituteMemberDetail,
  InstituteRoleWithPermissions,
} from "../types"
import { formatMemberFullName } from "./member-status-badge"

type MemberRolesDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  member: InstituteMemberDetail | null
  availableRoles: readonly InstituteRoleWithPermissions[]
  isRolesLoading: boolean
  capabilities: MemberCapabilities
}

function MemberRolesDialogBody({
  member,
  availableRoles,
  isRolesLoading,
  capabilities,
  onOpenChange,
}: {
  member: InstituteMemberDetail
  availableRoles: readonly InstituteRoleWithPermissions[]
  isRolesLoading: boolean
  capabilities: MemberCapabilities
  onOpenChange: (open: boolean) => void
}) {
  const memberRolesQuery = useMemberRoles(member.id, { enabled: true })
  const replaceRolesMutation = useReplaceMemberRoles()

  const initialRoleIds = useMemo(
    () =>
      memberRolesQuery.data
        ? memberRolesQuery.data.roles.map((role) => role.id)
        : member.roles.map((role) => role.id),
    [member.roles, memberRolesQuery.data],
  )

  const [draftRoleIds, setDraftRoleIds] = useState<string[] | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const selectedRoleIds = draftRoleIds ?? initialRoleIds
  const activeRoles = useMemo(
    () => availableRoles.filter((role) => role.status === "active"),
    [availableRoles],
  )

  const isOwnerProtected = capabilities.isOwnerProtectedTarget(member)
  const isInactive = member.status !== "active"
  const isReadOnly =
    !capabilities.canManageMemberRoles(member) || isOwnerProtected || isInactive

  function toggleRole(roleId: string, checked: boolean) {
    setDraftRoleIds((prev) => {
      const current = prev ?? initialRoleIds
      if (checked) {
        return current.includes(roleId) ? current : [...current, roleId]
      }
      return current.filter((id) => id !== roleId)
    })
  }

  async function handleSave() {
    setSubmitError(null)
    try {
      const result = await replaceRolesMutation.mutateAsync({
        memberId: member.id,
        roleIds: Array.from(new Set(selectedRoleIds)),
      })
      toast.success(
        `Updated roles for ${formatMemberFullName(member)} (${result.roles.length} assigned)`,
      )
      onOpenChange(false)
    } catch (error) {
      const message = getMemberErrorMessage(
        error,
        "Couldn't update member roles.",
      )
      setSubmitError(message)
      toast.error(message)
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Manage member roles</DialogTitle>
        <DialogDescription>
          Assign active institute roles to {formatMemberFullName(member)}.
          Effective permissions are the union of active assigned roles.
        </DialogDescription>
      </DialogHeader>

      <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
        {submitError ? (
          <Alert
            variant="destructive"
            className="border-destructive/30 bg-destructive/5"
          >
            <CircleAlertIcon />
            <AlertDescription>{submitError}</AlertDescription>
          </Alert>
        ) : null}

        {isInactive ? (
          <Alert>
            <LockIcon />
            <AlertDescription>
              Only active members can have roles modified.
            </AlertDescription>
          </Alert>
        ) : null}

        {isOwnerProtected ? (
          <Alert>
            <LockIcon />
            <AlertDescription>
              The primary institute owner is protected from non-owner role
              changes.
            </AlertDescription>
          </Alert>
        ) : null}

        {isRolesLoading || memberRolesQuery.isPending ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-12 w-full rounded-lg" />
            ))}
          </div>
        ) : activeRoles.length === 0 ? (
          <div className="rounded-lg border border-dashed px-4 py-6 text-center text-xs text-muted-foreground">
            No active institute roles available to assign.
          </div>
        ) : (
          <div className="space-y-2">
            {activeRoles.map((role) => {
              const checked = selectedRoleIds.includes(role.id)
              const canDelegate = capabilities.canDelegateRole(role)
              const disabled =
                isReadOnly ||
                replaceRolesMutation.isPending ||
                (!checked && !canDelegate)

              return (
                <label
                  key={role.id}
                  className="flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 transition-colors hover:bg-accent/40 has-[button:disabled]:cursor-not-allowed has-[button:disabled]:opacity-70"
                >
                  <Checkbox
                    checked={checked}
                    disabled={disabled}
                    onCheckedChange={(next) =>
                      toggleRole(role.id, Boolean(next))
                    }
                    className="mt-0.5"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-medium">{role.name}</span>
                      {role.system_key ? (
                        <Badge variant="secondary" className="text-[10px]">
                          System
                        </Badge>
                      ) : null}
                      {!canDelegate ? (
                        <Badge variant="outline" className="text-[10px]">
                          Exceeds authority
                        </Badge>
                      ) : null}
                    </div>
                    {role.description ? (
                      <p className="text-xs text-muted-foreground">
                        {role.description}
                      </p>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        {role.permissions.length} permissions
                      </p>
                    )}
                  </div>
                </label>
              )
            })}
          </div>
        )}
      </div>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={replaceRolesMutation.isPending}
          onClick={() => onOpenChange(false)}
        >
          Cancel
        </Button>
        <Button
          type="button"
          disabled={
            isReadOnly ||
            isRolesLoading ||
            memberRolesQuery.isPending ||
            replaceRolesMutation.isPending
          }
          onClick={() => void handleSave()}
        >
          {replaceRolesMutation.isPending ? (
            <>
              <Loader2Icon className="animate-spin" />
              Saving…
            </>
          ) : (
            <>
              <ShieldCheckIcon />
              Save roles
            </>
          )}
        </Button>
      </DialogFooter>
    </>
  )
}

export function MemberRolesDialog({
  open,
  onOpenChange,
  member,
  availableRoles,
  isRolesLoading,
  capabilities,
}: MemberRolesDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {member ? (
          <MemberRolesDialogBody
            key={member.id}
            member={member}
            availableRoles={availableRoles}
            isRolesLoading={isRolesLoading}
            capabilities={capabilities}
            onOpenChange={onOpenChange}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
