"use client"

import {
  ArchiveIcon,
  BriefcaseIcon,
  CircleAlertIcon,
  GraduationCapIcon,
  PencilIcon,
  PhoneIcon,
  PowerIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
  UserIcon,
  XOctagonIcon,
} from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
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
import {
  BranchAccessBadge,
  CrmAccessBadge,
  MemberStatusBadge,
  OwnerBadge,
  formatMemberFullName,
  formatMemberTimestamp,
} from "@/features/members"
import type { BranchSummary } from "@/features/members"

import { getEmployeeErrorMessage } from "../errors"
import { useEmployeeDetails } from "../hooks/use-employee-details"
import type { EmployeeCapabilities } from "../permissions"
import type { EmployeeLifecycleAction, InstituteEmployeeDetail } from "../types"
import {
  EmployeeStatusBadge,
  EmploymentTypeBadge,
  formatEmployeeDate,
  formatEmploymentType,
  formatTeachingExperience,
} from "./employee-status-badge"

type EmployeeDetailsSheetProps = {
  employeeId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  availableBranches: readonly BranchSummary[]
  capabilities: EmployeeCapabilities
  onEditEmployment: (employee: InstituteEmployeeDetail) => void
  onEditPersonalInfo: (employee: InstituteEmployeeDetail) => void
  onLifecycleAction: (
    employee: InstituteEmployeeDetail,
    action: EmployeeLifecycleAction,
  ) => void
}

function DetailRow({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="break-words text-sm text-foreground">
        {value && value.trim().length > 0 ? value : "—"}
      </p>
    </div>
  )
}

export function EmployeeDetailsSheet({
  employeeId,
  open,
  onOpenChange,
  availableBranches,
  capabilities,
  onEditEmployment,
  onEditPersonalInfo,
  onLifecycleAction,
}: EmployeeDetailsSheetProps) {
  const detailQuery = useEmployeeDetails(employeeId, {
    enabled: open && Boolean(employeeId),
  })

  const employee = detailQuery.data
  const branchNameById = new Map(
    availableBranches.map((branch) => [
      branch.id,
      `${branch.name} (${branch.code})`,
    ]),
  )

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-xl">
        <SheetHeader className="border-b pb-4">
          {detailQuery.isPending ? (
            <div className="space-y-2 pr-8">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-32" />
            </div>
          ) : employee ? (
            <div className="space-y-2 pr-8">
              <div className="flex flex-wrap items-center gap-2">
                <SheetTitle>
                  {formatMemberFullName(employee.member)}
                </SheetTitle>
                <Badge variant="outline" className="font-mono text-xs">
                  {employee.employee_code}
                </Badge>
                <EmployeeStatusBadge status={employee.status} />
                <EmploymentTypeBadge type={employee.employment_type} />
              </div>
              <SheetDescription>
                {employee.designation} ·{" "}
                {employee.member.email ??
                  employee.member.phone ??
                  "No email or phone on file"}
              </SheetDescription>
            </div>
          ) : (
            <div className="pr-8">
              <SheetTitle>Employee details</SheetTitle>
              <SheetDescription>
                Employment profile, linked member summary, and optional
                professor profile.
              </SheetDescription>
            </div>
          )}
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-3">
          {detailQuery.isPending ? (
            <div className="space-y-4">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-32 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : detailQuery.isError ? (
            <div className="space-y-3">
              <Alert
                variant="destructive"
                className="border-destructive/30 bg-destructive/5"
              >
                <CircleAlertIcon />
                <AlertDescription>
                  {getEmployeeErrorMessage(
                    detailQuery.error,
                    "Unable to load employee details.",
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
          ) : employee ? (
            <>
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-medium tracking-wider text-muted-foreground uppercase">
                    <BriefcaseIcon className="size-3.5" />
                    Employment Profile
                  </h3>
                  {capabilities.canEditEmployee(employee) ? (
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => {
                        onOpenChange(false)
                        onEditEmployment(employee)
                      }}
                    >
                      <PencilIcon />
                      Edit employment
                    </Button>
                  ) : null}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <DetailRow
                    label="Employee code"
                    value={employee.employee_code}
                  />
                  <DetailRow label="Designation" value={employee.designation} />
                  <DetailRow
                    label="Employment type"
                    value={formatEmploymentType(employee.employment_type)}
                  />
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Employee status
                    </p>
                    <div>
                      <EmployeeStatusBadge status={employee.status} />
                    </div>
                  </div>
                  <DetailRow
                    label="Joining date"
                    value={formatEmployeeDate(employee.joining_date)}
                  />
                  <DetailRow
                    label="Leaving date"
                    value={formatEmployeeDate(employee.leaving_date)}
                  />
                  <DetailRow
                    label="Created"
                    value={formatMemberTimestamp(employee.created_at)}
                  />
                  <DetailRow
                    label="Last updated"
                    value={formatMemberTimestamp(employee.updated_at)}
                  />
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-medium tracking-wider text-muted-foreground uppercase">
                    <UserIcon className="size-3.5" />
                    Linked Member Information
                  </h3>
                  {capabilities.canEditMemberPersonalInfo(employee) ? (
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => onEditPersonalInfo(employee)}
                    >
                      <PencilIcon />
                      Edit personal info
                    </Button>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <MemberStatusBadge status={employee.member.status} />
                  {employee.member.is_owner ? <OwnerBadge /> : null}
                  <CrmAccessBadge
                    hasCrmAccess={employee.member.has_crm_access}
                    authId={employee.member.auth_id}
                  />
                </div>

                <p className="text-xs text-muted-foreground">
                  Personal details, roles, branch access, and CRM login access
                  belong to the linked member and remain independent of employee
                  status.
                </p>

                <div className="grid gap-4 sm:grid-cols-2">
                  <DetailRow
                    label="Full name"
                    value={formatMemberFullName(employee.member)}
                  />
                  <DetailRow label="Email" value={employee.member.email} />
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Phone
                    </p>
                    <p className="flex items-center gap-1.5 text-sm tabular-nums">
                      {employee.member.phone ? (
                        <>
                          <PhoneIcon className="size-3.5 text-muted-foreground" />
                          {employee.member.phone}
                        </>
                      ) : (
                        "—"
                      )}
                    </p>
                  </div>
                  <DetailRow
                    label="Date of birth"
                    value={employee.member.date_of_birth}
                  />
                  <DetailRow label="Gender" value={employee.member.gender} />
                  <DetailRow label="Address" value={employee.member.address} />
                </div>

                <div className="space-y-2 pt-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    Member branch access
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <BranchAccessBadge
                      branchAccessType={employee.member.branch_access_type}
                      assignedCount={employee.member.assigned_branch_ids.length}
                    />
                    {employee.member.branch_access_type === "selected" &&
                    employee.member.assigned_branch_ids.length > 0
                      ? employee.member.assigned_branch_ids.map((branchId) => (
                          <Badge
                            key={branchId}
                            variant="outline"
                            className="text-xs"
                          >
                            {branchNameById.get(branchId) ?? branchId}
                          </Badge>
                        ))
                      : null}
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <ShieldCheckIcon className="size-3.5" />
                    Member roles
                  </p>
                  {employee.member.roles.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No roles assigned
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {employee.member.roles.map((role) => (
                        <Badge key={role.id} variant="secondary">
                          {role.name}
                          {role.status !== "active" ? ` (${role.status})` : ""}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <Separator />

              <div className="space-y-3">
                <h3 className="flex items-center gap-1.5 text-xs font-medium tracking-wider text-muted-foreground uppercase">
                  <GraduationCapIcon className="size-3.5" />
                  Linked Professor Profile
                </h3>

                {employee.professor_profile ? (
                  <div className="rounded-lg border p-3 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="secondary" className="font-mono text-xs">
                        {employee.professor_profile.professor_code}
                      </Badge>
                      <Badge
                        variant={
                          employee.professor_profile.status === "active"
                            ? "default"
                            : "outline"
                        }
                        className="capitalize"
                      >
                        {employee.professor_profile.status}
                      </Badge>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <DetailRow
                        label="Qualifications"
                        value={employee.professor_profile.qualifications}
                      />
                      <DetailRow
                        label="Teaching experience"
                        value={formatTeachingExperience(
                          employee.professor_profile.teaching_experience_months,
                        )}
                      />
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    No linked professor profile. Not every employee is a
                    professor.
                  </p>
                )}
              </div>

              {employee.status === "terminated" ? (
                <Alert>
                  <XOctagonIcon />
                  <AlertDescription>
                    This employee profile is terminated and cannot be modified,
                    deactivated, or reactivated.
                  </AlertDescription>
                </Alert>
              ) : employee.status === "archived" ? (
                <Alert>
                  <ArchiveIcon />
                  <AlertDescription>
                    This employee profile is archived and is permanently
                    read-only.
                  </AlertDescription>
                </Alert>
              ) : null}
            </>
          ) : null}
        </div>

        {employee ? (
          <SheetFooter className="border-t pt-4">
            <div className="flex flex-wrap items-center justify-end gap-2">
              {capabilities.canReactivateEmployee(employee) ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onLifecycleAction(employee, "reactivate")}
                >
                  <PowerIcon />
                  Reactivate
                </Button>
              ) : null}
              {capabilities.canDeactivateEmployee(employee) ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onLifecycleAction(employee, "deactivate")}
                >
                  <PowerIcon />
                  Deactivate
                </Button>
              ) : null}
              {capabilities.canTerminateEmployee(employee) ? (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => onLifecycleAction(employee, "terminate")}
                >
                  <XOctagonIcon />
                  Terminate
                </Button>
              ) : null}
              {capabilities.canArchiveEmployee(employee) ? (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => onLifecycleAction(employee, "archive")}
                >
                  <ArchiveIcon />
                  Archive
                </Button>
              ) : null}
              {capabilities.canEditEmployee(employee) ? (
                <Button
                  size="sm"
                  onClick={() => {
                    onOpenChange(false)
                    onEditEmployment(employee)
                  }}
                >
                  <PencilIcon />
                  Edit employment
                </Button>
              ) : null}
            </div>
          </SheetFooter>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
