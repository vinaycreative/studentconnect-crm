"use client"

import { useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  ArrowRightIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  Loader2Icon,
} from "lucide-react"
import { useForm } from "react-hook-form"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

import { AUTH_ROUTES } from "../constants"
import { getLoginErrorMessage } from "../errors"
import { useAuth } from "../hooks/use-auth"
import { useLogin } from "../hooks/use-login"
import { loginSchema } from "../schema"
import type { LoginValues } from "../types"
import { AuthHeading } from "./auth-heading"
import {
  autofillFixClass,
  brandButtonClass,
  pillFieldClass,
  pillLabelClass,
} from "./auth-styles"
import { PasswordInput } from "./password-input"

type LoginFormProps = {
  /** True when the user arrives here right after activating their account. */
  justActivated?: boolean
  /** Safe internal CRM route to return to after signing in. */
  nextPath?: string
}

const AUTH_PUBLIC_PATHS = new Set<string>([
  AUTH_ROUTES.login,
  AUTH_ROUTES.registerInstitute,
  AUTH_ROUTES.activate,
  AUTH_ROUTES.activateAccount,
])

function getSafeRedirectTarget(nextPath?: string): string {
  if (
    nextPath &&
    nextPath.startsWith("/") &&
    !nextPath.startsWith("//") &&
    !AUTH_PUBLIC_PATHS.has(nextPath.split("?")[0] ?? "")
  ) {
    return nextPath
  }
  return AUTH_ROUTES.home
}

export function LoginForm({ justActivated = false, nextPath }: LoginFormProps) {
  const router = useRouter()
  const { isAuthenticated, account } = useAuth()
  const loginMutation = useLogin()

  const redirectTarget = getSafeRedirectTarget(nextPath)

  useEffect(() => {
    if (isAuthenticated && account) {
      router.replace(redirectTarget)
    }
  }, [account, isAuthenticated, redirectTarget, router])

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: "", password: "" },
  })
  const { errors } = form.formState
  const isPending = loginMutation.isPending

  function onSubmit(values: LoginValues) {
    loginMutation.mutate(values, {
      onSuccess: () => {
        router.replace(redirectTarget)
      },
      onError: () => {
        form.resetField("password")
        form.setFocus("password")
      },
    })
  }

  if (isAuthenticated && account) {
    return (
      <div
        className="flex min-h-60 items-center justify-center"
        aria-busy="true"
        aria-label="Redirecting to dashboard"
      >
        <Loader2Icon className="size-5 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <AuthHeading
        title="Welcome back"
        description="Sign in to manage your institute's admissions, batches and fees."
      />

      <form noValidate onSubmit={form.handleSubmit(onSubmit)}>
        <FieldGroup className="gap-5">
          {justActivated && !loginMutation.isError ? (
            <Alert className="rounded-2xl border-brand/30 bg-brand/5 px-4 py-3">
              <CircleCheckIcon className="text-brand!" />
              <AlertTitle>Account activated</AlertTitle>
              <AlertDescription>
                Sign in with your new password to continue.
              </AlertDescription>
            </Alert>
          ) : null}

          {loginMutation.isError ? (
            <Alert
              variant="destructive"
              className="rounded-2xl border-destructive/30 bg-destructive/5 px-4 py-3"
            >
              <CircleAlertIcon />
              <AlertTitle>Couldn&apos;t sign you in</AlertTitle>
              <AlertDescription>
                {getLoginErrorMessage(loginMutation.error)}
              </AlertDescription>
            </Alert>
          ) : null}

          <Field data-invalid={errors.identifier ? true : undefined}>
            <FieldLabel htmlFor="identifier" className={pillLabelClass}>
              Email or mobile number
            </FieldLabel>
            <Input
              id="identifier"
              type="text"
              inputMode="email"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="name@institute.com or +91 98765 43210"
              className={cn(pillFieldClass, "px-5", autofillFixClass)}
              aria-invalid={errors.identifier ? true : undefined}
              disabled={isPending}
              {...form.register("identifier")}
            />
            <FieldError errors={[errors.identifier]} className="px-4" />
          </Field>

          <Field data-invalid={errors.password ? true : undefined}>
            <div className="flex items-center justify-between gap-2">
              <FieldLabel htmlFor="password" className={pillLabelClass}>
                Password
              </FieldLabel>
              <Link
                href={AUTH_ROUTES.forgotPassword}
                className="mr-4 rounded-sm text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                Forgot password?
              </Link>
            </div>
            <PasswordInput
              id="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              aria-invalid={errors.password ? true : undefined}
              disabled={isPending}
              {...form.register("password")}
            />
            <FieldError errors={[errors.password]} className="px-4" />
          </Field>

          <Button
            type="submit"
            className={cn(brandButtonClass, "mt-2")}
            disabled={isPending}
          >
            {isPending ? (
              <>
                <Loader2Icon data-icon="inline-start" className="animate-spin" />
                Signing in…
              </>
            ) : (
              <>
                Sign in
                <ArrowRightIcon data-icon="inline-end" />
              </>
            )}
          </Button>
        </FieldGroup>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        New to StudentConnect?{" "}
        <Link
          href={AUTH_ROUTES.registerInstitute}
          className="rounded-sm font-medium text-foreground underline underline-offset-4 hover:text-brand focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          Register your institute
        </Link>
      </p>
    </div>
  )
}
