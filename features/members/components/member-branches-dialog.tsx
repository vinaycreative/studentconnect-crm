"use client"

import { useMemo, useState } from "react"
import {
  Building2Icon,
  CircleAlertIcon,
  Loader2Icon,
  LockIcon,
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
import { useMemberBranchAccess } from "../hooks/use-member-details"
import { useReplaceMemberBranchAccess } from "../hooks/use-member-mutations"
import type { MemberCapabilities } from "../permissions"
import type {
  BranchAccessType,
  BranchSummary,
  InstituteMemberDetail,
} from "../types"
import { formatMemberFullName } from "./member-status-badge"

type MemberBranchesDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  member: InstituteMemberDetail | null
  availableBranches: readonly BranchSummary[]
  isBranchesLoading: boolean
  capabilities: MemberCapabilities
}

function MemberBranchesDialogBody({
  member,
  availableBranches,
  isBranchesLoading,
  capabilities,
  onOpenChange,
}: {
  member: InstituteMemberDetail
  availableBranches: readonly BranchSummary[]
  isBranchesLoading: boolean
  capabilities: MemberCapabilities
  onOpenChange: (open: boolean) => void
}) {
  const branchAccessQuery = useMemberBranchAccess(member.id, { enabled: true })
  const replaceBranchesMutation = useReplaceMemberBranchAccess()

  const initialAccessType: BranchAccessType =
    branchAccessQuery.data?.branch_access_type ?? member.branch_access_type
  const initialBranchIds = useMemo(
    () =>
      branchAccessQuery.data?.assigned_branch_ids ?? member.assigned_branch_ids,
    [branchAccessQuery.data?.assigned_branch_ids, member.assigned_branch_ids],
  )

  const [draftAccessType, setDraftAccessType] =
    useState<BranchAccessType | null>(null)
  const [draftBranchIds, setDraftBranchIds] = useState<string[] | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const accessType = member.is_owner ? "all" : (draftAccessType ?? initialAccessType)
  const selectedBranchIds = draftBranchIds ?? initialBranchIds

  const nonArchivedBranches = useMemo(
    () => availableBranches.filter((branch) => branch.status !== "archived"),
    [availableBranches],
  )

  const isOwnerTarget = member.is_owner
  const isOwnerProtected = capabilities.isOwnerProtectedTarget(member)
  const isArchived = member.status === "archived"
  const isReadOnly =
    !capabilities.canManageMemberBranches(member) ||
    isOwnerProtected ||
    isArchived

  const canChooseAllBranches =
    isOwnerTarget || capabilities.hasAllBranchScope

  function toggleBranch(branchId: string, checked: boolean) {
    setDraftBranchIds((prev) => {
      const current = prev ?? initialBranchIds
      if (checked) {
        return current.includes(branchId) ? current : [...current, branchId]
      }
      return current.filter((id) => id !== branchId)
    })
  }

  async function handleSave() {
    setSubmitError(null)
    try {
      const payload = {
        memberId: member.id,
        branch_access_type: accessType,
        branch_ids:
          accessType === "all" ? [] : Array.from(new Set(selectedBranchIds)),
      }
      await replaceBranchesMutation.mutateAsync(payload)
      toast.success(
        `Updated branch access for ${formatMemberFullName(member)}`,
      )
      onOpenChange(false)
    } catch (error) {
      const message = getMemberErrorMessage(
        error,
        "Couldn't update branch access.",
      )
      setSubmitError(message)
      toast.error(message)
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Manage branch access</DialogTitle>
        <DialogDescription>
          Control whether {formatMemberFullName(member)} can access all
          institute branches or only selected branches.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-4">
        {submitError ? (
          <Alert
            variant="destructive"
            className="border-destructive/30 bg-destructive/5"
          >
            <CircleAlertIcon />
            <AlertDescription>{submitError}</AlertDescription>
          </Alert>
        ) : null}

        {isOwnerTarget ? (
          <Alert>
            <LockIcon />
            <AlertDescription>
              The primary institute owner must retain access to all branches.
            </AlertDescription>
          </Alert>
        ) : null}

        {!capabilities.hasAllBranchScope && !isOwnerTarget ? (
          <Alert>
            <LockIcon />
            <AlertDescription>
              You have selected-branch scope and can only assign branches within
              your own authorized scope.
            </AlertDescription>
          </Alert>
        ) : null}

        {isBranchesLoading || branchAccessQuery.isPending ? (
          <div className="space-y-2">
            <Skeleton className="h-14 w-full rounded-lg" />
            <Skeleton className="h-14 w-full rounded-lg" />
          </div>
        ) : (
          <>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={
                  isReadOnly ||
                  !canChooseAllBranches ||
                  replaceBranchesMutation.isPending
                }
                onClick={() => setDraftAccessType("all")}
                className={`rounded-lg border p-3 text-left transition-colors ${
                  accessType === "all"
                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                    : "hover:bg-accent/40"
                } disabled:cursor-not-allowed disabled:opacity-60`}
              >
                <p className="text-sm font-medium">All branches</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Automatic access to all current and future branches.
                </p>
              </button>

              <button
                type="button"
                disabled={
                  isReadOnly ||
                  isOwnerTarget ||
                  replaceBranchesMutation.isPending
                }
                onClick={() => setDraftAccessType("selected")}
                className={`rounded-lg border p-3 text-left transition-colors ${
                  accessType === "selected"
                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                    : "hover:bg-accent/40"
                } disabled:cursor-not-allowed disabled:opacity-60`}
              >
                <p className="text-sm font-medium">Selected branches</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Restrict access to specific assigned branches.
                </p>
              </button>
            </div>

            {accessType === "selected" ? (
              <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                {nonArchivedBranches.length === 0 ? (
                  <div className="rounded-lg border border-dashed px-4 py-6 text-center text-xs text-muted-foreground">
                    No active or inactive branches available to assign.
                  </div>
                ) : (
                  nonArchivedBranches.map((branch) => {
                    const checked = selectedBranchIds.includes(branch.id)
                    const withinScope = capabilities.canAssignBranch(branch.id)
                    const disabled =
                      isReadOnly ||
                      replaceBranchesMutation.isPending ||
                      !withinScope

                    return (
                      <label
                        key={branch.id}
                        className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2 transition-colors hover:bg-accent/40 has-[button:disabled]:cursor-not-allowed has-[button:disabled]:opacity-65"
                      >
                        <div className="flex items-center gap-3">
                          <Checkbox
                            checked={checked}
                            disabled={disabled}
                            onCheckedChange={(next) =>
                              toggleBranch(branch.id, Boolean(next))
                            }
                          />
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-medium">
                                {branch.name}
                              </span>
                              <span className="font-mono text-xs text-muted-foreground">
                                {branch.code}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {branch.is_default ? (
                            <Badge variant="secondary" className="text-[10px]">
                              Default
                            </Badge>
                          ) : null}
                          {branch.status === "inactive" ? (
                            <Badge variant="outline" className="text-[10px]">
                              Inactive
                            </Badge>
                          ) : null}
                          {!withinScope ? (
                            <Badge variant="outline" className="text-[10px]">
                              Outside scope
                            </Badge>
                          ) : null}
                        </div>
                      </label>
                    )
                  })
                )}
              </div>
            ) : null}
          </>
        )}
      </div>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={replaceBranchesMutation.isPending}
          onClick={() => onOpenChange(false)}
        >
          Cancel
        </Button>
        <Button
          type="button"
          disabled={
            isReadOnly ||
            isOwnerTarget ||
            isBranchesLoading ||
            branchAccessQuery.isPending ||
            replaceBranchesMutation.isPending
          }
          onClick={() => void handleSave()}
        >
          {replaceBranchesMutation.isPending ? (
            <>
              <Loader2Icon className="animate-spin" />
              Saving…
            </>
          ) : (
            <>
              <Building2Icon />
              Save branch access
            </>
          )}
        </Button>
      </DialogFooter>
    </>
  )
}

export function MemberBranchesDialog({
  open,
  onOpenChange,
  member,
  availableBranches,
  isBranchesLoading,
  capabilities,
}: MemberBranchesDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        {member ? (
          <MemberBranchesDialogBody
            key={member.id}
            member={member}
            availableBranches={availableBranches}
            isBranchesLoading={isBranchesLoading}
            capabilities={capabilities}
            onOpenChange={onOpenChange}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
