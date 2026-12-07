"use client"

import { useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  CircleCheckIcon,
  CircleAlertIcon,
  ClockAlertIcon,
  Loader2Icon,
  LinkIcon,
  MailCheckIcon,
  RotateCwIcon,
  UserCheckIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

import {
  ACTIVATED_QUERY_FLAG,
  ACTIVATION_REDIRECT_SECONDS,
  AUTH_ROUTES,
} from "../constants"
import { useActivationInfo } from "../hooks/use-activation-info"
import { useResendActivation } from "../hooks/use-resend-activation"
import { ActivateAccountForm } from "./activate-account-form"
import { AuthHeading } from "./auth-heading"
import { brandButtonClass, outlinePillButtonClass } from "./auth-styles"

const loginAfterActivationHref = `${AUTH_ROUTES.login}?${ACTIVATED_QUERY_FLAG}=1`

type ActivateAccountViewProps = {
  token: string | null
}

/** Activation & set-password page: picks the state from the link's status. */
export function ActivateAccountView({ token }: ActivateAccountViewProps) {
  const [activated, setActivated] = useState(false)
  const activationInfo = useActivationInfo(token)

  if (activated) {
    return <ActivationSuccess />
  }

  if (token === null) {
    return <InvalidLink />
  }

  if (activationInfo.isPending) {
    return <ActivateAccountSkeleton />
  }

  if (activationInfo.isError) {
    return (
      <StatusCard
        tone="danger"
        icon={<CircleAlertIcon />}
        title="Couldn't check your activation link"
        description={activationInfo.error.message}
      >
        <Button
          className={brandButtonClass}
          disabled={activationInfo.isFetching}
          onClick={() => void activationInfo.refetch()}
        >
          {activationInfo.isFetching ? (
            <Loader2Icon data-icon="inline-start" className="animate-spin" />
          ) : (
            <RotateCwIcon data-icon="inline-start" />
          )}
          Try again
        </Button>
      </StatusCard>
    )
  }

  switch (activationInfo.data.status) {
    case "valid":
      return (
        <div className="space-y-8">
          <AuthHeading
            title="Activate your account"
            description="Create a password to finish setting up your StudentConnect account."
          />
          <ActivateAccountForm
            token={token}
            email={activationInfo.data.email}
            onActivated={() => setActivated(true)}
          />
        </div>
      )
    case "expired":
      return <ExpiredLink token={token} />
    case "activated":
      return (
        <StatusCard
          tone="neutral"
          icon={<UserCheckIcon />}
          title="Account already activated"
          description="This account is already active. Sign in with your email or mobile number and password."
        >
          <GoToLoginButton />
        </StatusCard>
      )
    case "invalid":
      return <InvalidLink />
  }
}

function ExpiredLink({ token }: { token: string }) {
  const resendMutation = useResendActivation()

  function resend() {
    resendMutation.mutate(token, {
      onSuccess: () => toast.success("A new activation link is on its way."),
      onError: (error) => toast.error(error.message),
    })
  }

  if (resendMutation.isSuccess) {
    return (
      <StatusCard
        tone="success"
        icon={<MailCheckIcon />}
        title="Check your email"
        description={
          resendMutation.data.email
            ? `We've sent a new activation link to ${resendMutation.data.email}. It may take a minute to arrive.`
            : "We've sent a new activation link to your email. It may take a minute to arrive."
        }
      >
        <GoToLoginButton variant="outline" />
      </StatusCard>
    )
  }

  return (
    <StatusCard
      tone="warning"
      icon={<ClockAlertIcon />}
      title="This activation link has expired"
      description="Activation links are valid for a limited time. Request a new one and we'll email it to you."
    >
      <Button
        className={brandButtonClass}
        disabled={resendMutation.isPending}
        onClick={resend}
      >
        {resendMutation.isPending ? (
          <Loader2Icon data-icon="inline-start" className="animate-spin" />
        ) : (
          <RotateCwIcon data-icon="inline-start" />
        )}
        {resendMutation.isPending ? "Sending…" : "Resend activation link"}
      </Button>
    </StatusCard>
  )
}

function InvalidLink() {
  return (
    <StatusCard
      tone="danger"
      icon={<LinkIcon />}
      title="This activation link isn't valid"
      description="The link may be incomplete or already replaced by a newer one. Open the latest activation email, or contact StudentConnect support."
    >
      <GoToLoginButton variant="outline" />
    </StatusCard>
  )
}

function ActivationSuccess() {
  const router = useRouter()
  const [secondsLeft, setSecondsLeft] = useState(ACTIVATION_REDIRECT_SECONDS)

  useEffect(() => {
    if (secondsLeft <= 0) {
      router.replace(loginAfterActivationHref)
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
      description="Your password is set. Sign in to finish setting up your institute."
    >
      <Button
        className={brandButtonClass}
        nativeButton={false}
        render={<Link href={loginAfterActivationHref} replace />}
      >
        Continue to sign in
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
      aria-label="Checking your activation link"
    >
      <div className="space-y-3 text-center">
        <Skeleton className="mx-auto h-9 w-64 rounded-full" />
        <Skeleton className="mx-auto h-4 w-56 rounded-full" />
      </div>
      <div className="flex flex-col gap-5">
        {[0, 1, 2].map((item) => (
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
