"use client"

import { useState } from "react"
import Link from "next/link"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  ArrowRightIcon,
  CircleAlertIcon,
  Loader2Icon,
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

import { AUTH_ROUTES, RESEND_ACTIVATION_COOLDOWN_SECONDS } from "../constants"
import { getRegisterInstituteErrorMessage } from "../errors"
import { useRegisterInstitute } from "../hooks/use-register-institute"
import { normalizeEmail, registerInstituteSchema } from "../schema"
import type { RegisterInstituteValues } from "../types"
import { AuthHeading } from "./auth-heading"
import {
  autofillFixClass,
  brandButtonClass,
  pillFieldClass,
  pillLabelClass,
} from "./auth-styles"
import { ResendActivationForm } from "./resend-activation-form"

const inputClass = cn(pillFieldClass, "h-11 px-5", autofillFixClass)

export function RegisterInstituteForm() {
  const registerMutation = useRegisterInstitute()
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null)

  const form = useForm<RegisterInstituteValues>({
    resolver: zodResolver(registerInstituteSchema),
    defaultValues: {
      institute_name: "",
      first_name: "",
      last_name: "",
      email: "",
      phone: "",
      city: "",
      state: "",
    },
  })
  const { errors } = form.formState
  const isPending = registerMutation.isPending

  function onSubmit(values: RegisterInstituteValues) {
    registerMutation.mutate(values, {
      onSuccess: (result) => {
        setRegisteredEmail(result.account.email ?? normalizeEmail(values.email))
      },
    })
  }

  if (registeredEmail) {
    return (
      <div className="space-y-8">
        <AuthHeading
          icon={<MailCheckIcon />}
          iconClassName="bg-brand/10 text-brand ring-brand/25"
          title="Check your email"
          description={
            <>
              We&apos;ve sent an activation link to{" "}
              <span className="font-medium text-foreground">
                {registeredEmail}
              </span>
              . Open it to set your password and activate your account.
            </>
          }
        />
        <div className="flex flex-col gap-3">
          <Button
            className={brandButtonClass}
            nativeButton={false}
            render={<Link href={AUTH_ROUTES.login} />}
          >
            Back to sign in
          </Button>
          <ResendActivationForm
            knownEmail={registeredEmail}
            buttonVariant="outline"
            initialCooldownSeconds={RESEND_ACTIVATION_COOLDOWN_SECONDS}
          />
          <button
            type="button"
            className="mt-1 rounded-sm text-center text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            onClick={() => {
              registerMutation.reset()
              setRegisteredEmail(null)
            }}
          >
            Used the wrong email? Register again
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <AuthHeading
        title="Register your institute"
        description="Create your StudentConnect institute. We'll email the owner an activation link."
      />

      <form noValidate onSubmit={form.handleSubmit(onSubmit)}>
        <FieldGroup className="gap-3.5">
          {registerMutation.isError ? (
            <Alert
              variant="destructive"
              className="rounded-2xl border-destructive/30 bg-destructive/5 px-4 py-3"
            >
              <CircleAlertIcon />
              <AlertTitle>Couldn&apos;t register your institute</AlertTitle>
              <AlertDescription>
                {getRegisterInstituteErrorMessage(registerMutation.error)}
              </AlertDescription>
            </Alert>
          ) : null}

          <Field data-invalid={errors.institute_name ? true : undefined}>
            <FieldLabel htmlFor="institute-name" className={pillLabelClass}>
              Institute name
            </FieldLabel>
            <Input
              id="institute-name"
              autoComplete="organization"
              placeholder="e.g. Bright Academy"
              className={inputClass}
              aria-invalid={errors.institute_name ? true : undefined}
              disabled={isPending}
              {...form.register("institute_name")}
            />
            <FieldError errors={[errors.institute_name]} className="px-4" />
          </Field>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field data-invalid={errors.first_name ? true : undefined}>
              <FieldLabel htmlFor="first-name" className={pillLabelClass}>
                First name
              </FieldLabel>
              <Input
                id="first-name"
                autoComplete="given-name"
                placeholder="e.g. Rahul"
                className={inputClass}
                aria-invalid={errors.first_name ? true : undefined}
                disabled={isPending}
                {...form.register("first_name")}
              />
              <FieldError errors={[errors.first_name]} className="px-4" />
            </Field>

            <Field data-invalid={errors.last_name ? true : undefined}>
              <FieldLabel htmlFor="last-name" className={pillLabelClass}>
                Last name
              </FieldLabel>
              <Input
                id="last-name"
                autoComplete="family-name"
                placeholder="e.g. Sharma"
                className={inputClass}
                aria-invalid={errors.last_name ? true : undefined}
                disabled={isPending}
                {...form.register("last_name")}
              />
              <FieldError errors={[errors.last_name]} className="px-4" />
            </Field>
          </div>

          <Field data-invalid={errors.email ? true : undefined}>
            <FieldLabel htmlFor="email" className={pillLabelClass}>
              Email address
            </FieldLabel>
            <Input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="owner@institute.com"
              className={inputClass}
              aria-invalid={errors.email ? true : undefined}
              disabled={isPending}
              {...form.register("email")}
            />
            <FieldError errors={[errors.email]} className="px-4" />
          </Field>

          <Field data-invalid={errors.phone ? true : undefined}>
            <FieldLabel htmlFor="phone" className={pillLabelClass}>
              Mobile number
            </FieldLabel>
            <Input
              id="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+91 98765 43210"
              className={inputClass}
              aria-invalid={errors.phone ? true : undefined}
              disabled={isPending}
              {...form.register("phone")}
            />
            <FieldError errors={[errors.phone]} className="px-4" />
          </Field>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field data-invalid={errors.city ? true : undefined}>
              <FieldLabel htmlFor="city" className={pillLabelClass}>
                City
              </FieldLabel>
              <Input
                id="city"
                autoComplete="address-level2"
                placeholder="e.g. Nashik"
                className={inputClass}
                aria-invalid={errors.city ? true : undefined}
                disabled={isPending}
                {...form.register("city")}
              />
              <FieldError errors={[errors.city]} className="px-4" />
            </Field>

            <Field data-invalid={errors.state ? true : undefined}>
              <FieldLabel htmlFor="state" className={pillLabelClass}>
                State
              </FieldLabel>
              <Input
                id="state"
                autoComplete="address-level1"
                placeholder="e.g. Maharashtra"
                className={inputClass}
                aria-invalid={errors.state ? true : undefined}
                disabled={isPending}
                {...form.register("state")}
              />
              <FieldError errors={[errors.state]} className="px-4" />
            </Field>
          </div>

          <Button
            type="submit"
            className={cn(brandButtonClass, "mt-2")}
            disabled={isPending}
          >
            {isPending ? (
              <>
                <Loader2Icon data-icon="inline-start" className="animate-spin" />
                Creating your institute…
              </>
            ) : (
              <>
                Register
                <ArrowRightIcon data-icon="inline-end" />
              </>
            )}
          </Button>
        </FieldGroup>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          href={AUTH_ROUTES.login}
          className="rounded-sm font-medium text-foreground underline underline-offset-4 hover:text-brand focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          Sign in
        </Link>
      </p>
    </div>
  )
}
