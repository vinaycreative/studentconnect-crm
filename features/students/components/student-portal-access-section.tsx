"use client"

import { useState } from "react"
import {
  CheckIcon,
  CircleAlertIcon,
  CopyIcon,
  KeyRoundIcon,
  MailCheckIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  ShieldOffIcon,
  UserCheckIcon,
} from "lucide-react"
import { toast } from "sonner"

import { SectionCard } from "@/components/shared/section-card"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"

import {
  useActivateStudentPortal,
  useIssueStudentPasswordRecovery,
  useRegenerateStudentActivation,
  useStudentPortalAccess,
  useUpdateStudentPortalRestriction,
} from "../hooks/use-student-portal-access"
import {
  getPortalAccessErrorMessage,
  type StudentPortalAccess,
  type StudentPortalAccountStatus,
} from "../portal-access"
import type { Student } from "../types"

type ConfirmAction =
  | "activate"
  | "regenerate"
  | "restrict"
  | "restore"
  | "recovery"
  | null

type CredentialResult =
  | {
      kind: "activation"
      loginCode: string
      activationSent: boolean
      activationToken?: string
      email: string | null
    }
  | {
      kind: "regeneration"
      loginCode: string | null
      sent: boolean
      expiresAt: string
      activationToken?: string
      email: string | null
    }
  | {
      kind: "recovery"
      loginCode: string | null
      credential: string
      expiresAt: string
      singleUse: boolean
    }

const formatDateTime = (value: string | null | undefined) => {
  if (!value) return "—"
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value
  return parsed.toLocaleString()
}

const fullName = (student: Pick<Student, "first_name" | "last_name">) =>
  `${student.first_name} ${student.last_name ?? ""}`.trim()

function accountStatusMeta(status: StudentPortalAccountStatus | null): {
  label: string
  variant: "default" | "secondary" | "destructive" | "outline"
  activationLabel: string
} {
  switch (status) {
    case "active":
      return {
        label: "Active",
        variant: "default",
        activationLabel: "Activated",
      }
    case "pending":
      return {
        label: "Pending",
        variant: "secondary",
        activationLabel: "Pending activation",
      }
    case "disabled":
      return {
        label: "Disabled",
        variant: "destructive",
        activationLabel: "Disabled",
      }
    default:
      return {
        label: "Not enabled",
        variant: "outline",
        activationLabel: "Not enabled",
      }
  }
}

function membershipStatusMeta(status: Student["status"]): {
  label: string
  variant: "default" | "secondary" | "destructive" | "outline"
} {
  switch (status) {
    case "active":
      return { label: "Allowed (Active)", variant: "outline" }
    case "inactive":
      return { label: "Restricted (Inactive)", variant: "destructive" }
    case "archived":
      return { label: "Archived", variant: "secondary" }
  }
}

function CopyButton({
  value,
  label,
  size = "xs",
}: {
  value: string
  label: string
  size?: "xs" | "sm" | "icon-xs" | "icon-sm"
}) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      toast.success(`${label} copied.`)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      toast.error(`Unable to copy ${label.toLowerCase()}. Copy it manually.`)
    }
  }

  const isIcon = size === "icon-xs" || size === "icon-sm"

  return (
    <Button
      type="button"
      size={size}
      variant="outline"
      aria-label={`Copy ${label}`}
      onClick={() => void handleCopy()}
    >
      {copied ? <CheckIcon /> : <CopyIcon />}
      {isIcon ? null : copied ? "Copied" : "Copy"}
    </Button>
  )
}

function CredentialField({
  id,
  label,
  value,
}: {
  id: string
  label: string
  value: string
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-2">
        <Input
          id={id}
          readOnly
          value={value}
          className="font-mono text-xs"
          onFocus={(event) => event.currentTarget.select()}
        />
        <CopyButton value={value} label={label} size="sm" />
      </div>
    </div>
  )
}

export function StudentPortalAccessSection({
  student,
  canManagePortal,
  hasPortalPermission,
  portalFeatureEnabled,
}: {
  student: Student
  canManagePortal: boolean
  hasPortalPermission: boolean
  portalFeatureEnabled: boolean | null
}) {
  const accessQuery = useStudentPortalAccess(student.id, canManagePortal)
  const activateMutation = useActivateStudentPortal()
  const regenerateMutation = useRegenerateStudentActivation()
  const restrictionMutation = useUpdateStudentPortalRestriction()
  const recoveryMutation = useIssueStudentPasswordRecovery()

  const [confirmAction, setConfirmAction] = useState<ConfirmAction>(null)
  const [dialogError, setDialogError] = useState<string | null>(null)
  const [credentialResult, setCredentialResult] =
    useState<CredentialResult | null>(null)

  const isMutating =
    activateMutation.isPending ||
    regenerateMutation.isPending ||
    restrictionMutation.isPending ||
    recoveryMutation.isPending

  const openConfirm = (action: Exclude<ConfirmAction, null>) => {
    setDialogError(null)
    setConfirmAction(action)
  }

  const closeConfirm = () => {
    if (isMutating) return
    setConfirmAction(null)
    setDialogError(null)
  }

  const closeCredential = () => {
    setCredentialResult(null)
  }

  const handleConfirm = async () => {
    if (!confirmAction) return
    setDialogError(null)

    try {
      if (confirmAction === "activate") {
        const result = await activateMutation.mutateAsync(student.id)
        setConfirmAction(null)
        setCredentialResult({
          kind: "activation",
          loginCode: result.login_code,
          activationSent: result.activation_sent,
          activationToken: result.activation_token,
          email: student.email,
        })
        toast.success("Student Portal access enabled.")
        return
      }

      if (confirmAction === "regenerate") {
        const result = await regenerateMutation.mutateAsync(student.id)
        setConfirmAction(null)
        setCredentialResult({
          kind: "regeneration",
          loginCode: accessQuery.data?.student_auth?.login_code ?? null,
          sent: result.sent,
          expiresAt: result.expires_at,
          activationToken: result.activation_token,
          email: accessQuery.data?.student_auth?.email ?? student.email,
        })
        toast.success("Activation credential regenerated.")
        return
      }

      if (confirmAction === "restrict" || confirmAction === "restore") {
        const restricted = confirmAction === "restrict"
        await restrictionMutation.mutateAsync({
          studentId: student.id,
          restricted,
        })
        setConfirmAction(null)
        toast.success(
          restricted
            ? "Student Portal access restricted for this institute."
            : "Student Portal access restored for this institute."
        )
        return
      }

      if (confirmAction === "recovery") {
        const result = await recoveryMutation.mutateAsync(student.id)
        setConfirmAction(null)
        setCredentialResult({
          kind: "recovery",
          loginCode: accessQuery.data?.student_auth?.login_code ?? null,
          credential: result.credential,
          expiresAt: result.expires_at,
          singleUse: result.single_use,
        })
        toast.success("One-time recovery credential issued.")
      }
    } catch (error) {
      const msg = getPortalAccessErrorMessage(error)
      setDialogError(msg)
      toast.error(msg)
    }
  }

  // Read-only fallback when caller lacks `student.profiles.manage` or active subscription
  if (!canManagePortal) {
    const membership = membershipStatusMeta(student.status)
    return (
      <SectionCard
        title="Student Portal Access"
        description="Account status and institute-specific portal access."
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border bg-muted/20 p-3">
            <p className="text-xs text-muted-foreground">Portal account</p>
            <div className="mt-1">
              <Badge variant={student.auth_id ? "secondary" : "outline"}>
                {student.auth_id ? "Linked" : "Not enabled"}
              </Badge>
            </div>
          </div>
          <div className="rounded-lg border bg-muted/20 p-3">
            <p className="text-xs text-muted-foreground">Institute access</p>
            <div className="mt-1">
              <Badge variant={membership.variant}>{membership.label}</Badge>
            </div>
          </div>
        </div>
        {hasPortalPermission ? (
          <Alert className="mt-3">
            <CircleAlertIcon />
            <AlertTitle>Subscription required</AlertTitle>
            <AlertDescription>
              An active institute subscription is required to view login
              credentials, activation status, and Student Portal management
              actions.
            </AlertDescription>
          </Alert>
        ) : (
          <p className="mt-3 text-xs text-muted-foreground">
            Viewing login credentials, activation status, and portal management
            actions requires the{" "}
            <code className="font-mono">student.profiles.manage</code> permission.
          </p>
        )}
      </SectionCard>
    )
  }

  return (
    <>
      <SectionCard
        title="Student Portal Access"
        description="Manage portal activation, institute membership access, and assisted recovery."
        action={
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label="Refresh portal access status"
            disabled={accessQuery.isFetching}
            onClick={() => void accessQuery.refetch()}
          >
            <RefreshCwIcon
              className={accessQuery.isFetching ? "animate-spin" : undefined}
            />
          </Button>
        }
      >
        {accessQuery.isPending ? (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Skeleton className="h-16 rounded-lg" />
              <Skeleton className="h-16 rounded-lg" />
              <Skeleton className="h-16 rounded-lg" />
              <Skeleton className="h-16 rounded-lg" />
            </div>
            <Skeleton className="h-9 w-48 rounded-lg" />
          </div>
        ) : accessQuery.isError || !accessQuery.data ? (
          <Alert variant="destructive">
            <CircleAlertIcon />
            <AlertTitle>Couldn&apos;t load portal access</AlertTitle>
            <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
              <span>{getPortalAccessErrorMessage(accessQuery.error)}</span>
              <Button
                size="xs"
                variant="outline"
                onClick={() => void accessQuery.refetch()}
              >
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <PortalAccessBody
            access={accessQuery.data}
            student={student}
            portalFeatureEnabled={portalFeatureEnabled}
            isMutating={isMutating}
            onAction={openConfirm}
          />
        )}
      </SectionCard>

      <ConfirmPortalActionDialog
        action={confirmAction}
        student={student}
        access={accessQuery.data ?? null}
        isPending={isMutating}
        error={dialogError}
        onCancel={closeConfirm}
        onConfirm={() => void handleConfirm()}
      />

      <CredentialDialog
        result={credentialResult}
        onClose={closeCredential}
      />
    </>
  )
}

function PortalAccessBody({
  access,
  student,
  portalFeatureEnabled,
  isMutating,
  onAction,
}: {
  access: StudentPortalAccess
  student: Student
  portalFeatureEnabled: boolean | null
  isMutating: boolean
  onAction: (action: Exclude<ConfirmAction, null>) => void
}) {
  const auth = access.student_auth
  const accountMeta = accountStatusMeta(auth?.status ?? null)
  const membershipMeta = membershipStatusMeta(access.status)
  const hasVerifiedEmail = Boolean(auth?.email && auth?.email_verified_at)
  const canActivate = !auth && access.status === "active"
  const canRegenerate = auth?.status === "pending"
  const canRecover = auth?.status === "active" && !hasVerifiedEmail

  return (
    <div className="space-y-4">
      {portalFeatureEnabled === false ? (
        <Alert>
          <CircleAlertIcon />
          <AlertTitle>Student Portal disabled on subscription</AlertTitle>
          <AlertDescription>
            This institute&apos;s current plan does not have{" "}
            <code className="font-mono text-xs">student_portal.enabled</code>.
            Account records can still be managed here, but students cannot access
            this institute&apos;s portal until the entitlement is active.
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border bg-muted/20 p-3">
          <p className="text-xs text-muted-foreground">Portal account status</p>
          <div className="mt-1.5">
            <Badge variant={accountMeta.variant}>{accountMeta.label}</Badge>
          </div>
        </div>

        <div className="rounded-lg border bg-muted/20 p-3">
          <p className="text-xs text-muted-foreground">Institute access status</p>
          <div className="mt-1.5">
            <Badge variant={membershipMeta.variant}>{membershipMeta.label}</Badge>
          </div>
        </div>

        <div className="rounded-lg border bg-muted/20 p-3">
          <p className="text-xs text-muted-foreground">Activation status</p>
          <p className="mt-1 text-sm font-medium">{accountMeta.activationLabel}</p>
        </div>

        <div className="rounded-lg border bg-muted/20 p-3">
          <p className="text-xs text-muted-foreground">Student login code</p>
          {auth?.login_code ? (
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="truncate font-mono text-xs font-medium">
                {auth.login_code}
              </span>
              <CopyButton
                value={auth.login_code}
                label="Login code"
                size="icon-xs"
              />
            </div>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">—</p>
          )}
        </div>
      </div>

      {auth ? (
        <dl className="grid gap-2 rounded-lg border p-3 text-xs sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">Login email</dt>
            <dd className="mt-0.5 truncate font-medium">
              {auth.email ?? "None (login code only)"}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Email verification</dt>
            <dd className="mt-0.5 font-medium">
              {auth.email
                ? auth.email_verified_at
                  ? `Verified (${formatDateTime(auth.email_verified_at)})`
                  : "Not verified"
                : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Last login</dt>
            <dd className="mt-0.5 font-medium">
              {auth.last_login_at ? formatDateTime(auth.last_login_at) : "Never"}
            </dd>
          </div>
        </dl>
      ) : (
        <p className="text-xs text-muted-foreground">
          {access.status === "active"
            ? student.email
              ? `No portal account yet. Enabling access will generate a login code and attempt to email a 24-hour activation link to ${student.email}.`
              : "No portal account yet. This profile has no email address, so a one-time activation token will be shown once for staff-assisted delivery."
            : "Only active student profiles can have Student Portal access enabled."}
        </p>
      )}

      {auth?.status === "pending" ? (
        <Alert>
          <MailCheckIcon />
          <AlertTitle>Activation pending</AlertTitle>
          <AlertDescription>
            Activation credentials expire 24 hours after issue. You can regenerate
            a new credential to replace an unused or expired one.
          </AlertDescription>
        </Alert>
      ) : null}

      {auth?.status === "active" && hasVerifiedEmail ? (
        <Alert>
          <MailCheckIcon />
          <AlertTitle>Email recovery required</AlertTitle>
          <AlertDescription>
            This student has a verified email address ({auth.email}). They must
            use self-service email password recovery instead of institute-assisted
            recovery.
          </AlertDescription>
        </Alert>
      ) : null}

      {auth?.status === "disabled" ? (
        <Alert variant="destructive">
          <ShieldAlertIcon />
          <AlertTitle>Global portal account disabled</AlertTitle>
          <AlertDescription>
            This student&apos;s global authentication identity is disabled.
            Activation regeneration and assisted password recovery are unavailable.
          </AlertDescription>
        </Alert>
      ) : null}

      {access.status === "inactive" ? (
        <Alert variant="destructive">
          <ShieldOffIcon />
          <AlertTitle>Access restricted for this institute</AlertTitle>
          <AlertDescription>
            This affects only the student&apos;s membership in this institute. It
            does not disable their global portal account or memberships in other
            institutes.
          </AlertDescription>
        </Alert>
      ) : null}

      {access.status === "archived" ? (
        <p className="text-xs text-muted-foreground">
          This profile is archived. Update the profile status via{" "}
          <span className="font-medium text-foreground">Edit profile</span> to
          change institute access.
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {!auth ? (
          <Button
            size="sm"
            disabled={!canActivate || isMutating}
            onClick={() => onAction("activate")}
          >
            <UserCheckIcon />
            Enable portal access
          </Button>
        ) : null}

        {auth?.status === "pending" ? (
          <Button
            size="sm"
            variant="outline"
            disabled={!canRegenerate || isMutating}
            onClick={() => onAction("regenerate")}
          >
            <RefreshCwIcon />
            Regenerate activation
          </Button>
        ) : null}

        {auth?.status === "active" ? (
          <Button
            size="sm"
            variant="outline"
            disabled={!canRecover || isMutating}
            onClick={() => onAction("recovery")}
          >
            <KeyRoundIcon />
            Issue recovery credential
          </Button>
        ) : null}

        {access.status === "active" ? (
          <Button
            size="sm"
            variant="outline"
            disabled={isMutating}
            onClick={() => onAction("restrict")}
          >
            <ShieldOffIcon />
            Restrict access
          </Button>
        ) : access.status === "inactive" ? (
          <Button
            size="sm"
            variant="outline"
            disabled={isMutating}
            onClick={() => onAction("restore")}
          >
            <ShieldCheckIcon />
            Restore access
          </Button>
        ) : null}
      </div>

      {access.status === "active" ? (
        <p className="text-xs text-muted-foreground">
          Restricting access only marks this institute&apos;s membership as
          inactive — it does not disable the student&apos;s global account or
          other institute memberships.
        </p>
      ) : null}
    </div>
  )
}

function ConfirmPortalActionDialog({
  action,
  student,
  access,
  isPending,
  error,
  onCancel,
  onConfirm,
}: {
  action: ConfirmAction
  student: Student
  access: StudentPortalAccess | null
  isPending: boolean
  error: string | null
  onCancel: () => void
  onConfirm: () => void
}) {
  const name = fullName(student)
  const email = access?.student_auth?.email ?? student.email

  let title = ""
  let description = ""
  let confirmLabel = "Confirm"
  let confirmVariant: "default" | "destructive" = "default"

  switch (action) {
    case "activate":
      title = "Enable Student Portal access"
      description = email
        ? `Create a pending Student Portal account for ${name} and generate a unique login code. An activation link (valid for 24 hours) will be emailed to ${email}; the token will not be shown in CRM.`
        : `Create a pending Student Portal account for ${name} and generate a unique login code. Because no email is on file, a one-time activation token (valid for 24 hours) will be displayed once for staff-assisted delivery.`
      confirmLabel = "Enable access"
      break
    case "regenerate":
      title = "Regenerate activation credential"
      description = email
        ? `Replace any previous unused or expired activation credential for ${name} with a new 24-hour credential. An activation link will be emailed to ${email}.`
        : `Replace any previous unused or expired activation credential for ${name} with a new 24-hour credential. The new one-time token will be displayed once for staff-assisted delivery.`
      confirmLabel = "Regenerate"
      break
    case "restrict":
      title = "Restrict institute portal access"
      description = `Set ${name}'s profile status in this institute to inactive and block portal access to this institute. This affects only this institute membership — it does NOT disable the student's global account or memberships in other institutes.`
      confirmLabel = "Restrict access"
      confirmVariant = "destructive"
      break
    case "restore":
      title = "Restore institute portal access"
      description = `Restore ${name}'s profile status in this institute to active so they can access this institute in the Student Portal again (subject to account status and institute subscription eligibility).`
      confirmLabel = "Restore access"
      break
    case "recovery":
      title = "Issue password recovery credential"
      description = `Generate a single-use password recovery credential (valid for 1 hour) for ${name} and immediately revoke all active Student Portal sessions. Existing passwords are never shown. Recovery is blocked if the identity has a verified email or belongs to more than one institute.`
      confirmLabel = "Issue credential"
      confirmVariant = "destructive"
      break
  }

  return (
    <Dialog open={Boolean(action)} onOpenChange={(open) => !open && onCancel()}>
      <DialogContent showCloseButton={!isPending}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        {error ? (
          <Alert variant="destructive">
            <CircleAlertIcon />
            <AlertTitle>Action could not be completed</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={isPending}>
            Cancel
          </Button>
          <Button
            variant={confirmVariant}
            onClick={onConfirm}
            disabled={isPending}
          >
            {isPending ? "Working…" : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function CredentialDialog({
  result,
  onClose,
}: {
  result: CredentialResult | null
  onClose: () => void
}) {
  if (!result) return null

  const title =
    result.kind === "activation"
      ? "Portal account created"
      : result.kind === "regeneration"
        ? "Activation credential regenerated"
        : "Password recovery credential issued"

  const sensitiveToken =
    result.kind === "recovery" ? result.credential : result.activationToken

  const handoffText =
    result.kind === "recovery"
      ? [
          result.loginCode ? `Login code: ${result.loginCode}` : null,
          `Recovery credential (single-use): ${result.credential}`,
          `Expires: ${formatDateTime(result.expiresAt)}`,
        ]
          .filter(Boolean)
          .join("\n")
      : sensitiveToken
        ? [
            result.loginCode ? `Login code: ${result.loginCode}` : null,
            `Activation credential: ${sensitiveToken}`,
            result.kind === "regeneration"
              ? `Expires: ${formatDateTime(result.expiresAt)}`
              : "Expires 24 hours after issue.",
          ]
            .filter(Boolean)
            .join("\n")
        : null

  return (
    <Dialog open={Boolean(result)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {sensitiveToken
              ? "This sensitive credential is displayed once and cannot be retrieved again. Copy and deliver it through an approved channel."
              : "The backend dispatched activation instructions via email and did not return the secret token to CRM."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {result.loginCode ? (
            <CredentialField
              id="portal-login-code"
              label="Student login code"
              value={result.loginCode}
            />
          ) : null}

          {result.kind === "activation" && !result.activationToken ? (
            <Alert>
              <MailCheckIcon />
              <AlertTitle>Activation email attempted</AlertTitle>
              <AlertDescription>
                {result.activationSent
                  ? `An activation link (valid for 24 hours) was sent to ${result.email ?? "the student's email address"}. Email delivery failures are logged server-side.`
                  : "No email address was available to deliver the activation link."}
              </AlertDescription>
            </Alert>
          ) : null}

          {result.kind === "regeneration" && !result.activationToken ? (
            <Alert>
              <MailCheckIcon />
              <AlertTitle>New activation email attempted</AlertTitle>
              <AlertDescription>
                {result.sent
                  ? `A replacement activation link was sent to ${result.email ?? "the student's email address"}. It expires ${formatDateTime(result.expiresAt)}.`
                  : "No email address was available to deliver the replacement activation link."}
              </AlertDescription>
            </Alert>
          ) : null}

          {result.kind !== "recovery" && result.activationToken ? (
            <>
              <CredentialField
                id="portal-activation-token"
                label="One-time activation credential"
                value={result.activationToken}
              />
              <Alert>
                <ShieldAlertIcon />
                <AlertTitle>24-hour expiration</AlertTitle>
                <AlertDescription>
                  {result.kind === "regeneration"
                    ? `Expires ${formatDateTime(result.expiresAt)}. Previous activation credentials are no longer valid.`
                    : "The student must set a password (10–128 characters) within 24 hours."}
                </AlertDescription>
              </Alert>
            </>
          ) : null}

          {result.kind === "recovery" ? (
            <>
              <CredentialField
                id="portal-recovery-credential"
                label="Single-use recovery credential"
                value={result.credential}
              />
              <Alert variant="destructive">
                <ShieldAlertIcon />
                <AlertTitle>Active sessions revoked</AlertTitle>
                <AlertDescription>
                  All active Student Portal sessions have been revoked. This
                  single-use credential expires {formatDateTime(result.expiresAt)}.
                  The student must choose a new password (10–128 characters).
                </AlertDescription>
              </Alert>
            </>
          ) : null}
        </div>

        <DialogFooter>
          {handoffText ? (
            <CopyButton
              value={handoffText}
              label={
                result.kind === "recovery"
                  ? "Recovery details"
                  : "Activation details"
              }
              size="sm"
            />
          ) : null}
          <Button onClick={onClose}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
