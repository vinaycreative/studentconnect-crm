"use client"

import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlertIcon, Loader2Icon } from "lucide-react"
import { FormProvider, useForm } from "react-hook-form"
import { toast } from "sonner"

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

import { getMemberErrorMessage } from "../errors"
import { useCreateMember, useUpdateMember } from "../hooks/use-member-mutations"
import type { MemberCapabilities } from "../permissions"
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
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
import {
  MemberBranchAccessFields,
  MemberInitialRolesFields,
  MemberNotificationPreferencesFields,
  MemberPersonalFields,
} from "./member-form-fields"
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

      <FormProvider {...form}>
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

            <MemberPersonalFields disabled={isPending} />

            {!isEdit ? (
              <>
                <Separator />

                <MemberBranchAccessFields
                  availableBranches={availableBranches}
                  hasAllBranchScope={capabilities.hasAllBranchScope}
                  canAssignBranch={capabilities.canAssignBranch}
                  disabled={isPending}
                />

                {capabilities.canManageRoles ? (
                  <>
                    <Separator />
                    <MemberInitialRolesFields
                      availableRoles={availableRoles}
                      canDelegateRole={capabilities.canDelegateRole}
                      disabled={isPending}
                    />
                  </>
                ) : null}
              </>
            ) : null}

            <Separator />

            <MemberNotificationPreferencesFields disabled={isPending} />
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
      </FormProvider>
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
