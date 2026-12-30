"use client"

import { useRef, useState, type ReactNode } from "react"
import Link from "next/link"
import { zodResolver } from "@hookform/resolvers/zod"
import { ArrowRightIcon, CircleAlertIcon, MailCheckIcon } from "lucide-react"
import { Controller, useForm } from "react-hook-form"

import { ThemeToggle } from "@/components/layout/theme-toggle"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

import { AUTH_ROUTES, RESEND_ACTIVATION_COOLDOWN_SECONDS } from "../constants"
import { getRegisterInstituteErrorMessage } from "../errors"
import { useRegisterInstitute } from "../hooks/use-register-institute"
import {
  EMAIL_MAX_LENGTH,
  INSTITUTE_NAME_MAX_LENGTH,
  PERSON_NAME_MAX_LENGTH,
  normalizeEmail,
  registerInstituteSchema,
} from "../schema"
import type { RegisterInstituteValues } from "../types"
import { LogoPill } from "./auth-frame"
import {
  authAlertClass,
  authFieldClass,
  authInputPaddingClass,
  authLabelClass,
  autofillFixClass,
  brandButtonClass,
} from "./auth-styles"
import { LocationFields } from "./location-fields"
import { PhoneInput } from "./phone-input"
import { ResendActivationForm } from "./resend-activation-form"
import { StudyIllustration } from "./study-illustration"
import { SubmitButton } from "./submit-button"

const inputClass = cn(authFieldClass, authInputPaddingClass, autofillFixClass)

const NEXT_STEPS = [
  "We email the owner an activation link",
  "Set a password to activate the account",
  "Finish setting up your institute",
] as const

/**
 * Full-screen institute registration form (30-day free trial).
 * Header: logo + theme toggle. Footer: sign-in link + submit action.
 */
export function RegisterInstituteForm() {
  const registerMutation = useRegisterInstitute()
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null)
  const scrollRef = useRef<HTMLElement>(null)

  const form = useForm<RegisterInstituteValues>({
    resolver: zodResolver(registerInstituteSchema),
    defaultValues: {
      institute_name: "",
      city: "",
      state: "",
      first_name: "",
      last_name: "",
      email: "",
      phone: "",
    },
  })
  const { errors } = form.formState
  const isPending = registerMutation.isPending

  function register(values: RegisterInstituteValues) {
    registerMutation.mutate(values, {
      onSuccess: () => {
        setRegisteredEmail(normalizeEmail(values.email))
        scrollRef.current?.scrollTo({ top: 0 })
      },
    })
  }

  if (registeredEmail) {
    return (
      <RegisterShell scrollRef={scrollRef}>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 py-12 animate-in duration-500 fade-in slide-in-from-bottom-2 motion-reduce:animate-none">
          <div className="space-y-8">
            <div className="space-y-2.5 text-center">
              <div
                aria-hidden
                className="mx-auto mb-6 flex size-14 items-center justify-center rounded-full bg-brand/10 text-brand ring-1 ring-brand/25 [&_svg]:size-6"
              >
                <MailCheckIcon />
              </div>
              <h1 className="text-3xl font-medium tracking-tight">Check your email</h1>
              <p className="mx-auto max-w-sm text-sm text-pretty text-muted-foreground">
                We&apos;ve sent an activation link to{" "}
                <span className="font-medium text-foreground">{registeredEmail}</span>. Open it to
                set your password and activate your account.
              </p>
            </div>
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
                  scrollRef.current?.scrollTo({ top: 0 })
                }}
              >
                Used the wrong email? Register again
              </button>
            </div>
          </div>
        </div>
      </RegisterShell>
    )
  }

  return (
    <RegisterShell
      scrollRef={scrollRef}
      as="form"
      formProps={{
        noValidate: true,
        onSubmit: (event) => {
          void form.handleSubmit(register)(event)
        },
        "aria-busy": isPending,
      }}
      footer={
        <footer className="shrink-0 border-t border-foreground/8 bg-background">
          <div className="mx-auto flex h-18 w-full max-w-[90rem] items-center justify-between gap-3 px-5 sm:px-8 lg:px-12 xl:px-16">
            <p className="text-sm text-muted-foreground">
              <span className="hidden sm:inline">Already have an account? </span>
              <Link
                href={AUTH_ROUTES.login}
                className="rounded-sm font-medium text-foreground underline underline-offset-4 hover:text-brand focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                Sign in
              </Link>
            </p>

            <SubmitButton
              pending={isPending}
              pendingLabel="Creating your institute…"
              className="w-auto min-w-52 px-6"
            >
              Create institute
              <ArrowRightIcon className="size-4" />
            </SubmitButton>
          </div>
        </footer>
      }
    >
      <div className="mx-auto grid w-full max-w-[90rem] flex-1 animate-in gap-8 px-5 py-8 duration-300 fade-in slide-in-from-bottom-2 motion-reduce:animate-none sm:px-8 sm:py-12 lg:grid-cols-[minmax(18rem,26rem)_minmax(0,46rem)] lg:justify-between lg:gap-16 lg:px-12 xl:px-16">
        <RegisterIntro />

        <div className="min-w-0 lg:py-2">
          {registerMutation.isError ? (
            <Alert
              variant="destructive"
              className={cn(
                authAlertClass,
                "mb-6 animate-in border-destructive/30 bg-destructive/5 duration-300 fade-in slide-in-from-top-1",
              )}
            >
              <CircleAlertIcon />
              <AlertTitle>Couldn&apos;t register your institute</AlertTitle>
              <AlertDescription>
                {getRegisterInstituteErrorMessage(registerMutation.error)}
              </AlertDescription>
            </Alert>
          ) : null}

          <fieldset disabled={isPending} className="min-w-0 space-y-8">
            <FormSection title="Institute">
              <Field data-invalid={errors.institute_name ? true : undefined}>
                <FieldLabel htmlFor="institute-name" className={authLabelClass}>
                  Institute name
                </FieldLabel>
                <Input
                  id="institute-name"
                  autoComplete="organization"
                  placeholder="e.g. Bright Academy"
                  className={inputClass}
                  aria-invalid={errors.institute_name ? true : undefined}
                  maxLength={INSTITUTE_NAME_MAX_LENGTH}
                  {...form.register("institute_name")}
                />
                <FieldError errors={[errors.institute_name]} />
              </Field>

              <LocationFields control={form.control} errors={errors} setValue={form.setValue} />
            </FormSection>

            <FormSection title="Owner">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field data-invalid={errors.first_name ? true : undefined}>
                  <FieldLabel htmlFor="first-name" className={authLabelClass}>
                    First name
                  </FieldLabel>
                  <Input
                    id="first-name"
                    autoComplete="given-name"
                    placeholder="e.g. Rahul"
                    className={inputClass}
                    aria-invalid={errors.first_name ? true : undefined}
                    maxLength={PERSON_NAME_MAX_LENGTH}
                    {...form.register("first_name")}
                  />
                  <FieldError errors={[errors.first_name]} />
                </Field>

                <Field data-invalid={errors.last_name ? true : undefined}>
                  <FieldLabel htmlFor="last-name" className={authLabelClass}>
                    Last name
                  </FieldLabel>
                  <Input
                    id="last-name"
                    autoComplete="family-name"
                    placeholder="e.g. Sharma"
                    className={inputClass}
                    aria-invalid={errors.last_name ? true : undefined}
                    maxLength={PERSON_NAME_MAX_LENGTH}
                    {...form.register("last_name")}
                  />
                  <FieldError errors={[errors.last_name]} />
                </Field>
              </div>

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
                  placeholder="owner@institute.com"
                  className={inputClass}
                  aria-invalid={errors.email ? true : undefined}
                  maxLength={EMAIL_MAX_LENGTH}
                  {...form.register("email")}
                />
                <FieldError errors={[errors.email]} />
              </Field>

              <Field data-invalid={errors.phone ? true : undefined}>
                <FieldLabel htmlFor="phone" className={authLabelClass}>
                  Mobile number
                </FieldLabel>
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
                      disabled={isPending}
                      placeholder="98765 43210"
                      aria-invalid={errors.phone ? true : undefined}
                    />
                  )}
                />
                <FieldError errors={[errors.phone]} />
              </Field>
            </FormSection>
          </fieldset>
        </div>
      </div>
    </RegisterShell>
  )
}

type RegisterShellProps = {
  children: ReactNode
  scrollRef: React.RefObject<HTMLElement | null>
  footer?: ReactNode
  as?: "div" | "form"
  formProps?: React.ComponentProps<"form">
}

/** Full-screen frame: fixed header, scrolling middle, fixed footer. */
function RegisterShell({
  children,
  scrollRef,
  footer,
  as = "div",
  formProps,
}: RegisterShellProps) {
  const body = (
    <>
      <main
        ref={scrollRef}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain"
      >
        {children}
      </main>
      {footer}
    </>
  )

  return (
    <div className="flex h-svh w-full flex-col bg-background">
      <header className="shrink-0 border-b border-foreground/8">
        <div className="mx-auto flex h-16 w-full max-w-[90rem] items-center justify-between gap-3 px-5 sm:px-8 lg:px-12 xl:px-16">
          <LogoPill />
          <ThemeToggle />
        </div>
      </header>
      {as === "form" ? (
        <form className="flex min-h-0 flex-1 flex-col" {...formProps}>
          {body}
        </form>
      ) : (
        body
      )}
    </div>
  )
}

function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-5">
      <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {title}
      </h2>
      <FieldGroup className="gap-5">{children}</FieldGroup>
    </section>
  )
}

/**
 * Left column: trial label, title, description, what-happens-next card, and
 * decorative illustration on taller viewports.
 */
function RegisterIntro() {
  return (
    <aside className="lg:sticky lg:top-12 lg:self-start">
      <p className="text-sm font-medium text-brand">30-day free trial</p>
      <h1 className="mt-2 text-3xl font-medium tracking-tight text-balance sm:text-4xl">
        Start your 30-day free trial
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-pretty text-muted-foreground sm:text-base">
        Manage your institute, students, academics and fees in one place.
        We&apos;ll create your institute and email the owner an activation link.
      </p>

      <ul className="mt-5 space-y-1.5 text-sm text-foreground/80">
        <li>• Access all included features</li>
        <li>• No credit card required</li>
        <li>• 30 days to explore StudentConnect</li>
      </ul>

      <div className="mt-10 hidden rounded-xl border border-foreground/8 bg-muted/40 p-5 lg:block">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          What happens next
        </p>
        <ol className="mt-4 space-y-3">
          {NEXT_STEPS.map((text, index) => (
            <li key={text} className="flex items-start gap-3 text-sm">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-md bg-background text-[11px] font-medium text-muted-foreground tabular-nums ring-1 ring-foreground/8">
                {index + 1}
              </span>
              <span className="text-foreground/80">{text}</span>
            </li>
          ))}
        </ol>
      </div>

      <StudyIllustration className="mt-10 hidden w-full max-w-[17rem] lg:[@media(min-height:860px)]:block" />
    </aside>
  )
}
