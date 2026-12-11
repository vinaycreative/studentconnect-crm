"use client"

import { useEffect, useRef, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  ArrowRightIcon,
  Building2Icon,
  CheckCircle2Icon,
  CircleAlertIcon,
  Loader2Icon,
  LockIcon,
  RefreshCwIcon,
} from "lucide-react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"

import {
  getCreateInstituteErrorMessage,
  getInstituteSwitchErrorMessage,
  getOnboardingStatusErrorMessage,
  isInstituteSlugTakenError,
} from "../errors"
import {
  useAdditionalInstituteEligibility,
  type AdditionalInstituteEligibility,
} from "../hooks/use-additional-institute-eligibility"
import { useCreateAdditionalInstitute } from "../hooks/use-create-additional-institute"
import { useInstitute } from "../hooks/use-institute"
import {
  ADDITIONAL_INSTITUTE_ADDRESS_MAX,
  ADDITIONAL_INSTITUTE_BRANCH_CODE_MAX,
  ADDITIONAL_INSTITUTE_BRANCH_NAME_MAX,
  ADDITIONAL_INSTITUTE_DESCRIPTION_MAX,
  ADDITIONAL_INSTITUTE_EMAIL_MAX,
  ADDITIONAL_INSTITUTE_GSTIN_MAX,
  ADDITIONAL_INSTITUTE_LEGAL_NAME_MAX,
  ADDITIONAL_INSTITUTE_NAME_MAX,
  ADDITIONAL_INSTITUTE_OWNER_NAME_MAX,
  ADDITIONAL_INSTITUTE_PLACE_MAX,
  ADDITIONAL_INSTITUTE_POSTAL_CODE_MAX,
  ADDITIONAL_INSTITUTE_SLUG_MAX,
  ADDITIONAL_INSTITUTE_TIMEZONE_MAX,
  createAdditionalInstituteFormSchema,
  toCreateAdditionalInstitutePayload,
} from "../schema"
import type {
  AdditionalInstituteResult,
  CreateAdditionalInstituteFormValues,
} from "../types"

type CreateInstituteSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  eligibility?: AdditionalInstituteEligibility
}

const DEFAULT_VALUES: CreateAdditionalInstituteFormValues = {
  name: "",
  slug: "",
  legal_name: "",
  description: "",
  email: "",
  phone: "",
  gstin: "",
  address: "",
  city: "",
  state: "",
  postal_code: "",
  country_code: "IN",
  timezone: "Asia/Kolkata",
  currency: "INR",
  owner_first_name: "",
  owner_last_name: "",
  default_branch_name: "",
  default_branch_code: "",
}

function getRestrictionCopy(eligibility: AdditionalInstituteEligibility): {
  title: string
  description: string
} {
  const metric = eligibility.institutesLimitMetric
  const quotaDetail =
    metric &&
    !metric.unlimited &&
    metric.used !== null &&
    metric.limit_value !== null
      ? ` (${metric.used} of ${metric.limit_value} institutes used)`
      : ""

  switch (eligibility.restrictionReason) {
    case "onboarding_incomplete":
      return {
        title: "Complete initial onboarding first",
        description: eligibility.onboardingStatus?.pending_institute
          ? `Finish setting up "${eligibility.onboardingStatus.pending_institute.name}" before creating another institute.`
          : "Your account needs at least one active, set-up institute before creating an additional institute.",
      }
    case "quota_exhausted":
      return {
        title: "Institute quota exhausted",
        description: `Your account has reached the maximum number of institutes permitted by your current plan${quotaDetail}.`,
      }
    case "subscription_restricted":
      return {
        title: "Subscription required",
        description:
          "Your owner subscription does not currently permit creating additional institutes. Activate or upgrade your subscription to add another institute.",
      }
    default:
      return {
        title: "Additional institute creation unavailable",
        description:
          "Your authenticated account is not currently eligible to create an additional institute under an active owner subscription.",
      }
  }
}

function CreateInstituteContent({
  onOpenChange,
  eligibility,
}: {
  onOpenChange: (open: boolean) => void
  eligibility: AdditionalInstituteEligibility
}) {
  const { switchInstitute, isSwitching } = useInstitute()
  const createMutation = useCreateAdditionalInstitute()
  const isSubmittingRef = useRef(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [switchError, setSwitchError] = useState<string | null>(null)
  const [isRefreshingEligibility, setIsRefreshingEligibility] = useState(false)
  const [createdResult, setCreatedResult] =
    useState<AdditionalInstituteResult | null>(null)

  const form = useForm<CreateAdditionalInstituteFormValues>({
    resolver: zodResolver(createAdditionalInstituteFormSchema),
    defaultValues: DEFAULT_VALUES,
  })

  const isPending = createMutation.isPending

  async function handleRefreshEligibility() {
    setIsRefreshingEligibility(true)
    try {
      await eligibility.refetch()
    } finally {
      setIsRefreshingEligibility(false)
    }
  }

  async function handleFormSubmit(values: CreateAdditionalInstituteFormValues) {
    if (isSubmittingRef.current || createMutation.isPending) {
      return
    }
    isSubmittingRef.current = true
    setSubmitError(null)

    try {
      const payload = toCreateAdditionalInstitutePayload(values)
      const result = await createMutation.mutateAsync(payload)
      setCreatedResult(result)
      toast.success(`Created institute ${result.institute.name}`)
    } catch (error) {
      const message = getCreateInstituteErrorMessage(error)
      if (isInstituteSlugTakenError(error)) {
        form.setError("slug", { type: "server", message })
      }
      setSubmitError(message)
      toast.error(message)
    } finally {
      isSubmittingRef.current = false
    }
  }

  async function handleSwitchToCreated() {
    if (!createdResult || isSwitching) {
      return
    }
    setSwitchError(null)
    try {
      const outcome = await switchInstitute(createdResult.institute.id)
      if (outcome.switched) {
        onOpenChange(false)
      }
    } catch (error) {
      setSwitchError(getInstituteSwitchErrorMessage(error))
    }
  }

  if (createdResult) {
    const canSwitchToCreated =
      createdResult.institute.status !== "deactivated" &&
      createdResult.owner_membership.status === "active"

    return (
      <>
        <SheetHeader className="border-b pb-4">
          <div className="flex flex-wrap items-center gap-2 pr-8">
            <SheetTitle>Institute created</SheetTitle>
            <Badge className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              {createdResult.institute.status}
            </Badge>
          </div>
          <SheetDescription>
            Your new institute has been provisioned under your existing account
            and added to your institute switcher.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          {switchError ? (
            <Alert
              variant="destructive"
              className="border-destructive/30 bg-destructive/5"
            >
              <CircleAlertIcon />
              <AlertDescription>{switchError}</AlertDescription>
            </Alert>
          ) : null}

          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-4">
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                <CheckCircle2Icon className="size-5" />
              </div>
              <div className="min-w-0 space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  {createdResult.institute.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  Switch to this workspace to receive its scoped access token,
                  authorization, entitlements, and branch context.
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-3 rounded-xl border bg-card p-4 text-sm sm:grid-cols-2">
            <div>
              <p className="text-xs text-muted-foreground">Institute code</p>
              <p className="font-mono font-medium">
                {createdResult.institute.code}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Slug</p>
              <p className="font-mono font-medium">
                {createdResult.institute.slug}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Default branch</p>
              <p className="font-medium">
                {createdResult.default_branch.name}{" "}
                <span className="font-mono text-xs text-muted-foreground">
                  ({createdResult.default_branch.code})
                </span>
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">
                Provisioned roles
              </p>
              <p className="font-medium tabular-nums">
                {createdResult.roles.length}{" "}
                {createdResult.roles.length === 1 ? "role" : "roles"}
              </p>
            </div>
          </div>
        </div>

        <SheetFooter className="border-t pt-4">
          <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={isSwitching}
              onClick={() => onOpenChange(false)}
            >
              Stay in current institute
            </Button>
            {canSwitchToCreated ? (
              <Button
                type="button"
                disabled={isSwitching}
                onClick={() => void handleSwitchToCreated()}
              >
                {isSwitching ? (
                  <Loader2Icon className="animate-spin" />
                ) : (
                  <ArrowRightIcon />
                )}
                Switch to {createdResult.institute.name}
              </Button>
            ) : null}
          </div>
        </SheetFooter>
      </>
    )
  }

  if (eligibility.isChecking && !eligibility.onboardingStatus) {
    return (
      <>
        <SheetHeader className="border-b pb-4">
          <SheetTitle>Create additional institute</SheetTitle>
          <SheetDescription>
            Checking account eligibility for additional institute creation…
          </SheetDescription>
        </SheetHeader>
        <div className="flex-1 space-y-4 px-4 py-4">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-10 w-full rounded-lg" />
        </div>
        <SheetFooter className="border-t pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
        </SheetFooter>
      </>
    )
  }

  if (eligibility.isError && !eligibility.onboardingStatus) {
    return (
      <>
        <SheetHeader className="border-b pb-4">
          <SheetTitle>Create additional institute</SheetTitle>
          <SheetDescription>
            Unable to verify account eligibility right now.
          </SheetDescription>
        </SheetHeader>
        <div className="flex-1 space-y-4 px-4 py-4">
          <Alert
            variant="destructive"
            className="border-destructive/30 bg-destructive/5"
          >
            <CircleAlertIcon />
            <AlertDescription>
              {getOnboardingStatusErrorMessage(eligibility.error)}
            </AlertDescription>
          </Alert>
        </div>
        <SheetFooter className="border-t pt-4">
          <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Close
            </Button>
            <Button
              type="button"
              disabled={isRefreshingEligibility}
              onClick={() => void handleRefreshEligibility()}
            >
              {isRefreshingEligibility ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <RefreshCwIcon />
              )}
              Retry
            </Button>
          </div>
        </SheetFooter>
      </>
    )
  }

  if (!eligibility.canCreate) {
    const restriction = getRestrictionCopy(eligibility)
    const metric = eligibility.institutesLimitMetric

    return (
      <>
        <SheetHeader className="border-b pb-4">
          <div className="flex items-center gap-2 pr-8">
            <SheetTitle>Create additional institute</SheetTitle>
            <Badge variant="secondary">Restricted</Badge>
          </div>
          <SheetDescription>
            Account-level eligibility is checked against onboarding status and
            your owner subscription.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          {submitError ? (
            <Alert
              variant="destructive"
              className="border-destructive/30 bg-destructive/5"
            >
              <CircleAlertIcon />
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}

          <div className="rounded-xl border bg-muted/40 p-4">
            <div className="flex items-start gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-300">
                <LockIcon className="size-4" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold">{restriction.title}</p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {restriction.description}
                </p>
              </div>
            </div>
          </div>

          {metric ? (
            <div className="rounded-xl border bg-card p-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  Owner institute entitlement
                </span>
                <Badge variant={metric.is_enabled ? "secondary" : "outline"}>
                  {metric.is_enabled
                    ? metric.unlimited
                      ? "Unlimited"
                      : metric.tracked &&
                          metric.used !== null &&
                          metric.limit_value !== null
                        ? `${metric.used} / ${metric.limit_value} used`
                        : metric.limit_value !== null
                          ? `Limit ${metric.limit_value}`
                          : "Usage unavailable"
                    : "Disabled"}
                </Badge>
              </div>
            </div>
          ) : null}
        </div>

        <SheetFooter className="border-t pt-4">
          <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Close
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={isRefreshingEligibility}
              onClick={() => void handleRefreshEligibility()}
            >
              {isRefreshingEligibility ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <RefreshCwIcon />
              )}
              Refresh eligibility
            </Button>
          </div>
        </SheetFooter>
      </>
    )
  }

  const limitMetric = eligibility.institutesLimitMetric

  return (
    <>
      <SheetHeader className="border-b pb-4">
        <div className="space-y-1.5 pr-8">
          <div className="flex flex-wrap items-center gap-2">
            <SheetTitle>Create additional institute</SheetTitle>
            {limitMetric ? (
              <Badge variant="secondary" className="tabular-nums">
                {limitMetric.unlimited
                  ? "Unlimited institutes"
                  : limitMetric.used !== null && limitMetric.limit_value !== null
                    ? `${limitMetric.used} / ${limitMetric.limit_value} used`
                    : "Eligible"}
              </Badge>
            ) : null}
          </div>
          <SheetDescription>
            Creates a new institute under your existing account without
            requiring new registration or starting another trial.
          </SheetDescription>
        </div>
      </SheetHeader>

      <form
        id="create-additional-institute-form"
        onSubmit={(event) => {
          void form.handleSubmit((values) => handleFormSubmit(values))(event)
        }}
        className="flex flex-1 flex-col overflow-hidden"
        noValidate
      >
        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
          {submitError ? (
            <Alert
              variant="destructive"
              className="border-destructive/30 bg-destructive/5"
            >
              <CircleAlertIcon />
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}

          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              <Building2Icon className="size-3.5" />
              <span>Institute details</span>
            </div>

            <Field data-invalid={form.formState.errors.name ? true : undefined}>
              <FieldLabel htmlFor="additional-institute-name">
                Institute name
              </FieldLabel>
              <Input
                id="additional-institute-name"
                maxLength={ADDITIONAL_INSTITUTE_NAME_MAX}
                placeholder="e.g. North Campus Academy"
                aria-invalid={form.formState.errors.name ? true : undefined}
                disabled={isPending}
                {...form.register("name")}
              />
              <FieldError errors={[form.formState.errors.name]} />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                data-invalid={form.formState.errors.slug ? true : undefined}
              >
                <FieldLabel htmlFor="additional-institute-slug">
                  URL slug (optional)
                </FieldLabel>
                <Input
                  id="additional-institute-slug"
                  maxLength={ADDITIONAL_INSTITUTE_SLUG_MAX}
                  placeholder="north-campus-academy"
                  className="font-mono text-xs"
                  aria-invalid={form.formState.errors.slug ? true : undefined}
                  disabled={isPending}
                  {...form.register("slug")}
                />
                <FieldDescription>
                  Lowercase letters, numbers, single hyphens. Leave blank to
                  auto-generate.
                </FieldDescription>
                <FieldError errors={[form.formState.errors.slug]} />
              </Field>

              <Field
                data-invalid={
                  form.formState.errors.legal_name ? true : undefined
                }
              >
                <FieldLabel htmlFor="additional-institute-legal-name">
                  Legal name (optional)
                </FieldLabel>
                <Input
                  id="additional-institute-legal-name"
                  maxLength={ADDITIONAL_INSTITUTE_LEGAL_NAME_MAX}
                  placeholder="Registered entity name"
                  aria-invalid={
                    form.formState.errors.legal_name ? true : undefined
                  }
                  disabled={isPending}
                  {...form.register("legal_name")}
                />
                <FieldError errors={[form.formState.errors.legal_name]} />
              </Field>
            </div>

            <Field
              data-invalid={
                form.formState.errors.description ? true : undefined
              }
            >
              <FieldLabel htmlFor="additional-institute-description">
                Description (optional)
              </FieldLabel>
              <Textarea
                id="additional-institute-description"
                rows={2}
                maxLength={ADDITIONAL_INSTITUTE_DESCRIPTION_MAX}
                placeholder="Brief overview of this institute"
                aria-invalid={
                  form.formState.errors.description ? true : undefined
                }
                disabled={isPending}
                {...form.register("description")}
              />
              <FieldError errors={[form.formState.errors.description]} />
            </Field>
          </div>

          <Separator />

          <div className="space-y-4">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Default branch (optional)
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                data-invalid={
                  form.formState.errors.default_branch_name ? true : undefined
                }
              >
                <FieldLabel htmlFor="additional-institute-branch-name">
                  Branch name
                </FieldLabel>
                <Input
                  id="additional-institute-branch-name"
                  maxLength={ADDITIONAL_INSTITUTE_BRANCH_NAME_MAX}
                  placeholder="Main Branch"
                  aria-invalid={
                    form.formState.errors.default_branch_name ? true : undefined
                  }
                  disabled={isPending}
                  {...form.register("default_branch_name")}
                />
                <FieldError
                  errors={[form.formState.errors.default_branch_name]}
                />
              </Field>

              <Field
                data-invalid={
                  form.formState.errors.default_branch_code ? true : undefined
                }
              >
                <FieldLabel htmlFor="additional-institute-branch-code">
                  Branch code
                </FieldLabel>
                <Input
                  id="additional-institute-branch-code"
                  maxLength={ADDITIONAL_INSTITUTE_BRANCH_CODE_MAX}
                  placeholder="MAIN"
                  className="font-mono uppercase"
                  aria-invalid={
                    form.formState.errors.default_branch_code ? true : undefined
                  }
                  disabled={isPending}
                  {...form.register("default_branch_code")}
                />
                <FieldDescription>
                  Defaults to MAIN if left blank.
                </FieldDescription>
                <FieldError
                  errors={[form.formState.errors.default_branch_code]}
                />
              </Field>
            </div>
          </div>

          <Separator />

          <div className="space-y-4">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Contact & location (optional)
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                data-invalid={form.formState.errors.email ? true : undefined}
              >
                <FieldLabel htmlFor="additional-institute-email">
                  Email
                </FieldLabel>
                <Input
                  id="additional-institute-email"
                  type="email"
                  maxLength={ADDITIONAL_INSTITUTE_EMAIL_MAX}
                  placeholder="campus@example.com"
                  aria-invalid={form.formState.errors.email ? true : undefined}
                  disabled={isPending}
                  {...form.register("email")}
                />
                <FieldError errors={[form.formState.errors.email]} />
              </Field>

              <Field
                data-invalid={form.formState.errors.phone ? true : undefined}
              >
                <FieldLabel htmlFor="additional-institute-phone">
                  Phone (E.164)
                </FieldLabel>
                <Input
                  id="additional-institute-phone"
                  type="tel"
                  placeholder="+919876543210"
                  className="tabular-nums"
                  aria-invalid={form.formState.errors.phone ? true : undefined}
                  disabled={isPending}
                  {...form.register("phone")}
                />
                <FieldError errors={[form.formState.errors.phone]} />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                data-invalid={form.formState.errors.gstin ? true : undefined}
              >
                <FieldLabel htmlFor="additional-institute-gstin">
                  GSTIN
                </FieldLabel>
                <Input
                  id="additional-institute-gstin"
                  maxLength={ADDITIONAL_INSTITUTE_GSTIN_MAX}
                  placeholder="Optional tax identifier"
                  className="font-mono uppercase"
                  aria-invalid={form.formState.errors.gstin ? true : undefined}
                  disabled={isPending}
                  {...form.register("gstin")}
                />
                <FieldError errors={[form.formState.errors.gstin]} />
              </Field>

              <Field
                data-invalid={
                  form.formState.errors.postal_code ? true : undefined
                }
              >
                <FieldLabel htmlFor="additional-institute-postal-code">
                  Postal code
                </FieldLabel>
                <Input
                  id="additional-institute-postal-code"
                  maxLength={ADDITIONAL_INSTITUTE_POSTAL_CODE_MAX}
                  placeholder="411001"
                  className="tabular-nums"
                  aria-invalid={
                    form.formState.errors.postal_code ? true : undefined
                  }
                  disabled={isPending}
                  {...form.register("postal_code")}
                />
                <FieldError errors={[form.formState.errors.postal_code]} />
              </Field>
            </div>

            <Field
              data-invalid={form.formState.errors.address ? true : undefined}
            >
              <FieldLabel htmlFor="additional-institute-address">
                Address
              </FieldLabel>
              <Input
                id="additional-institute-address"
                maxLength={ADDITIONAL_INSTITUTE_ADDRESS_MAX}
                placeholder="Street, building or landmark"
                aria-invalid={form.formState.errors.address ? true : undefined}
                disabled={isPending}
                {...form.register("address")}
              />
              <FieldError errors={[form.formState.errors.address]} />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                data-invalid={form.formState.errors.city ? true : undefined}
              >
                <FieldLabel htmlFor="additional-institute-city">
                  City
                </FieldLabel>
                <Input
                  id="additional-institute-city"
                  maxLength={ADDITIONAL_INSTITUTE_PLACE_MAX}
                  placeholder="Pune"
                  aria-invalid={form.formState.errors.city ? true : undefined}
                  disabled={isPending}
                  {...form.register("city")}
                />
                <FieldError errors={[form.formState.errors.city]} />
              </Field>

              <Field
                data-invalid={form.formState.errors.state ? true : undefined}
              >
                <FieldLabel htmlFor="additional-institute-state">
                  State
                </FieldLabel>
                <Input
                  id="additional-institute-state"
                  maxLength={ADDITIONAL_INSTITUTE_PLACE_MAX}
                  placeholder="Maharashtra"
                  aria-invalid={form.formState.errors.state ? true : undefined}
                  disabled={isPending}
                  {...form.register("state")}
                />
                <FieldError errors={[form.formState.errors.state]} />
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Field
                data-invalid={
                  form.formState.errors.country_code ? true : undefined
                }
              >
                <FieldLabel htmlFor="additional-institute-country">
                  Country
                </FieldLabel>
                <Input
                  id="additional-institute-country"
                  maxLength={2}
                  placeholder="IN"
                  className="font-mono uppercase"
                  aria-invalid={
                    form.formState.errors.country_code ? true : undefined
                  }
                  disabled={isPending}
                  {...form.register("country_code")}
                />
                <FieldError errors={[form.formState.errors.country_code]} />
              </Field>

              <Field
                data-invalid={form.formState.errors.timezone ? true : undefined}
              >
                <FieldLabel htmlFor="additional-institute-timezone">
                  Timezone
                </FieldLabel>
                <Input
                  id="additional-institute-timezone"
                  maxLength={ADDITIONAL_INSTITUTE_TIMEZONE_MAX}
                  placeholder="Asia/Kolkata"
                  aria-invalid={
                    form.formState.errors.timezone ? true : undefined
                  }
                  disabled={isPending}
                  {...form.register("timezone")}
                />
                <FieldError errors={[form.formState.errors.timezone]} />
              </Field>

              <Field
                data-invalid={form.formState.errors.currency ? true : undefined}
              >
                <FieldLabel htmlFor="additional-institute-currency">
                  Currency
                </FieldLabel>
                <Input
                  id="additional-institute-currency"
                  maxLength={3}
                  placeholder="INR"
                  className="font-mono uppercase"
                  aria-invalid={
                    form.formState.errors.currency ? true : undefined
                  }
                  disabled={isPending}
                  {...form.register("currency")}
                />
                <FieldError errors={[form.formState.errors.currency]} />
              </Field>
            </div>
          </div>

          <Separator />

          <div className="space-y-4">
            <div className="space-y-0.5">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Owner display name (optional)
              </p>
              <p className="text-xs text-muted-foreground">
                Uses your existing authenticated account without creating a new
                login.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                data-invalid={
                  form.formState.errors.owner_first_name ? true : undefined
                }
              >
                <FieldLabel htmlFor="additional-institute-owner-first">
                  First name
                </FieldLabel>
                <Input
                  id="additional-institute-owner-first"
                  maxLength={ADDITIONAL_INSTITUTE_OWNER_NAME_MAX}
                  placeholder="Optional"
                  aria-invalid={
                    form.formState.errors.owner_first_name ? true : undefined
                  }
                  disabled={isPending}
                  {...form.register("owner_first_name")}
                />
                <FieldError errors={[form.formState.errors.owner_first_name]} />
              </Field>

              <Field
                data-invalid={
                  form.formState.errors.owner_last_name ? true : undefined
                }
              >
                <FieldLabel htmlFor="additional-institute-owner-last">
                  Last name
                </FieldLabel>
                <Input
                  id="additional-institute-owner-last"
                  maxLength={ADDITIONAL_INSTITUTE_OWNER_NAME_MAX}
                  placeholder="Optional"
                  aria-invalid={
                    form.formState.errors.owner_last_name ? true : undefined
                  }
                  disabled={isPending}
                  {...form.register("owner_last_name")}
                />
                <FieldError errors={[form.formState.errors.owner_last_name]} />
              </Field>
            </div>
          </div>
        </div>

        <SheetFooter className="border-t pt-4">
          <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? <Loader2Icon className="animate-spin" /> : null}
              Create institute
            </Button>
          </div>
        </SheetFooter>
      </form>
    </>
  )
}

export function CreateInstituteSheet({
  open,
  onOpenChange,
  eligibility: externalEligibility,
}: CreateInstituteSheetProps) {
  const internalEligibility = useAdditionalInstituteEligibility({
    enabled: !externalEligibility,
  })
  const eligibility = externalEligibility ?? internalEligibility
  const refetchRef = useRef(eligibility.refetch)

  useEffect(() => {
    refetchRef.current = eligibility.refetch
  }, [eligibility.refetch])

  useEffect(() => {
    if (open) {
      void refetchRef.current()
    }
  }, [open])

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-xl">
        {open ? (
          <CreateInstituteContent
            onOpenChange={onOpenChange}
            eligibility={eligibility}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
