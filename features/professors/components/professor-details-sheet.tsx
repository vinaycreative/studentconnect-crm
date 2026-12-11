"use client"

import { useMemo, useState } from "react"
import {
  ArchiveIcon,
  BookOpenIcon,
  BriefcaseIcon,
  CircleAlertIcon,
  GraduationCapIcon,
  Loader2Icon,
  PencilIcon,
  PhoneIcon,
  PowerIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
  Trash2Icon,
  UserIcon,
} from "lucide-react"
import { toast } from "sonner"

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
import { ProfessorAssignmentsSection } from "@/features/assignments"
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
import {
  SubjectCodeBadge,
  SubjectSelector,
  SubjectStatusBadge,
  type AcademicSubject,
} from "@/features/subjects"

import {
  getProfessorErrorMessage,
  getProfessorExpertiseErrorMessage,
} from "../errors"
import { useProfessorDetails } from "../hooks/use-professor-details"
import { useProfessorSubjects } from "../hooks/use-professor-expertise"
import {
  useAssignProfessorSubject,
  useRemoveProfessorSubject,
} from "../hooks/use-professor-mutations"
import type { ProfessorCapabilities } from "../permissions"
import type {
  AcademicProfessorSummary,
  InstituteProfessorDetail,
  ProfessorLifecycleAction,
  ProfessorStatus,
  ProfessorSubjectItem,
} from "../types"
import {
  ProfessorStatusBadge,
  formatProfessorExperienceDisplay,
} from "./professor-status-badge"

export type ProfessorDetailsTab = "profile" | "expertise"

type ProfessorDetailsSheetProps = {
  professorId: string | null
  open: boolean
  initialTab?: ProfessorDetailsTab
  fallbackProfessorSummary?: AcademicProfessorSummary | null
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

function formatSummaryName(summary: AcademicProfessorSummary): string {
  const fullName = [summary.first_name, summary.last_name]
    .filter(Boolean)
    .join(" ")
    .trim()
  return fullName || summary.professor_code
}

function ProfessorSubjectExpertiseTab({
  professorId,
  professorStatus,
  professorDisplayName,
  capabilities,
  expertiseQuery,
}: {
  professorId: string
  professorStatus: ProfessorStatus | null
  professorDisplayName: string
  capabilities: ProfessorCapabilities
  expertiseQuery: ReturnType<typeof useProfessorSubjects>
}) {
  const [actionError, setActionError] = useState<string | null>(null)
  const [removingSubjectId, setRemovingSubjectId] = useState<string | null>(
    null,
  )

  const assignMutation = useAssignProfessorSubject()
  const removeMutation = useRemoveProfessorSubject()

  const subjects = useMemo(
    () => expertiseQuery.data?.subjects ?? [],
    [expertiseQuery.data?.subjects],
  )
  const assignedSubjectIds = useMemo(
    () => subjects.map((subject) => subject.subject_id),
    [subjects],
  )
  const disabledSubjectReasons = useMemo(() => {
    const reasons = new Map<string, string>()
    for (const subject of subjects) {
      reasons.set(subject.subject_id, "Already assigned")
    }
    return reasons
  }, [subjects])

  const statusTarget = professorStatus
    ? { status: professorStatus }
    : null
  const canAssign = statusTarget
    ? capabilities.canAssignProfessorExpertise(statusTarget)
    : capabilities.canMutateExpertise
  const canRemove = capabilities.canRemoveProfessorExpertise(statusTarget)
  const isMutating = assignMutation.isPending || removeMutation.isPending

  async function handleAssignSubject(subject: AcademicSubject) {
    if (subject.status !== "active") {
      setActionError("Only active subjects can be assigned as expertise.")
      return
    }
    if (assignedSubjectIds.includes(subject.id)) {
      setActionError(
        `"${subject.name}" is already assigned to this professor.`,
      )
      return
    }

    setActionError(null)
    try {
      await assignMutation.mutateAsync({
        professorId,
        input: { subject_id: subject.id },
      })
      toast.success(
        `Assigned "${subject.name}" expertise to ${professorDisplayName}`,
      )
    } catch (error) {
      const message = getProfessorExpertiseErrorMessage(
        error,
        "Couldn't assign subject expertise.",
      )
      setActionError(message)
      toast.error(message)
    }
  }

  async function handleRemoveSubject(subject: ProfessorSubjectItem) {
    setActionError(null)
    setRemovingSubjectId(subject.subject_id)
    try {
      await removeMutation.mutateAsync({
        professorId,
        subjectId: subject.subject_id,
      })
      toast.success(
        `Removed "${subject.name}" expertise from ${professorDisplayName}`,
      )
    } catch (error) {
      const message = getProfessorExpertiseErrorMessage(
        error,
        "Couldn't remove subject expertise.",
      )
      setActionError(message)
      toast.error(message)
    } finally {
      setRemovingSubjectId(null)
    }
  }

  if (!capabilities.canReadExpertise) {
    return (
      <Alert>
        <CircleAlertIcon />
        <AlertDescription className="text-xs">
          Viewing professor subject expertise requires{" "}
          <code>academic.professor_assignments.read</code> or{" "}
          <code>academic.professor_assignments.manage</code> permission.
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        Subject expertise is informational and remains independent of batch
        teaching assignments.
      </p>

      {actionError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertDescription>{actionError}</AlertDescription>
        </Alert>
      ) : null}

      {capabilities.canManageExpertise &&
      capabilities.expertiseMutationsBlockedReason ? (
        <Alert>
          <CircleAlertIcon />
          <AlertDescription className="text-xs">
            {capabilities.expertiseMutationsBlockedReason}
          </AlertDescription>
        </Alert>
      ) : capabilities.canManageExpertise && professorStatus === "archived" ? (
        <Alert>
          <ArchiveIcon />
          <AlertDescription className="text-xs">
            This professor profile is archived and read-only. Subject expertise
            cannot be added or removed.
          </AlertDescription>
        </Alert>
      ) : capabilities.canManageExpertise && professorStatus === "inactive" ? (
        <Alert>
          <CircleAlertIcon />
          <AlertDescription className="text-xs">
            This professor profile is inactive. Reactivate the professor profile
            to assign new subject expertise.
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-xs font-medium tracking-wider text-muted-foreground uppercase">
            <BookOpenIcon className="size-3.5" />
            Assigned Subject Expertise
          </h3>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            disabled={expertiseQuery.isFetching}
            onClick={() => void expertiseQuery.refetch()}
          >
            <RefreshCwIcon
              className={expertiseQuery.isFetching ? "animate-spin" : undefined}
            />
            Refresh
          </Button>
        </div>

        {expertiseQuery.isPending ? (
          <div className="space-y-2">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : expertiseQuery.isError ? (
          <Alert
            variant="destructive"
            className="border-destructive/30 bg-destructive/5"
          >
            <CircleAlertIcon />
            <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {getProfessorExpertiseErrorMessage(
                  expertiseQuery.error,
                  "Couldn't load professor subject expertise.",
                )}
              </span>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => void expertiseQuery.refetch()}
              >
                <RefreshCwIcon />
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        ) : subjects.length === 0 ? (
          <div className="rounded-lg border border-dashed px-4 py-7 text-center">
            <BookOpenIcon className="mx-auto mb-2 size-5 text-muted-foreground" />
            <p className="text-sm font-medium">No subject expertise assigned</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {canAssign
                ? "Select an active subject below to record this professor's subject expertise."
                : "This professor does not have any assigned subject expertise yet."}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {subjects.map((subject) => {
              const isRemoving =
                removeMutation.isPending &&
                removingSubjectId === subject.subject_id

              return (
                <div
                  key={subject.subject_id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <SubjectCodeBadge code={subject.code} />
                      <span className="truncate text-sm font-medium">
                        {subject.name}
                      </span>
                      <SubjectStatusBadge status={subject.status} />
                    </div>
                    {subject.description ? (
                      <p className="line-clamp-1 text-xs text-muted-foreground">
                        {subject.description}
                      </p>
                    ) : null}
                  </div>

                  {canRemove ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={isMutating}
                      aria-label={`Remove ${subject.name} expertise`}
                      onClick={() => void handleRemoveSubject(subject)}
                    >
                      {isRemoving ? (
                        <Loader2Icon className="size-3.5 animate-spin" />
                      ) : (
                        <Trash2Icon className="size-3.5 text-destructive" />
                      )}
                    </Button>
                  ) : null}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {canAssign ? (
        <>
          <Separator />
          <div className="space-y-2.5">
            <div>
              <h4 className="text-sm font-medium">Assign subject expertise</h4>
              <p className="text-xs text-muted-foreground">
                Only active subjects can be assigned. Subjects already linked to
                this professor are disabled to prevent duplicates.
              </p>
            </div>
            {capabilities.canReadSubjects ? (
              <SubjectSelector
                statusFilter="active"
                selectedIds={assignedSubjectIds}
                disabledSubjectReasons={disabledSubjectReasons}
                disabled={isMutating}
                emptyHint="No active subjects found in this institute."
                onSelect={(subject) => {
                  if (!assignedSubjectIds.includes(subject.id)) {
                    void handleAssignSubject(subject)
                  }
                }}
              />
            ) : (
              <Alert>
                <CircleAlertIcon />
                <AlertDescription className="text-xs">
                  Browsing available subjects requires{" "}
                  <code>academic.subjects.read</code> permission.
                </AlertDescription>
              </Alert>
            )}
          </div>
        </>
      ) : null}
    </div>
  )
}

function ProfessorDetailsBody({
  professorId,
  initialTab,
  fallbackProfessorSummary,
  onOpenChange,
  availableBranches,
  capabilities,
  onEditProfessor,
  onEditPersonalInfo,
  onLifecycleAction,
}: {
  professorId: string
  initialTab: ProfessorDetailsTab
  fallbackProfessorSummary?: AcademicProfessorSummary | null
  onOpenChange: (open: boolean) => void
  availableBranches: readonly BranchSummary[]
  capabilities: ProfessorCapabilities
  onEditProfessor: (professor: InstituteProfessorDetail) => void
  onEditPersonalInfo: (professor: InstituteProfessorDetail) => void
  onLifecycleAction: (
    professor: InstituteProfessorDetail,
    action: ProfessorLifecycleAction,
  ) => void
}) {
  const [activeTab, setActiveTab] = useState<ProfessorDetailsTab>(initialTab)

  const detailQuery = useProfessorDetails(professorId, {
    enabled: capabilities.canRead,
  })
  const expertiseQuery = useProfessorSubjects(professorId, {
    enabled: capabilities.canReadExpertise,
  })

  const professor = detailQuery.data
  const branchNameById = new Map(
    availableBranches.map((branch) => [
      branch.id,
      `${branch.name} (${branch.code})`,
    ]),
  )

  const professorStatus: ProfessorStatus | null =
    professor?.status ?? fallbackProfessorSummary?.status ?? null
  const professorDisplayName = professor
    ? formatMemberFullName(professor.member)
    : fallbackProfessorSummary
      ? formatSummaryName(fallbackProfessorSummary)
      : "this professor"

  const expertiseCount = expertiseQuery.data?.subjects.length

  return (
    <>
      <SheetHeader className="border-b pb-4">
        {capabilities.canRead && detailQuery.isPending ? (
          <div className="space-y-2 pr-8">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-4 w-32" />
          </div>
        ) : professor ? (
          <div className="space-y-2 pr-8">
            <div className="flex flex-wrap items-center gap-2">
              <SheetTitle>{formatMemberFullName(professor.member)}</SheetTitle>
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
        ) : fallbackProfessorSummary ? (
          <div className="space-y-2 pr-8">
            <div className="flex flex-wrap items-center gap-2">
              <SheetTitle>
                {formatSummaryName(fallbackProfessorSummary)}
              </SheetTitle>
              <Badge variant="outline" className="font-mono text-xs">
                {fallbackProfessorSummary.professor_code}
              </Badge>
              <ProfessorStatusBadge status={fallbackProfessorSummary.status} />
            </div>
            <SheetDescription>
              Subject expertise for {fallbackProfessorSummary.professor_code}.
            </SheetDescription>
          </div>
        ) : (
          <div className="pr-8">
            <SheetTitle>Professor details</SheetTitle>
            <SheetDescription>
              Professor profile, subject expertise, linked member information,
              and optional employee profile.
            </SheetDescription>
          </div>
        )}
      </SheetHeader>

      {capabilities.canRead || capabilities.canReadExpertise ? (
        <div
          role="tablist"
          aria-label="Professor sections"
          className="flex items-center gap-1 border-b px-4 py-2"
        >
          {capabilities.canRead ? (
            <Button
              type="button"
              role="tab"
              aria-selected={activeTab === "profile"}
              variant={activeTab === "profile" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setActiveTab("profile")}
            >
              Profile
            </Button>
          ) : null}
          <Button
            type="button"
            role="tab"
            aria-selected={activeTab === "expertise"}
            variant={activeTab === "expertise" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setActiveTab("expertise")}
          >
            Subject Expertise
            {typeof expertiseCount === "number" ? ` (${expertiseCount})` : ""}
          </Button>
        </div>
      ) : null}

      <div className="flex-1 space-y-5 overflow-y-auto px-4 py-3">
        {activeTab === "expertise" || !capabilities.canRead ? (
          <ProfessorSubjectExpertiseTab
            professorId={professorId}
            professorStatus={professorStatus}
            professorDisplayName={professorDisplayName}
            capabilities={capabilities}
            expertiseQuery={expertiseQuery}
          />
        ) : detailQuery.isPending ? (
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

            {capabilities.canReadExpertise ? (
              <>
                <Separator />

                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="flex items-center gap-1.5 text-xs font-medium tracking-wider text-muted-foreground uppercase">
                      <BookOpenIcon className="size-3.5" />
                      Subject Expertise
                    </h3>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => setActiveTab("expertise")}
                    >
                      {capabilities.canAssignProfessorExpertise(professor) ||
                      capabilities.canRemoveProfessorExpertise(professor)
                        ? "Manage expertise"
                        : "View expertise"}
                    </Button>
                  </div>

                  {expertiseQuery.isPending ? (
                    <Skeleton className="h-10 w-full" />
                  ) : expertiseQuery.isError ? (
                    <p className="text-xs text-destructive">
                      {getProfessorExpertiseErrorMessage(
                        expertiseQuery.error,
                        "Couldn't load subject expertise.",
                      )}
                    </p>
                  ) : (expertiseQuery.data?.subjects.length ?? 0) === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      No subject expertise assigned yet.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {expertiseQuery.data?.subjects.map((subject) => (
                        <div
                          key={subject.subject_id}
                          className="inline-flex items-center gap-1.5 rounded-md border bg-muted/20 px-2 py-1"
                        >
                          <SubjectCodeBadge code={subject.code} />
                          <span className="text-xs font-medium">
                            {subject.name}
                          </span>
                          {subject.status !== "active" ? (
                            <SubjectStatusBadge status={subject.status} />
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : null}

            <Separator />

            <ProfessorAssignmentsSection professorId={professor.id} />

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
                belong to the linked member and remain independent of professor
                status.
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
                    assignedCount={professor.member.assigned_branch_ids.length}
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

      {professor && activeTab === "profile" ? (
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
      ) : (
        <SheetFooter className="border-t pt-4">
          <div className="flex w-full justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
            >
              Close
            </Button>
          </div>
        </SheetFooter>
      )}
    </>
  )
}

export function ProfessorDetailsSheet({
  professorId,
  open,
  initialTab,
  fallbackProfessorSummary,
  onOpenChange,
  availableBranches,
  capabilities,
  onEditProfessor,
  onEditPersonalInfo,
  onLifecycleAction,
}: ProfessorDetailsSheetProps) {
  const resolvedInitialTab: ProfessorDetailsTab =
    initialTab === "expertise" && capabilities.canReadExpertise
      ? "expertise"
      : !capabilities.canRead && capabilities.canReadExpertise
        ? "expertise"
        : "profile"

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-xl">
        {open && professorId ? (
          <ProfessorDetailsBody
            key={`${professorId}-${resolvedInitialTab}`}
            professorId={professorId}
            initialTab={resolvedInitialTab}
            fallbackProfessorSummary={fallbackProfessorSummary}
            onOpenChange={onOpenChange}
            availableBranches={availableBranches}
            capabilities={capabilities}
            onEditProfessor={onEditProfessor}
            onEditPersonalInfo={onEditPersonalInfo}
            onLifecycleAction={onLifecycleAction}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
