"use client"

import { useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeftIcon, CircleCheckIcon, ClockAlertIcon, LinkIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

import {
  ACTIVATION_REDIRECT_SECONDS,
  AUTH_ROUTES,
  PASSWORD_RESET_QUERY_FLAG,
} from "../constants"
import type { ResetPasswordResult } from "../types"
import { AuthHeading } from "./auth-heading"
import { brandButtonClass, outlineButtonClass } from "./auth-styles"
import { ResetPasswordForm } from "./reset-password-form"
import { usePasswordResetStatus } from "../hooks/use-password-reset-status"

const loginAfterResetHref = `${AUTH_ROUTES.login}?${PASSWORD_RESET_QUERY_FLAG}=1`

type ResetPasswordViewProps = {
  initialToken: string | null
}

type ViewState = "loading" | "form" | "expired" | "already_used" | "invalid" | "success"

export function ResetPasswordView({ initialToken }: ResetPasswordViewProps) {
  const [token, setToken] = useState<string | null>(initialToken)
  const [overrideState, setOverrideState] = useState<ViewState | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const statusQuery = usePasswordResetStatus(token)

  const viewState: ViewState =
    overrideState ??
    (initialToken === null
      ? "invalid"
      : statusQuery.isPending
        ? "loading"
        : statusQuery.data?.status === "pending_reset"
          ? "form"
          : statusQuery.data?.status === "expired"
            ? "expired"
            : statusQuery.data?.status === "already_used"
              ? "already_used"
              : "invalid")

  function handleResetSuccess(result: ResetPasswordResult) {
    if (typeof window !== "undefined" && window.location.search) {
      window.history.replaceState(null, "", window.location.pathname)
    }
    setToken(null)
    setSuccessMessage(result.message)
    setOverrideState("success")
  }

  function handleInvalidToken() {
    setToken(null)
    setOverrideState("invalid")
  }

  if (viewState === "success") {
    return (
      <ResetPasswordSuccess
        message={
          successMessage ?? "Password reset successfully. Please sign in again."
        }
      />
    )
  }

  if (viewState === "invalid" || token === null) {
    return <InvalidResetLink />
  }

  if (viewState === "expired") return <ExpiredResetLink />
  if (viewState === "already_used") return <AlreadyUsedResetLink />

  if (viewState === "loading") return <ResetPasswordSkeleton />

  return (
    <div className="space-y-8">
      <AuthHeading
        title="Set a new password"
        description="Choose a new password for your StudentConnect account."
      />
      <ResetPasswordForm
        token={token}
        onResetSuccess={handleResetSuccess}
        onInvalidToken={handleInvalidToken}
      />
      <p className="text-center">
        <Link
          href={AUTH_ROUTES.login}
          className="inline-flex items-center gap-1.5 rounded-sm text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <ArrowLeftIcon className="size-4" />
          Back to sign in
        </Link>
      </p>
    </div>
  )
}

function ExpiredResetLink() {
  return <InvalidResetLink title="Reset link expired" description="This password reset link has expired. Request a new link." icon={<ClockAlertIcon />} />
}

function AlreadyUsedResetLink() {
  return <InvalidResetLink title="Reset link already used" description="This password reset link has already been used. Request a new link if you need to reset your password again." />
}

function InvalidResetLink({ title = "Reset link invalid or expired", description = "This reset link is invalid or expired. Request a new link.", icon = <LinkIcon /> }: { title?: string; description?: string; icon?: ReactNode }) {
  return (
    <div className="space-y-8">
      <AuthHeading
        icon={icon}
        iconClassName="bg-destructive/10 text-destructive ring-destructive/25"
        title={title}
        description={description}
      />
      <div className="flex flex-col gap-3">
        <Button
          className={brandButtonClass}
          nativeButton={false}
          render={<Link href={AUTH_ROUTES.forgotPassword} />}
        >
          Request a new link
        </Button>
        <Button
          variant="outline"
          className={outlineButtonClass}
          nativeButton={false}
          render={<Link href={AUTH_ROUTES.login} />}
        >
          Back to sign in
        </Button>
      </div>
    </div>
  )
}

function ResetPasswordSuccess({ message }: { message: string }) {
  const router = useRouter()
  const [secondsLeft, setSecondsLeft] = useState(ACTIVATION_REDIRECT_SECONDS)

  useEffect(() => {
    if (secondsLeft <= 0) {
      router.replace(loginAfterResetHref)
      return
    }
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [secondsLeft, router])

  return (
    <div className="space-y-8">
      <AuthHeading
        icon={<CircleCheckIcon />}
        iconClassName="bg-brand/10 text-brand ring-brand/25"
        title="Password reset"
        description={message}
      />
      <div className="flex flex-col gap-3">
        <Button
          className={cn(brandButtonClass)}
          nativeButton={false}
          render={<Link href={loginAfterResetHref} replace />}
        >
          Continue to sign in
        </Button>
        <p className="text-center text-xs text-muted-foreground" aria-live="polite">
          Redirecting in {Math.max(secondsLeft, 0)}s…
        </p>
      </div>
    </div>
  )
}

export function ResetPasswordSkeleton() {
  return (
    <div
      className="space-y-8"
      aria-busy="true"
      aria-label="Loading reset password page"
    >
      <div className="space-y-3 text-center">
        <Skeleton className="mx-auto h-9 w-56 rounded-full" />
        <Skeleton className="mx-auto h-4 w-64 rounded-full" />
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
