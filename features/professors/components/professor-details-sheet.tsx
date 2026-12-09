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
  EmployeeStatusBadge,
  formatEmployeeDate,
  formatEmploymentType,
} from "@/features/employees"
import {
  BranchAccessBadge,
  CrmAccessBadge,
  MemberStatusBadge,
  OwnerBadge,
  formatMemberFullName,
  formatMemberTimestamp,
} from "@/features/members"
import type { BranchSummary } from "@/features/members"

import { getProfessorErrorMessage } from "../errors"
import { useProfessorDetails } from "../hooks/use-professor-details"
import type { ProfessorCapabilities } from "../permissions"
import type {
  InstituteProfessorDetail,
  ProfessorLifecycleAction,
} from "../types"
import {
  ProfessorStatusBadge,
  formatProfessorExperienceDisplay,
} from "./professor-status-badge"

type ProfessorDetailsSheetProps = {
  professorId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  availableBranches: readonly BranchSummary[]
  capabilities: ProfessorCapabilities
  onEditProfessor: (professor: InstituteProfessorDetail) => void
  onEditPersonalInfo: (professor: InstituteProfessorDetail) => void
  onLifecycleAction: (
    professor: InstituteProfessorDetail,
    action: ProfessorLifecycleAction,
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

export function ProfessorDetailsSheet({
  professorId,
  open,
  onOpenChange,
  availableBranches,
  capabilities,
  onEditProfessor,
  onEditPersonalInfo,
  onLifecycleAction,
}: ProfessorDetailsSheetProps) {
  const detailQuery = useProfessorDetails(professorId, {
    enabled: open && Boolean(professorId),
  })

  const professor = detailQuery.data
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
          ) : professor ? (
            <div className="space-y-2 pr-8">
              <div className="flex flex-wrap items-center gap-2">
                <SheetTitle>
                  {formatMemberFullName(professor.member)}
                </SheetTitle>
                <Badge variant="outline" className="font-mono text-xs">
                  {professor.professor_code}
                </Badge>
                <ProfessorStatusBadge status={professor.status} />
              </div>
              <SheetDescription>
                {professor.qualifications ?? "No qualifications specified"} ·{" "}
                {professor.member.email ??
                  professor.member.phone ??
                  "No email or phone on file"}
              </SheetDescription>
            </div>
          ) : (
            <div className="pr-8">
              <SheetTitle>Professor details</SheetTitle>
              <SheetDescription>
                Professor profile, linked member information, and optional
                employee profile.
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
                  {getProfessorErrorMessage(
                    detailQuery.error,
                    "Unable to load professor details.",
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
          ) : professor ? (
            <>
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-medium tracking-wider text-muted-foreground uppercase">
                    <GraduationCapIcon className="size-3.5" />
                    Professor Profile
                  </h3>
                  {capabilities.canEditProfessor(professor) ? (
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => {
                        onOpenChange(false)
                        onEditProfessor(professor)
                      }}
                    >
                      <PencilIcon />
                      Edit profile
                    </Button>
                  ) : null}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <DetailRow
                    label="Professor code"
                    value={professor.professor_code}
                  />
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Professor status
                    </p>
                    <div>
                      <ProfessorStatusBadge status={professor.status} />
                    </div>
                  </div>
                  <DetailRow
                    label="Qualifications"
                    value={professor.qualifications}
                  />
                  <DetailRow
                    label="Teaching experience"
                    value={formatProfessorExperienceDisplay(
                      professor.teaching_experience_months,
                    )}
                  />
                  <div className="sm:col-span-2">
                    <DetailRow label="Biography" value={professor.bio} />
                  </div>
                  <DetailRow
                    label="Created"
                    value={formatMemberTimestamp(professor.created_at)}
                  />
                  <DetailRow
                    label="Last updated"
                    value={formatMemberTimestamp(professor.updated_at)}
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
                  {capabilities.canEditMemberPersonalInfo(professor) ? (
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() => onEditPersonalInfo(professor)}
                    >
                      <PencilIcon />
                      Edit personal info
                    </Button>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <MemberStatusBadge status={professor.member.status} />
                  {professor.member.is_owner ? <OwnerBadge /> : null}
                  <CrmAccessBadge
                    hasCrmAccess={professor.member.has_crm_access}
                    authId={professor.member.auth_id}
                  />
                </div>

                <p className="text-xs text-muted-foreground">
                  Personal details, roles, branch access, and CRM login access
                  belong to the linked member and remain independent of
                  professor status.
                </p>

                <div className="grid gap-4 sm:grid-cols-2">
                  <DetailRow
                    label="Full name"
                    value={formatMemberFullName(professor.member)}
                  />
                  <DetailRow label="Email" value={professor.member.email} />
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Phone
                    </p>
                    <p className="flex items-center gap-1.5 text-sm tabular-nums">
                      {professor.member.phone ? (
                        <>
                          <PhoneIcon className="size-3.5 text-muted-foreground" />
                          {professor.member.phone}
                        </>
                      ) : (
                        "—"
                      )}
                    </p>
                  </div>
                  <DetailRow
                    label="Date of birth"
                    value={professor.member.date_of_birth}
                  />
                  <DetailRow label="Gender" value={professor.member.gender} />
                  <DetailRow label="Address" value={professor.member.address} />
                </div>

                <div className="space-y-2 pt-1">
                  <p className="text-xs font-medium text-muted-foreground">
                    Member branch access
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <BranchAccessBadge
                      branchAccessType={professor.member.branch_access_type}
                      assignedCount={
                        professor.member.assigned_branch_ids.length
                      }
                    />
                    {professor.member.branch_access_type === "selected" &&
                    professor.member.assigned_branch_ids.length > 0
                      ? professor.member.assigned_branch_ids.map((branchId) => (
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
                  {professor.member.roles.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No roles assigned
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {professor.member.roles.map((role) => (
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
                  <BriefcaseIcon className="size-3.5" />
                  Linked Employee Profile
                </h3>

                {professor.employee_profile ? (
                  <div className="space-y-3 rounded-lg border p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="secondary" className="font-mono text-xs">
                        {professor.employee_profile.employee_code}
                      </Badge>
                      <EmployeeStatusBadge
                        status={professor.employee_profile.status}
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <DetailRow
                        label="Designation"
                        value={professor.employee_profile.designation}
                      />
                      <DetailRow
                        label="Employment type"
                        value={formatEmploymentType(
                          professor.employee_profile.employment_type,
                        )}
                      />
                      <DetailRow
                        label="Joining date"
                        value={formatEmployeeDate(
                          professor.employee_profile.joining_date,
                        )}
                      />
                      <DetailRow
                        label="Leaving date"
                        value={formatEmployeeDate(
                          professor.employee_profile.leaving_date,
                        )}
                      />
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    External professor — no linked employee profile.
                  </p>
                )}
              </div>

              {professor.status === "archived" ? (
                <Alert>
                  <ArchiveIcon />
                  <AlertDescription>
                    This professor profile is archived and is permanently
                    read-only.
                  </AlertDescription>
                </Alert>
              ) : professor.status === "inactive" &&
                professor.member.status !== "active" ? (
                <Alert>
                  <CircleAlertIcon />
                  <AlertDescription>
                    The linked member is currently{" "}
                    <strong>{professor.member.status}</strong>. Reactivate the
                    member profile first before reactivating this professor
                    profile.
                  </AlertDescription>
                </Alert>
              ) : null}
            </>
          ) : null}
        </div>

        {professor ? (
          <SheetFooter className="border-t pt-4">
            <div className="flex flex-wrap items-center justify-end gap-2">
              {capabilities.canReactivateProfessor(professor) ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onLifecycleAction(professor, "reactivate")}
                >
                  <PowerIcon />
                  Reactivate
                </Button>
              ) : null}
              {capabilities.canDeactivateProfessor(professor) ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onLifecycleAction(professor, "deactivate")}
                >
                  <PowerIcon />
                  Deactivate
                </Button>
              ) : null}
              {capabilities.canArchiveProfessor(professor) ? (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => onLifecycleAction(professor, "archive")}
                >
                  <ArchiveIcon />
                  Archive
                </Button>
              ) : null}
              {capabilities.canEditProfessor(professor) ? (
                <Button
                  size="sm"
                  onClick={() => {
                    onOpenChange(false)
                    onEditProfessor(professor)
                  }}
                >
                  <PencilIcon />
                  Edit profile
                </Button>
              ) : null}
            </div>
          </SheetFooter>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
