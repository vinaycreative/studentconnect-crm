"use client"

import { useState } from "react"
import Link from "next/link"
import { CheckIcon, CircleAlertIcon, CopyIcon, ExternalLinkIcon, GlobeIcon, LoaderCircleIcon, LockKeyholeIcon, PlusIcon, RefreshCwIcon, ShieldCheckIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuthorization, useInstitute, useInstituteEntitlements } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import { getWebsiteErrorMessage } from "../errors"
import { useCreateWebsiteDomain, useDisconnectWebsiteDomain, useSelectWebsitePrimaryDomain, useVerifyWebsiteDomain } from "../hooks/use-website-mutations"
import { useWebsiteDomainDetails, useWebsiteDomainsSummary, useWebsiteOverview } from "../hooks/use-website-queries"
import type { WebsiteDomainStatus } from "../domain-schema"
import { validateWebsiteCustomHostname } from "../domain-schema"

const statusLabels: Record<WebsiteDomainStatus, string> = {
  pending_verification: "Ownership verification needed",
  pending_dns: "DNS routing needed",
  provisioning_ssl: "SSL provisioning",
  active: "Active",
  error: "Needs attention",
  disconnected: "Disconnected",
}

function errorMessage(error: unknown) {
  if (error instanceof HttpError) {
    const messages: Record<string, string> = {
      WEBSITE_DOMAIN_INVALID: "Enter a supported domain hostname without a URL or path.",
      WEBSITE_DOMAIN_UNAVAILABLE: "This hostname is reserved or already connected. Check it and try again.",
      WEBSITE_DOMAIN_LIMIT_REACHED: "The website supports one custom hostname, or a matching root and www pair.",
      WEBSITE_DOMAIN_CLEANUP_PENDING: "Provider cleanup is still pending for this hostname. Retry after it completes.",
      WEBSITE_CUSTOM_DOMAIN_UNAVAILABLE: "Custom domains are unavailable under the current subscription.",
      WEBSITE_DOMAIN_INTEGRATION_UNAVAILABLE: "Custom domain setup is not configured on the website provider yet.",
      WEBSITE_DOMAIN_PROVIDER_RATE_LIMITED: "The domain provider is rate limited. Wait before checking again.",
      WEBSITE_DOMAIN_PROVIDER_CONFLICT: "The provider reports this domain is assigned elsewhere.",
      WEBSITE_DOMAIN_PROVIDER_CONFIGURATION_ERROR: "The website provider configuration needs administrator attention.",
      WEBSITE_DOMAIN_NOT_ELIGIBLE: "Only a fully verified and active domain can become primary.",
      WEBSITE_DOMAIN_DISCONNECTED: "This domain has been disconnected. Add it again to start fresh verification.",
    }
    return messages[error.code ?? ""] ?? getWebsiteErrorMessage(error)
  }
  return error instanceof Error ? error.message : "The domain request failed. Try again."
}

function statusVariant(status: WebsiteDomainStatus): "default" | "secondary" | "destructive" | "outline" {
  if (status === "active") return "default"
  if (status === "error") return "destructive"
  if (status === "pending_verification" || status === "pending_dns" || status === "provisioning_ssl") return "secondary"
  return "outline"
}

function CheckState({ label, ready }: { label: string; ready: boolean }) {
  return <div className="flex items-center gap-2 text-sm"><span className={ready ? "text-emerald-600" : "text-muted-foreground"}>{ready ? <CheckIcon className="size-4" /> : <span aria-hidden="true" className="inline-block size-3 rounded-full border-2" />}</span><span>{label}: {ready ? "Ready" : "Pending"}</span></div>
}

function DnsInstructionRow({ record, onCopy }: { record: { type: string; name: string; value: string | null; purpose: string; verified?: boolean; name_format: string }; onCopy: (value: string) => void }) {
  const purpose = record.purpose === "studentconnect_ownership" ? "StudentConnect ownership" : record.purpose === "vercel_verification" ? "Provider verification" : "Website routing"
  return <div className="rounded-lg border p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><Badge variant="outline">{record.type}</Badge><span className="text-xs text-muted-foreground">{purpose}</span>{record.verified ? <Badge variant="secondary">Verified</Badge> : null}</div>{record.value ? <Button size="xs" variant="ghost" onClick={() => onCopy(record.value!)}><CopyIcon/>Copy value</Button> : null}</div><dl className="mt-3 grid gap-2 text-sm sm:grid-cols-[90px_1fr]"><dt className="text-muted-foreground">Name / host</dt><dd className="break-all font-mono text-xs">{record.name}<span className="ml-1 font-sans text-muted-foreground">({record.name_format === "absolute" ? "absolute" : "relative to DNS zone"})</span></dd><dt className="text-muted-foreground">Value</dt><dd className="break-all font-mono text-xs">{record.value ?? "No current value"}</dd></dl></div>
}

function DomainDnsInstructions({ domainId, instituteId, onClose }: { domainId: string; instituteId: string; onClose: () => void }) {
  const detailQuery = useWebsiteDomainDetails(domainId)
  const verify = useVerifyWebsiteDomain()
  const domain = detailQuery.data

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      toast.success("DNS value copied")
    } catch {
      toast.error("Could not copy this value. Select and copy it instead.")
    }
  }

  return <Dialog open onOpenChange={(open) => { if (!open && !verify.isPending) onClose() }}>
    <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-2xl">
      <DialogHeader><DialogTitle>DNS setup for {domain?.hostname ?? "custom domain"}</DialogTitle><DialogDescription>Add the backend-provided records at your DNS provider. Keep unrelated email and service records. Verification checks ownership, routing and HTTPS separately.</DialogDescription></DialogHeader>
      {detailQuery.isPending ? <div className="space-y-3" aria-busy="true"><div className="h-5 w-2/3 animate-pulse rounded bg-muted"/><div className="h-24 animate-pulse rounded-lg bg-muted"/></div> : null}
      {detailQuery.isError ? <Alert variant="destructive"><CircleAlertIcon/><AlertTitle>Domain details could not be loaded</AlertTitle><AlertDescription>{errorMessage(detailQuery.error)} <Button size="xs" variant="outline" onClick={() => void detailQuery.refetch()}>Retry</Button></AlertDescription></Alert> : null}
      {domain ? <div className="space-y-4">
        <div className="rounded-lg border p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="font-medium">{domain.hostname}</p><p className="text-xs text-muted-foreground">{domain.provider.status_is_last_known ? "Status reflects the last backend verification." : "Current backend status."}</p></div><Badge variant={statusVariant(domain.status)}>{statusLabels[domain.status]}</Badge></div><div className="mt-3 grid gap-2 sm:grid-cols-3"><CheckState label="Ownership" ready={domain.provider.ownership_verified}/><CheckState label="DNS routing" ready={domain.provider.dns_routing_verified}/><CheckState label="HTTPS / SSL" ready={domain.provider.https_ready}/></div></div>
        {domain.provider.error_code ? <Alert variant="destructive"><CircleAlertIcon/><AlertTitle>{domain.provider.cleanup_pending ? "Provider cleanup pending" : "Last verification error"}</AlertTitle><AlertDescription>{domain.provider.error_code}. {domain.provider.cleanup_pending ? "The domain is disconnected locally; provider removal is not confirmed. The hostname remains reserved until cleanup completes." : "Review the DNS records and check status again. This code is supplied by the backend."}</AlertDescription></Alert> : null}
        <div className="space-y-2"><h3 className="text-sm font-semibold">DNS records</h3>{domain.provider.dns_instructions.length ? domain.provider.dns_instructions.map((record, index) => <DnsInstructionRow key={`${record.purpose}-${record.type}-${record.name}-${index}`} record={record} onCopy={(value) => void copy(value)} />) : <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">The backend has not returned DNS instructions yet. Check status again after completing ownership verification.</p>}</div>
        {domain.provider.provider_verification.length ? <div className="rounded-lg border bg-muted/30 p-3"><p className="text-sm font-medium">Provider verification challenge</p><p className="mt-1 text-xs text-muted-foreground">These are provider-supplied challenges. The backend checks them during verification.</p><ul className="mt-2 space-y-1 text-xs">{domain.provider.provider_verification.map((challenge, index) => <li key={`${challenge.domain}-${index}`} className="break-all">{challenge.type} {challenge.domain}: {challenge.value}{challenge.reason ? ` · ${challenge.reason}` : ""}</li>)}</ul></div> : null}
      </div> : null}
      <DialogFooter><Button variant="outline" onClick={onClose} disabled={verify.isPending}>Close</Button><Button onClick={() => void verify.mutateAsync({ instituteId, domainId }).then(() => toast.success("Domain status refreshed")).catch((error: unknown) => toast.error(errorMessage(error)))} disabled={!domain || verify.isPending || domain.status === "disconnected"}>{verify.isPending ? <LoaderCircleIcon className="animate-spin"/> : <RefreshCwIcon/>}Check status</Button></DialogFooter>
    </DialogContent>
  </Dialog>
}

function WebsiteDomainsForInstitute({ instituteId }: { instituteId: string }) {
  const authorization = useAuthorization()
  const { businessOperationsEnabled } = useInstituteEntitlements()
  const overviewQuery = useWebsiteOverview()
  const domainsQuery = useWebsiteDomainsSummary({ enabled: Boolean(overviewQuery.data?.configured) })
  const create = useCreateWebsiteDomain()
  const disconnect = useDisconnectWebsiteDomain()
  const selectPrimary = useSelectWebsitePrimaryDomain()
  const [connectOpen, setConnectOpen] = useState(false)
  const [hostname, setHostname] = useState("")
  const [hostnameError, setHostnameError] = useState<string | null>(null)
  const [selectedDomainId, setSelectedDomainId] = useState<string | null>(null)
  const [confirmAction, setConfirmAction] = useState<{ type: "primary"; domainId: string | null; hostname: string } | { type: "disconnect"; domainId: string; hostname: string } | null>(null)
  const domains = domainsQuery.data?.domains ?? []
  const canManage = authorization.hasPermission("website.manage") && businessOperationsEnabled
  const customEnabled = domainsQuery.data?.entitlement.custom_domain_enabled ?? false
  const selected = confirmAction?.type === "primary" ? domains.find((domain) => domain.id === confirmAction.domainId) : null

  async function connectDomain() {
    const issue = validateWebsiteCustomHostname(hostname)
    setHostnameError(issue)
    if (issue) return
    try {
      const domain = await create.mutateAsync({ instituteId, hostname })
      setConnectOpen(false)
      setHostname("")
      setSelectedDomainId(domain.id)
      toast.success("Domain claim created. Follow the ownership DNS instructions.")
    } catch (error) {
      setHostnameError(errorMessage(error))
    }
  }

  async function runConfirmedAction() {
    if (!confirmAction) return
    try {
      if (confirmAction.type === "primary") {
        await selectPrimary.mutateAsync({ instituteId, domainId: confirmAction.domainId })
        toast.success(confirmAction.domainId ? `${confirmAction.hostname} is now the configured primary domain` : "Default StudentConnect domain is now primary")
      } else {
        const result = await disconnect.mutateAsync({ instituteId, domainId: confirmAction.domainId })
        toast.success(result.cleanup_pending ? "Domain disconnected locally. Provider cleanup is still pending." : "Domain disconnected")
      }
      setConfirmAction(null)
    } catch (error) {
      toast.error(errorMessage(error))
    }
  }

  async function copyHostname(value: string) {
    try { await navigator.clipboard.writeText(value); toast.success("Hostname copied") }
    catch { toast.error("Could not copy the hostname. Select and copy it instead.") }
  }

  if (overviewQuery.isPending) return <div className="mx-auto max-w-6xl space-y-4 p-4 sm:p-6" aria-busy="true"><div className="h-8 w-56 animate-pulse rounded bg-muted"/><div className="h-64 animate-pulse rounded-xl bg-muted"/></div>
  if (overviewQuery.isError || !overviewQuery.data) return <div className="mx-auto max-w-6xl space-y-4 p-4 sm:p-6"><Alert variant="destructive"><CircleAlertIcon/><AlertTitle>Website overview could not be loaded</AlertTitle><AlertDescription>{overviewQuery.error ? errorMessage(overviewQuery.error) : "No website data was returned."} <Button size="xs" variant="outline" onClick={() => void overviewQuery.refetch()}>Retry</Button></AlertDescription></Alert></div>
  if (!overviewQuery.data.configured || !overviewQuery.data.website) return <div className="mx-auto max-w-6xl space-y-4 p-4 sm:p-6"><h1 className="text-2xl font-semibold">Website domains</h1><Alert><GlobeIcon/><AlertTitle>Set up your website first</AlertTitle><AlertDescription>Domain management becomes available after the website is initialized. <Button size="xs" variant="link" className="h-auto p-0" render={<Link href="/website"/>}>Open Website Overview</Button></AlertDescription></Alert></div>

  const summary = domainsQuery.data
  const defaultHostname = summary?.default_hostname ?? overviewQuery.data.website.default_hostname
  const defaultWebsiteUrl = summary?.default_website_url ?? overviewQuery.data.website.default_website_url
  const configured = summary?.configured_primary_hostname ?? null
  const effective = summary?.effective_primary_hostname ?? defaultHostname
  const effectiveUrl = summary?.effective_primary_url ?? defaultWebsiteUrl

  return <div className="mx-auto w-full max-w-6xl space-y-5 p-4 sm:p-6">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-semibold tracking-tight">Website domains</h1><p className="mt-1 text-sm text-muted-foreground">Manage the default website address and connect a custom domain.</p></div><Button onClick={() => { setHostname(""); setHostnameError(null); setConnectOpen(true) }} disabled={!canManage || !customEnabled || domainsQuery.isPending}><PlusIcon/>Connect domain</Button></div>
    {!canManage ? <Alert><LockKeyholeIcon/><AlertTitle>View-only access</AlertTitle><AlertDescription>Your role can view website domains but cannot change them.</AlertDescription></Alert> : null}
    {summary && !customEnabled ? <Alert><LockKeyholeIcon/><AlertTitle>Custom domains are unavailable</AlertTitle><AlertDescription>Your current subscription does not include custom domains. Existing domain information remains visible. The default StudentConnect hostname continues to be available according to website lifecycle state.</AlertDescription></Alert> : null}
    {summary?.website_available === false ? <Alert><CircleAlertIcon/><AlertTitle>Website availability is separate from domain setup</AlertTitle><AlertDescription>A hostname can be assigned while the website remains unpublished, suspended or otherwise unavailable. Domain verification does not publish website content.</AlertDescription></Alert> : null}
    {domainsQuery.isPending ? <Card aria-busy="true"><CardContent className="space-y-3 p-5"><div className="h-5 w-1/3 animate-pulse rounded bg-muted"/><div className="h-20 animate-pulse rounded bg-muted"/></CardContent></Card> : null}
    {domainsQuery.isError ? <Alert variant="destructive"><CircleAlertIcon/><AlertTitle>Domains could not be loaded</AlertTitle><AlertDescription>{errorMessage(domainsQuery.error)} <Button size="xs" variant="outline" onClick={() => void domainsQuery.refetch()}>Retry</Button></AlertDescription></Alert> : null}
    {summary ? <>
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><GlobeIcon className="size-5 text-primary"/>Default StudentConnect hostname</CardTitle><CardDescription>This shared website address does not need custom DNS configuration.</CardDescription></CardHeader><CardContent className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/20 p-3"><div className="min-w-0"><p className="break-all font-mono text-sm font-medium">{defaultWebsiteUrl}</p><p className="mt-1 text-xs text-muted-foreground">Website slug: {overviewQuery.data.website.slug} · {overviewQuery.data.website.first_published_at ? "Address locked after first publication" : "Address can be changed before first publication"}</p></div><div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => void copyHostname(defaultWebsiteUrl)}><CopyIcon/>Copy</Button><Button size="sm" variant="outline" render={<Link href="/website"/>}>Edit address</Button></div></div><div className="grid gap-3 sm:grid-cols-2"><div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Configured primary</p><p className="mt-1 break-all text-sm font-medium">{configured ?? defaultWebsiteUrl}</p></div><div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">Effective primary</p><p className="mt-1 break-all text-sm font-medium">{summary.effective_primary_url}</p>{configured && configured !== effective ? <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">Backend fallback is active; the configured preference has been preserved.</p> : null}</div></div>{configured ? <Button size="sm" variant="outline" disabled={!canManage || selectPrimary.isPending} onClick={() => setConfirmAction({ type: "primary", domainId: null, hostname: defaultHostname })}>Use default hostname as primary</Button> : null}</CardContent></Card>
      <Card><CardHeader><CardTitle>Custom domains</CardTitle><CardDescription>Ownership, provider routing and HTTPS readiness are checked independently. Status comes from the backend’s last verification.</CardDescription></CardHeader><CardContent className="space-y-3">{domains.length === 0 ? <div className="rounded-lg border border-dashed p-6 text-center"><GlobeIcon className="mx-auto size-7 text-muted-foreground"/><p className="mt-2 font-medium">No custom domains connected</p><p className="mt-1 text-sm text-muted-foreground">You can use the default hostname without DNS setup.</p></div> : domains.map((domain) => <div key={domain.id} className="rounded-xl border p-4"><div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="break-all font-semibold">{domain.hostname}</h3><Badge variant={statusVariant(domain.status)}>{statusLabels[domain.status]}</Badge>{domain.is_primary ? <Badge variant="outline">Configured primary</Badge> : null}</div><div className="mt-3 grid gap-x-5 gap-y-1 sm:grid-cols-3"><CheckState label="Ownership" ready={domain.provider.ownership_verified}/><CheckState label="DNS routing" ready={domain.provider.dns_routing_verified}/><CheckState label="SSL / HTTPS" ready={domain.provider.https_ready}/></div><p className="mt-2 text-xs text-muted-foreground">Last checked: {domain.provider.last_checked_at ? new Date(domain.provider.last_checked_at).toLocaleString() : "Not checked"}</p>{domain.provider.error_code ? <p className="mt-1 text-xs text-destructive">{domain.provider.cleanup_pending ? "Provider cleanup pending" : "Provider status"}: {domain.provider.error_code}</p> : null}</div><div className="flex flex-wrap gap-2">{domain.active ? <Button size="sm" variant="outline" disabled={!canManage || domain.is_primary || selectPrimary.isPending} onClick={() => setConfirmAction({ type: "primary", domainId: domain.id, hostname: domain.hostname })}>Set primary</Button> : null}<Button size="sm" variant="outline" onClick={() => setSelectedDomainId(domain.id)}>DNS setup</Button>{domain.permitted_actions?.disconnect ? <Button size="sm" variant="outline" aria-label={domain.provider.cleanup_pending ? `Retry provider cleanup for ${domain.hostname}` : `Disconnect ${domain.hostname}`} disabled={!canManage || disconnect.isPending} onClick={() => setConfirmAction({ type: "disconnect", domainId: domain.id, hostname: domain.hostname })}>{domain.provider.cleanup_pending ? "Retry cleanup" : <><Trash2Icon/>Disconnect</>}</Button> : null}</div></div></div>)}</CardContent></Card>
      <Card><CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-medium">SEO canonical hostname</p><p className="mt-1 break-all text-sm text-muted-foreground">{effectiveUrl}</p><p className="mt-1 text-xs text-muted-foreground">Canonical previews use the backend’s effective primary hostname. Switching domains does not edit the website draft or publish content.</p></div><Button size="sm" variant="outline" render={<Link href="/website/settings"/>}><ExternalLinkIcon/>SEO settings</Button></CardContent></Card>
    </> : null}
    <Button size="sm" variant="ghost" onClick={() => { void overviewQuery.refetch(); void domainsQuery.refetch() }}><RefreshCwIcon/>Refresh domains</Button>

    <Dialog open={connectOpen} onOpenChange={(open) => { if (!create.isPending) setConnectOpen(open) }}><DialogContent><DialogHeader><DialogTitle>Connect a custom domain</DialogTitle><DialogDescription>Enter a root domain, www hostname or supported subdomain. The backend checks ownership, reserved domains and configuration limits.</DialogDescription></DialogHeader><div className="space-y-2"><Label htmlFor="website-custom-hostname">Hostname</Label><Input id="website-custom-hostname" autoComplete="url" autoCapitalize="none" spellCheck={false} placeholder="www.example.org" value={hostname} disabled={create.isPending} aria-invalid={Boolean(hostnameError)} onChange={(event) => { setHostname(event.target.value); setHostnameError(null) }}/><p className="text-xs text-muted-foreground">One custom hostname or a matching root and www pair is supported. DNS changes are made at your domain provider.</p>{hostnameError ? <p role="alert" className="text-sm text-destructive">{hostnameError}</p> : null}</div><DialogFooter><Button variant="outline" disabled={create.isPending} onClick={() => setConnectOpen(false)}>Cancel</Button><Button disabled={!canManage || !customEnabled || create.isPending || !hostname} onClick={() => void connectDomain()}>{create.isPending ? <LoaderCircleIcon className="animate-spin"/> : <PlusIcon/>}Continue to DNS setup</Button></DialogFooter></DialogContent></Dialog>
    {selectedDomainId ? <DomainDnsInstructions domainId={selectedDomainId} instituteId={instituteId} onClose={() => setSelectedDomainId(null)}/> : null}
    <Dialog open={Boolean(confirmAction)} onOpenChange={(open) => { if (!open && !selectPrimary.isPending && !disconnect.isPending) setConfirmAction(null) }}><DialogContent><DialogHeader><DialogTitle>{confirmAction?.type === "disconnect" ? "Disconnect this domain?" : "Change the primary hostname?"}</DialogTitle><DialogDescription>{confirmAction?.type === "disconnect" ? confirmAction.hostname === domains.find((domain) => domain.id === confirmAction.domainId)?.hostname && domains.find((domain) => domain.id === confirmAction.domainId)?.provider.cleanup_pending ? `Retry provider cleanup for ${confirmAction.hostname}? Local serving is already disabled. The hostname remains reserved until the backend confirms provider removal.` : `Disconnect ${confirmAction.hostname}? Public delivery through this hostname will stop according to backend behavior. DNS records at your provider are not removed. If it was primary, the effective hostname may fall back to ${defaultHostname}. Website content and configuration stay preserved.` : `Change the configured primary domain from ${configured ?? defaultHostname} to ${confirmAction?.hostname}? The public website uses the effective primary hostname for canonical URLs and secondary-host redirects. Website content will not be changed or published.`}</DialogDescription></DialogHeader>{confirmAction?.type === "primary" && selected && !selected.active ? <Alert variant="destructive"><ShieldCheckIcon/><AlertTitle>Domain is not eligible</AlertTitle><AlertDescription>Only backend-confirmed active domains with ownership, routing and HTTPS checks ready can be selected.</AlertDescription></Alert> : null}<DialogFooter><Button variant="outline" disabled={selectPrimary.isPending || disconnect.isPending} onClick={() => setConfirmAction(null)}>Cancel</Button><Button variant={confirmAction?.type === "disconnect" ? "destructive" : "default"} disabled={!canManage || selectPrimary.isPending || disconnect.isPending || (confirmAction?.type === "primary" && Boolean(confirmAction.domainId && !selected?.active))} onClick={() => void runConfirmedAction()}>{selectPrimary.isPending || disconnect.isPending ? <LoaderCircleIcon className="animate-spin"/> : confirmAction?.type === "disconnect" ? <Trash2Icon/> : null}{confirmAction?.type === "disconnect" ? "Disconnect domain" : "Change primary domain"}</Button></DialogFooter></DialogContent></Dialog>
  </div>
}

export function WebsiteDomainsView() {
  const { instituteId, isReady, isSwitching } = useInstitute()
  if (!isReady || isSwitching || !instituteId) return <div className="mx-auto max-w-6xl space-y-4 p-4 sm:p-6" aria-busy="true"><div className="h-8 w-56 animate-pulse rounded bg-muted"/><div className="h-64 animate-pulse rounded-xl bg-muted"/></div>
  return <WebsiteDomainsForInstitute key={instituteId} instituteId={instituteId}/>
}
