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
import { Controller, FormProvider, useForm } from "react-hook-form"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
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

import { getEmployeeErrorMessage } from "../errors"
import {
  useCreateEmployee,
  useUpdateEmployee,
} from "../hooks/use-employee-mutations"
import type { EmployeeCapabilities } from "../permissions"
import {
  EMPLOYEE_DESIGNATION_MAX_LENGTH,
  buildUpdateEmployeePatch,
  employeeEmploymentFormSchema,
  employeeExistingMemberFormSchema,
  employeeNewMemberFormSchema,
  toCreateEmployeeExistingMemberPayload,
  toCreateEmployeeNewMemberPayload,
} from "../schema"
import type {
  EmployeeEmploymentFormValues,
  EmployeeExistingMemberFormValues,
  EmployeeNewMemberFormValues,
  EmploymentType,
  InstituteEmployeeDetail,
} from "../types"
import {
  EmployeeStatusBadge,
  formatEmploymentType,
} from "./employee-status-badge"

const EMPLOYMENT_TYPE_OPTIONS: ReadonlyArray<{
  value: EmploymentType
  label: string
}> = [
  { value: "full_time", label: "Full-time" },
  { value: "part_time", label: "Part-time" },
  { value: "contract", label: "Contract" },
  { value: "temporary", label: "Temporary" },
]

type EmployeeFormSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: "create" | "edit"
  employee?: InstituteEmployeeDetail | null
  availableRoles: readonly InstituteRoleWithPermissions[]
  availableBranches: readonly BranchSummary[]
  selectedBranchId: string | null
  existingEmployeeMemberIds: ReadonlyMap<string, string>
  capabilities: EmployeeCapabilities
  onEditPersonalInfo?: (employee: InstituteEmployeeDetail) => void
}

function EmploymentFieldsGrid({
  control,
  register,
  errors,
  disabled,
  idPrefix,
  isEdit,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  control: any
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  register: any
  errors: {
    designation?: { message?: string }
    employment_type?: { message?: string }
    joining_date?: { message?: string }
    leaving_date?: { message?: string }
  }
  disabled: boolean
  idPrefix: string
  isEdit?: boolean
}) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field data-invalid={errors.designation ? true : undefined}>
          <FieldLabel htmlFor={`${idPrefix}-designation`}>
            Designation *
          </FieldLabel>
          <Input
            id={`${idPrefix}-designation`}
            maxLength={EMPLOYEE_DESIGNATION_MAX_LENGTH}
            placeholder="Office Administrator"
            disabled={disabled}
            {...register("designation")}
          />
          <FieldError errors={[errors.designation]} />
        </Field>

        <Field data-invalid={errors.employment_type ? true : undefined}>
          <FieldLabel htmlFor={`${idPrefix}-employment-type`}>
            Employment type *
          </FieldLabel>
          <Controller
            control={control}
            name="employment_type"
            render={({ field }) => (
              <Select
                value={field.value}
                disabled={disabled}
                onValueChange={(next) => {
                  if (next) {
                    field.onChange(next)
                  }
                }}
              >
                <SelectTrigger id={`${idPrefix}-employment-type`}>
                  <SelectValue>
                    {field.value
                      ? formatEmploymentType(field.value as EmploymentType)
                      : "Select type"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {EMPLOYMENT_TYPE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          <FieldError errors={[errors.employment_type]} />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field data-invalid={errors.joining_date ? true : undefined}>
          <FieldLabel htmlFor={`${idPrefix}-joining-date`}>
            Joining date
          </FieldLabel>
          <Input
            id={`${idPrefix}-joining-date`}
            type="date"
            disabled={disabled}
            {...register("joining_date")}
          />
          {isEdit ? (
            <FieldDescription>
              Leave blank to clear the joining date.
            </FieldDescription>
          ) : null}
          <FieldError errors={[errors.joining_date]} />
        </Field>

        <Field data-invalid={errors.leaving_date ? true : undefined}>
          <FieldLabel htmlFor={`${idPrefix}-leaving-date`}>
            Leaving date
          </FieldLabel>
          <Input
            id={`${idPrefix}-leaving-date`}
            type="date"
            disabled={disabled}
            {...register("leaving_date")}
          />
          {isEdit ? (
            <FieldDescription>
              Leave blank to clear the leaving date.
            </FieldDescription>
          ) : null}
          <FieldError errors={[errors.leaving_date]} />
        </Field>
      </div>
    </div>
  )
}

function CreateExistingMemberForm({
  selectedBranchId,
  existingEmployeeMemberIds,
  capabilities,
  onOpenChange,
}: {
  selectedBranchId: string | null
  existingEmployeeMemberIds: ReadonlyMap<string, string>
  capabilities: EmployeeCapabilities
  onOpenChange: (open: boolean) => void
}) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [selectedMember, setSelectedMember] =
    useState<InstituteMemberDetail | null>(null)
  const createMutation = useCreateEmployee()

  const form = useForm<EmployeeExistingMemberFormValues>({
    resolver: zodResolver(employeeExistingMemberFormSchema),
    defaultValues: {
      member_id: "",
      designation: "",
      employment_type: "full_time",
      joining_date: "",
      leaving_date: "",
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

  async function onSubmit(values: EmployeeExistingMemberFormValues) {
    setSubmitError(null)
    try {
      const payload = toCreateEmployeeExistingMemberPayload(values)
      const created = await createMutation.mutateAsync(payload)
      toast.success(
        `Created employee ${created.employee_code} for ${formatMemberFullName(created.member)}`,
      )
      onOpenChange(false)
    } catch (error) {
      const message = getEmployeeErrorMessage(
        error,
        "Couldn't create employee profile.",
      )
      setSubmitError(message)
      toast.error(message)
    }
  }

  return (
    <form
      id="employee-existing-member-form"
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
              Choose an active institute member without an existing employee
              profile.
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
                <FieldLabel htmlFor="existing-member-uuid">
                  Member UUID *
                </FieldLabel>
                <Input
                  id="existing-member-uuid"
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
                disabledMemberReasons={existingEmployeeMemberIds}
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
            <h3 className="text-sm font-medium">Employment details</h3>
            <p className="text-xs text-muted-foreground">
              Employee code is automatically allocated by the backend.
            </p>
          </div>
          <EmploymentFieldsGrid
            control={form.control}
            register={form.register}
            errors={errors}
            disabled={isPending}
            idPrefix="emp-existing"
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
            "Create employee"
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
  capabilities: EmployeeCapabilities
  onOpenChange: (open: boolean) => void
}) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const createMutation = useCreateEmployee()

  const initialBranchScoped =
    Boolean(selectedBranchId) &&
    capabilities.isBranchInScope(selectedBranchId ?? "")

  const form = useForm<EmployeeNewMemberFormValues>({
    resolver: zodResolver(employeeNewMemberFormSchema),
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
      designation: "",
      employment_type: "full_time",
      joining_date: "",
      leaving_date: "",
    },
  })

  const { errors } = form.formState
  const isPending = createMutation.isPending

  async function onSubmit(values: EmployeeNewMemberFormValues) {
    setSubmitError(null)
    try {
      const payload = toCreateEmployeeNewMemberPayload(values, {
        includeRoleIds: capabilities.canReadRoles,
      })
      const created = await createMutation.mutateAsync(payload)
      toast.success(
        `Created employee ${created.employee_code} for ${formatMemberFullName(created.member)}`,
      )
      onOpenChange(false)
    } catch (error) {
      const message = getEmployeeErrorMessage(
        error,
        "Couldn't create employee and member profile.",
      )
      setSubmitError(message)
      toast.error(message)
    }
  }

  return (
    <FormProvider {...form}>
      <form
        id="employee-new-member-form"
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
              <h3 className="text-sm font-medium">Employment details</h3>
              <p className="text-xs text-muted-foreground">
                Employee code is automatically allocated by the backend.
              </p>
            </div>
            <EmploymentFieldsGrid
              control={form.control}
              register={form.register}
              errors={errors}
              disabled={isPending}
              idPrefix="emp-new"
            />
          </div>

          <Separator />

          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-medium">New member profile</h3>
              <p className="text-xs text-muted-foreground">
                Personal details, branch access, and roles belong to the linked
                member. Creating an employee does not send a CRM invitation
                automatically.
              </p>
            </div>
            <MemberPersonalFields disabled={isPending} idPrefix="emp-member" />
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
            idPrefix="emp-member"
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
              "Create employee"
            )}
          </Button>
        </SheetFooter>
      </form>
    </FormProvider>
  )
}

function EditEmployeeForm({
  employee,
  capabilities,
  onOpenChange,
  onEditPersonalInfo,
}: {
  employee: InstituteEmployeeDetail
  capabilities: EmployeeCapabilities
  onOpenChange: (open: boolean) => void
  onEditPersonalInfo?: (employee: InstituteEmployeeDetail) => void
}) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const updateMutation = useUpdateEmployee()

  const form = useForm<EmployeeEmploymentFormValues>({
    resolver: zodResolver(employeeEmploymentFormSchema),
    defaultValues: {
      designation: employee.designation,
      employment_type: employee.employment_type,
      joining_date: employee.joining_date ?? "",
      leaving_date: employee.leaving_date ?? "",
    },
  })

  const { errors } = form.formState
  const isPending = updateMutation.isPending

  async function onSubmit(values: EmployeeEmploymentFormValues) {
    setSubmitError(null)
    const patchResult = buildUpdateEmployeePatch(values, employee)

    if (patchResult.kind === "no_changes") {
      setSubmitError("Make at least one change before saving.")
      return
    }
    if (patchResult.kind === "invalid_dates") {
      setSubmitError(patchResult.message)
      return
    }

    try {
      const updated = await updateMutation.mutateAsync({
        employeeId: employee.id,
        input: patchResult.payload,
      })
      toast.success(`Updated employee ${updated.employee_code}`)
      onOpenChange(false)
    } catch (error) {
      const message = getEmployeeErrorMessage(
        error,
        "Couldn't update employee.",
      )
      setSubmitError(message)
      toast.error(message)
    }
  }

  return (
    <form
      id="employee-edit-form"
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

        <div className="rounded-lg border bg-muted/40 p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <p className="text-xs font-medium text-muted-foreground">
                Linked member
              </p>
              <p className="text-sm font-medium text-foreground">
                {formatMemberFullName(employee.member)}
              </p>
            </div>
            <Badge variant="outline" className="font-mono text-xs">
              {employee.employee_code}
            </Badge>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-xs text-muted-foreground">
              Personal fields, roles, and branch access are edited through the
              member profile.
            </p>
            {onEditPersonalInfo &&
            capabilities.canEditMemberPersonalInfo(employee) ? (
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => {
                  onOpenChange(false)
                  onEditPersonalInfo(employee)
                }}
              >
                <PencilIcon />
                Edit personal info
              </Button>
            ) : null}
          </div>
        </div>

        <EmploymentFieldsGrid
          control={form.control}
          register={form.register}
          errors={errors}
          disabled={isPending}
          idPrefix="emp-edit"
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
            "Save employment"
          )}
        </Button>
      </SheetFooter>
    </form>
  )
}

function CreateEmployeeContent({
  availableRoles,
  availableBranches,
  selectedBranchId,
  existingEmployeeMemberIds,
  capabilities,
  onOpenChange,
}: Omit<
  EmployeeFormSheetProps,
  "open" | "mode" | "employee" | "onEditPersonalInfo"
>) {
  const [createMode, setCreateMode] = useState<
    "existing_member" | "new_member"
  >("existing_member")

  return (
    <>
      <SheetHeader className="border-b pb-4">
        <div className="space-y-1.5 pr-8">
          <SheetTitle>Add employee</SheetTitle>
          <SheetDescription>
            Link an existing institute member or create a new member together
            with an employee profile.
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
          existingEmployeeMemberIds={existingEmployeeMemberIds}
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

export function EmployeeFormSheet({
  open,
  onOpenChange,
  mode,
  employee,
  availableRoles,
  availableBranches,
  selectedBranchId,
  existingEmployeeMemberIds,
  capabilities,
  onEditPersonalInfo,
}: EmployeeFormSheetProps) {
  const isEdit = mode === "edit" && Boolean(employee)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-xl">
        {open ? (
          isEdit && employee ? (
            <>
              <SheetHeader className="border-b pb-4">
                <div className="space-y-1.5 pr-8">
                  <div className="flex flex-wrap items-center gap-2">
                    <SheetTitle>Edit employment details</SheetTitle>
                    <Badge variant="outline" className="font-mono text-xs">
                      {employee.employee_code}
                    </Badge>
                    <EmployeeStatusBadge status={employee.status} />
                  </div>
                  <SheetDescription>
                    Update designation, employment type, joining date, or
                    leaving date.
                  </SheetDescription>
                </div>
              </SheetHeader>
              <EditEmployeeForm
                key={`edit:${employee.id}`}
                employee={employee}
                capabilities={capabilities}
                onOpenChange={onOpenChange}
                onEditPersonalInfo={onEditPersonalInfo}
              />
            </>
          ) : (
            <CreateEmployeeContent
              key="create"
              availableRoles={availableRoles}
              availableBranches={availableBranches}
              selectedBranchId={selectedBranchId}
              existingEmployeeMemberIds={existingEmployeeMemberIds}
              capabilities={capabilities}
              onOpenChange={onOpenChange}
            />
          )
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
