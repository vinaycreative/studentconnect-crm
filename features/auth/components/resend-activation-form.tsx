"use client"

import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  CircleAlertIcon,
  Loader2Icon,
  MailCheckIcon,
  RotateCwIcon,
} from "lucide-react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { HttpError } from "@/lib/http"
import { cn } from "@/lib/utils"

import { RESEND_ACTIVATION_COOLDOWN_SECONDS } from "../constants"
import { getResendActivationErrorMessage } from "../errors"
import {
  useResendActivation,
  useResendCooldown,
} from "../hooks/use-resend-activation"
import { EMAIL_MAX_LENGTH, resendActivationSchema } from "../schema"
import type { ResendActivationValues } from "../types"
import {
  autofillFixClass,
  brandButtonClass,
  outlineButtonClass,
  authFieldClass,
  authInputPaddingClass,
  authLabelClass,
} from "./auth-styles"

type ResendActivationFormProps = {
  /** Pre-known email (e.g. immediately after registration). Skips the email input. */
  knownEmail?: string
  buttonVariant?: "default" | "outline"
  /** Optional initial cooldown in seconds (e.g. immediately after registration). */
  initialCooldownSeconds?: number
}

const inputClass = cn(authFieldClass, authInputPaddingClass, autofillFixClass)

export function ResendActivationForm({
  knownEmail,
  buttonVariant = "default",
  initialCooldownSeconds = 0,
}: ResendActivationFormProps) {
  const resendMutation = useResendActivation()
  const { secondsRemaining, isCoolingDown, startCooldown } = useResendCooldown(
    RESEND_ACTIVATION_COOLDOWN_SECONDS,
    initialCooldownSeconds
  )
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(
    null
  )

  const form = useForm<ResendActivationValues>({
    resolver: zodResolver(resendActivationSchema),
    defaultValues: { email: knownEmail ?? "" },
  })

  const { errors } = form.formState
  const isPending = resendMutation.isPending
  const isDisabled = isPending || isCoolingDown
  const buttonClass =
    buttonVariant === "outline" ? outlineButtonClass : brandButtonClass

  function submitEmail(email: string) {
    setConfirmationMessage(null)
    resendMutation.mutate(
      { email },
      {
        onSuccess: () => {
          startCooldown(RESEND_ACTIVATION_COOLDOWN_SECONDS)
          const message =
            "If an account pending activation exists for that email, a new activation link has been sent."
          setConfirmationMessage(message)
          toast.success("Activation link request sent.")
        },
        onError: (error) => {
          if (
            error instanceof HttpError &&
            (error.code === "ACTIVATION_RESEND_COOLDOWN" || error.status === 429)
          ) {
            if (!isCoolingDown) {
              startCooldown(RESEND_ACTIVATION_COOLDOWN_SECONDS)
            }
          }
          toast.error(getResendActivationErrorMessage(error))
        },
      }
    )
  }

  const buttonLabel = isPending
    ? "Sending…"
    : isCoolingDown
      ? `Resend available in ${secondsRemaining}s`
      : "Resend activation link"

  const buttonIcon = isPending ? (
    <Loader2Icon data-icon="inline-start" className="animate-spin" />
  ) : (
    <RotateCwIcon data-icon="inline-start" />
  )

  const feedbackAlerts = (
    <>
      {confirmationMessage && !resendMutation.isError ? (
        <Alert className="rounded-lg border-brand/30 bg-brand/5 px-4 py-3 text-left">
          <MailCheckIcon className="text-brand!" />
          <AlertTitle>Activation link requested</AlertTitle>
          <AlertDescription>{confirmationMessage}</AlertDescription>
        </Alert>
      ) : null}

      {resendMutation.isError ? (
        <Alert
          variant="destructive"
          className="rounded-lg border-destructive/30 bg-destructive/5 px-4 py-3 text-left"
        >
          <CircleAlertIcon />
          <AlertTitle>Couldn&apos;t resend activation link</AlertTitle>
          <AlertDescription>
            {getResendActivationErrorMessage(resendMutation.error)}
          </AlertDescription>
        </Alert>
      ) : null}
    </>
  )

  if (knownEmail) {
    return (
      <div className="flex flex-col gap-3">
        {feedbackAlerts}
        <Button
          type="button"
          variant={buttonVariant}
          className={buttonClass}
          disabled={isDisabled}
          onClick={() => submitEmail(knownEmail)}
        >
          {buttonIcon}
          {buttonLabel}
        </Button>
      </div>
    )
  }

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((values) => submitEmail(values.email))}
    >
      <FieldGroup className="gap-4">
        {feedbackAlerts}

        <Field data-invalid={errors.email ? true : undefined}>
          <FieldLabel htmlFor="resend-email" className={authLabelClass}>
            Email address
          </FieldLabel>
          <Input
            id="resend-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="owner@institute.com"
            className={inputClass}
            aria-invalid={errors.email ? true : undefined}
            disabled={isPending}
            maxLength={EMAIL_MAX_LENGTH}
            {...form.register("email")}
          />
          <FieldError errors={[errors.email]} />
        </Field>

        <Button
          type="submit"
          variant={buttonVariant}
          className={buttonClass}
          disabled={isDisabled}
        >
          {buttonIcon}
          {buttonLabel}
        </Button>
      </FieldGroup>
    </form>
  )
}
