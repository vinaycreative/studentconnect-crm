"use client"

import { useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  CircleAlertIcon,
  CircleCheckIcon,
  ClockAlertIcon,
  CircleUserRoundIcon,
  LinkIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { HttpError } from "@/lib/http"

import { ACTIVATION_REDIRECT_SECONDS, AUTH_ROUTES } from "../constants"
import { getActivationStatusErrorMessage } from "../errors"
import { useActivationStatus } from "../hooks/use-activation-status"
import { useAuth } from "../hooks/use-auth"
import { isInvitationToken } from "../schema"
import type { ActivateInstituteResult } from "../types"
import { ActivateAccountForm } from "./activate-account-form"
import { AuthHeading } from "./auth-heading"
import { brandButtonClass, outlineButtonClass } from "./auth-styles"
import { InvitationAcceptanceView } from "./invitation-acceptance-view"
import { ResendActivationForm } from "./resend-activation-form"

type ActivateAccountViewProps = {
  token: string | null
}

type ViewState = "loading" | "form" | "expired" | "already_activated" | "invalid" | "error" | "activated"

/** Activation & set-password page: routes sc_inv_ invitation tokens to invitation acceptance. */
export function ActivateAccountView({ token }: ActivateAccountViewProps) {
  if (isInvitationToken(token)) {
    return <InvitationAcceptanceView token={token!} />
  }

  return <OwnerActivationView token={token} />
}

function OwnerActivationView({ token }: ActivateAccountViewProps) {
  const [overrideState, setOverrideState] = useState<ViewState | null>(null)
  const activationStatus = useActivationStatus(token)
  const { isAuthenticated } = useAuth()
  const [activationResult, setActivationResult] =
    useState<ActivateInstituteResult | null>(null)

  const isValidationError =
    activationStatus.error instanceof HttpError &&
    activationStatus.error.code === "VALIDATION_ERROR"

  const viewState: ViewState =
    overrideState ??
    (token === null
      ? "invalid"
      : activationStatus.isPending
        ? "loading"
        : activationStatus.isError
          ? isValidationError
            ? "invalid"
            : "error"
          : activationStatus.data?.status === "pending_activation"
            ? "form"
            : activationStatus.data?.status ?? "invalid")

  function handleActivated(result: ActivateInstituteResult) {
    if (typeof window !== "undefined" && window.location.search) {
      window.history.replaceState(null, "", window.location.pathname)
    }
    setActivationResult(result)
    setOverrideState("activated")
  }

  if (viewState === "activated" && activationResult) {
    return <ActivationSuccess trial={activationResult.trial} />
  }

  if (viewState === "loading") {
    return <ActivateAccountSkeleton />
  }

  if (viewState === "error") {
    return (
      <VerificationError
        isAuthenticated={isAuthenticated}
        message={getActivationStatusErrorMessage(activationStatus.error)}
        onRetry={() => void activationStatus.refetch()}
      />
    )
  }

  if (viewState === "expired") {
    return <ExpiredLink isAuthenticated={isAuthenticated} />
  }

  if (viewState === "already_activated") {
    return <AlreadyActivatedLink isAuthenticated={isAuthenticated} />
  }

  if (viewState === "invalid" || token === null) {
    return <InvalidLink isAuthenticated={isAuthenticated} />
  }

  return (
    <div className="space-y-8">
      <AuthHeading
        title="Activate your account"
        description="Create a password to finish activating your StudentConnect account."
      />
      <ActivateAccountForm
        token={token}
        onActivated={handleActivated}
        onLinkStatusChange={(nextState) => setOverrideState(nextState)}
      />
    </div>
  )
}

function VerificationError({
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
      title="Couldn't verify this activation link"
      description={message}
    >
      <Button type="button" className={brandButtonClass} onClick={onRetry}>
        Try again
      </Button>
      <PrimaryExitButton isAuthenticated={isAuthenticated} variant="outline" />
    </StatusCard>
  )
}

function ExpiredLink({ isAuthenticated }: { isAuthenticated: boolean }) {
  return (
    <StatusCard
      tone="warning"
      icon={<ClockAlertIcon />}
      title="This activation link has expired"
      description="Activation links are valid for a limited time. Enter your email address to request a new one."
    >
      <ResendActivationForm />
      <PrimaryExitButton isAuthenticated={isAuthenticated} variant="outline" />
    </StatusCard>
  )
}

function InvalidLink({ isAuthenticated }: { isAuthenticated: boolean }) {
  const [showResend, setShowResend] = useState(false)

  return (
    <StatusCard
      tone="danger"
      icon={<LinkIcon />}
      title="This activation link isn't valid"
      description="The link may be incomplete, already used, or replaced by a newer one. Sign in if your account is already active, or request a new activation link."
    >
      <PrimaryExitButton isAuthenticated={isAuthenticated} />
      {showResend ? (
        <div className="pt-2">
          <ResendActivationForm buttonVariant="outline" />
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          className={outlineButtonClass}
          onClick={() => setShowResend(true)}
        >
          Request a new activation link
        </Button>
      )}
    </StatusCard>
  )
}

function AlreadyActivatedLink({ isAuthenticated }: { isAuthenticated: boolean }) {
  return (
    <StatusCard
      tone="success"
      icon={<CircleUserRoundIcon />}
      title="Your account is already activated"
      description="This activation link has already been used. Sign in to continue to your workspace."
    >
      <PrimaryExitButton isAuthenticated={isAuthenticated} />
    </StatusCard>
  )
}

function ActivationSuccess({
  trial,
}: {
  trial: ActivateInstituteResult["trial"]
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

  return (
    <StatusCard
      tone="success"
      icon={<CircleCheckIcon />}
      title="Account activated"
      description="Your password is set and you're signed in. Your workspace is ready."
    >
      {trial ? (
        <div className="rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 text-sm">
          <p className="font-medium">Your 14-day trial is active</p>
          <p className="mt-1 text-muted-foreground">
            Trial access is available until {new Date(trial.trial_ends_at).toLocaleDateString()}.
          </p>
        </div>
      ) : null}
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

/** Loading placeholder shaped like the activation form. */
export function ActivateAccountSkeleton() {
  return (
    <div
      className="space-y-8"
      aria-busy="true"
      aria-label="Loading activation page"
    >
      <div className="space-y-3 text-center">
        <Skeleton className="mx-auto h-9 w-64 rounded-full" />
        <Skeleton className="mx-auto h-4 w-56 rounded-full" />
      </div>
      <div className="flex flex-col gap-5">
        {[0, 1].map((item) => (
          <div key={item} className="flex flex-col gap-2">
            <Skeleton className="h-4 w-28 rounded-md" />
            <Skeleton className="h-11 w-full rounded-lg" />
          </div>
        ))}
        <Skeleton className="mt-2 h-11 w-full rounded-lg" />
      </div>
    </div>
  )
}
