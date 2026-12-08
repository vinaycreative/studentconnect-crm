"use client"

import { useRef, useState, type FormEvent, type ReactNode } from "react"
import Link from "next/link"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  Building2Icon,
  CheckIcon,
  CircleAlertIcon,
  MailCheckIcon,
  PencilIcon,
  UserRoundIcon,
  type LucideIcon,
} from "lucide-react"
import { Controller, useForm, useWatch } from "react-hook-form"

import { ThemeToggle } from "@/components/layout/theme-toggle"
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
import { DEFAULT_PLAN_ID, SUBSCRIPTION_PLANS, formatInr } from "../plans"
import {
  EMAIL_MAX_LENGTH,
  INSTITUTE_NAME_MAX_LENGTH,
  MOBILE_COUNTRY_CODE,
  PERSON_NAME_MAX_LENGTH,
  REGISTER_DETAILS_FIELDS,
  normalizeEmail,
  registerInstituteFormSchema,
} from "../schema"
import type { RegisterInstituteFormValues } from "../types"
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
import { RegisterPlanStep } from "./register-plan-step"
import { ResendActivationForm } from "./resend-activation-form"
import { StudyIllustration } from "./study-illustration"
import { SubmitButton } from "./submit-button"

const inputClass = cn(authFieldClass, authInputPaddingClass, autofillFixClass)

const STEPS = [
  {
    eyebrow: "Step 1",
    title: "Tell us about your institute",
    description:
      "We'll create your institute and email the owner an activation link.",
    label: "Institute details",
    summary: "Institute and owner information",
  },
  {
    eyebrow: "Step 2",
    title: "Choose your plan",
    description:
      "Every plan includes all features. Pick the limits that fit your institute — you can upgrade anytime.",
    label: "Plan",
    summary: "Yearly plan for your institute",
  },
] as const

type Step = 0 | 1

/**
 * Full-screen, two-step institute registration:
 *  1. Institute & owner details (validated before moving on)
 *  2. Yearly plan
 * Header: logo + step indicator. Footer: progress bar + navigation actions.
 */
export function RegisterInstituteForm() {
  const registerMutation = useRegisterInstitute()
  const [step, setStep] = useState<Step>(0)
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null)
  const scrollRef = useRef<HTMLElement>(null)

  const form = useForm<RegisterInstituteFormValues>({
    resolver: zodResolver(registerInstituteFormSchema),
    defaultValues: {
      institute_name: "",
      city: "",
      state: "",
      first_name: "",
      last_name: "",
      email: "",
      phone: "",
      plan: DEFAULT_PLAN_ID,
    },
  })
  const { errors } = form.formState
  const plan = useWatch({ control: form.control, name: "plan" })
  const isPending = registerMutation.isPending
  const selectedPlan = SUBSCRIPTION_PLANS.find((item) => item.id === plan)

  function goToStep(next: Step) {
    setStep(next)
    scrollRef.current?.scrollTo({ top: 0 })
  }

  async function goToPlans() {
    const valid = await form.trigger(REGISTER_DETAILS_FIELDS, {
      shouldFocus: true,
    })
    if (valid) goToStep(1)
  }

  function register(values: RegisterInstituteFormValues) {
    // The registration API has no plan field yet: the plan is not sent.
    const { plan: _plan, ...details } = values
    void _plan
    registerMutation.mutate(details, {
      onSuccess: (result) => {
        setRegisteredEmail(result.account.email ?? normalizeEmail(values.email))
        scrollRef.current?.scrollTo({ top: 0 })
      },
    })
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (step === 0) {
      // Enter on the details step moves on instead of submitting.
      event.preventDefault()
      void goToPlans()
      return
    }
    void form.handleSubmit(register)(event)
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
              <h1 className="text-3xl font-medium tracking-tight">
                Check your email
              </h1>
              <p className="mx-auto max-w-sm text-sm text-pretty text-muted-foreground">
                We&apos;ve sent an activation link to{" "}
                <span className="font-medium text-foreground">
                  {registeredEmail}
                </span>
                . Open it to set your password and activate your account.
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
                  goToStep(0)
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
      stepIndicator={<StepIndicator step={step} />}
      as="form"
      formProps={{
        noValidate: true,
        onSubmit: handleSubmit,
        "aria-busy": isPending,
      }}
      footer={
        <footer className="shrink-0 border-t border-foreground/8 bg-background">
          <ProgressBar step={step} />
          <div className="mx-auto flex h-18 w-full max-w-[90rem] items-center justify-between gap-3 px-5 sm:px-8 lg:px-12 xl:px-16">
            {step === 0 ? (
              <p className="text-sm text-muted-foreground">
                <span className="hidden sm:inline">
                  Already have an account?{" "}
                </span>
                <Link
                  href={AUTH_ROUTES.login}
                  className="rounded-sm font-medium text-foreground underline underline-offset-4 hover:text-brand focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  Sign in
                </Link>
              </p>
            ) : (
              <Button
                type="button"
                variant="ghost"
                disabled={isPending}
                className="h-11 gap-1.5 rounded-lg px-3 text-sm"
                onClick={() => {
                  registerMutation.reset()
                  goToStep(0)
                }}
              >
                <ArrowLeftIcon className="size-4" />
                Back
              </Button>
            )}

            {step === 0 ? (
              <Button
                type="submit"
                className={cn(brandButtonClass, "w-auto gap-1.5 px-6")}
              >
                Continue
                <ArrowRightIcon className="size-4" />
              </Button>
            ) : (
              <div className="flex items-center gap-4">
                {selectedPlan ? (
                  <p className="hidden text-right text-sm leading-tight sm:block">
                    <span className="block font-medium">
                      {selectedPlan.name} plan
                    </span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {formatInr(selectedPlan.priceYearly)} / year
                    </span>
                  </p>
                ) : null}
                <SubmitButton
                  pending={isPending}
                  pendingLabel="Creating your institute…"
                  className="w-auto min-w-52 px-6"
                >
                  Create institute
                  <ArrowRightIcon className="size-4" />
                </SubmitButton>
              </div>
            )}
          </div>
        </footer>
      }
    >
      <div
        key={step}
        className={cn(
          "mx-auto grid w-full max-w-[90rem] flex-1 animate-in gap-8 px-5 py-8 duration-300 fade-in slide-in-from-bottom-2 motion-reduce:animate-none sm:px-8 sm:py-12 lg:px-12 xl:px-16",
          step === 0
            ? "lg:grid-cols-[minmax(18rem,26rem)_minmax(0,46rem)] lg:justify-between lg:gap-16"
            : "lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-12 lg:py-7 xl:gap-16",
        )}
      >
        <RegisterIntro
          step={step}
          details={step === 1 ? form.getValues() : null}
          onEdit={() => {
            registerMutation.reset()
            goToStep(0)
          }}
        />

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
                {getRegisterInstituteErrorMessage(registerMutation.error)}{" "}
                <button
                  type="button"
                  className="font-medium underline underline-offset-4"
                  onClick={() => {
                    registerMutation.reset()
                    goToStep(0)
                  }}
                >
                  Edit details
                </button>
              </AlertDescription>
            </Alert>
          ) : null}

          {step === 0 ? (
            <div className="space-y-8">
              <FormSection title="Institute">
                <Field data-invalid={errors.institute_name ? true : undefined}>
                  <FieldLabel
                    htmlFor="institute-name"
                    className={authLabelClass}
                  >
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

                <LocationFields
                  control={form.control}
                  errors={errors}
                  setValue={form.setValue}
                />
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
                        placeholder="98765 43210"
                        aria-invalid={errors.phone ? true : undefined}
                      />
                    )}
                  />
                  <FieldError errors={[errors.phone]} />
                </Field>
              </FormSection>
            </div>
          ) : (
            <>
              <Controller
                control={form.control}
                name="plan"
                render={({ field }) => (
                  <RegisterPlanStep
                    value={field.value}
                    onChange={field.onChange}
                    disabled={isPending}
                  />
                )}
              />
              {selectedPlan ? (
                <p className="sr-only" aria-live="polite">
                  {selectedPlan.name} plan selected,{" "}
                  {formatInr(selectedPlan.priceYearly)} per year
                </p>
              ) : null}
            </>
          )}
        </div>
      </div>
    </RegisterShell>
  )
}

type RegisterShellProps = {
  children: ReactNode
  scrollRef: React.RefObject<HTMLElement | null>
  stepIndicator?: ReactNode
  footer?: ReactNode
  as?: "div" | "form"
  formProps?: React.ComponentProps<"form">
}

/** Full-screen frame: fixed header, scrolling middle, fixed footer. */
function RegisterShell({
  children,
  scrollRef,
  stepIndicator,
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
          <div className="flex items-center gap-3">
            {stepIndicator}
            <ThemeToggle />
          </div>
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

function StepIndicator({ step }: { step: Step }) {
  return (
    <p className="flex items-center gap-2 text-sm text-muted-foreground">
      <span className="hidden sm:inline">{STEPS[step].label}</span>
      <span className="rounded-full border border-foreground/12 px-2.5 py-0.5 text-xs font-medium text-foreground tabular-nums">
        <span className="sr-only">Step </span>
        {step + 1}/{STEPS.length}
      </span>
    </p>
  )
}

/** Segmented progress bar along the top edge of the footer. */
function ProgressBar({ step }: { step: Step }) {
  return (
    <div
      role="progressbar"
      aria-label="Registration progress"
      aria-valuemin={1}
      aria-valuemax={STEPS.length}
      aria-valuenow={step + 1}
      className="grid h-1 grid-cols-2 gap-1"
    >
      {STEPS.map((item, index) => (
        <span key={item.label} className="overflow-hidden bg-foreground/8">
          <span
            className={cn(
              "block h-full origin-left bg-brand transition-transform duration-500 ease-out motion-reduce:transition-none",
              index <= step ? "scale-x-100" : "scale-x-0",
            )}
          />
        </span>
      ))}
    </div>
  )
}

function FormSection({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <section className="space-y-5">
      <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {title}
      </h2>
      <FieldGroup className="gap-5">{children}</FieldGroup>
    </section>
  )
}

type RegisterIntroProps = {
  step: Step
  /** Entered details, shown as a summary on the plan step. */
  details: RegisterInstituteFormValues | null
  onEdit: () => void
}

const NEXT_STEPS = [
  "We email the owner an activation link",
  "Set a password to activate the account",
  "Finish setting up your institute",
] as const

/**
 * Left column: step label, title and description, a step timeline, and
 * context for the current step (what happens next / summary of details).
 */
function RegisterIntro({ step, details, onEdit }: RegisterIntroProps) {
  const meta = STEPS[step]

  return (
    <aside className="lg:sticky lg:top-12 lg:self-start">
      <p className="text-sm font-medium text-brand">{meta.eyebrow}</p>
      <h1 className="mt-2 text-3xl font-medium tracking-tight text-balance sm:text-4xl">
        {meta.title}
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-pretty text-muted-foreground sm:text-base">
        {meta.description}
      </p>

      <ol className="mt-10 hidden space-y-0 lg:block">
        {STEPS.map((item, index) => {
          const done = index < step
          const active = index === step
          return (
            <li key={item.label} className="relative flex gap-3 pb-6 last:pb-0">
              {index < STEPS.length - 1 ? (
                <span
                  aria-hidden
                  className={cn(
                    "absolute top-7 bottom-1 left-[11px] w-px",
                    done ? "bg-brand/50" : "bg-foreground/10",
                  )}
                />
              ) : null}
              <span
                className={cn(
                  "relative flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium tabular-nums transition-colors duration-300",
                  done && "border-brand bg-brand text-brand-foreground",
                  active && "border-brand text-brand",
                  !done &&
                    !active &&
                    "border-foreground/15 text-muted-foreground",
                )}
              >
                {done ? (
                  <CheckIcon className="size-3.5" strokeWidth={3} />
                ) : (
                  index + 1
                )}
              </span>
              <div className="pt-0.5">
                <p
                  className={cn(
                    "text-sm",
                    active
                      ? "font-medium text-foreground"
                      : "text-muted-foreground",
                  )}
                >
                  {item.label}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {item.summary}
                </p>
              </div>
            </li>
          )
        })}
      </ol>

      <div className="mt-10 hidden rounded-xl border border-foreground/8 bg-muted/40 p-5 lg:block">
        {details ? (
          <>
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Your details
              </p>
              <button
                type="button"
                onClick={onEdit}
                className="inline-flex items-center gap-1 rounded-sm text-xs font-medium text-foreground underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                <PencilIcon className="size-3" />
                Edit
              </button>
            </div>
            <dl className="mt-4 space-y-3 text-sm">
              <SummaryRow icon={Building2Icon} label="Institute">
                {details.institute_name}
                <span className="block text-xs text-muted-foreground">
                  {details.city}, {details.state}
                </span>
              </SummaryRow>
              <SummaryRow icon={UserRoundIcon} label="Owner">
                {details.first_name} {details.last_name}
                <span className="block text-xs break-all text-muted-foreground">
                  {details.email}
                </span>
                <span className="block text-xs text-muted-foreground tabular-nums">
                  {MOBILE_COUNTRY_CODE} {details.phone}
                </span>
              </SummaryRow>
            </dl>
          </>
        ) : (
          <>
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
          </>
        )}
      </div>

      {details ? null : (
        <StudyIllustration className="mt-10 hidden w-full max-w-[17rem] lg:[@media(min-height:860px)]:block" />
      )}
    </aside>
  )
}

function SummaryRow({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon
  label: string
  children: ReactNode
}) {
  return (
    <div className="flex gap-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-background text-foreground/60 ring-1 ring-foreground/8">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <dt className="sr-only">{label}</dt>
        <dd className="font-medium">{children}</dd>
      </div>
    </div>
  )
}
