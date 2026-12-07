"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useQueryClient } from "@tanstack/react-query"
import {
  CheckIcon,
  CircleAlertIcon,
  Loader2Icon,
  LockIcon,
  MailIcon,
} from "lucide-react"
import { useForm, useWatch } from "react-hook-form"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import { HttpError } from "@/lib/http"
import { cn } from "@/lib/utils"

import { activationInfoQueryKey } from "../hooks/use-activation-info"
import { useActivateAccount } from "../hooks/use-activate-account"
import { activateAccountSchema, passwordRules } from "../schema"
import type { ActivateAccountValues } from "../types"
import {
  brandButtonClass,
  pillFieldClass,
  pillLabelClass,
} from "./auth-styles"
import { PasswordInput } from "./password-input"

/** Errors that mean the link itself is no longer usable. */
const LINK_STATE_ERROR_CODES = new Set([
  "ACTIVATION_LINK_EXPIRED",
  "ACTIVATION_LINK_INVALID",
  "ACCOUNT_ALREADY_ACTIVATED",
])

type ActivateAccountFormProps = {
  token: string
  email: string | null
  onActivated: () => void
}

export function ActivateAccountForm({
  token,
  email,
  onActivated,
}: ActivateAccountFormProps) {
  const queryClient = useQueryClient()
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
      { token, ...values },
      {
        onSuccess: onActivated,
        onError: (error) => {
          // The link changed state (expired, used) — re-check it so the page
          // shows the matching state instead of a generic error.
          if (error instanceof HttpError && LINK_STATE_ERROR_CODES.has(error.code ?? "")) {
            void queryClient.invalidateQueries({
              queryKey: activationInfoQueryKey(token),
            })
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
            <AlertDescription>{activateMutation.error.message}</AlertDescription>
          </Alert>
        ) : null}

        {email ? (
          <Field>
            <FieldLabel htmlFor="email" className={pillLabelClass}>Email address</FieldLabel>
            <InputGroup className={cn(pillFieldClass, "bg-muted/70 px-2 dark:bg-muted/40")}>
              <InputGroupAddon>
                <MailIcon />
              </InputGroupAddon>
              <InputGroupInput
                id="email"
                type="email"
                value={email}
                readOnly
                autoComplete="username"
                className="h-full px-2 text-muted-foreground"
              />
              <InputGroupAddon align="inline-end">
                <LockIcon aria-label="Read-only" />
              </InputGroupAddon>
            </InputGroup>
          </Field>
        ) : null}

        <Field data-invalid={errors.password ? true : undefined}>
          <FieldLabel htmlFor="new-password" className={pillLabelClass}>New password</FieldLabel>
          <PasswordInput
            id="new-password"
            placeholder="Create a strong password"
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
        </Field>

        <Field data-invalid={errors.confirmPassword ? true : undefined}>
          <FieldLabel htmlFor="confirm-password" className={pillLabelClass}>Confirm password</FieldLabel>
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

        <Button type="submit" className={cn(brandButtonClass, "mt-2")} disabled={isPending}>
          {isPending ? (
            <Loader2Icon data-icon="inline-start" className="animate-spin" />
          ) : null}
          {isPending ? "Activating…" : "Activate account"}
        </Button>
      </FieldGroup>
    </form>
  )
}
