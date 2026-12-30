"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  CheckIcon,
  CircleAlertIcon,
  CopyIcon,
  ExternalLinkIcon,
  GlobeIcon,
  Loader2Icon,
  LockKeyholeIcon,
  PaletteIcon,
  RefreshCwIcon,
  SparklesIcon,
  BookOpenIcon,
  EyeIcon,
  ShieldAlertIcon,
} from "lucide-react"
import { useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import { PageHeader } from "@/components/shared/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuthorization, useInstitute, useInstituteEntitlements } from "@/features/institutes"
import { ResourceQuotaBadge } from "@/features/subscriptions"
import { HttpError } from "@/lib/http"

import { getWebsiteAvailabilityReason, getWebsiteErrorMessage, getWebsiteSlugFeedback } from "../errors"
import { useInitializeWebsite, useUnpublishWebsite, useUpdateWebsiteSlug } from "../hooks/use-website-mutations"
import { useWebsiteDomainsSummary, useWebsiteOverview, useWebsiteSlugAvailability } from "../hooks/use-website-queries"
import { websiteSlugFormSchema, websiteSlugSchema } from "../schema"
import type { WebsiteSlugFormInput, WebsiteStatus } from "../types"

function WebsiteOverviewSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading website overview">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2"><Skeleton className="h-7 w-48" /><Skeleton className="h-4 w-72" /></div>
        <Skeleton className="h-8 w-28" />
      </div>
      <Card><CardHeader><Skeleton className="h-5 w-40" /><Skeleton className="h-4 w-64" /></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2"><Skeleton className="h-20" /><Skeleton className="h-20" /></CardContent></Card>
      <Card><CardHeader><Skeleton className="h-5 w-36" /></CardHeader><CardContent className="space-y-3"><Skeleton className="h-5 w-full" /><Skeleton className="h-5 w-3/4" /></CardContent></Card>
    </div>
  )
}

function formatDate(value: string | null): string {
  if (!value) return "Not published"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "Not available"
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date)
}

function statusLabel(status: WebsiteStatus): string {
  if (status === "draft") return "Draft"
  if (status === "published") return "Published"
  return "Unpublished"
}

function AvailabilityBadge({ available }: { available: boolean }) {
  return available ? (
    <Badge className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">Publicly available</Badge>
  ) : <Badge variant="secondary">Not publicly available</Badge>
}

function getSlugFieldError(error: unknown): string {
  if (error instanceof HttpError && error.code === "WEBSITE_SLUG_TAKEN") {
    return "That address was claimed before the change completed. Choose another address."
  }
  return getWebsiteErrorMessage(error)
}

function WebsiteSlugDialog({
  open,
  onOpenChange,
  mode,
  instituteId,
  instituteName,
  currentSlug,
  defaultDomainSuffix,
  onComplete,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: "initialize" | "update"
  instituteId: string
  instituteName: string
  currentSlug?: string
  defaultDomainSuffix: string
  onComplete: () => void
}) {
  const [debouncedSlug, setDebouncedSlug] = useState("")
  const [submitError, setSubmitError] = useState<string | null>(null)
  const initializeMutation = useInitializeWebsite()
  const updateMutation = useUpdateWebsiteSlug()
  const mutationPending = initializeMutation.isPending || updateMutation.isPending
  const form = useForm<WebsiteSlugFormInput>({
    resolver: zodResolver(websiteSlugFormSchema),
    defaultValues: { slug: currentSlug ?? "" },
    mode: "onChange",
  })
  const input = useWatch({ control: form.control, name: "slug" }) ?? ""

  useEffect(() => {
    if (!open) return
    const parsed = websiteSlugSchema.safeParse(input)
    if (!parsed.success) return
    const timer = window.setTimeout(() => setDebouncedSlug(parsed.data), 350)
    return () => window.clearTimeout(timer)
  }, [input, open])

  const parsedCurrentSlug = websiteSlugSchema.safeParse(input)
  const checkedSlug = parsedCurrentSlug.success && parsedCurrentSlug.data === debouncedSlug
    ? debouncedSlug
    : null
  const availabilityQuery = useWebsiteSlugAvailability(open ? checkedSlug : null)
  const feedback = getWebsiteSlugFeedback({
    input,
    debouncedSlug,
    isChecking: availabilityQuery.isPending || availabilityQuery.isFetching,
    isError: availabilityQuery.isError,
    result: availabilityQuery.data,
  })

  async function onSubmit(values: WebsiteSlugFormInput) {
    if (feedback.state !== "available") return
    setSubmitError(null)
    try {
      const slug = websiteSlugFormSchema.parse(values).slug
      if (mode === "initialize") {
        await initializeMutation.mutateAsync({ instituteId, slug })
        toast.success("Website created")
      } else {
        await updateMutation.mutateAsync({ instituteId, slug })
        toast.success("Website address updated")
      }
      onOpenChange(false)
      onComplete()
    } catch (error) {
      setSubmitError(getSlugFieldError(error))
      if (error instanceof HttpError && error.code === "WEBSITE_SLUG_TAKEN") {
        void availabilityQuery.refetch()
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!mutationPending) onOpenChange(next) }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{mode === "initialize" ? "Create your institute website" : "Change website address"}</DialogTitle>
          <DialogDescription>
            {mode === "initialize"
              ? "Choose your institute's website address. It becomes locked after the website is first published."
              : "Choose a new address before the website is published for the first time."}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)} noValidate>
          {mode === "initialize" ? (
            <div className="space-y-2">
              <Label htmlFor="website-institute-name">Institute name</Label>
              <Input id="website-institute-name" value={instituteName} readOnly aria-readonly="true" className="bg-muted/60" />
            </div>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="website-slug">Website address <span className="text-destructive">*</span></Label>
            <div className="flex h-10 items-center overflow-hidden rounded-lg border border-input bg-background shadow-xs focus-within:ring-3 focus-within:ring-ring/50">
              <Input
                id="website-slug"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-invalid={Boolean(form.formState.errors.slug)}
                disabled={mutationPending}
                className="h-full min-w-0 flex-1 rounded-none border-0 bg-transparent shadow-none focus-visible:ring-0"
                {...form.register("slug", { onChange: () => setSubmitError(null) })}
              />
              <span className="shrink-0 px-3 text-sm text-muted-foreground">.{defaultDomainSuffix}</span>
            </div>
            <p className="text-xs text-muted-foreground">Use 3–63 lowercase letters, numbers, and hyphens. Start and end with a letter or number.</p>
            {form.formState.errors.slug ? <p className="text-xs text-destructive">{form.formState.errors.slug.message}</p> : null}
            {feedback.message ? (
              <div className="flex items-center justify-between gap-2 text-xs" aria-live="polite">
                <span className={feedback.state === "available" ? "text-emerald-700 dark:text-emerald-300" : feedback.state === "checking" || feedback.state === "waiting" ? "text-muted-foreground" : "text-destructive"}>
                  {feedback.state === "checking" ? <Loader2Icon className="mr-1 inline size-3 animate-spin" /> : feedback.state === "available" ? <CheckIcon className="mr-1 inline size-3" /> : null}
                  {feedback.message}
                </span>
                {feedback.state === "error" ? <Button type="button" size="xs" variant="ghost" onClick={() => void availabilityQuery.refetch()}>Retry</Button> : null}
              </div>
            ) : null}
          </div>
          {submitError ? <Alert variant="destructive"><CircleAlertIcon /><AlertTitle>Website change failed</AlertTitle><AlertDescription>{submitError}</AlertDescription></Alert> : null}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={mutationPending} onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={mutationPending || !form.formState.isValid || feedback.state !== "available"}>
              {mutationPending ? <Loader2Icon className="animate-spin" /> : null}
              {mode === "initialize" ? "Create website" : "Save address"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function WebsiteWorkspaceForInstitute({ instituteId, instituteName }: { instituteId: string; instituteName: string }) {
  const [slugDialog, setSlugDialog] = useState<"initialize" | "update" | null>(null)
  const [unpublishOpen, setUnpublishOpen] = useState(false)
  const [unpublishError, setUnpublishError] = useState<unknown>(null)
  const overviewQuery = useWebsiteOverview()
  const overview = overviewQuery.data
  const website = overview?.website ?? null
  const defaultDomainSuffix = overview?.default_domain_suffix ?? "studentconnect.com"
  const domainsQuery = useWebsiteDomainsSummary({ enabled: Boolean(overview?.configured && website) })
  const { hasPermission } = useAuthorization()
  const { businessOperationsEnabled, subscriptionStatus } = useInstituteEntitlements()
  const unpublishMutation = useUnpublishWebsite()

  async function copyAddress(address: string) {
    try {
      await navigator.clipboard.writeText(address)
      toast.success("Website address copied")
    } catch {
      toast.error("Could not copy the website address. Select and copy it instead.")
    }
  }

  if (overviewQuery.isPending) return <WebsiteOverviewSkeleton />
  if (overviewQuery.isError || !overview) {
    return (
      <div className="space-y-6">
        <PageHeader title="Website Overview" description="Manage your institute website identity and availability." />
        <Alert variant="destructive"><CircleAlertIcon /><AlertTitle>Website overview could not be loaded</AlertTitle><AlertDescription className="flex flex-wrap items-center justify-between gap-3"><span>{overviewQuery.error instanceof Error ? overviewQuery.error.message : "The request failed."}</span><Button size="sm" variant="outline" onClick={() => void overviewQuery.refetch()}><RefreshCwIcon />Try again</Button></AlertDescription></Alert>
      </div>
    )
  }

  const canManageWebsite = hasPermission("website.manage") && businessOperationsEnabled
  const canInitialize = canManageWebsite && overview.permitted_actions.initialize
  const canEditSlug = canManageWebsite && overview.permitted_actions.manage_identity && Boolean(website && !website.first_published_at)
  const canUnpublish = Boolean(businessOperationsEnabled && website?.status === "published" && overview.permitted_actions.unpublish && hasPermission("website.read") && hasPermission("website.unpublish"))
  const available = overview.effective_availability.available
  const isSubscriptionSuspended = !available && overview.effective_availability.reason === "subscription_unavailable"
  const effectiveHostname = domainsQuery.data?.effective_primary_hostname ?? null
  const publicAddressReady = Boolean(
    available && domainsQuery.data?.website_available && effectiveHostname
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Website Overview"
        description={`Manage ${instituteName}'s website identity and availability.`}
        actions={<div className="flex flex-wrap items-center gap-2"><ResourceQuotaBadge featureKey="storage.bytes.limit" label="Storage" /><Button size="sm" variant="outline" onClick={() => { void overviewQuery.refetch(); if (website) void domainsQuery.refetch() }}><RefreshCwIcon />Refresh</Button></div>}
      />

      {!overview.entitlement.enabled ? (
        <Alert><LockKeyholeIcon /><AlertTitle>Website entitlement unavailable</AlertTitle><AlertDescription>Website configuration is preserved. Initialization and identity changes require the website entitlement and an eligible active subscription or trial.</AlertDescription></Alert>
      ) : null}

      {!overview.configured || !website ? (
        <Card className="overflow-hidden">
          <CardContent className="relative flex min-h-[360px] flex-col items-center justify-center px-6 py-12 text-center sm:px-12">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,var(--primary)/0.09,transparent_55%)]" />
            <div aria-hidden="true" className="relative mb-5 flex h-28 w-48 flex-col justify-between rounded-xl border bg-background p-3 shadow-lg shadow-primary/10">
              <div className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-destructive/70" /><span className="size-2 rounded-full bg-amber-400" /><span className="size-2 rounded-full bg-emerald-500" /></div>
              <div className="rounded-lg bg-primary/10 p-3 text-left"><div className="h-2 w-20 rounded-full bg-primary/60" /><div className="mt-2 h-1.5 w-28 rounded-full bg-primary/30" /><div className="mt-1.5 h-1.5 w-16 rounded-full bg-primary/30" /></div>
              <div className="grid grid-cols-3 gap-2"><span className="h-2 rounded bg-muted" /><span className="h-2 rounded bg-muted" /><span className="h-2 rounded bg-muted" /></div>
            </div>
            <h2 className="relative text-2xl font-semibold tracking-tight">Create your institute website</h2>
            <p className="relative mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">Showcase your courses, faculty and achievements. Reach more students and receive admission enquiries directly in your CRM.</p>
            {canInitialize ? <Button className="relative mt-6" onClick={() => setSlugDialog("initialize")}><SparklesIcon />Get started</Button> : <p className="relative mt-6 text-sm text-muted-foreground">Website setup is currently restricted for this institute. Ask an administrator to review website access and subscription eligibility.</p>}
            <p className="relative mt-3 text-xs text-muted-foreground">No separate hosting setup is required for your default website.</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 space-y-2">
                <CardTitle className="text-2xl">{instituteName}</CardTitle>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                  {publicAddressReady && domainsQuery.data?.effective_primary_url ? <a className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline" href={domainsQuery.data.effective_primary_url} target="_blank" rel="noopener noreferrer"><ExternalLinkIcon className="size-4" />{domainsQuery.data.effective_primary_url}</a> : <span className="font-mono text-muted-foreground">{website.default_website_url}</span>}
                  <Button size="icon-xs" variant="ghost" aria-label="Copy website address" onClick={() => void copyAddress(domainsQuery.data?.effective_primary_url ?? website.default_website_url)}><CopyIcon /></Button>
                  {canEditSlug ? <Button size="xs" variant="ghost" onClick={() => setSlugDialog("update")}>Edit address</Button> : null}
                </div>
              </div>
              <div className="flex flex-wrap gap-2"><Badge variant={website.status === "published" ? "default" : "secondary"}>{statusLabel(website.status)}</Badge><AvailabilityBadge available={available} /></div>
            </CardHeader>
            <CardContent className="space-y-5">
              {!available ? (
                <Alert>
                  <CircleAlertIcon />
                  <AlertTitle>
                    {isSubscriptionSuspended
                      ? "Website temporarily suspended"
                      : "Website is not publicly available"}
                  </AlertTitle>
                  <AlertDescription>
                    {isSubscriptionSuspended && subscriptionStatus === "expired"
                      ? "Your subscription has expired. Your website content and domain configuration are preserved."
                      : getWebsiteAvailabilityReason(overview.effective_availability.reason)}
                  </AlertDescription>
                </Alert>
              ) : null}
              {hasPermission("website.manage") ? null : (
                <Alert><LockKeyholeIcon /><AlertTitle>View-only access</AlertTitle><AlertDescription>You can view this website, but your role cannot initialize or change its address.</AlertDescription></Alert>
              )}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div className="flex min-w-0 items-center gap-3 rounded-xl border bg-card p-4"><div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><GlobeIcon className="size-5" /></div><div className="min-w-0"><p className="text-xs text-muted-foreground">Website status</p><p className="font-semibold">{statusLabel(website.status)}</p></div></div>
                <div className="flex min-w-0 items-center gap-3 rounded-xl border bg-card p-4"><div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"><RefreshCwIcon className="size-5" /></div><div className="min-w-0"><p className="text-xs text-muted-foreground">Last published</p><p className="font-semibold">{formatDate(website.published_at)}</p></div></div>
                <div className="flex min-w-0 items-center gap-3 rounded-xl border bg-card p-4"><div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"><GlobeIcon className="size-5" /></div><div className="min-w-0"><p className="text-xs text-muted-foreground">Custom domain</p><p className="font-semibold">{domainsQuery.isPending ? "Loading…" : domainsQuery.data?.domains.some((domain) => domain.active) ? "Connected" : "Not connected"}</p></div></div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/20 p-3">
                <div><p className="text-sm font-medium">Domain management</p><p className="text-xs text-muted-foreground">Connect a custom domain, review DNS status, or change the effective hostname.</p></div>
                <Button size="sm" variant="outline" render={<Link href="/website/domains" />}>Manage domains<GlobeIcon /></Button>
              </div>
              {website.status === "published" ? <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"><div><p className="text-sm font-medium">Publication lifecycle</p><p className="text-xs text-muted-foreground">Draft revision {website.draft_revision} · Published revision {website.published_revision ?? "Unavailable"}{website.has_unpublished_changes ? " · Draft has unpublished changes" : " · Draft matches published revision"}</p></div>{canUnpublish ? <Button size="sm" variant="outline" onClick={() => { setUnpublishError(null); setUnpublishOpen(true) }}>Unpublish website</Button> : null}</div> : null}
              <div className="rounded-xl border p-4 sm:p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                  <div><h3 className="font-semibold">Get your website ready</h3><p className="mt-1 text-sm text-muted-foreground">Your website identity is set up. Continue with the remaining setup steps as they become available.</p></div>
                  <div className="shrink-0 text-sm font-medium text-muted-foreground">1 of 4 completed</div>
                </div>
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full w-1/4 rounded-full bg-emerald-500" /></div>
                <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <li className="flex items-start gap-3"><span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white"><CheckIcon className="size-4" /></span><div><p className="text-sm font-semibold">Create website</p><p className="text-xs text-emerald-700 dark:text-emerald-300">Completed</p></div></li>
                  <li className="flex items-start gap-3"><span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border text-muted-foreground"><PaletteIcon className="size-3.5" /></span><div><p className="text-sm font-semibold">Customize &amp; design</p><p className="text-xs text-muted-foreground">Branding and layout</p></div></li>
                  <li className="flex items-start gap-3"><span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border text-muted-foreground"><BookOpenIcon className="size-3.5" /></span><div><p className="text-sm font-semibold">Add public content</p><p className="text-xs text-muted-foreground">Courses, faculty and branches</p></div></li>
                  <li className="flex items-start gap-3"><span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border text-muted-foreground"><EyeIcon className="size-3.5" /></span><div><p className="text-sm font-semibold">Preview &amp; publish</p><p className="text-xs text-muted-foreground">Review and go live</p></div></li>
                </ol>
                <div className="mt-5 flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-muted-foreground">Draft revision {website.draft_revision}{website.published_revision !== null ? ` · Published revision ${website.published_revision}` : ""}{website.has_unpublished_changes ? " · Unpublished changes" : ""}</p>
                  <Button variant="outline" render={<Link href="/website/editor" />}>Customize website<SparklesIcon /></Button>
                  {hasPermission("website.content.read") ? <Button variant="outline" render={<Link href="/website/content" />}>Manage public content<BookOpenIcon /></Button> : null}
                </div>
              </div>
              {domainsQuery.isError ? <Alert variant="destructive"><CircleAlertIcon /><AlertTitle>Domain details could not be loaded</AlertTitle><AlertDescription className="flex flex-wrap items-center justify-between gap-3"><span>{domainsQuery.error instanceof Error ? domainsQuery.error.message : "The request failed."}</span><Button size="xs" variant="outline" onClick={() => void domainsQuery.refetch()}>Retry</Button></AlertDescription></Alert> : null}
              {domainsQuery.data?.domains.length ? <ul className="space-y-1 text-sm text-muted-foreground">{domainsQuery.data.domains.map((domain) => <li key={domain.id} className="flex flex-wrap items-center justify-between gap-2"><span className="break-all">{domain.hostname}</span><Badge variant={domain.active ? "outline" : "secondary"}>{domain.status}</Badge></li>)}</ul> : null}
            </CardContent>
          </Card>
        </>
      )}

      {slugDialog ? (
        <WebsiteSlugDialog
          key={`${instituteId}-${slugDialog}-${website?.slug ?? "new"}`}
          open
          onOpenChange={(open) => { if (!open) setSlugDialog(null) }}
          mode={slugDialog}
          instituteId={instituteId}
          instituteName={instituteName}
          currentSlug={slugDialog === "update" ? website?.slug : undefined}
          defaultDomainSuffix={defaultDomainSuffix}
          onComplete={() => { setSlugDialog(null); void overviewQuery.refetch(); void domainsQuery.refetch() }}
        />
      ) : null}
      <Dialog open={unpublishOpen} onOpenChange={(open) => { if (!unpublishMutation.isPending) setUnpublishOpen(open) }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Unpublish this website?</DialogTitle><DialogDescription>Public serving will stop when the backend and deployment apply this lifecycle change.</DialogDescription></DialogHeader>
          <div className="space-y-3 text-sm"><p>Unpublishing preserves the saved draft, published snapshot history, domains, website settings, public content, and media. You can review and publish a later draft again.</p><div className="rounded-lg border bg-muted/20 p-3"><p><strong>Website:</strong> {instituteName}</p><p className="mt-1 break-all"><strong>Effective hostname:</strong> {effectiveHostname ?? website?.default_hostname}</p><p className="mt-1"><strong>Current published revision:</strong> {website?.published_revision ?? "Unavailable"}</p></div></div>
          {unpublishError ? <Alert variant="destructive"><CircleAlertIcon /><AlertTitle>Unpublish was not confirmed</AlertTitle><AlertDescription>{getWebsiteErrorMessage(unpublishError, "The backend rejected the unpublish request.")}</AlertDescription></Alert> : null}
          <DialogFooter><Button variant="outline" disabled={unpublishMutation.isPending} onClick={() => setUnpublishOpen(false)}>Cancel</Button><Button variant="destructive" disabled={!website || unpublishMutation.isPending} onClick={async () => { if (!website) return; setUnpublishError(null); try { await unpublishMutation.mutateAsync({ instituteId, expectedRevision: website.draft_revision }); setUnpublishOpen(false); toast.success("Website unpublication confirmed"); await Promise.all([overviewQuery.refetch(), domainsQuery.refetch()]) } catch (error) { setUnpublishError(error) } }}>{unpublishMutation.isPending ? <Loader2Icon className="animate-spin" /> : <ShieldAlertIcon />}{unpublishMutation.isPending ? "Unpublishing…" : "Confirm unpublish"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export function WebsiteWorkspaceView() {
  const { instituteId, activeInstitute, isReady, isSwitching } = useInstitute()
  if (!isReady || isSwitching || !instituteId) return <WebsiteOverviewSkeleton />
  return <WebsiteWorkspaceForInstitute key={instituteId} instituteId={instituteId} instituteName={activeInstitute?.name ?? "your institute"} />
}
