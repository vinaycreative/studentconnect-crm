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
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { formatMemberFullName } from "@/features/members"

import { getEmployeeErrorMessage } from "../errors"
import {
  useArchiveEmployee,
  useDeactivateEmployee,
  useReactivateEmployee,
  useTerminateEmployee,
} from "../hooks/use-employee-mutations"
import { isValidCalendarDate, toTerminateEmployeePayload } from "../schema"
import type { EmployeeLifecycleAction, InstituteEmployeeDetail } from "../types"

type EmployeeLifecycleDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  employee: InstituteEmployeeDetail | null
  action: EmployeeLifecycleAction | null
}

function getActionCopy(
  action: EmployeeLifecycleAction,
  employee: InstituteEmployeeDetail,
) {
  const displayName = `${formatMemberFullName(employee.member)} (${employee.employee_code})`
  switch (action) {
    case "deactivate":
      return {
        title: "Deactivate employee profile",
        description: `Mark ${displayName} as inactive. This only updates the employee profile status and does not deactivate the member or revoke CRM login access.`,
        confirmLabel: "Deactivate employee",
        destructive: false,
      }
    case "reactivate":
      return {
        title: "Reactivate employee profile",
        description: `Restore ${displayName} to active employee status. Requires an active linked member profile and eligible subscription.`,
        confirmLabel: "Reactivate employee",
        destructive: false,
      }
    case "terminate":
      return {
        title: "Terminate employee profile",
        description: `Terminate ${displayName}. Terminated employee profiles cannot be modified, deactivated, or reactivated later. Member CRM login access and any linked professor profile are managed separately.`,
        confirmLabel: "Terminate employee",
        destructive: true,
      }
    case "archive":
      return {
        title: "Archive employee profile",
        description: `Archive ${displayName}. Archived employee profiles are permanently read-only and cannot be modified or transitioned.`,
        confirmLabel: "Archive employee",
        destructive: true,
      }
  }
}

function EmployeeLifecycleDialogBody({
  employee,
  action,
  onOpenChange,
}: {
  employee: InstituteEmployeeDetail
  action: EmployeeLifecycleAction
  onOpenChange: (open: boolean) => void
}) {
  const [leavingDate, setLeavingDate] = useState(employee.leaving_date ?? "")
  const [dateError, setDateError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const deactivateMutation = useDeactivateEmployee()
  const reactivateMutation = useReactivateEmployee()
  const terminateMutation = useTerminateEmployee()
  const archiveMutation = useArchiveEmployee()

  const isPending =
    deactivateMutation.isPending ||
    reactivateMutation.isPending ||
    terminateMutation.isPending ||
    archiveMutation.isPending

  const copy = getActionCopy(action, employee)

  async function handleConfirm() {
    setSubmitError(null)
    setDateError(null)

    if (action === "terminate" && leavingDate.trim().length > 0) {
      const trimmed = leavingDate.trim()
      if (!isValidCalendarDate(trimmed)) {
        setDateError("Enter a valid YYYY-MM-DD calendar date.")
        return
      }
      if (employee.joining_date && trimmed < employee.joining_date) {
        setDateError(
          `Leaving date cannot precede joining date (${employee.joining_date}).`,
        )
        return
      }
    }

    try {
      let updated: InstituteEmployeeDetail
      if (action === "deactivate") {
        updated = await deactivateMutation.mutateAsync(employee.id)
        toast.success(`Deactivated ${updated.employee_code}`)
      } else if (action === "reactivate") {
        updated = await reactivateMutation.mutateAsync(employee.id)
        toast.success(`Reactivated ${updated.employee_code}`)
      } else if (action === "terminate") {
        const input = toTerminateEmployeePayload(leavingDate)
        updated = await terminateMutation.mutateAsync({
          employeeId: employee.id,
          input,
        })
        toast.success(`Terminated ${updated.employee_code}`)
      } else {
        updated = await archiveMutation.mutateAsync(employee.id)
        toast.success(`Archived ${updated.employee_code}`)
      }
      onOpenChange(false)
    } catch (error) {
      const message = getEmployeeErrorMessage(
        error,
        "Couldn't update employee status.",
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

      <div className="space-y-3 py-1">
        {submitError ? (
          <Alert
            variant="destructive"
            className="border-destructive/30 bg-destructive/5"
          >
            <CircleAlertIcon />
            <AlertDescription>{submitError}</AlertDescription>
          </Alert>
        ) : null}

        {action === "terminate" ? (
          <Field data-invalid={dateError ? true : undefined}>
            <FieldLabel htmlFor="terminate-leaving-date">
              Leaving date (optional)
            </FieldLabel>
            <Input
              id="terminate-leaving-date"
              type="date"
              value={leavingDate}
              disabled={isPending}
              onChange={(event) => {
                setLeavingDate(event.target.value)
                setDateError(null)
              }}
            />
            <FieldDescription>
              Leave blank to let the server assign the termination date
              automatically.
            </FieldDescription>
            {dateError ? <FieldError>{dateError}</FieldError> : null}
          </Field>
        ) : null}
      </div>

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

export function EmployeeLifecycleDialog({
  open,
  onOpenChange,
  employee,
  action,
}: EmployeeLifecycleDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        {open && employee && action ? (
          <EmployeeLifecycleDialogBody
            key={`${action}:${employee.id}`}
            employee={employee}
            action={action}
            onOpenChange={onOpenChange}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
