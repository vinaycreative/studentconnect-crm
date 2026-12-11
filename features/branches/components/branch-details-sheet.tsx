"use client"

import {
  ArchiveIcon,
  CircleAlertIcon,
  MailIcon,
  MapPinIcon,
  PencilIcon,
  PhoneIcon,
  PowerIcon,
  RefreshCwIcon,
  StarIcon,
} from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"

import { getBranchErrorMessage } from "../errors"
import { useBranchDetails } from "../hooks/use-branch-details"
import type { BranchCapabilities } from "../permissions"
import type { BranchLifecycleAction, InstituteBranch } from "../types"
import {
  BranchStatusBadge,
  DefaultBranchBadge,
  formatBranchTimestamp,
} from "./branch-status-badge"

type BranchDetailsSheetProps = {
  branchId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  capabilities: BranchCapabilities
  onEdit: (branch: InstituteBranch) => void
  onLifecycleAction: (
    branch: InstituteBranch,
    action: BranchLifecycleAction
  ) => void
}

function DetailRow({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="text-sm text-foreground break-words">
        {value && value.trim().length > 0 ? value : "—"}
      </p>
    </div>
  )
}

export function BranchDetailsSheet({
  branchId,
  open,
  onOpenChange,
  capabilities,
  onEdit,
  onLifecycleAction,
}: BranchDetailsSheetProps) {
  const detailQuery = useBranchDetails(branchId, {
    enabled: open && Boolean(branchId),
  })

  const branch = detailQuery.data

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg">
        <SheetHeader className="border-b pb-4">
          {detailQuery.isPending ? (
            <div className="space-y-2 pr-8">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-4 w-28" />
            </div>
          ) : branch ? (
            <div className="space-y-2 pr-8">
              <div className="flex flex-wrap items-center gap-2">
                <SheetTitle>{branch.name}</SheetTitle>
                <BranchStatusBadge status={branch.status} />
                {branch.is_default ? <DefaultBranchBadge /> : null}
              </div>
              <SheetDescription className="font-mono text-xs">
                Code: {branch.code}
              </SheetDescription>
            </div>
          ) : (
            <div className="pr-8">
              <SheetTitle>Branch details</SheetTitle>
              <SheetDescription>
                View branch information, contact details, and status.
              </SheetDescription>
            </div>
          )}
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-2">
          {detailQuery.isPending ? (
            <div className="space-y-4">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : detailQuery.isError ? (
            <div className="space-y-3">
              <Alert
                variant="destructive"
                className="border-destructive/30 bg-destructive/5"
              >
                <CircleAlertIcon />
                <AlertDescription>
                  {getBranchErrorMessage(
                    detailQuery.error,
                    "Unable to load branch details."
                  )}
                </AlertDescription>
              </Alert>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void detailQuery.refetch()}
              >
                <RefreshCwIcon />
                Try again
              </Button>
            </div>
          ) : branch ? (
            <>
              <div className="space-y-3">
                <h3 className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  <MailIcon className="size-3.5" />
                  Contact
                </h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <DetailRow label="Email" value={branch.email} />
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Phone
                    </p>
                    <p className="flex items-center gap-1.5 text-sm tabular-nums">
                      {branch.phone ? (
                        <>
                          <PhoneIcon className="size-3.5 text-muted-foreground" />
                          {branch.phone}
                        </>
                      ) : (
                        "—"
                      )}
                    </p>
                  </div>
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                <h3 className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  <MapPinIcon className="size-3.5" />
                  Location
                </h3>
                <DetailRow label="Address" value={branch.address} />
                <div className="grid gap-4 sm:grid-cols-3">
                  <DetailRow label="City" value={branch.city} />
                  <DetailRow label="State" value={branch.state} />
                  <DetailRow label="Postal code" value={branch.postal_code} />
                </div>
              </div>

              <Separator />

              <div className="grid gap-4 sm:grid-cols-2">
                <DetailRow
                  label="Created"
                  value={formatBranchTimestamp(branch.created_at)}
                />
                <DetailRow
                  label="Last updated"
                  value={formatBranchTimestamp(branch.updated_at)}
                />
              </div>

              {branch.status === "archived" ? (
                <Alert>
                  <ArchiveIcon />
                  <AlertDescription>
                    This branch is archived and cannot be edited, reactivated,
                    or set as the default branch.
                  </AlertDescription>
                </Alert>
              ) : null}
            </>
          ) : null}
        </div>

        {branch ? (
          <SheetFooter className="border-t pt-4">
            <div className="flex flex-wrap items-center justify-end gap-2">
              {capabilities.canMakeDefaultBranch(branch) ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onLifecycleAction(branch, "set_default")}
                >
                  <StarIcon />
                  Set default
                </Button>
              ) : null}
              {capabilities.canActivateBranch(branch) ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onLifecycleAction(branch, "activate")}
                >
                  <PowerIcon />
                  Activate
                </Button>
              ) : null}
              {capabilities.canDeactivateBranch(branch) ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onLifecycleAction(branch, "deactivate")}
                >
                  <PowerIcon />
                  Deactivate
                </Button>
              ) : null}
              {capabilities.canArchiveBranch(branch) ? (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => onLifecycleAction(branch, "archive")}
                >
                  <ArchiveIcon />
                  Archive
                </Button>
              ) : null}
              {capabilities.canEditBranch(branch) ? (
                <Button
                  size="sm"
                  onClick={() => {
                    onOpenChange(false)
                    onEdit(branch)
                  }}
                >
                  <PencilIcon />
                  Edit branch
                </Button>
              ) : null}
            </div>
          </SheetFooter>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
