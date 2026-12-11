"use client"

import { useMemo, useState } from "react"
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
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"

import {
  getBranchErrorMessage,
  isReplacementRequiredError,
} from "../errors"
import {
  useActivateBranch,
  useArchiveBranch,
  useDeactivateBranch,
  useSetDefaultBranch,
} from "../hooks/use-branch-mutations"
import { useEligibleReplacementBranches } from "../hooks/use-branches"
import type { BranchLifecycleAction, InstituteBranch } from "../types"

type BranchLifecycleDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  branch: InstituteBranch | null
  action: BranchLifecycleAction | null
  onSuccess?: (branch: InstituteBranch, action: BranchLifecycleAction) => void
}

const ACTION_COPY: Record<
  BranchLifecycleAction,
  {
    title: string
    confirmLabel: string
    variant: "default" | "destructive"
    getDescription: (branch: InstituteBranch) => string
    successMessage: (branch: InstituteBranch) => string
  }
> = {
  activate: {
    title: "Activate branch",
    confirmLabel: "Activate branch",
    variant: "default",
    getDescription: (branch) =>
      `Reactivate ${branch.name} (${branch.code}) so it can be used for institute operations.`,
    successMessage: (branch) => `Activated ${branch.name}`,
  },
  deactivate: {
    title: "Deactivate branch",
    confirmLabel: "Deactivate branch",
    variant: "destructive",
    getDescription: (branch) =>
      branch.is_default
        ? `${branch.name} (${branch.code}) is currently the default branch. Choose an active replacement branch before deactivating it.`
        : `Deactivate ${branch.name} (${branch.code})? It can be reactivated later if needed.`,
    successMessage: (branch) => `Deactivated ${branch.name}`,
  },
  archive: {
    title: "Archive branch",
    confirmLabel: "Archive branch",
    variant: "destructive",
    getDescription: (branch) =>
      branch.is_default
        ? `${branch.name} (${branch.code}) is currently the default branch. Choose an active replacement branch first. Archived branches cannot be edited or reactivated.`
        : `Archive ${branch.name} (${branch.code})? Archived branches cannot be edited, reactivated, or assigned.`,
    successMessage: (branch) => `Archived ${branch.name}`,
  },
  set_default: {
    title: "Set default branch",
    confirmLabel: "Set as default",
    variant: "default",
    getDescription: (branch) =>
      `Make ${branch.name} (${branch.code}) the default branch for this institute?`,
    successMessage: (branch) => `${branch.name} is now the default branch`,
  },
}

function BranchLifecycleDialogBody({
  branch,
  action,
  onOpenChange,
  onSuccess,
}: {
  branch: InstituteBranch
  action: BranchLifecycleAction
  onOpenChange: (open: boolean) => void
  onSuccess?: (branch: InstituteBranch, action: BranchLifecycleAction) => void
}) {
  const [replacementBranchId, setReplacementBranchId] = useState<string>("")
  const [forcedReplacement, setForcedReplacement] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const activateMutation = useActivateBranch()
  const deactivateMutation = useDeactivateBranch()
  const archiveMutation = useArchiveBranch()
  const setDefaultMutation = useSetDefaultBranch()

  const isPending =
    activateMutation.isPending ||
    deactivateMutation.isPending ||
    archiveMutation.isPending ||
    setDefaultMutation.isPending

  const supportsReplacement =
    action === "deactivate" || action === "archive"
  const needsReplacement =
    supportsReplacement && (branch.is_default || forcedReplacement)

  const replacementsQuery = useEligibleReplacementBranches(branch.id, {
    enabled: needsReplacement,
  })
  const eligibleReplacements = useMemo(
    () => replacementsQuery.data ?? [],
    [replacementsQuery.data]
  )

  const effectiveReplacementBranchId =
    replacementBranchId ||
    (needsReplacement && eligibleReplacements.length === 1
      ? eligibleReplacements[0].id
      : "")

  const copy = ACTION_COPY[action]

  async function handleConfirm() {
    if (needsReplacement && !effectiveReplacementBranchId) {
      setActionError("Select an eligible active replacement branch first.")
      return
    }

    setActionError(null)

    try {
      let updated: InstituteBranch
      switch (action) {
        case "activate":
          updated = await activateMutation.mutateAsync(branch.id)
          break
        case "deactivate":
          updated = await deactivateMutation.mutateAsync({
            branchId: branch.id,
            replacementBranchId: needsReplacement
              ? effectiveReplacementBranchId
              : undefined,
          })
          break
        case "archive":
          updated = await archiveMutation.mutateAsync({
            branchId: branch.id,
            replacementBranchId: needsReplacement
              ? effectiveReplacementBranchId
              : undefined,
          })
          break
        case "set_default":
          updated = await setDefaultMutation.mutateAsync(branch.id)
          break
      }

      toast.success(copy.successMessage(updated))
      onSuccess?.(updated, action)
      onOpenChange(false)
    } catch (error) {
      if (isReplacementRequiredError(error)) {
        setForcedReplacement(true)
      }
      const message = getBranchErrorMessage(error)
      setActionError(message)
      toast.error(message)
    }
  }

  const selectedReplacementLabel = eligibleReplacements.find(
    (item) => item.id === effectiveReplacementBranchId
  )

  return (
    <>
      <DialogHeader>
        <DialogTitle>{copy.title}</DialogTitle>
        <DialogDescription>{copy.getDescription(branch)}</DialogDescription>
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

      {needsReplacement ? (
        <Field>
          <FieldLabel htmlFor="replacement-branch-select">
            Replacement default branch
          </FieldLabel>
          {replacementsQuery.isPending ? (
            <Skeleton className="h-8 w-full" />
          ) : replacementsQuery.isError ? (
            <Alert
              variant="destructive"
              className="border-destructive/30 bg-destructive/5"
            >
              <CircleAlertIcon />
              <AlertDescription>
                {getBranchErrorMessage(
                  replacementsQuery.error,
                  "Unable to load eligible active replacement branches."
                )}
              </AlertDescription>
            </Alert>
          ) : eligibleReplacements.length === 0 ? (
            <Alert>
              <CircleAlertIcon />
              <AlertDescription>
                No other active branch is available in this institute. Create or
                activate another branch before proceeding.
              </AlertDescription>
            </Alert>
          ) : (
            <Select
              value={effectiveReplacementBranchId}
              onValueChange={(value) => {
                setReplacementBranchId(value ?? "")
                setActionError(null)
              }}
              disabled={isPending}
            >
              <SelectTrigger id="replacement-branch-select" className="w-full">
                <SelectValue placeholder="Choose an active replacement branch">
                  {selectedReplacementLabel
                    ? `${selectedReplacementLabel.name} (${selectedReplacementLabel.code})`
                    : undefined}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {eligibleReplacements.map((candidate) => (
                  <SelectItem key={candidate.id} value={candidate.id}>
                    {candidate.name} ({candidate.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <FieldDescription>
            Only active branches in the same institute can become the default.
          </FieldDescription>
        </Field>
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
          variant={copy.variant}
          disabled={
            isPending ||
            (needsReplacement &&
              (replacementsQuery.isPending ||
                eligibleReplacements.length === 0 ||
                !effectiveReplacementBranchId))
          }
          onClick={() => void handleConfirm()}
        >
          {isPending ? <Loader2Icon className="animate-spin" /> : null}
          {copy.confirmLabel}
        </Button>
      </DialogFooter>
    </>
  )
}

export function BranchLifecycleDialog({
  open,
  onOpenChange,
  branch,
  action,
  onSuccess,
}: BranchLifecycleDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {open && branch && action ? (
          <BranchLifecycleDialogBody
            key={`${branch.id}-${action}`}
            branch={branch}
            action={action}
            onOpenChange={onOpenChange}
            onSuccess={onSuccess}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
