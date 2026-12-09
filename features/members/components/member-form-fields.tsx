"use client"

import { useMemo } from "react"
import { LockIcon } from "lucide-react"
import { Controller, useFormContext, useWatch } from "react-hook-form"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

import {
  MEMBER_ADDRESS_MAX_LENGTH,
  MEMBER_AVATAR_URL_MAX_LENGTH,
  MEMBER_EMAIL_MAX_LENGTH,
  MEMBER_GENDER_MAX_LENGTH,
  MEMBER_NAME_MAX_LENGTH,
} from "../schema"
import type {
  BranchSummary,
  InstituteRoleWithPermissions,
  MemberFormValues,
} from "../types"

type MemberPersonalFieldsProps = {
  disabled?: boolean
  idPrefix?: string
}

/**
 * Reusable personal & contact fields for a member form.
 * Must be rendered inside a React Hook Form `<FormProvider>` whose schema includes `MemberFormValues`.
 */
export function MemberPersonalFields({
  disabled = false,
  idPrefix = "member",
}: MemberPersonalFieldsProps) {
  const {
    register,
    formState: { errors },
  } = useFormContext<MemberFormValues>()

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field data-invalid={errors.first_name ? true : undefined}>
          <FieldLabel htmlFor={`${idPrefix}-first-name`}>First name *</FieldLabel>
          <Input
            id={`${idPrefix}-first-name`}
            maxLength={MEMBER_NAME_MAX_LENGTH}
            placeholder="Anita"
            disabled={disabled}
            {...register("first_name")}
          />
          <FieldError errors={[errors.first_name]} />
        </Field>

        <Field data-invalid={errors.last_name ? true : undefined}>
          <FieldLabel htmlFor={`${idPrefix}-last-name`}>Last name</FieldLabel>
          <Input
            id={`${idPrefix}-last-name`}
            maxLength={MEMBER_NAME_MAX_LENGTH}
            placeholder="Patil"
            disabled={disabled}
            {...register("last_name")}
          />
          <FieldError errors={[errors.last_name]} />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field data-invalid={errors.email ? true : undefined}>
          <FieldLabel htmlFor={`${idPrefix}-email`}>Email</FieldLabel>
          <Input
            id={`${idPrefix}-email`}
            type="email"
            maxLength={MEMBER_EMAIL_MAX_LENGTH}
            placeholder="anita@example.com"
            disabled={disabled}
            {...register("email")}
          />
          <FieldError errors={[errors.email]} />
        </Field>

        <Field data-invalid={errors.phone ? true : undefined}>
          <FieldLabel htmlFor={`${idPrefix}-phone`}>Phone (E.164)</FieldLabel>
          <Input
            id={`${idPrefix}-phone`}
            type="tel"
            placeholder="+919876543210"
            disabled={disabled}
            {...register("phone")}
          />
          <FieldDescription>
            Include country code, e.g. +919876543210.
          </FieldDescription>
          <FieldError errors={[errors.phone]} />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field data-invalid={errors.date_of_birth ? true : undefined}>
          <FieldLabel htmlFor={`${idPrefix}-dob`}>Date of birth</FieldLabel>
          <Input
            id={`${idPrefix}-dob`}
            type="date"
            disabled={disabled}
            {...register("date_of_birth")}
          />
          <FieldError errors={[errors.date_of_birth]} />
        </Field>

        <Field data-invalid={errors.gender ? true : undefined}>
          <FieldLabel htmlFor={`${idPrefix}-gender`}>Gender</FieldLabel>
          <Input
            id={`${idPrefix}-gender`}
            maxLength={MEMBER_GENDER_MAX_LENGTH}
            placeholder="e.g. Female, Male, Non-binary"
            disabled={disabled}
            {...register("gender")}
          />
          <FieldError errors={[errors.gender]} />
        </Field>
      </div>

      <Field data-invalid={errors.avatar_url ? true : undefined}>
        <FieldLabel htmlFor={`${idPrefix}-avatar-url`}>Avatar URL</FieldLabel>
        <Input
          id={`${idPrefix}-avatar-url`}
          type="url"
          maxLength={MEMBER_AVATAR_URL_MAX_LENGTH}
          placeholder="https://example.com/avatar.jpg"
          disabled={disabled}
          {...register("avatar_url")}
        />
        <FieldError errors={[errors.avatar_url]} />
      </Field>

      <Field data-invalid={errors.address ? true : undefined}>
        <FieldLabel htmlFor={`${idPrefix}-address`}>Address</FieldLabel>
        <Textarea
          id={`${idPrefix}-address`}
          rows={2}
          maxLength={MEMBER_ADDRESS_MAX_LENGTH}
          placeholder="Street, city, state"
          disabled={disabled}
          {...register("address")}
        />
        <FieldError errors={[errors.address]} />
      </Field>
    </div>
  )
}

type MemberBranchAccessFieldsProps = {
  availableBranches: readonly BranchSummary[]
  hasAllBranchScope: boolean
  canAssignBranch: (branchId: string) => boolean
  disabled?: boolean
}

export function MemberBranchAccessFields({
  availableBranches,
  hasAllBranchScope,
  canAssignBranch,
  disabled = false,
}: MemberBranchAccessFieldsProps) {
  const { control, setValue } = useFormContext<MemberFormValues>()

  const branchAccessType = useWatch({
    control,
    name: "branch_access_type",
  })
  const selectedBranchIds = useWatch({
    control,
    name: "branch_ids",
  })

  const nonArchivedBranches = useMemo(
    () => availableBranches.filter((branch) => branch.status !== "archived"),
    [availableBranches],
  )

  function toggleBranchId(id: string, checked: boolean) {
    const current = selectedBranchIds ?? []
    const next = checked
      ? current.includes(id)
        ? current
        : [...current, id]
      : current.filter((item) => item !== id)
    setValue("branch_ids", next, { shouldDirty: true })
  }

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-medium">Branch access</h3>
        <p className="text-xs text-muted-foreground">
          Choose whether this member can access all branches or selected
          branches.
        </p>
      </div>

      {!hasAllBranchScope ? (
        <Alert>
          <LockIcon />
          <AlertDescription>
            Your selected-branch scope limits assignments to your authorized
            branches.
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          disabled={!hasAllBranchScope || disabled}
          onClick={() => {
            setValue("branch_access_type", "all")
            setValue("branch_ids", [])
          }}
          className={`rounded-lg border p-3 text-left transition-colors ${
            branchAccessType === "all"
              ? "border-primary bg-primary/5 ring-1 ring-primary"
              : "hover:bg-accent/40"
          } disabled:cursor-not-allowed disabled:opacity-60`}
        >
          <p className="text-sm font-medium">All branches</p>
          <p className="text-xs text-muted-foreground">
            Institute-wide branch visibility
          </p>
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={() => setValue("branch_access_type", "selected")}
          className={`rounded-lg border p-3 text-left transition-colors ${
            branchAccessType === "selected"
              ? "border-primary bg-primary/5 ring-1 ring-primary"
              : "hover:bg-accent/40"
          } disabled:cursor-not-allowed disabled:opacity-60`}
        >
          <p className="text-sm font-medium">Selected branches</p>
          <p className="text-xs text-muted-foreground">
            Specific branch assignments
          </p>
        </button>
      </div>

      {branchAccessType === "selected" ? (
        <div className="max-h-40 space-y-1.5 overflow-y-auto rounded-lg border p-2.5">
          {nonArchivedBranches.length === 0 ? (
            <p className="py-2 text-center text-xs text-muted-foreground">
              No non-archived branches available.
            </p>
          ) : (
            nonArchivedBranches.map((branch) => {
              const checked = (selectedBranchIds ?? []).includes(branch.id)
              const withinScope = canAssignBranch(branch.id)
              return (
                <label
                  key={branch.id}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 hover:bg-accent/40"
                >
                  <div className="flex items-center gap-2.5">
                    <Checkbox
                      checked={checked}
                      disabled={disabled || !withinScope}
                      onCheckedChange={(next) =>
                        toggleBranchId(branch.id, Boolean(next))
                      }
                    />
                    <span className="text-sm">{branch.name}</span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {branch.code}
                    </span>
                  </div>
                  {!withinScope ? (
                    <Badge variant="outline" className="text-[10px]">
                      Outside scope
                    </Badge>
                  ) : null}
                </label>
              )
            })
          )}
        </div>
      ) : null}
    </div>
  )
}

type MemberInitialRolesFieldsProps = {
  availableRoles: readonly InstituteRoleWithPermissions[]
  canDelegateRole: (role: InstituteRoleWithPermissions) => boolean
  disabled?: boolean
}

export function MemberInitialRolesFields({
  availableRoles,
  canDelegateRole,
  disabled = false,
}: MemberInitialRolesFieldsProps) {
  const { control, setValue } = useFormContext<MemberFormValues>()

  const selectedRoleIds = useWatch({
    control,
    name: "role_ids",
  })

  const activeRoles = useMemo(
    () => availableRoles.filter((role) => role.status === "active"),
    [availableRoles],
  )

  function toggleRoleId(id: string, checked: boolean) {
    const current = selectedRoleIds ?? []
    const next = checked
      ? current.includes(id)
        ? current
        : [...current, id]
      : current.filter((item) => item !== id)
    setValue("role_ids", next, { shouldDirty: true })
  }

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-medium">Initial roles</h3>
        <p className="text-xs text-muted-foreground">
          Optional. Assign active institute roles within your delegation
          authority.
        </p>
      </div>

      <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-lg border p-2.5">
        {activeRoles.length === 0 ? (
          <p className="py-2 text-center text-xs text-muted-foreground">
            No active roles available.
          </p>
        ) : (
          activeRoles.map((role) => {
            const checked = (selectedRoleIds ?? []).includes(role.id)
            const canDelegate = canDelegateRole(role)
            return (
              <label
                key={role.id}
                className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 hover:bg-accent/40"
              >
                <div className="flex items-center gap-2.5">
                  <Checkbox
                    checked={checked}
                    disabled={disabled || !canDelegate}
                    onCheckedChange={(next) =>
                      toggleRoleId(role.id, Boolean(next))
                    }
                  />
                  <span className="text-sm">{role.name}</span>
                </div>
                {!canDelegate ? (
                  <Badge variant="outline" className="text-[10px]">
                    Exceeds authority
                  </Badge>
                ) : null}
              </label>
            )
          })
        )}
      </div>
    </div>
  )
}

type MemberNotificationPreferencesFieldsProps = {
  disabled?: boolean
  idPrefix?: string
}

export function MemberNotificationPreferencesFields({
  disabled = false,
  idPrefix = "member",
}: MemberNotificationPreferencesFieldsProps) {
  const {
    control,
    register,
    formState: { errors },
  } = useFormContext<MemberFormValues>()

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-medium">Notification preferences</h3>
        <p className="text-xs text-muted-foreground">
          Configure delivery channels and optional 24-hour quiet hours.
        </p>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {(
          [
            ["email_enabled", "Email notifications"],
            ["sms_enabled", "SMS notifications"],
            ["whatsapp_enabled", "WhatsApp notifications"],
            ["in_app_enabled", "In-app notifications"],
            ["marketing_enabled", "Marketing updates"],
          ] as const
        ).map(([fieldName, label]) => (
          <Controller
            key={fieldName}
            control={control}
            name={fieldName}
            render={({ field }) => (
              <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm hover:bg-accent/40">
                <Checkbox
                  checked={field.value}
                  disabled={disabled}
                  onCheckedChange={(next) => field.onChange(Boolean(next))}
                />
                <span>{label}</span>
              </label>
            )}
          />
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field data-invalid={errors.quiet_hours_start ? true : undefined}>
          <FieldLabel htmlFor={`${idPrefix}-quiet-start`}>
            Quiet hours start (HH:MM)
          </FieldLabel>
          <Input
            id={`${idPrefix}-quiet-start`}
            placeholder="22:00"
            disabled={disabled}
            {...register("quiet_hours_start")}
          />
          <FieldError errors={[errors.quiet_hours_start]} />
        </Field>

        <Field data-invalid={errors.quiet_hours_end ? true : undefined}>
          <FieldLabel htmlFor={`${idPrefix}-quiet-end`}>
            Quiet hours end (HH:MM)
          </FieldLabel>
          <Input
            id={`${idPrefix}-quiet-end`}
            placeholder="07:00"
            disabled={disabled}
            {...register("quiet_hours_end")}
          />
          <FieldError errors={[errors.quiet_hours_end]} />
        </Field>
      </div>
    </div>
  )
}
