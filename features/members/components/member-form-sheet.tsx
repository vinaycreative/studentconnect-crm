"use client"

import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlertIcon, Loader2Icon, LockIcon } from "lucide-react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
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

import { getMemberErrorMessage } from "../errors"
import { useCreateMember, useUpdateMember } from "../hooks/use-member-mutations"
import type { MemberCapabilities } from "../permissions"
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  MEMBER_ADDRESS_MAX_LENGTH,
  MEMBER_AVATAR_URL_MAX_LENGTH,
  MEMBER_EMAIL_MAX_LENGTH,
  MEMBER_GENDER_MAX_LENGTH,
  MEMBER_NAME_MAX_LENGTH,
  extractNotificationPreferences,
  memberFormSchema,
  toCreateMemberPayload,
  toUpdateMemberProfilePayload,
} from "../schema"
import type {
  BranchSummary,
  InstituteMemberDetail,
  InstituteRoleWithPermissions,
  MemberFormValues,
} from "../types"
import { MemberStatusBadge, OwnerBadge } from "./member-status-badge"

type MemberFormSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: "create" | "edit"
  member?: InstituteMemberDetail | null
  availableRoles: readonly InstituteRoleWithPermissions[]
  availableBranches: readonly BranchSummary[]
  capabilities: MemberCapabilities
}

function getDefaultValues(
  mode: "create" | "edit",
  capabilities: MemberCapabilities,
  member?: InstituteMemberDetail | null,
): MemberFormValues {
  if (mode === "edit" && member) {
    const prefs = extractNotificationPreferences(
      member.notification_preferences,
    )
    return {
      first_name: member.first_name,
      last_name: member.last_name ?? "",
      email: member.email ?? "",
      phone: member.phone ?? "",
      avatar_url: member.avatar_url ?? "",
      date_of_birth: member.date_of_birth ?? "",
      gender: member.gender ?? "",
      address: member.address ?? "",
      branch_access_type: member.branch_access_type,
      branch_ids: member.assigned_branch_ids,
      role_ids: member.roles.map((role) => role.id),
      email_enabled: prefs.email_enabled,
      sms_enabled: prefs.sms_enabled,
      whatsapp_enabled: prefs.whatsapp_enabled,
      in_app_enabled: prefs.in_app_enabled,
      marketing_enabled: prefs.marketing_enabled,
      quiet_hours_start: prefs.quiet_hours_start ?? "",
      quiet_hours_end: prefs.quiet_hours_end ?? "",
    }
  }

  return {
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    avatar_url: "",
    date_of_birth: "",
    gender: "",
    address: "",
    branch_access_type: capabilities.hasAllBranchScope ? "all" : "selected",
    branch_ids: [],
    role_ids: [],
    email_enabled: DEFAULT_NOTIFICATION_PREFERENCES.email_enabled,
    sms_enabled: DEFAULT_NOTIFICATION_PREFERENCES.sms_enabled,
    whatsapp_enabled: DEFAULT_NOTIFICATION_PREFERENCES.whatsapp_enabled,
    in_app_enabled: DEFAULT_NOTIFICATION_PREFERENCES.in_app_enabled,
    marketing_enabled: DEFAULT_NOTIFICATION_PREFERENCES.marketing_enabled,
    quiet_hours_start: "",
    quiet_hours_end: "",
  }
}

function MemberFormContent({
  mode,
  member,
  availableRoles,
  availableBranches,
  capabilities,
  onOpenChange,
}: Omit<MemberFormSheetProps, "open">) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const createMutation = useCreateMember()
  const updateMutation = useUpdateMember()

  const isPending = createMutation.isPending || updateMutation.isPending
  const isEdit = mode === "edit" && Boolean(member)

  const form = useForm<MemberFormValues>({
    resolver: zodResolver(memberFormSchema),
    defaultValues: getDefaultValues(mode, capabilities, member),
  })

  const branchAccessType = useWatch({
    control: form.control,
    name: "branch_access_type",
  })
  const selectedBranchIds = useWatch({
    control: form.control,
    name: "branch_ids",
  })
  const selectedRoleIds = useWatch({
    control: form.control,
    name: "role_ids",
  })

  const activeRoles = useMemo(
    () => availableRoles.filter((role) => role.status === "active"),
    [availableRoles],
  )
  const nonArchivedBranches = useMemo(
    () => availableBranches.filter((branch) => branch.status !== "archived"),
    [availableBranches],
  )

  const { errors } = form.formState

  function toggleArrayField(
    fieldName: "branch_ids" | "role_ids",
    id: string,
    checked: boolean,
  ) {
    const current =
      fieldName === "branch_ids" ? selectedBranchIds : selectedRoleIds
    const next = checked
      ? current.includes(id)
        ? current
        : [...current, id]
      : current.filter((item) => item !== id)
    form.setValue(fieldName, next, { shouldDirty: true })
  }

  async function onSubmit(values: MemberFormValues) {
    setSubmitError(null)
    try {
      if (isEdit && member) {
        const patch = toUpdateMemberProfilePayload(values, member)
        if (!patch) {
          setSubmitError("Make at least one change before saving.")
          return
        }
        const updated = await updateMutation.mutateAsync({
          memberId: member.id,
          input: patch,
        })
        toast.success(`Updated member ${updated.first_name}`)
        onOpenChange(false)
        return
      }

      const payload = toCreateMemberPayload(values, {
        includeRoleIds: capabilities.canManageRoles,
      })
      const created = await createMutation.mutateAsync(payload)
      toast.success(`Created member ${created.first_name}`)
      onOpenChange(false)
    } catch (error) {
      const message = getMemberErrorMessage(
        error,
        isEdit ? "Couldn't update member." : "Couldn't create member.",
      )
      setSubmitError(message)
      toast.error(message)
    }
  }

  return (
    <>
      <SheetHeader className="border-b pb-4">
        <div className="space-y-1.5 pr-8">
          <div className="flex flex-wrap items-center gap-2">
            <SheetTitle>
              {isEdit ? "Edit member profile" : "Add institute member"}
            </SheetTitle>
            {isEdit && member ? (
              <>
                <MemberStatusBadge status={member.status} />
                {member.is_owner ? <OwnerBadge /> : null}
              </>
            ) : null}
          </div>
          <SheetDescription>
            {isEdit
              ? "Update profile details and notification preferences. Manage role and branch assignments separately from member details."
              : "Create an institute member profile. Creating a member does not send an invitation or create a login account automatically."}
          </SheetDescription>
        </div>
      </SheetHeader>

      <form
        id="member-form"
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

          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={errors.first_name ? true : undefined}>
              <FieldLabel htmlFor="member-first-name">First name *</FieldLabel>
              <Input
                id="member-first-name"
                maxLength={MEMBER_NAME_MAX_LENGTH}
                placeholder="Anita"
                disabled={isPending}
                {...form.register("first_name")}
              />
              <FieldError errors={[errors.first_name]} />
            </Field>

            <Field data-invalid={errors.last_name ? true : undefined}>
              <FieldLabel htmlFor="member-last-name">Last name</FieldLabel>
              <Input
                id="member-last-name"
                maxLength={MEMBER_NAME_MAX_LENGTH}
                placeholder="Patil"
                disabled={isPending}
                {...form.register("last_name")}
              />
              <FieldError errors={[errors.last_name]} />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={errors.email ? true : undefined}>
              <FieldLabel htmlFor="member-email">Email</FieldLabel>
              <Input
                id="member-email"
                type="email"
                maxLength={MEMBER_EMAIL_MAX_LENGTH}
                placeholder="anita@example.com"
                disabled={isPending}
                {...form.register("email")}
              />
              <FieldError errors={[errors.email]} />
            </Field>

            <Field data-invalid={errors.phone ? true : undefined}>
              <FieldLabel htmlFor="member-phone">Phone (E.164)</FieldLabel>
              <Input
                id="member-phone"
                type="tel"
                placeholder="+919876543210"
                disabled={isPending}
                {...form.register("phone")}
              />
              <FieldDescription>
                Include country code, e.g. +919876543210.
              </FieldDescription>
              <FieldError errors={[errors.phone]} />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={errors.date_of_birth ? true : undefined}>
              <FieldLabel htmlFor="member-dob">Date of birth</FieldLabel>
              <Input
                id="member-dob"
                type="date"
                disabled={isPending}
                {...form.register("date_of_birth")}
              />
              <FieldError errors={[errors.date_of_birth]} />
            </Field>

            <Field data-invalid={errors.gender ? true : undefined}>
              <FieldLabel htmlFor="member-gender">Gender</FieldLabel>
              <Input
                id="member-gender"
                maxLength={MEMBER_GENDER_MAX_LENGTH}
                placeholder="e.g. Female, Male, Non-binary"
                disabled={isPending}
                {...form.register("gender")}
              />
              <FieldError errors={[errors.gender]} />
            </Field>
          </div>

          <Field data-invalid={errors.avatar_url ? true : undefined}>
            <FieldLabel htmlFor="member-avatar-url">Avatar URL</FieldLabel>
            <Input
              id="member-avatar-url"
              type="url"
              maxLength={MEMBER_AVATAR_URL_MAX_LENGTH}
              placeholder="https://example.com/avatar.jpg"
              disabled={isPending}
              {...form.register("avatar_url")}
            />
            <FieldError errors={[errors.avatar_url]} />
          </Field>

          <Field data-invalid={errors.address ? true : undefined}>
            <FieldLabel htmlFor="member-address">Address</FieldLabel>
            <Textarea
              id="member-address"
              rows={2}
              maxLength={MEMBER_ADDRESS_MAX_LENGTH}
              placeholder="Street, city, state"
              disabled={isPending}
              {...form.register("address")}
            />
            <FieldError errors={[errors.address]} />
          </Field>

          {!isEdit ? (
            <>
              <Separator />

              <div className="space-y-3">
                <div>
                  <h3 className="text-sm font-medium">Branch access</h3>
                  <p className="text-xs text-muted-foreground">
                    Choose whether this member can access all branches or
                    selected branches.
                  </p>
                </div>

                {!capabilities.hasAllBranchScope ? (
                  <Alert>
                    <LockIcon />
                    <AlertDescription>
                      Your selected-branch scope limits assignments to your
                      authorized branches.
                    </AlertDescription>
                  </Alert>
                ) : null}

                <div className="grid gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={!capabilities.hasAllBranchScope || isPending}
                    onClick={() => {
                      form.setValue("branch_access_type", "all")
                      form.setValue("branch_ids", [])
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
                    disabled={isPending}
                    onClick={() => form.setValue("branch_access_type", "selected")}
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
                        const checked = selectedBranchIds.includes(branch.id)
                        const withinScope = capabilities.canAssignBranch(
                          branch.id,
                        )
                        return (
                          <label
                            key={branch.id}
                            className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 hover:bg-accent/40"
                          >
                            <div className="flex items-center gap-2.5">
                              <Checkbox
                                checked={checked}
                                disabled={isPending || !withinScope}
                                onCheckedChange={(next) =>
                                  toggleArrayField(
                                    "branch_ids",
                                    branch.id,
                                    Boolean(next),
                                  )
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

              {capabilities.canManageRoles ? (
                <>
                  <Separator />
                  <div className="space-y-3">
                    <div>
                      <h3 className="text-sm font-medium">Initial roles</h3>
                      <p className="text-xs text-muted-foreground">
                        Optional. Assign active institute roles within your
                        delegation authority.
                      </p>
                    </div>

                    <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-lg border p-2.5">
                      {activeRoles.length === 0 ? (
                        <p className="py-2 text-center text-xs text-muted-foreground">
                          No active roles available.
                        </p>
                      ) : (
                        activeRoles.map((role) => {
                          const checked = selectedRoleIds.includes(role.id)
                          const canDelegate = capabilities.canDelegateRole(role)
                          return (
                            <label
                              key={role.id}
                              className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 hover:bg-accent/40"
                            >
                              <div className="flex items-center gap-2.5">
                                <Checkbox
                                  checked={checked}
                                  disabled={isPending || !canDelegate}
                                  onCheckedChange={(next) =>
                                    toggleArrayField(
                                      "role_ids",
                                      role.id,
                                      Boolean(next),
                                    )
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
                </>
              ) : null}
            </>
          ) : null}

          <Separator />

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
                  control={form.control}
                  name={fieldName}
                  render={({ field }) => (
                    <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm hover:bg-accent/40">
                      <Checkbox
                        checked={field.value}
                        disabled={isPending}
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
                <FieldLabel htmlFor="member-quiet-start">
                  Quiet hours start (HH:MM)
                </FieldLabel>
                <Input
                  id="member-quiet-start"
                  placeholder="22:00"
                  disabled={isPending}
                  {...form.register("quiet_hours_start")}
                />
                <FieldError errors={[errors.quiet_hours_start]} />
              </Field>

              <Field data-invalid={errors.quiet_hours_end ? true : undefined}>
                <FieldLabel htmlFor="member-quiet-end">
                  Quiet hours end (HH:MM)
                </FieldLabel>
                <Input
                  id="member-quiet-end"
                  placeholder="07:00"
                  disabled={isPending}
                  {...form.register("quiet_hours_end")}
                />
                <FieldError errors={[errors.quiet_hours_end]} />
              </Field>
            </div>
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
                {isEdit ? "Saving…" : "Creating…"}
              </>
            ) : isEdit ? (
              "Save profile"
            ) : (
              "Create member"
            )}
          </Button>
        </SheetFooter>
      </form>
    </>
  )
}

export function MemberFormSheet({
  open,
  onOpenChange,
  mode,
  member,
  availableRoles,
  availableBranches,
  capabilities,
}: MemberFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-xl">
        {open ? (
          <MemberFormContent
            key={`${mode}:${member?.id ?? "new"}`}
            mode={mode}
            member={member}
            availableRoles={availableRoles}
            availableBranches={availableBranches}
            capabilities={capabilities}
            onOpenChange={onOpenChange}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
