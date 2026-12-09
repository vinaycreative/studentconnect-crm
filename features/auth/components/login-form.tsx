"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  ArrowRightIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  Loader2Icon,
  MailIcon,
  SmartphoneIcon,
} from "lucide-react"
import { Controller, useForm, useWatch } from "react-hook-form"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { cn } from "@/lib/utils"

import { AUTH_ROUTES } from "../constants"
import { getLoginErrorMessage } from "../errors"
import { useAuth } from "../hooks/use-auth"
import { useLogin } from "../hooks/use-login"
import {
  EMAIL_MAX_LENGTH,
  isInvitationToken,
  loginSchema,
  toE164MobileNumber,
  type LoginMethod,
} from "../schema"
import type { LoginValues } from "../types"
import { AuthHeading } from "./auth-heading"
import {
  authAlertClass,
  authFieldClass,
  authLabelClass,
  autofillFixClass,
} from "./auth-styles"
import { PasswordInput } from "./password-input"
import { PhoneInput } from "./phone-input"
import { SubmitButton } from "./submit-button"

type LoginFormProps = {
  /** True when the user arrives here right after activating their account. */
  justActivated?: boolean
  /** True when the user arrives here right after resetting their password. */
  justReset?: boolean
  /** Safe internal CRM route to return to after signing in. */
  nextPath?: string
}

const AUTH_PUBLIC_PATHS = new Set<string>([
  AUTH_ROUTES.login,
  AUTH_ROUTES.registerInstitute,
  AUTH_ROUTES.activate,
  AUTH_ROUTES.activateAccount,
  AUTH_ROUTES.forgotPassword,
  AUTH_ROUTES.resetPassword,
])

export function isInvitationNextPath(nextPath?: string): boolean {
  if (!nextPath || !nextPath.startsWith("/") || nextPath.startsWith("//")) {
    return false
  }
  const [pathname, query = ""] = nextPath.split("?")
  if (
    pathname !== AUTH_ROUTES.activate &&
    pathname !== AUTH_ROUTES.activateAccount
  ) {
    return false
  }
  const params = new URLSearchParams(query)
  return isInvitationToken(params.get("token"))
}

export function getSafeRedirectTarget(nextPath?: string): string {
  if (isInvitationNextPath(nextPath)) {
    return nextPath!
  }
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

const methodCopy: Record<
  LoginMethod,
  { label: string; switchLabel: string; switchTo: LoginMethod }
> = {
  email: { label: "Email address", switchLabel: "Use phone", switchTo: "phone" },
  phone: { label: "Mobile number", switchLabel: "Use email", switchTo: "email" },
}

export function LoginForm({
  justActivated = false,
  justReset = false,
  nextPath,
}: LoginFormProps) {
  const router = useRouter()
  const { isAuthenticated, account } = useAuth()
  const loginMutation = useLogin()
  // Stays true from a successful sign-in until the next page takes over, so
  // the button doesn't flash back to "Sign in" before the redirect lands.
  const [isRedirecting, setIsRedirecting] = useState(false)

  const redirectTarget = getSafeRedirectTarget(nextPath)
  const isInvitationLogin = isInvitationNextPath(nextPath)

  useEffect(() => {
    if (isAuthenticated && account) {
      router.replace(redirectTarget)
    }
  }, [account, isAuthenticated, redirectTarget, router])

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { method: "email", email: "", phone: "", password: "" },
  })
  const { errors } = form.formState
  const method = useWatch({ control: form.control, name: "method" })
  const isBusy = loginMutation.isPending || isRedirecting
  const copy = methodCopy[method]

  function switchMethod() {
    const next = copy.switchTo
    form.setValue("method", next)
    form.clearErrors(["email", "phone"])
    loginMutation.reset()
    // Focus once the new input has rendered.
    requestAnimationFrame(() => form.setFocus(next))
  }

  function onSubmit(values: LoginValues) {
    const identifier =
      values.method === "email"
        ? values.email
        : toE164MobileNumber(values.phone)

    loginMutation.mutate(
      { identifier, password: values.password },
      {
        onSuccess: () => {
          setIsRedirecting(true)
          router.replace(redirectTarget)
        },
        onError: () => {
          form.resetField("password")
          form.setFocus("password")
        },
      }
    )
  }

  if (isAuthenticated && account && !isRedirecting) {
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

  const switchButton = (
    <InputGroupButton
      size="xs"
      disabled={isBusy}
      onClick={switchMethod}
      aria-label={
        method === "email"
          ? "Sign in with mobile number instead"
          : "Sign in with email instead"
      }
      className="h-8 gap-1.5 rounded-md px-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
    >
      {method === "email" ? <SmartphoneIcon /> : <MailIcon />}
      {copy.switchLabel}
    </InputGroupButton>
  )

  return (
    <div className="space-y-8">
      <AuthHeading
        title="Welcome back"
        description="Sign in to manage your institute's admissions, batches and fees."
      />

      <form noValidate onSubmit={form.handleSubmit(onSubmit)} aria-busy={isBusy}>
        <FieldGroup className="gap-5">
          {justActivated && !loginMutation.isError ? (
            <Alert className={cn(authAlertClass, "border-brand/30 bg-brand/5")}>
              <CircleCheckIcon className="text-brand!" />
              <AlertTitle>Account activated</AlertTitle>
              <AlertDescription>
                Sign in with your new password to continue.
              </AlertDescription>
            </Alert>
          ) : null}

          {isInvitationLogin && !justActivated && !justReset && !loginMutation.isError ? (
            <Alert className={cn(authAlertClass, "border-brand/30 bg-brand/5")}>
              <MailIcon className="text-brand!" />
              <AlertTitle>Accept institute invitation</AlertTitle>
              <AlertDescription>
                Sign in with your invited email address to complete linking your
                account.
              </AlertDescription>
            </Alert>
          ) : null}

          {justReset && !justActivated && !loginMutation.isError ? (
            <Alert className={cn(authAlertClass, "border-brand/30 bg-brand/5")}>
              <CircleCheckIcon className="text-brand!" />
              <AlertTitle>Password reset</AlertTitle>
              <AlertDescription>
                Sign in with your new password to continue.
              </AlertDescription>
            </Alert>
          ) : null}

          {loginMutation.isError ? (
            <Alert
              variant="destructive"
              className={cn(
                authAlertClass,
                "animate-in border-destructive/30 bg-destructive/5 duration-300 fade-in slide-in-from-top-1"
              )}
            >
              <CircleAlertIcon />
              <AlertTitle>Couldn&apos;t sign you in</AlertTitle>
              <AlertDescription>
                {getLoginErrorMessage(loginMutation.error)}
              </AlertDescription>
            </Alert>
          ) : null}

          <Field data-invalid={errors[method] ? true : undefined}>
            <FieldLabel htmlFor={method} className={authLabelClass}>
              {copy.label}
            </FieldLabel>
            <div
              key={method}
              className="animate-in duration-200 fade-in motion-reduce:animate-none"
            >
              {method === "email" ? (
                <InputGroup
                  className={cn(authFieldClass, "pr-1 has-[input:autofill]:bg-background")}
                  data-disabled={isBusy ? true : undefined}
                >
                  <InputGroupInput
                    id="email"
                    type="email"
                    inputMode="email"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={EMAIL_MAX_LENGTH}
                    placeholder="name@institute.com"
                    className={cn("h-full rounded-l-[inherit] pl-3.5", autofillFixClass)}
                    aria-invalid={errors.email ? true : undefined}
                    disabled={isBusy}
                    {...form.register("email")}
                  />
                  <InputGroupAddon align="inline-end">
                    {switchButton}
                  </InputGroupAddon>
                </InputGroup>
              ) : (
                <Controller
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <PhoneInput
                      id="phone"
                      ref={field.ref}
                      name={field.name}
                      value={field.value}
                      onValueChange={field.onChange}
                      onBlur={field.onBlur}
                      autoComplete="username"
                      placeholder="98765 43210"
                      aria-invalid={errors.phone ? true : undefined}
                      disabled={isBusy}
                      endAddon={switchButton}
                    />
                  )}
                />
              )}
            </div>
            <FieldError errors={[errors[method]]} />
          </Field>

          <Field data-invalid={errors.password ? true : undefined}>
            <div className="flex items-center justify-between gap-2">
              <FieldLabel htmlFor="password" className={authLabelClass}>
                Password
              </FieldLabel>
              <Link
                href={AUTH_ROUTES.forgotPassword}
                className="rounded-sm text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                Forgot password?
              </Link>
            </div>
            <PasswordInput
              id="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              aria-invalid={errors.password ? true : undefined}
              disabled={isBusy}
              {...form.register("password")}
            />
            <FieldError errors={[errors.password]} />
          </Field>

          <SubmitButton
            pending={isBusy}
            pendingLabel={isRedirecting ? "Opening your dashboard…" : "Signing in…"}
            className="mt-2"
          >
            Sign in
            <ArrowRightIcon className="size-4" />
          </SubmitButton>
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
