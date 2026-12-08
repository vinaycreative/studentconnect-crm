"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlertIcon } from "lucide-react"
import { useForm, useWatch } from "react-hook-form"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { HttpError } from "@/lib/http"

import { getResetPasswordErrorMessage } from "../errors"
import { useResetPassword } from "../hooks/use-reset-password"
import { resetPasswordSchema } from "../schema"
import type { ResetPasswordResult, ResetPasswordValues } from "../types"
import { authAlertClass, authLabelClass } from "./auth-styles"
import { PasswordInput } from "./password-input"
import { PasswordRulesChecklist } from "./password-rules-checklist"
import { SubmitButton } from "./submit-button"

type ResetPasswordFormProps = {
  token: string
  onResetSuccess: (result: ResetPasswordResult) => void
  onInvalidToken: () => void
}

export function ResetPasswordForm({
  token,
  onResetSuccess,
  onInvalidToken,
}: ResetPasswordFormProps) {
  const resetMutation = useResetPassword()

  const form = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  })
  const { errors, isSubmitted } = form.formState
  const password = useWatch({ control: form.control, name: "password" })
  const isPending = resetMutation.isPending

  const showTopAlert =
    resetMutation.isError &&
    !(
      resetMutation.error instanceof HttpError &&
      (resetMutation.error.code === "VALIDATION_ERROR" ||
        resetMutation.error.code === "INVALID_PASSWORD_RESET_TOKEN")
    )

  function onSubmit(values: ResetPasswordValues) {
    resetMutation.mutate(
      { token, password: values.password },
      {
        onSuccess: onResetSuccess,
        onError: (error) => {
          if (error instanceof HttpError) {
            if (error.code === "INVALID_PASSWORD_RESET_TOKEN") {
              onInvalidToken()
              return
            }
            if (error.code === "VALIDATION_ERROR") {
              form.setError("password", {
                type: "server",
                message: getResetPasswordErrorMessage(error),
              })
            }
          }
        },
      }
    )
  }

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} aria-busy={isPending}>
      <FieldGroup className="gap-5">
        {showTopAlert ? (
          <Alert
            variant="destructive"
            className={authAlertClass + " border-destructive/30 bg-destructive/5"}
          >
            <CircleAlertIcon />
            <AlertTitle>Couldn&apos;t reset your password</AlertTitle>
            <AlertDescription>
              {getResetPasswordErrorMessage(resetMutation.error)}
            </AlertDescription>
          </Alert>
        ) : null}

        <Field data-invalid={errors.password ? true : undefined}>
          <FieldLabel htmlFor="new-password" className={authLabelClass}>
            New password
          </FieldLabel>
          <PasswordInput
            id="new-password"
            placeholder="Create a new password"
            autoComplete="new-password"
            aria-invalid={errors.password ? true : undefined}
            aria-describedby="reset-password-rules"
            disabled={isPending}
            {...form.register("password")}
          />
          <PasswordRulesChecklist
            id="reset-password-rules"
            password={password}
            isSubmitted={isSubmitted}
          />
          <FieldError errors={[errors.password]} />
        </Field>

        <Field data-invalid={errors.confirmPassword ? true : undefined}>
          <FieldLabel htmlFor="confirm-password" className={authLabelClass}>
            Confirm password
          </FieldLabel>
          <PasswordInput
            id="confirm-password"
            placeholder="Re-enter your new password"
            autoComplete="new-password"
            aria-invalid={errors.confirmPassword ? true : undefined}
            disabled={isPending}
            {...form.register("confirmPassword")}
          />
          <FieldError errors={[errors.confirmPassword]} />
        </Field>

        <SubmitButton
          pending={isPending}
          pendingLabel="Resetting password…"
          className="mt-2"
        >
          Reset password
        </SubmitButton>
      </FieldGroup>
    </form>
  )
}
