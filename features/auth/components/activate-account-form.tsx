"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { CheckIcon, CircleAlertIcon, Loader2Icon } from "lucide-react"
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
import { cn } from "@/lib/utils"

import { getActivateAccountErrorMessage } from "../errors"
import { useActivateAccount } from "../hooks/use-activate-account"
import { activateAccountSchema, passwordRules } from "../schema"
import type {
  ActivateAccountValues,
  ActivateInstituteResult,
} from "../types"
import { brandButtonClass, pillLabelClass } from "./auth-styles"
import { PasswordInput } from "./password-input"

type ActivateAccountFormProps = {
  token: string
  onActivated: (result: ActivateInstituteResult) => void
  onLinkStatusChange: (status: "expired" | "invalid") => void
}

export function ActivateAccountForm({
  token,
  onActivated,
  onLinkStatusChange,
}: ActivateAccountFormProps) {
  const activateMutation = useActivateAccount()

  const form = useForm<ActivateAccountValues>({
    resolver: zodResolver(activateAccountSchema),
    defaultValues: { password: "", confirmPassword: "" },
  })
  const { errors, isSubmitted } = form.formState
  const password = useWatch({ control: form.control, name: "password" })
  const isPending = activateMutation.isPending

  function onSubmit(values: ActivateAccountValues) {
    activateMutation.mutate(
      { token, password: values.password },
      {
        onSuccess: onActivated,
        onError: (error) => {
          if (error instanceof HttpError) {
            if (error.code === "ACTIVATION_TOKEN_EXPIRED") {
              onLinkStatusChange("expired")
              return
            }
            if (error.code === "INVALID_ACTIVATION_TOKEN") {
              onLinkStatusChange("invalid")
            }
          }
        },
      }
    )
  }

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)}>
      <FieldGroup className="gap-5">
        {activateMutation.isError ? (
          <Alert
            variant="destructive"
            className="rounded-2xl border-destructive/30 bg-destructive/5 px-4 py-3"
          >
            <CircleAlertIcon />
            <AlertTitle>Couldn&apos;t activate your account</AlertTitle>
            <AlertDescription>
              {getActivateAccountErrorMessage(activateMutation.error)}
            </AlertDescription>
          </Alert>
        ) : null}

        <Field data-invalid={errors.password ? true : undefined}>
          <FieldLabel htmlFor="new-password" className={pillLabelClass}>
            New password
          </FieldLabel>
          <PasswordInput
            id="new-password"
            placeholder="Create a password"
            autoComplete="new-password"
            aria-invalid={errors.password ? true : undefined}
            aria-describedby="password-rules"
            disabled={isPending}
            {...form.register("password")}
          />
          <ul
            id="password-rules"
            className="grid grid-cols-1 gap-x-4 gap-y-1.5 px-4 pt-1 sm:grid-cols-2"
          >
            {passwordRules.map((rule) => {
              const met = rule.test(password)
              return (
                <li
                  key={rule.id}
                  className={cn(
                    "flex items-center gap-1.5 text-xs transition-colors",
                    met
                      ? "text-foreground"
                      : isSubmitted
                        ? "text-destructive"
                        : "text-muted-foreground"
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "flex size-4 shrink-0 items-center justify-center rounded-full border transition-colors",
                      met
                        ? "border-brand bg-brand text-brand-foreground"
                        : isSubmitted
                          ? "border-destructive/60"
                          : "border-border"
                    )}
                  >
                    {met ? <CheckIcon className="size-2.5" strokeWidth={3} /> : null}
                  </span>
                  {rule.label}
                  <span className="sr-only">{met ? "(met)" : "(not met)"}</span>
                </li>
              )
            })}
          </ul>
          <FieldError errors={[errors.password]} className="px-4" />
        </Field>

        <Field data-invalid={errors.confirmPassword ? true : undefined}>
          <FieldLabel htmlFor="confirm-password" className={pillLabelClass}>
            Confirm password
          </FieldLabel>
          <PasswordInput
            id="confirm-password"
            placeholder="Re-enter your password"
            autoComplete="new-password"
            aria-invalid={errors.confirmPassword ? true : undefined}
            disabled={isPending}
            {...form.register("confirmPassword")}
          />
          <FieldError errors={[errors.confirmPassword]} className="px-4" />
        </Field>

        <Button
          type="submit"
          className={cn(brandButtonClass, "mt-2")}
          disabled={isPending}
        >
          {isPending ? (
            <Loader2Icon data-icon="inline-start" className="animate-spin" />
          ) : null}
          {isPending ? "Activating…" : "Activate account"}
        </Button>
      </FieldGroup>
    </form>
  )
}
