"use client"

import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlertIcon, Loader2Icon, MailIcon } from "lucide-react"
import { useForm } from "react-hook-form"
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
import { normalizeEmail } from "@/features/auth/schema"

import { getMemberErrorMessage } from "../errors"
import {
  useInviteMember,
  useResendInvitation,
  useRevokeInvitation,
} from "../hooks/use-member-mutations"
import {
  MEMBER_EMAIL_MAX_LENGTH,
  inviteMemberFormSchema,
} from "../schema"
import type {
  InstituteMemberDetail,
  InstituteMemberInvitation,
  InviteMemberFormValues,
} from "../types"
import {
  formatMemberFullName,
  formatMemberTimestamp,
} from "./member-status-badge"

type MemberInviteDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  member: InstituteMemberDetail | null
}

function MemberInviteDialogBody({
  member,
  onOpenChange,
}: {
  member: InstituteMemberDetail
  onOpenChange: (open: boolean) => void
}) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const inviteMutation = useInviteMember()

  const form = useForm<InviteMemberFormValues>({
    resolver: zodResolver(inviteMemberFormSchema),
    defaultValues: {
      email: member.email ?? "",
    },
  })

  const memberName = formatMemberFullName(member)

  async function onSubmit(values: InviteMemberFormValues) {
    setSubmitError(null)
    const trimmed = values.email.trim()
    if (!trimmed && !member.email) {
      form.setError("email", {
        type: "manual",
        message: "Enter an email address to send the invitation",
      })
      return
    }

    const input =
      trimmed && (!member.email || normalizeEmail(trimmed) !== member.email)
        ? { email: normalizeEmail(trimmed) }
        : {}

    try {
      const invitation = await inviteMutation.mutateAsync({
        memberId: member.id,
        input,
      })
      toast.success(`Invitation created for ${invitation.email}`)
      onOpenChange(false)
    } catch (error) {
      const message = getMemberErrorMessage(
        error,
        "Couldn't send invitation.",
      )
      setSubmitError(message)
      toast.error(message)
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Invite {memberName} to CRM</DialogTitle>
        <DialogDescription>
          Sends an email invitation link to link or create a CRM login account.
          Delivery depends on local SMTP configuration.
        </DialogDescription>
      </DialogHeader>

      <form
        id="member-invite-form"
        onSubmit={form.handleSubmit(onSubmit)}
        className="space-y-4"
        noValidate
      >
        {submitError ? (
          <Alert
            variant="destructive"
            className="border-destructive/30 bg-destructive/5"
          >
            <CircleAlertIcon />
            <AlertDescription>{submitError}</AlertDescription>
          </Alert>
        ) : null}

        <Field data-invalid={form.formState.errors.email ? true : undefined}>
          <FieldLabel htmlFor="invite-email">Invitation email</FieldLabel>
          <Input
            id="invite-email"
            type="email"
            maxLength={MEMBER_EMAIL_MAX_LENGTH}
            placeholder="anita@example.com"
            disabled={inviteMutation.isPending}
            {...form.register("email")}
          />
          <FieldDescription>
            {member.email
              ? `Leave as ${member.email} or enter a different email for this invitation.`
              : "This member does not have an email on file yet. Enter an email address to invite them."}
          </FieldDescription>
          <FieldError errors={[form.formState.errors.email]} />
        </Field>
      </form>

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          disabled={inviteMutation.isPending}
          onClick={() => onOpenChange(false)}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          form="member-invite-form"
          disabled={inviteMutation.isPending}
        >
          {inviteMutation.isPending ? (
            <>
              <Loader2Icon className="animate-spin" />
              Sending…
            </>
          ) : (
            <>
              <MailIcon />
              Send invitation
            </>
          )}
        </Button>
      </DialogFooter>
    </>
  )
}

export function MemberInviteDialog({
  open,
  onOpenChange,
  member,
}: MemberInviteDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {member ? (
          <MemberInviteDialogBody
            key={member.id}
            member={member}
            onOpenChange={onOpenChange}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

type InvitationActionDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  invitation: InstituteMemberInvitation | null
  action: "resend" | "revoke" | null
}

function InvitationActionDialogBody({
  invitation,
  action,
  onOpenChange,
}: {
  invitation: InstituteMemberInvitation
  action: "resend" | "revoke"
  onOpenChange: (open: boolean) => void
}) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const resendMutation = useResendInvitation()
  const revokeMutation = useRevokeInvitation()

  const isPending = resendMutation.isPending || revokeMutation.isPending
  const isResend = action === "resend"

  async function handleConfirm() {
    setSubmitError(null)
    try {
      if (isResend) {
        const updated = await resendMutation.mutateAsync(invitation.id)
        toast.success(
          `Resent invitation to ${updated.email} (expires ${formatMemberTimestamp(updated.expires_at)})`,
        )
      } else {
        const updated = await revokeMutation.mutateAsync(invitation.id)
        toast.success(`Revoked invitation for ${updated.email}`)
      }
      onOpenChange(false)
    } catch (error) {
      const message = getMemberErrorMessage(error)
      setSubmitError(message)
      toast.error(message)
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {isResend ? "Resend invitation" : "Revoke invitation"}
        </DialogTitle>
        <DialogDescription>
          {isResend
            ? `Resending generates a new invitation token and expiry for ${invitation.email}. Any previous link will stop working.`
            : `Revoking cancels the pending invitation for ${invitation.email}. The recipient will no longer be able to accept this link.`}
        </DialogDescription>
      </DialogHeader>

      {submitError ? (
        <Alert
          variant="destructive"
          className="border-destructive/30 bg-destructive/5"
        >
          <CircleAlertIcon />
          <AlertDescription>{submitError}</AlertDescription>
        </Alert>
      ) : null}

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
          variant={isResend ? "default" : "destructive"}
          disabled={isPending}
          onClick={() => void handleConfirm()}
        >
          {isPending ? (
            <>
              <Loader2Icon className="animate-spin" />
              {isResend ? "Resending…" : "Revoking…"}
            </>
          ) : isResend ? (
            "Resend invitation"
          ) : (
            "Revoke invitation"
          )}
        </Button>
      </DialogFooter>
    </>
  )
}

export function InvitationActionDialog({
  open,
  onOpenChange,
  invitation,
  action,
}: InvitationActionDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {invitation && action ? (
          <InvitationActionDialogBody
            key={`${invitation.id}:${action}`}
            invitation={invitation}
            action={action}
            onOpenChange={onOpenChange}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
