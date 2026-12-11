"use client"

import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  CircleAlertIcon,
  Loader2Icon,
  LockIcon,
  PencilIcon,
  UserCheckIcon,
  UserPlusIcon,
} from "lucide-react"
import { FormProvider, useForm } from "react-hook-form"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  MemberBranchAccessFields,
  MemberInitialRolesFields,
  MemberNotificationPreferencesFields,
  MemberPersonalFields,
  MemberSelector,
  MemberStatusBadge,
  OwnerBadge,
  formatMemberFullName,
} from "@/features/members"
import type {
  BranchSummary,
  InstituteMemberDetail,
  InstituteRoleWithPermissions,
} from "@/features/members"

import { getProfessorErrorMessage } from "../errors"
import {
  useCreateProfessor,
  useUpdateProfessor,
} from "../hooks/use-professor-mutations"
import type { ProfessorCapabilities } from "../permissions"
import {
  PROFESSOR_BIO_MAX_LENGTH,
  PROFESSOR_MAX_EXPERIENCE_MONTHS,
  PROFESSOR_QUALIFICATIONS_MAX_LENGTH,
  buildUpdateProfessorPatch,
  professorExistingMemberFormSchema,
  professorNewMemberFormSchema,
  professorProfileFormSchema,
  toCreateProfessorExistingMemberPayload,
  toCreateProfessorNewMemberPayload,
} from "../schema"
import type {
  InstituteProfessorDetail,
  ProfessorExistingMemberFormValues,
  ProfessorNewMemberFormValues,
  ProfessorProfileFormValues,
} from "../types"
import { ProfessorStatusBadge } from "./professor-status-badge"

type ProfessorFormSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: "create" | "edit"
  professor?: InstituteProfessorDetail | null
  availableRoles: readonly InstituteRoleWithPermissions[]
  availableBranches: readonly BranchSummary[]
  selectedBranchId: string | null
  existingProfessorMemberIds: ReadonlyMap<string, string>
  capabilities: ProfessorCapabilities
  onEditPersonalInfo?: (professor: InstituteProfessorDetail) => void
}

function ProfessorFieldsGrid({
  register,
  errors,
  disabled,
  idPrefix,
  isEdit,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  register: any
  errors: {
    qualifications?: { message?: string }
    teaching_experience_months?: { message?: string }
    bio?: { message?: string }
  }
  disabled: boolean
  idPrefix: string
  isEdit?: boolean
}) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field data-invalid={errors.qualifications ? true : undefined}>
          <FieldLabel htmlFor={`${idPrefix}-qualifications`}>
            Qualifications
          </FieldLabel>
          <Input
            id={`${idPrefix}-qualifications`}
            maxLength={PROFESSOR_QUALIFICATIONS_MAX_LENGTH}
            placeholder="M.Sc. Mathematics, B.Ed."
            disabled={disabled}
            {...register("qualifications")}
          />
          {isEdit ? (
            <FieldDescription>
              Leave blank to clear qualifications.
            </FieldDescription>
          ) : null}
          <FieldError errors={[errors.qualifications]} />
        </Field>

        <Field
          data-invalid={errors.teaching_experience_months ? true : undefined}
        >
          <FieldLabel htmlFor={`${idPrefix}-experience`}>
            Teaching experience (months)
          </FieldLabel>
          <Input
            id={`${idPrefix}-experience`}
            type="number"
            min={0}
            max={PROFESSOR_MAX_EXPERIENCE_MONTHS}
            step={1}
            placeholder="e.g. 36"
            disabled={disabled}
            {...register("teaching_experience_months")}
          />
          <FieldDescription>
            {isEdit
              ? "Whole months (0–1200). Zero is valid; leave blank to clear."
              : "Whole months (0–1200). Zero is valid."}
          </FieldDescription>
          <FieldError errors={[errors.teaching_experience_months]} />
        </Field>
      </div>

      <Field data-invalid={errors.bio ? true : undefined}>
        <FieldLabel htmlFor={`${idPrefix}-bio`}>Biography</FieldLabel>
        <Textarea
          id={`${idPrefix}-bio`}
          rows={3}
          maxLength={PROFESSOR_BIO_MAX_LENGTH}
          placeholder="Teaching focus, specialization, or academic background"
          disabled={disabled}
          {...register("bio")}
        />
        {isEdit ? (
          <FieldDescription>Leave blank to clear biography.</FieldDescription>
        ) : null}
        <FieldError errors={[errors.bio]} />
      </Field>
    </div>
  )
}

function CreateExistingMemberForm({
  selectedBranchId,
  existingProfessorMemberIds,
  capabilities,
  onOpenChange,
}: {
  selectedBranchId: string | null
  existingProfessorMemberIds: ReadonlyMap<string, string>
  capabilities: ProfessorCapabilities
  onOpenChange: (open: boolean) => void
}) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [selectedMember, setSelectedMember] =
    useState<InstituteMemberDetail | null>(null)
  const createMutation = useCreateProfessor()

  const form = useForm<ProfessorExistingMemberFormValues>({
    resolver: zodResolver(professorExistingMemberFormSchema),
    defaultValues: {
      member_id: "",
      qualifications: "",
      teaching_experience_months: "",
      bio: "",
    },
  })

  const { errors } = form.formState
  const isPending = createMutation.isPending

  function handleSelectMember(member: InstituteMemberDetail) {
    setSelectedMember(member)
    form.setValue("member_id", member.id, {
      shouldDirty: true,
      shouldValidate: true,
    })
  }

  async function onSubmit(values: ProfessorExistingMemberFormValues) {
    setSubmitError(null)
    try {
      const payload = toCreateProfessorExistingMemberPayload(values)
      const created = await createMutation.mutateAsync(payload)
      toast.success(
        `Created professor ${created.professor_code} for ${formatMemberFullName(created.member)}`,
      )
      onOpenChange(false)
    } catch (error) {
      const message = getProfessorErrorMessage(
        error,
        "Couldn't create professor profile.",
      )
      setSubmitError(message)
      toast.error(message)
    }
  }

  return (
    <form
      id="professor-existing-member-form"
      onSubmit={form.handleSubmit(onSubmit)}
      className="flex flex-1 flex-col overflow-hidden"
      noValidate
    >
      <div className="flex-1 space-y-5 overflow-y-auto px-4 py-3">
        {submitError ? (
          <Alert
            variant="destructive"
            className="border-destructive/30 bg-destructive/5"
          >
            <CircleAlertIcon />
            <AlertDescription>{submitError}</AlertDescription>
          </Alert>
        ) : null}

        <div className="space-y-2.5">
          <div>
            <h3 className="text-sm font-medium">Select institute member *</h3>
            <p className="text-xs text-muted-foreground">
              Choose an active institute member without an existing professor
              profile. Existing employees are eligible.
            </p>
          </div>

          {!capabilities.canReadMembers ? (
            <div className="space-y-3">
              <Alert>
                <LockIcon />
                <AlertDescription>
                  Browsing members requires <code>members.read</code>,{" "}
                  <code>members.manage</code>, or <code>members.invite</code>.
                  You can enter a known member UUID below or switch to the{" "}
                  <strong>New member</strong> tab.
                </AlertDescription>
              </Alert>
              <Field data-invalid={errors.member_id ? true : undefined}>
                <FieldLabel htmlFor="prof-existing-member-uuid">
                  Member UUID *
                </FieldLabel>
                <Input
                  id="prof-existing-member-uuid"
                  placeholder="11111111-1111-4111-8111-111111111111"
                  disabled={isPending}
                  {...form.register("member_id")}
                />
                <FieldError errors={[errors.member_id]} />
              </Field>
            </div>
          ) : (
            <>
              <MemberSelector
                value={selectedMember?.id ?? ""}
                onSelect={handleSelectMember}
                branchId={selectedBranchId}
                statusFilter="active"
                disabled={isPending}
                disabledMemberReasons={existingProfessorMemberIds}
                emptyHint="No eligible active members found. Switch to New member to create both together."
              />
              {selectedMember ? (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/40 px-3 py-2 text-xs">
                  <span className="font-medium text-foreground">
                    Selected: {formatMemberFullName(selectedMember)}
                  </span>
                  <MemberStatusBadge status={selectedMember.status} />
                  {selectedMember.is_owner ? <OwnerBadge /> : null}
                </div>
              ) : null}
              <FieldError errors={[errors.member_id]} />
            </>
          )}
        </div>

        <Separator />

        <div className="space-y-3">
          <div>
            <h3 className="text-sm font-medium">Professor details</h3>
            <p className="text-xs text-muted-foreground">
              All fields are optional. Professor code is automatically allocated
              by the backend.
            </p>
          </div>
          <ProfessorFieldsGrid
            register={form.register}
            errors={errors}
            disabled={isPending}
            idPrefix="prof-existing"
          />
        </div>
      </div>

      <SheetFooter className="border-t pt-4">
        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={() => onOpenChange(false)}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? (
            <>
              <Loader2Icon className="animate-spin" />
              Creating…
            </>
          ) : (
            "Create professor"
          )}
        </Button>
      </SheetFooter>
    </form>
  )
}

function CreateNewMemberForm({
  availableRoles,
  availableBranches,
  selectedBranchId,
  capabilities,
  onOpenChange,
}: {
  availableRoles: readonly InstituteRoleWithPermissions[]
  availableBranches: readonly BranchSummary[]
  selectedBranchId: string | null
  capabilities: ProfessorCapabilities
  onOpenChange: (open: boolean) => void
}) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const createMutation = useCreateProfessor()

  const initialBranchScoped =
    Boolean(selectedBranchId) &&
    capabilities.isBranchInScope(selectedBranchId ?? "")

  const form = useForm<ProfessorNewMemberFormValues>({
    resolver: zodResolver(professorNewMemberFormSchema),
    defaultValues: {
      first_name: "",
      last_name: "",
      email: "",
      phone: "",
      avatar_url: "",
      date_of_birth: "",
      gender: "",
      address: "",
      branch_access_type: initialBranchScoped
        ? "selected"
        : capabilities.hasAllBranchScope
          ? "all"
          : "selected",
      branch_ids:
        initialBranchScoped && selectedBranchId ? [selectedBranchId] : [],
      role_ids: [],
      email_enabled: DEFAULT_NOTIFICATION_PREFERENCES.email_enabled,
      sms_enabled: DEFAULT_NOTIFICATION_PREFERENCES.sms_enabled,
      whatsapp_enabled: DEFAULT_NOTIFICATION_PREFERENCES.whatsapp_enabled,
      in_app_enabled: DEFAULT_NOTIFICATION_PREFERENCES.in_app_enabled,
      marketing_enabled: DEFAULT_NOTIFICATION_PREFERENCES.marketing_enabled,
      quiet_hours_start: "",
      quiet_hours_end: "",
      qualifications: "",
      teaching_experience_months: "",
      bio: "",
    },
  })

  const { errors } = form.formState
  const isPending = createMutation.isPending

  async function onSubmit(values: ProfessorNewMemberFormValues) {
    setSubmitError(null)
    try {
      const payload = toCreateProfessorNewMemberPayload(values, {
        includeRoleIds: capabilities.canReadRoles,
      })
      const created = await createMutation.mutateAsync(payload)
      toast.success(
        `Created professor ${created.professor_code} for ${formatMemberFullName(created.member)}`,
      )
      onOpenChange(false)
    } catch (error) {
      const message = getProfessorErrorMessage(
        error,
        "Couldn't create professor and member profile.",
      )
      setSubmitError(message)
      toast.error(message)
    }
  }

  return (
    <FormProvider {...form}>
      <form
        id="professor-new-member-form"
        onSubmit={form.handleSubmit(onSubmit)}
        className="flex flex-1 flex-col overflow-hidden"
        noValidate
      >
        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-3">
          {submitError ? (
            <Alert
              variant="destructive"
              className="border-destructive/30 bg-destructive/5"
            >
              <CircleAlertIcon />
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}

          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-medium">Professor details</h3>
              <p className="text-xs text-muted-foreground">
                Creates an external professor profile without creating an
                employee profile. Professor code is automatically allocated by
                the backend.
              </p>
            </div>
            <ProfessorFieldsGrid
              register={form.register}
              errors={errors}
              disabled={isPending}
              idPrefix="prof-new"
            />
          </div>

          <Separator />

          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-medium">New member profile</h3>
              <p className="text-xs text-muted-foreground">
                Personal details, branch access, and roles belong to the linked
                member. Creating a professor does not send a CRM invitation
                automatically.
              </p>
            </div>
            <MemberPersonalFields
              disabled={isPending}
              idPrefix="prof-member"
            />
          </div>

          <Separator />

          <MemberBranchAccessFields
            availableBranches={availableBranches}
            hasAllBranchScope={capabilities.hasAllBranchScope}
            canAssignBranch={capabilities.canAssignBranch}
            disabled={isPending}
          />

          {capabilities.canReadRoles ? (
            <>
              <Separator />
              <MemberInitialRolesFields
                availableRoles={availableRoles}
                canDelegateRole={capabilities.canDelegateRole}
                disabled={isPending}
              />
            </>
          ) : null}

          <Separator />

          <MemberNotificationPreferencesFields
            disabled={isPending}
            idPrefix="prof-member"
          />
        </div>

        <SheetFooter className="border-t pt-4">
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2Icon className="animate-spin" />
                Creating…
              </>
            ) : (
              "Create professor"
            )}
          </Button>
        </SheetFooter>
      </form>
    </FormProvider>
  )
}

function EditProfessorForm({
  professor,
  capabilities,
  onOpenChange,
  onEditPersonalInfo,
}: {
  professor: InstituteProfessorDetail
  capabilities: ProfessorCapabilities
  onOpenChange: (open: boolean) => void
  onEditPersonalInfo?: (professor: InstituteProfessorDetail) => void
}) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const updateMutation = useUpdateProfessor()

  const form = useForm<ProfessorProfileFormValues>({
    resolver: zodResolver(professorProfileFormSchema),
    defaultValues: {
      qualifications: professor.qualifications ?? "",
      teaching_experience_months:
        professor.teaching_experience_months !== null
          ? String(professor.teaching_experience_months)
          : "",
      bio: professor.bio ?? "",
    },
  })

  const { errors } = form.formState
  const isPending = updateMutation.isPending

  async function onSubmit(values: ProfessorProfileFormValues) {
    setSubmitError(null)
    const patchResult = buildUpdateProfessorPatch(values, professor)

    if (patchResult.kind === "no_changes") {
      setSubmitError("Make at least one change before saving.")
      return
    }

    try {
      const updated = await updateMutation.mutateAsync({
        professorId: professor.id,
        input: patchResult.payload,
      })
      toast.success(`Updated professor ${updated.professor_code}`)
      onOpenChange(false)
    } catch (error) {
      const message = getProfessorErrorMessage(
        error,
        "Couldn't update professor profile.",
      )
      setSubmitError(message)
      toast.error(message)
    }
  }

  return (
    <form
      id="professor-edit-form"
      onSubmit={form.handleSubmit(onSubmit)}
      className="flex flex-1 flex-col overflow-hidden"
      noValidate
    >
      <div className="flex-1 space-y-5 overflow-y-auto px-4 py-3">
        {submitError ? (
          <Alert
            variant="destructive"
            className="border-destructive/30 bg-destructive/5"
          >
            <CircleAlertIcon />
            <AlertDescription>{submitError}</AlertDescription>
          </Alert>
        ) : null}

        <div className="space-y-2 rounded-lg border bg-muted/40 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <p className="text-xs font-medium text-muted-foreground">
                Linked member
              </p>
              <p className="text-sm font-medium text-foreground">
                {formatMemberFullName(professor.member)}
              </p>
            </div>
            <Badge variant="outline" className="font-mono text-xs">
              {professor.professor_code}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-xs text-muted-foreground">
              Personal fields, roles, and branch access are edited through the
              member profile.
            </p>
            {onEditPersonalInfo &&
            capabilities.canEditMemberPersonalInfo(professor) ? (
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => {
                  onOpenChange(false)
                  onEditPersonalInfo(professor)
                }}
              >
                <PencilIcon />
                Edit personal info
              </Button>
            ) : null}
          </div>
        </div>

        <ProfessorFieldsGrid
          register={form.register}
          errors={errors}
          disabled={isPending}
          idPrefix="prof-edit"
          isEdit
        />
      </div>

      <SheetFooter className="border-t pt-4">
        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={() => onOpenChange(false)}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? (
            <>
              <Loader2Icon className="animate-spin" />
              Saving…
            </>
          ) : (
            "Save changes"
          )}
        </Button>
      </SheetFooter>
    </form>
  )
}

function CreateProfessorContent({
  availableRoles,
  availableBranches,
  selectedBranchId,
  existingProfessorMemberIds,
  capabilities,
  onOpenChange,
}: Omit<
  ProfessorFormSheetProps,
  "open" | "mode" | "professor" | "onEditPersonalInfo"
>) {
  const [createMode, setCreateMode] = useState<
    "existing_member" | "new_member"
  >("existing_member")

  return (
    <>
      <SheetHeader className="border-b pb-4">
        <div className="space-y-1.5 pr-8">
          <SheetTitle>Add professor</SheetTitle>
          <SheetDescription>
            Link an existing institute member or create a new member together
            with a professor profile.
          </SheetDescription>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-2">
          <button
            type="button"
            onClick={() => setCreateMode("existing_member")}
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
              createMode === "existing_member"
                ? "border-primary bg-primary/5 font-medium text-foreground ring-1 ring-primary"
                : "text-muted-foreground hover:bg-accent/40"
            }`}
          >
            <UserCheckIcon className="size-4 shrink-0" />
            <span>Existing member</span>
          </button>

          <button
            type="button"
            onClick={() => setCreateMode("new_member")}
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
              createMode === "new_member"
                ? "border-primary bg-primary/5 font-medium text-foreground ring-1 ring-primary"
                : "text-muted-foreground hover:bg-accent/40"
            }`}
          >
            <UserPlusIcon className="size-4 shrink-0" />
            <span>New member</span>
          </button>
        </div>
      </SheetHeader>

      {createMode === "existing_member" ? (
        <CreateExistingMemberForm
          selectedBranchId={selectedBranchId}
          existingProfessorMemberIds={existingProfessorMemberIds}
          capabilities={capabilities}
          onOpenChange={onOpenChange}
        />
      ) : (
        <CreateNewMemberForm
          availableRoles={availableRoles}
          availableBranches={availableBranches}
          selectedBranchId={selectedBranchId}
          capabilities={capabilities}
          onOpenChange={onOpenChange}
        />
      )}
    </>
  )
}

export function ProfessorFormSheet({
  open,
  onOpenChange,
  mode,
  professor,
  availableRoles,
  availableBranches,
  selectedBranchId,
  existingProfessorMemberIds,
  capabilities,
  onEditPersonalInfo,
}: ProfessorFormSheetProps) {
  const isEdit = mode === "edit" && Boolean(professor)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-xl">
        {open ? (
          isEdit && professor ? (
            <>
              <SheetHeader className="border-b pb-4">
                <div className="space-y-1.5 pr-8">
                  <div className="flex flex-wrap items-center gap-2">
                    <SheetTitle>Edit professor profile</SheetTitle>
                    <Badge variant="outline" className="font-mono text-xs">
                      {professor.professor_code}
                    </Badge>
                    <ProfessorStatusBadge status={professor.status} />
                  </div>
                  <SheetDescription>
                    Update qualifications, teaching experience (in months), or
                    biography.
                  </SheetDescription>
                </div>
              </SheetHeader>
              <EditProfessorForm
                key={`edit:${professor.id}`}
                professor={professor}
                capabilities={capabilities}
                onOpenChange={onOpenChange}
                onEditPersonalInfo={onEditPersonalInfo}
              />
            </>
          ) : (
            <CreateProfessorContent
              key="create"
              availableRoles={availableRoles}
              availableBranches={availableBranches}
              selectedBranchId={selectedBranchId}
              existingProfessorMemberIds={existingProfessorMemberIds}
              capabilities={capabilities}
              onOpenChange={onOpenChange}
            />
          )
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
