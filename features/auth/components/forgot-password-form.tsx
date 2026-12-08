"use client"

import { useState } from "react"
import Link from "next/link"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  ArrowLeftIcon,
  CircleAlertIcon,
  KeyRoundIcon,
  MailCheckIcon,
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
import { getForgotPasswordErrorMessage } from "../errors"
import { useForgotPassword } from "../hooks/use-forgot-password"
import { EMAIL_MAX_LENGTH, forgotPasswordSchema, normalizeEmail } from "../schema"
import type { ForgotPasswordValues } from "../types"
import { AuthHeading } from "./auth-heading"
import {
  authAlertClass,
  authFieldClass,
  authInputPaddingClass,
  authLabelClass,
  autofillFixClass,
  outlineButtonClass,
} from "./auth-styles"
import { SubmitButton } from "./submit-button"

const backLinkClass =
  "inline-flex items-center gap-1.5 rounded-sm text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"

export function ForgotPasswordForm() {
  const resetMutation = useForgotPassword()
  const [sentTo, setSentTo] = useState<string | null>(null)

  const form = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  })
  const { errors } = form.formState
  const isPending = resetMutation.isPending

  function onSubmit(values: ForgotPasswordValues) {
    resetMutation.mutate(values, {
      onSuccess: () => setSentTo(normalizeEmail(values.email)),
    })
  }

  if (sentTo) {
    return (
      <div className="space-y-8">
        <AuthHeading
          icon={<MailCheckIcon />}
          iconClassName="bg-brand/10 text-brand ring-brand/25"
          title="Check your email"
          description={
            <>
              If an account exists for{" "}
              <span className="font-medium text-foreground">{sentTo}</span>,
              you&apos;ll receive a link to reset your password shortly.
            </>
          }
        />
        <div className="flex flex-col gap-3">
          <Button
            variant="outline"
            className={outlineButtonClass}
            onClick={() => {
              resetMutation.reset()
              setSentTo(null)
            }}
          >
            Use a different email
          </Button>
          <Link href={AUTH_ROUTES.login} className={cn(backLinkClass, "justify-center")}>
            <ArrowLeftIcon className="size-4" />
            Back to sign in
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <AuthHeading
        icon={<KeyRoundIcon />}
        iconClassName="bg-muted text-foreground/70 ring-foreground/10"
        title="Forgot your password?"
        description="Enter the email you use for StudentConnect and we'll send you a link to reset it."
      />

      <form noValidate onSubmit={form.handleSubmit(onSubmit)} aria-busy={isPending}>
        <FieldGroup className="gap-5">
          {resetMutation.isError ? (
            <Alert
              variant="destructive"
              className={cn(
                authAlertClass,
                "animate-in border-destructive/30 bg-destructive/5 duration-300 fade-in slide-in-from-top-1"
              )}
            >
              <CircleAlertIcon />
              <AlertTitle>Couldn&apos;t send a reset link</AlertTitle>
              <AlertDescription>
                {getForgotPasswordErrorMessage(resetMutation.error)}
              </AlertDescription>
            </Alert>
          ) : null}

          <Field data-invalid={errors.email ? true : undefined}>
            <FieldLabel htmlFor="email" className={authLabelClass}>
              Email address
            </FieldLabel>
            <Input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={EMAIL_MAX_LENGTH}
              placeholder="name@institute.com"
              className={cn(authFieldClass, authInputPaddingClass, autofillFixClass)}
              aria-invalid={errors.email ? true : undefined}
              disabled={isPending}
              {...form.register("email")}
            />
            <FieldError errors={[errors.email]} />
          </Field>

          <SubmitButton pending={isPending} pendingLabel="Sending link…" className="mt-2">
            Send reset link
          </SubmitButton>
        </FieldGroup>
      </form>

      <p className="text-center">
        <Link href={AUTH_ROUTES.login} className={backLinkClass}>
          <ArrowLeftIcon className="size-4" />
          Back to sign in
        </Link>
      </p>
    </div>
  )
}
