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

import { AUTH_ROUTES } from "../constants"
import { useRegisterInstitute } from "../hooks/use-register-institute"
import { instituteTypes, registerInstituteSchema } from "../schema"
import type { RegisterInstituteValues } from "../types"
import { AuthHeading } from "./auth-heading"
import {
  autofillFixClass,
  brandButtonClass,
  outlinePillButtonClass,
  pillFieldClass,
  pillLabelClass,
} from "./auth-styles"

const inputClass = cn(pillFieldClass, "h-11 px-5", autofillFixClass)

export function RegisterInstituteForm() {
  const registerMutation = useRegisterInstitute()
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null)

  const form = useForm<RegisterInstituteValues>({
    resolver: zodResolver(registerInstituteSchema),
    defaultValues: {
      instituteName: "",
      ownerName: "",
      email: "",
      mobile: "",
      city: "",
    },
  })
  const { errors } = form.formState
  const isPending = registerMutation.isPending

  function onSubmit(values: RegisterInstituteValues) {
    registerMutation.mutate(values, {
      onSuccess: (result) => setRegisteredEmail(result.email),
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
            Go to sign in
          </Button>
          <Button
            variant="outline"
            className={outlinePillButtonClass}
            onClick={() => {
              registerMutation.reset()
              setRegisteredEmail(null)
            }}
          >
            Used the wrong email? Register again
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <AuthHeading
        title="Register your institute"
        description="Create your StudentConnect workspace. We'll email the owner an activation link."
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
              <AlertDescription>{registerMutation.error.message}</AlertDescription>
            </Alert>
          ) : null}

          <Field data-invalid={errors.instituteName ? true : undefined}>
            <FieldLabel htmlFor="institute-name" className={pillLabelClass}>
              Institute name
            </FieldLabel>
            <Input
              id="institute-name"
              autoComplete="organization"
              placeholder="e.g. Bright Future Academy"
              className={inputClass}
              aria-invalid={errors.instituteName ? true : undefined}
              disabled={isPending}
              {...form.register("instituteName")}
            />
            <FieldError errors={[errors.instituteName]} className="px-4" />
          </Field>

          <fieldset
            className="flex flex-col gap-2"
            aria-invalid={errors.instituteType ? true : undefined}
            disabled={isPending}
          >
            <legend
              className={cn(
                pillLabelClass,
                "mb-1.5 text-sm",
                errors.instituteType && "text-destructive"
              )}
            >
              Type of institute
            </legend>
            <div className="grid grid-cols-3 gap-2">
              {instituteTypes.map((type) => (
                <label
                  key={type.value}
                  className={cn(
                    "flex h-10 cursor-pointer items-center justify-center rounded-full border border-foreground/10 bg-background/80 text-sm font-medium shadow-xs backdrop-blur-sm transition-colors select-none hover:bg-background dark:bg-background/40",
                    "has-checked:border-brand has-checked:bg-brand/10 has-checked:text-foreground dark:has-checked:bg-brand/15",
                    "has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                    errors.instituteType && "border-destructive/50"
                  )}
                >
                  <input
                    type="radio"
                    value={type.value}
                    className="sr-only"
                    {...form.register("instituteType")}
                  />
                  {type.label}
                </label>
              ))}
            </div>
            <FieldError errors={[errors.instituteType]} className="px-4" />
          </fieldset>

          <Field data-invalid={errors.ownerName ? true : undefined}>
            <FieldLabel htmlFor="owner-name" className={pillLabelClass}>
              Owner&apos;s full name
            </FieldLabel>
            <Input
              id="owner-name"
              autoComplete="name"
              placeholder="Your full name"
              className={inputClass}
              aria-invalid={errors.ownerName ? true : undefined}
              disabled={isPending}
              {...form.register("ownerName")}
            />
            <FieldError errors={[errors.ownerName]} className="px-4" />
          </Field>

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
              placeholder="name@institute.com"
              className={inputClass}
              aria-invalid={errors.email ? true : undefined}
              disabled={isPending}
              {...form.register("email")}
            />
            <FieldError errors={[errors.email]} className="px-4" />
          </Field>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field data-invalid={errors.mobile ? true : undefined}>
              <FieldLabel htmlFor="mobile" className={pillLabelClass}>
                Mobile number
              </FieldLabel>
              <Input
                id="mobile"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="98765 43210"
                className={inputClass}
                aria-invalid={errors.mobile ? true : undefined}
                disabled={isPending}
                {...form.register("mobile")}
              />
              <FieldError errors={[errors.mobile]} className="px-4" />
            </Field>

            <Field data-invalid={errors.city ? true : undefined}>
              <FieldLabel htmlFor="city" className={pillLabelClass}>
                City
              </FieldLabel>
              <Input
                id="city"
                autoComplete="address-level2"
                placeholder="e.g. Kota"
                className={inputClass}
                aria-invalid={errors.city ? true : undefined}
                disabled={isPending}
                {...form.register("city")}
              />
              <FieldError errors={[errors.city]} className="px-4" />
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
                Creating your workspace…
              </>
            ) : (
              <>
                Register institute
                <ArrowRightIcon data-icon="inline-end" />
              </>
            )}
          </Button>
        </FieldGroup>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        Already registered?{" "}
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
