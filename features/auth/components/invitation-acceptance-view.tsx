"use client"

import { useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  BanIcon,
  Building2Icon,
  CircleAlertIcon,
  CircleCheckIcon,
  CircleUserRoundIcon,
  ClockAlertIcon,
  LinkIcon,
  Loader2Icon,
  LogInIcon,
  LogOutIcon,
  MailIcon,
  UserCheckIcon,
} from "lucide-react"
import { useForm, useWatch } from "react-hook-form"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { HttpError } from "@/lib/http"

import { ACTIVATION_REDIRECT_SECONDS, AUTH_ROUTES } from "../constants"
import {
  getInvitationAcceptErrorMessage,
  getInvitationInspectErrorMessage,
} from "../errors"
import { useAcceptInvitation } from "../hooks/use-accept-invitation"
import { useAuth } from "../hooks/use-auth"
import { useInspectInvitation } from "../hooks/use-inspect-invitation"
import { useLogout } from "../hooks/use-logout"
import { activateAccountSchema } from "../schema"
import type {
  AcceptInvitationResult,
  ActivateAccountValues,
  InvitationFlow,
  InvitationInspectionResult,
} from "../types"
import { ActivateAccountSkeleton } from "./activate-account-view"
import { AuthHeading } from "./auth-heading"
import {
  authAlertClass,
  authLabelClass,
  brandButtonClass,
  outlineButtonClass,
} from "./auth-styles"
import { PasswordInput } from "./password-input"
import { PasswordRulesChecklist } from "./password-rules-checklist"
import { SubmitButton } from "./submit-button"

type InvitationAcceptanceViewProps = {
  token: string
}

type TerminalState =
  | "expired"
  | "revoked"
  | "already_accepted"
  | "invalid"
  | "ineligible"
  | "already_linked"
  | "already_member"
  | "accepted"

function mapErrorCodeToTerminalState(
  code?: string,
): Exclude<TerminalState, "accepted"> | null {
  switch (code) {
    case "INVITATION_EXPIRED":
      return "expired"
    case "INVITATION_REVOKED":
      return "revoked"
    case "INVITATION_ALREADY_ACCEPTED":
      return "already_accepted"
    case "INVITATION_NO_LONGER_ELIGIBLE":
      return "ineligible"
    case "MEMBER_ALREADY_LINKED":
      return "already_linked"
    case "AUTH_ALREADY_MEMBER":
      return "already_member"
    case "INVALID_INVITATION_TOKEN":
    case "INVITATION_NOT_FOUND":
    case "VALIDATION_ERROR":
      return "invalid"
    default:
      return null
  }
}

function clearTokenFromUrl(): void {
  if (typeof window !== "undefined" && window.location.search) {
    window.history.replaceState(null, "", window.location.pathname)
  }
}

function formatInviteeName(
  invitation: InvitationInspectionResult["invitation"],
): string {
  return [invitation.member_first_name, invitation.member_last_name]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(" ")
}

function buildInvitationLoginHref(pathname: string, token: string): string {
  const safePath =
    pathname === AUTH_ROUTES.activateAccount
      ? AUTH_ROUTES.activateAccount
      : AUTH_ROUTES.activate
  const returnTarget = `${safePath}?token=${encodeURIComponent(token)}`
  return `${AUTH_ROUTES.login}?next=${encodeURIComponent(returnTarget)}`
}

export function InvitationAcceptanceView({
  token,
}: InvitationAcceptanceViewProps) {
  const pathname = usePathname()
  const router = useRouter()
  const auth = useAuth()
  const logoutMutation = useLogout()
  const inspectQuery = useInspectInvitation(token)
  const acceptMutation = useAcceptInvitation()

  const [terminalState, setTerminalState] = useState<TerminalState | null>(null)
  const [forcedFlow, setForcedFlow] = useState<InvitationFlow | null>(null)
  const [flowSwitchNotice, setFlowSwitchNotice] = useState<string | null>(null)
  const [acceptedResult, setAcceptedResult] =
    useState<AcceptInvitationResult | null>(null)

  const inspectedTerminalState = inspectQuery.isError
    ? mapErrorCodeToTerminalState(
        inspectQuery.error instanceof HttpError
          ? inspectQuery.error.code
          : undefined,
      )
    : null

  const effectiveTerminalState = terminalState ?? inspectedTerminalState

  if (effectiveTerminalState === "accepted" && acceptedResult) {
    return <InvitationAcceptedSuccess result={acceptedResult} />
  }

  if (inspectQuery.isPending) {
    return <ActivateAccountSkeleton />
  }

  if (effectiveTerminalState === "expired") {
    return <ExpiredInvitationCard isAuthenticated={auth.isAuthenticated} />
  }

  if (effectiveTerminalState === "revoked") {
    return <RevokedInvitationCard isAuthenticated={auth.isAuthenticated} />
  }

  if (effectiveTerminalState === "already_accepted") {
    return (
      <AlreadyAcceptedInvitationCard isAuthenticated={auth.isAuthenticated} />
    )
  }

  if (effectiveTerminalState === "already_member") {
    return (
      <AlreadyMemberInvitationCard isAuthenticated={auth.isAuthenticated} />
    )
  }

  if (effectiveTerminalState === "already_linked") {
    return (
      <AlreadyLinkedInvitationCard isAuthenticated={auth.isAuthenticated} />
    )
  }

  if (effectiveTerminalState === "ineligible") {
    return <IneligibleInvitationCard isAuthenticated={auth.isAuthenticated} />
  }

  if (effectiveTerminalState === "invalid") {
    return <InvalidInvitationCard isAuthenticated={auth.isAuthenticated} />
  }

  if (inspectQuery.isError || !inspectQuery.data) {
    return (
      <InspectErrorCard
        isAuthenticated={auth.isAuthenticated}
        message={getInvitationInspectErrorMessage(inspectQuery.error)}
        onRetry={() => void inspectQuery.refetch()}
      />
    )
  }

  const inspection = inspectQuery.data
  const { invitation } = inspection
  const effectiveFlow = forcedFlow ?? inspection.flow
  const inviteeName = formatInviteeName(invitation)

  function handleAcceptSuccess(result: AcceptInvitationResult) {
    clearTokenFromUrl()
    setAcceptedResult(result)
    setTerminalState("accepted")
  }

  function handleAcceptError(error: unknown) {
    if (error instanceof HttpError) {
      if (error.code === "ACCOUNT_EXISTS_LOGIN_REQUIRED") {
        setForcedFlow("link_existing_account")
        setFlowSwitchNotice(
          "An account with this email already exists. Sign in with that account to accept the invitation.",
        )
        return
      }
      const nextTerminal = mapErrorCodeToTerminalState(error.code)
      if (nextTerminal) {
        clearTokenFromUrl()
        setTerminalState(nextTerminal)
      }
    }
  }

  if (effectiveFlow === "create_account") {
    return (
      <div className="space-y-6">
        <AuthHeading
          title="Accept your invitation"
          description={`Set a password to join ${invitation.institute_name} on StudentConnect.`}
        />

        <InvitationSummaryBanner
          instituteName={invitation.institute_name}
          inviteeName={inviteeName}
          email={invitation.email}
          expiresAt={invitation.expires_at}
        />

        <NewAccountInvitationForm
          token={token}
          isPending={acceptMutation.isPending}
          error={acceptMutation.isError ? acceptMutation.error : null}
          onSubmitPassword={(password) => {
            acceptMutation.mutate(
              { flow: "create_account", token, password },
              {
                onSuccess: handleAcceptSuccess,
                onError: handleAcceptError,
              },
            )
          }}
        />
      </div>
    )
  }

  // Existing account linking flow (flow === "link_existing_account")
  if (auth.isInitializing || (auth.isAuthenticated && auth.isAccountLoading && !auth.account)) {
    return <ActivateAccountSkeleton />
  }

  const loginHref = buildInvitationLoginHref(pathname, token)
  const signedInEmail = auth.account?.email ?? null
  const isEmailMatched = Boolean(
    auth.isAuthenticated &&
      signedInEmail &&
      signedInEmail.toLowerCase() === invitation.email.toLowerCase(),
  )
  const isEmailVerified = Boolean(auth.account?.email_verified_at)

  async function handleSwitchAccount() {
    try {
      await logoutMutation.mutateAsync()
    } catch {
      // Even if logout fails on a stale token, route to login to re-authenticate.
    }
    router.push(loginHref)
  }

  return (
    <div className="space-y-6">
      <AuthHeading
        title={`Join ${invitation.institute_name}`}
        description="Sign in with your existing StudentConnect account to accept this invitation."
      />

      <InvitationSummaryBanner
        instituteName={invitation.institute_name}
        inviteeName={inviteeName}
        email={invitation.email}
        expiresAt={invitation.expires_at}
      />

      {flowSwitchNotice ? (
        <Alert className={authAlertClass}>
          <CircleAlertIcon />
          <AlertTitle>Existing account detected</AlertTitle>
          <AlertDescription>{flowSwitchNotice}</AlertDescription>
        </Alert>
      ) : null}

      {acceptMutation.isError ? (
        <Alert
          variant="destructive"
          className="rounded-lg border-destructive/30 bg-destructive/5 px-4 py-3"
        >
          <CircleAlertIcon />
          <AlertTitle>Couldn&apos;t accept invitation</AlertTitle>
          <AlertDescription>
            {getInvitationAcceptErrorMessage(acceptMutation.error)}
          </AlertDescription>
        </Alert>
      ) : null}

      {!auth.isAuthenticated || !auth.account ? (
        <div className="space-y-3">
          <Alert className={authAlertClass}>
            <MailIcon />
            <AlertTitle>Account sign-in required</AlertTitle>
            <AlertDescription>
              An account already exists for{" "}
              <span className="font-medium text-foreground">
                {invitation.email}
              </span>
              . Sign in to link your membership and access{" "}
              {invitation.institute_name}.
            </AlertDescription>
          </Alert>

          <Button
            className={brandButtonClass}
            nativeButton={false}
            render={<Link href={loginHref} />}
          >
            <LogInIcon className="size-4" />
            Sign in to accept invitation
          </Button>
        </div>
      ) : !isEmailMatched ? (
        <div className="space-y-3">
          <Alert
            variant="destructive"
            className="rounded-lg border-destructive/30 bg-destructive/5 px-4 py-3"
          >
            <CircleAlertIcon />
            <AlertTitle>Signed in with a different account</AlertTitle>
            <AlertDescription>
              You are signed in as{" "}
              <span className="font-medium">
                {signedInEmail ?? auth.account.phone ?? "another account"}
              </span>
              , but this invitation was sent to{" "}
              <span className="font-medium">{invitation.email}</span>. Sign out
              to sign in with the invited email.
            </AlertDescription>
          </Alert>

          <Button
            type="button"
            className={brandButtonClass}
            disabled={logoutMutation.isPending}
            onClick={() => void handleSwitchAccount()}
          >
            {logoutMutation.isPending ? (
              <Loader2Icon className="size-4 animate-spin" />
            ) : (
              <LogOutIcon className="size-4" />
            )}
            Sign out &amp; sign in as {invitation.email}
          </Button>

          <Button
            variant="outline"
            className={outlineButtonClass}
            nativeButton={false}
            render={<Link href={AUTH_ROUTES.home} />}
          >
            Return to dashboard
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <Alert className="rounded-lg border-brand/30 bg-brand/5 px-4 py-3">
            <UserCheckIcon className="text-brand!" />
            <AlertTitle>Ready to link membership</AlertTitle>
            <AlertDescription>
              Signed in as{" "}
              <span className="font-medium text-foreground">
                {signedInEmail}
              </span>
              . Accepting will add{" "}
              <span className="font-medium text-foreground">
                {invitation.institute_name}
              </span>{" "}
              to your workspace.
            </AlertDescription>
          </Alert>

          {!isEmailVerified ? (
            <Alert
              variant="destructive"
              className="rounded-lg border-destructive/30 bg-destructive/5 px-4 py-3"
            >
              <CircleAlertIcon />
              <AlertTitle>Email verification required</AlertTitle>
              <AlertDescription>
                Your account email must be verified before accepting this
                invitation.
              </AlertDescription>
            </Alert>
          ) : null}

          <Button
            type="button"
            className={brandButtonClass}
            disabled={acceptMutation.isPending || !isEmailVerified}
            onClick={() => {
              acceptMutation.mutate(
                { flow: "link_existing_account", token },
                {
                  onSuccess: handleAcceptSuccess,
                  onError: handleAcceptError,
                },
              )
            }}
          >
            {acceptMutation.isPending ? (
              <>
                <Loader2Icon className="size-4 animate-spin" />
                Joining institute…
              </>
            ) : (
              <>
                <CircleCheckIcon className="size-4" />
                Accept &amp; join {invitation.institute_name}
              </>
            )}
          </Button>
        </div>
      )}
    </div>
  )
}

function InvitationSummaryBanner({
  instituteName,
  inviteeName,
  email,
  expiresAt,
}: {
  instituteName: string
  inviteeName: string
  email: string
  expiresAt: string
}) {
  return (
    <div className="space-y-2 rounded-lg border bg-muted/40 px-4 py-3 text-sm">
      <div className="flex items-center gap-2 font-medium text-foreground">
        <Building2Icon className="size-4 text-muted-foreground" />
        <span>{instituteName}</span>
      </div>
      <div className="grid gap-1 text-xs text-muted-foreground">
        {inviteeName ? (
          <p>
            Invited member:{" "}
            <span className="font-medium text-foreground">{inviteeName}</span>
          </p>
        ) : null}
        <p>
          Email: <span className="font-medium text-foreground">{email}</span>
        </p>
        <p>
          Expires:{" "}
          <span className="tabular-nums">
            {new Date(expiresAt).toLocaleString()}
          </span>
        </p>
      </div>
    </div>
  )
}

function NewAccountInvitationForm({
  token,
  isPending,
  error,
  onSubmitPassword,
}: {
  token: string
  isPending: boolean
  error: unknown
  onSubmitPassword: (password: string) => void
}) {
  const form = useForm<ActivateAccountValues>({
    resolver: zodResolver(activateAccountSchema),
    defaultValues: { password: "", confirmPassword: "" },
  })
  const { errors, isSubmitted } = form.formState
  const password = useWatch({ control: form.control, name: "password" })

  function handleSubmit(values: ActivateAccountValues) {
    if (!token) return
    onSubmitPassword(values.password)
  }

  return (
    <form noValidate onSubmit={form.handleSubmit(handleSubmit)}>
      <FieldGroup className="gap-5">
        {error ? (
          <Alert
            variant="destructive"
            className="rounded-lg border-destructive/30 bg-destructive/5 px-4 py-3"
          >
            <CircleAlertIcon />
            <AlertTitle>Couldn&apos;t complete invitation</AlertTitle>
            <AlertDescription>
              {getInvitationAcceptErrorMessage(error)}
            </AlertDescription>
          </Alert>
        ) : null}

        <Field data-invalid={errors.password ? true : undefined}>
          <FieldLabel htmlFor="invite-password" className={authLabelClass}>
            Create password
          </FieldLabel>
          <PasswordInput
            id="invite-password"
            placeholder="Create a password"
            autoComplete="new-password"
            aria-invalid={errors.password ? true : undefined}
            aria-describedby="password-rules"
            disabled={isPending}
            {...form.register("password")}
          />
          <PasswordRulesChecklist
            password={password}
            isSubmitted={isSubmitted}
          />
          <FieldError errors={[errors.password]} />
        </Field>

        <Field data-invalid={errors.confirmPassword ? true : undefined}>
          <FieldLabel
            htmlFor="invite-confirm-password"
            className={authLabelClass}
          >
            Confirm password
          </FieldLabel>
          <PasswordInput
            id="invite-confirm-password"
            placeholder="Re-enter your password"
            autoComplete="new-password"
            aria-invalid={errors.confirmPassword ? true : undefined}
            disabled={isPending}
            {...form.register("confirmPassword")}
          />
          <FieldError errors={[errors.confirmPassword]} />
        </Field>

        <SubmitButton
          pending={isPending}
          pendingLabel="Creating account…"
          className="mt-2"
        >
          Create account &amp; join institute
        </SubmitButton>
      </FieldGroup>
    </form>
  )
}

function InvitationAcceptedSuccess({
  result,
}: {
  result: AcceptInvitationResult
}) {
  const router = useRouter()
  const [secondsLeft, setSecondsLeft] = useState(ACTIVATION_REDIRECT_SECONDS)

  useEffect(() => {
    if (secondsLeft <= 0) {
      router.replace(AUTH_ROUTES.home)
      return
    }
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [secondsLeft, router])

  const memberName = [result.member.first_name, result.member.last_name]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(" ")

  return (
    <StatusCard
      tone="success"
      icon={<CircleCheckIcon />}
      title={`Welcome to ${result.institute.name}`}
      description={
        result.flow === "create_account"
          ? "Your account is active and linked to your institute membership."
          : "Your existing account has been linked to this institute."
      }
    >
      <div className="space-y-1 rounded-lg border bg-muted/40 px-4 py-3 text-sm">
        <p className="font-medium text-foreground">
          {memberName || result.account.email}
        </p>
        <p className="text-xs text-muted-foreground">
          Roles:{" "}
          {result.member.roles.length > 0
            ? result.member.roles.map((role) => role.name).join(", ")
            : "Assigned by administrator"}
        </p>
        <p className="text-xs text-muted-foreground">
          Branch access:{" "}
          {result.member.branch_access_type === "all"
            ? "All branches"
            : `${result.member.assigned_branch_ids.length} assigned`}
        </p>
      </div>
      <Button
        className={brandButtonClass}
        nativeButton={false}
        render={<Link href={AUTH_ROUTES.home} replace />}
      >
        Continue to dashboard
      </Button>
      <p className="text-center text-xs text-muted-foreground" aria-live="polite">
        Redirecting in {Math.max(secondsLeft, 0)}s…
      </p>
    </StatusCard>
  )
}

function InspectErrorCard({
  isAuthenticated,
  message,
  onRetry,
}: {
  isAuthenticated: boolean
  message: string
  onRetry: () => void
}) {
  return (
    <StatusCard
      tone="warning"
      icon={<CircleAlertIcon />}
      title="Couldn't verify this invitation"
      description={message}
    >
      <Button type="button" className={brandButtonClass} onClick={onRetry}>
        Try again
      </Button>
      <PrimaryExitButton isAuthenticated={isAuthenticated} variant="outline" />
    </StatusCard>
  )
}

function ExpiredInvitationCard({
  isAuthenticated,
}: {
  isAuthenticated: boolean
}) {
  return (
    <StatusCard
      tone="warning"
      icon={<ClockAlertIcon />}
      title="This invitation has expired"
      description="Invitation links are valid for a limited time. Ask an institute administrator to resend your invitation."
    >
      <PrimaryExitButton isAuthenticated={isAuthenticated} />
    </StatusCard>
  )
}

function RevokedInvitationCard({
  isAuthenticated,
}: {
  isAuthenticated: boolean
}) {
  return (
    <StatusCard
      tone="danger"
      icon={<BanIcon />}
      title="This invitation was revoked"
      description="An institute administrator cancelled this invitation. Contact your institute if you still need access."
    >
      <PrimaryExitButton isAuthenticated={isAuthenticated} />
    </StatusCard>
  )
}

function AlreadyAcceptedInvitationCard({
  isAuthenticated,
}: {
  isAuthenticated: boolean
}) {
  return (
    <StatusCard
      tone="success"
      icon={<CircleUserRoundIcon />}
      title="Invitation already accepted"
      description="This invitation has already been used. Sign in with your account to access the institute."
    >
      <PrimaryExitButton isAuthenticated={isAuthenticated} />
    </StatusCard>
  )
}

function AlreadyMemberInvitationCard({
  isAuthenticated,
}: {
  isAuthenticated: boolean
}) {
  return (
    <StatusCard
      tone="success"
      icon={<CircleUserRoundIcon />}
      title="Already a member"
      description="Your account is already a member of this institute. Continue to your workspace to switch institutes."
    >
      <PrimaryExitButton isAuthenticated={isAuthenticated} />
    </StatusCard>
  )
}

function AlreadyLinkedInvitationCard({
  isAuthenticated,
}: {
  isAuthenticated: boolean
}) {
  return (
    <StatusCard
      tone="warning"
      icon={<CircleUserRoundIcon />}
      title="Member already linked"
      description="This member profile is already linked to a CRM account. Sign in to continue or contact an administrator."
    >
      <PrimaryExitButton isAuthenticated={isAuthenticated} />
    </StatusCard>
  )
}

function IneligibleInvitationCard({
  isAuthenticated,
}: {
  isAuthenticated: boolean
}) {
  return (
    <StatusCard
      tone="warning"
      icon={<CircleAlertIcon />}
      title="Invitation no longer eligible"
      description="This member profile is currently inactive or archived and cannot accept this invitation."
    >
      <PrimaryExitButton isAuthenticated={isAuthenticated} />
    </StatusCard>
  )
}

function InvalidInvitationCard({
  isAuthenticated,
}: {
  isAuthenticated: boolean
}) {
  return (
    <StatusCard
      tone="danger"
      icon={<LinkIcon />}
      title="This invitation link isn't valid"
      description="The link may be incomplete, mistyped, or replaced by a newer invitation. Ask your institute administrator for a fresh link."
    >
      <PrimaryExitButton isAuthenticated={isAuthenticated} />
    </StatusCard>
  )
}

function PrimaryExitButton({
  isAuthenticated,
  variant = "default",
}: {
  isAuthenticated: boolean
  variant?: "default" | "outline"
}) {
  return (
    <Button
      variant={variant}
      className={variant === "outline" ? outlineButtonClass : brandButtonClass}
      nativeButton={false}
      render={
        <Link href={isAuthenticated ? AUTH_ROUTES.home : AUTH_ROUTES.login} />
      }
    >
      {isAuthenticated ? "Continue to dashboard" : "Go to sign in"}
    </Button>
  )
}

const toneStyles = {
  success: "bg-brand/10 text-brand ring-brand/25",
  warning:
    "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:ring-amber-900",
  danger: "bg-destructive/10 text-destructive ring-destructive/25",
  neutral: "bg-muted text-foreground ring-border",
} as const

function StatusCard({
  tone,
  icon,
  title,
  description,
  children,
}: {
  tone: keyof typeof toneStyles
  icon: ReactNode
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <div className="space-y-8">
      <AuthHeading
        title={title}
        description={description}
        icon={icon}
        iconClassName={toneStyles[tone]}
      />
      <div className="flex flex-col gap-3">{children}</div>
    </div>
  )
}
