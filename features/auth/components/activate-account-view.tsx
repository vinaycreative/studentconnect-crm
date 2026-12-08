"use client"

import { useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  CircleCheckIcon,
  ClockAlertIcon,
  LinkIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

import { ACTIVATION_REDIRECT_SECONDS, AUTH_ROUTES } from "../constants"
import type { ActivateInstituteResult } from "../types"
import { ActivateAccountForm } from "./activate-account-form"
import { AuthHeading } from "./auth-heading"
import { brandButtonClass, outlinePillButtonClass } from "./auth-styles"
import { ResendActivationForm } from "./resend-activation-form"

type ActivateAccountViewProps = {
  token: string | null
}

type ViewState = "form" | "expired" | "invalid" | "activated"

/** Activation & set-password page: handles token state, password setup, and resend. */
export function ActivateAccountView({ token }: ActivateAccountViewProps) {
  const [viewState, setViewState] = useState<ViewState>(
    token === null ? "invalid" : "form"
  )
  const [activationResult, setActivationResult] =
    useState<ActivateInstituteResult | null>(null)

  function handleActivated(result: ActivateInstituteResult) {
    if (typeof window !== "undefined" && window.location.search) {
      window.history.replaceState(null, "", window.location.pathname)
    }
    setActivationResult(result)
    setViewState("activated")
  }

  if (viewState === "activated" && activationResult) {
    return <ActivationSuccess />
  }

  if (viewState === "expired") {
    return <ExpiredLink />
  }

  if (viewState === "invalid" || token === null) {
    return <InvalidLink />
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
        onLinkStatusChange={(nextState) => setViewState(nextState)}
      />
    </div>
  )
}

function ExpiredLink() {
  return (
    <StatusCard
      tone="warning"
      icon={<ClockAlertIcon />}
      title="This activation link has expired"
      description="Activation links are valid for a limited time. Enter your email address to request a new one."
    >
      <ResendActivationForm />
      <GoToLoginButton variant="outline" />
    </StatusCard>
  )
}

function InvalidLink() {
  const [showResend, setShowResend] = useState(false)

  return (
    <StatusCard
      tone="danger"
      icon={<LinkIcon />}
      title="This activation link isn't valid"
      description="The link may be incomplete, already used, or replaced by a newer one. Sign in if your account is already active, or request a new activation link."
    >
      <GoToLoginButton />
      {showResend ? (
        <div className="pt-2">
          <ResendActivationForm buttonVariant="outline" />
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          className={outlinePillButtonClass}
          onClick={() => setShowResend(true)}
        >
          Request a new activation link
        </Button>
      )}
    </StatusCard>
  )
}

function ActivationSuccess() {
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
      description="Your password is set and you're signed in. Taking you to your workspace."
    >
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

function GoToLoginButton({
  variant = "default",
}: {
  variant?: "default" | "outline"
}) {
  return (
    <Button
      variant={variant}
      className={variant === "outline" ? outlinePillButtonClass : brandButtonClass}
      nativeButton={false}
      render={<Link href={AUTH_ROUTES.login} />}
    >
      Go to sign in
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
            <Skeleton className="ml-4 h-4 w-28 rounded-full" />
            <Skeleton className="h-12 w-full rounded-full" />
          </div>
        ))}
        <Skeleton className="mt-2 h-12 w-full rounded-full" />
      </div>
    </div>
  )
}
