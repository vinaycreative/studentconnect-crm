"use client"

import { cloneElement, useEffect, useId, useMemo, useState } from "react"
import type { ReactElement } from "react"
import Link from "next/link"
import { CircleAlertIcon, GlobeIcon, LoaderCircleIcon, PlusIcon, SaveIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useAuthorization, useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import { getWebsiteErrorMessage } from "../errors"
import type { WebsiteEditorConfiguration } from "../types"
import { getWebsiteCanonicalPreview, getWebsitePageTitlePreview, getWebsiteWhatsAppPreviewLink, websiteSettingsConfigurationSchema } from "../settings-schema"
import { useSaveWebsiteConfiguration } from "../hooks/use-website-mutations"
import { useWebsiteConfiguration, useWebsiteDomainsSummary, useWebsiteOverview } from "../hooks/use-website-queries"
import { WebsiteImageField } from "./website-media-picker"

type SettingsTab = "contact" | "lead-generation" | "seo"
type SeoPage = "home" | "about" | "courses" | "faculty" | "achievements" | "contact"
const seoPages: { id: SeoPage; label: string; path: string }[] = [
  { id: "home", label: "Home", path: "/" },
  { id: "about", label: "About", path: "/about" },
  { id: "courses", label: "Courses", path: "/courses" },
  { id: "faculty", label: "Faculty", path: "/faculty" },
  { id: "achievements", label: "Achievements", path: "/achievements" },
  { id: "contact", label: "Contact", path: "/contact" },
]
const socialPlatforms = ["instagram", "facebook", "youtube", "linkedin"] as const
type Contact = WebsiteEditorConfiguration["contact"]
type SocialPlatform = Contact["social_links"][number]["platform"]

function errorMessage(error: unknown) {
  return error instanceof HttpError ? getWebsiteErrorMessage(error) : error instanceof Error ? error.message : "Request failed."
}

export function WebsiteSettingsView() {
  const { instituteId, isReady, isSwitching } = useInstitute()
  if (!isReady || isSwitching || !instituteId) return <div className="mx-auto w-full max-w-6xl space-y-4 p-4 sm:p-6" aria-busy="true"><div className="h-8 w-52 animate-pulse rounded bg-muted" /><div className="h-72 animate-pulse rounded-xl bg-muted" /></div>
  return <WebsiteSettingsForInstitute key={instituteId} instituteId={instituteId} />
}

function WebsiteSettingsForInstitute({ instituteId }: { instituteId: string }) {
  const authorization = useAuthorization()
  const configurationQuery = useWebsiteConfiguration()
  const overviewQuery = useWebsiteOverview()
  const domainsQuery = useWebsiteDomainsSummary({ enabled: Boolean(overviewQuery.data?.configured) })
  const saveMutation = useSaveWebsiteConfiguration()
  const [tab, setTab] = useState<SettingsTab>("contact")
  const [draftOverride, setDraftOverride] = useState<WebsiteEditorConfiguration | null>(null)
  const [draftRevision, setDraftRevision] = useState<number | null>(null)
  const draft = draftOverride ?? configurationQuery.data?.configuration ?? null
  const revision = draftRevision ?? configurationQuery.data?.revision ?? null
  const [revisionConflict, setRevisionConflict] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [seoPage, setSeoPage] = useState<SeoPage>("home")
  const canEdit = authorization.hasPermission("website.manage") && Boolean(overviewQuery.data?.configured && overviewQuery.data.entitlement.enabled && overviewQuery.data.permitted_actions.manage_identity)
  const canReadContent = authorization.hasPermission("website.content.read")
  const readOnly = !canEdit || revisionConflict || saveMutation.isPending
  const dirty = Boolean(draftOverride)

  function setDraft(update: WebsiteEditorConfiguration | ((current: WebsiteEditorConfiguration | null) => WebsiteEditorConfiguration | null)) {
    if (draftOverride === null && configurationQuery.data) setDraftRevision(configurationQuery.data.revision)
    setDraftOverride((current) => {
      const currentConfig = current ?? configurationQuery.data?.configuration ?? null
      return typeof update === "function" ? update(currentConfig) : update
    })
  }

  const parsed = useMemo(() => draft ? websiteSettingsConfigurationSchema.safeParse(draft) : null, [draft])
  const hostname = domainsQuery.data?.effective_primary_hostname ?? null
  const page = seoPages.find((item) => item.id === seoPage)!
  const configuredPage = draft?.pages.find((item) => item.type === seoPage)
  const pageSeo = draft?.seo.pages[seoPage] ?? {}
  const effectiveTitle = draft ? getWebsitePageTitlePreview({ page: seoPage, pageLabel: page.label, websiteName: draft.branding.display_name || "Your institute website", globalTitle: draft.seo.default_title, override: pageSeo.title }) : "Your institute website"
  const effectiveDescription = pageSeo.description?.trim() || draft?.seo.default_description?.trim() || draft?.footer.institute_description?.trim() || "Website description will use the published content fallback."
  const canonicalUrl = getWebsiteCanonicalPreview(hostname, page.path)
  const whatsappPreviewLink = getWebsiteWhatsAppPreviewLink(draft?.contact.whatsapp_number ?? null, draft?.contact.whatsapp_message ?? "")
  const canSave = Boolean(canEdit && dirty && parsed?.success && revision && !revisionConflict && !saveMutation.isPending)

  useEffect(() => {
    if (!dirty) return
    function warnBeforeLeave(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("beforeunload", warnBeforeLeave)
    return () => window.removeEventListener("beforeunload", warnBeforeLeave)
  }, [dirty])

  async function saveDraft() {
    if (!draft || !revision || !parsed?.success || !canEdit || revisionConflict || saveMutation.isPending) return
    setSaveError(null)
    try {
      await saveMutation.mutateAsync({ instituteId, expectedRevision: revision, configuration: parsed.data })
      setDraftOverride(null)
      setDraftRevision(null)
      setRevisionConflict(false)
      toast.success("Website settings saved to draft")
    } catch (error) {
      setSaveError(errorMessage(error))
      if (error instanceof HttpError && error.code === "WEBSITE_DRAFT_REVISION_CONFLICT") setRevisionConflict(true)
    }
  }

  async function reloadLatest() {
    if (dirty && !window.confirm("Reload the latest website settings and discard your unsaved changes?")) return
    const result = await configurationQuery.refetch()
    if (!result.data) {
      setSaveError("The latest configuration could not be loaded. Your current values are preserved.")
      return
    }
    setDraftOverride(null)
    setDraftRevision(null)
    setRevisionConflict(false)
    setSaveError(null)
  }

  function afterAssetMutation() {
    if (dirty) {
      setSaveError("A shared website asset change advanced the draft revision. Your unsaved settings are preserved; reload the latest configuration before saving.")
      setRevisionConflict(true)
      return
    }
    void reloadLatest()
  }

  function updateContact<K extends keyof Contact>(key: K, value: Contact[K]) {
    setDraft((current) => current ? { ...current, contact: { ...current.contact, [key]: value } } : current)
  }

  function updateLead<K extends keyof WebsiteEditorConfiguration["lead_generation"]>(key: K, value: WebsiteEditorConfiguration["lead_generation"][K]) {
    setDraft((current) => current ? { ...current, lead_generation: { ...current.lead_generation, [key]: value } } : current)
  }

  function updateSeo<K extends keyof WebsiteEditorConfiguration["seo"]>(key: K, value: WebsiteEditorConfiguration["seo"][K]) {
    setDraft((current) => current ? { ...current, seo: { ...current.seo, [key]: value } } : current)
  }

  function updatePageSeo<K extends keyof NonNullable<WebsiteEditorConfiguration["seo"]["pages"][SeoPage]>>(key: K, value: NonNullable<WebsiteEditorConfiguration["seo"]["pages"][SeoPage]>[K]) {
    setDraft((current) => current ? { ...current, seo: { ...current.seo, pages: { ...current.seo.pages, [seoPage]: { ...current.seo.pages[seoPage], [key]: value } } } } : current)
  }

  if (overviewQuery.isPending || configurationQuery.isPending) return <div className="mx-auto w-full max-w-6xl space-y-4 p-4 sm:p-6" aria-busy="true"><div className="h-8 w-52 animate-pulse rounded bg-muted" /><div className="h-72 animate-pulse rounded-xl bg-muted" /></div>
  if (overviewQuery.isError) return <div className="mx-auto max-w-4xl p-4 sm:p-6"><Alert variant="destructive"><CircleAlertIcon /><AlertTitle>Website status could not be loaded</AlertTitle><AlertDescription className="flex flex-wrap items-center justify-between gap-3">{errorMessage(overviewQuery.error)}<Button size="sm" variant="outline" onClick={() => void overviewQuery.refetch()}>Retry</Button></AlertDescription></Alert></div>
  if (!overviewQuery.data?.configured) return <div className="mx-auto max-w-4xl p-4 sm:p-6"><Card><CardHeader><CardTitle>Set up your website first</CardTitle><CardDescription>Contact, lead generation and SEO settings are available after website initialization.</CardDescription></CardHeader><CardContent><Button render={<Link href="/website" />}>Open Website setup</Button></CardContent></Card></div>
  if (configurationQuery.isError) return <div className="mx-auto max-w-4xl p-4 sm:p-6"><Alert variant="destructive"><CircleAlertIcon /><AlertTitle>Website settings could not be loaded</AlertTitle><AlertDescription className="flex flex-wrap items-center justify-between gap-3">{errorMessage(configurationQuery.error)}<Button size="sm" variant="outline" onClick={() => void configurationQuery.refetch()}>Retry</Button></AlertDescription></Alert></div>
  if (!draft) return <div className="mx-auto max-w-4xl p-4 sm:p-6" aria-busy="true"><div className="h-72 animate-pulse rounded-xl bg-muted" /></div>

  return <div className="mx-auto w-full max-w-6xl space-y-5 p-4 sm:p-6">
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><div className="flex items-center gap-2 text-sm text-muted-foreground"><GlobeIcon className="size-4" />Website</div><h1 className="mt-1 text-2xl font-semibold tracking-tight">Website Settings</h1><p className="mt-1 text-sm text-muted-foreground">Manage public contact, enquiries and search metadata in the website draft.</p></div><div className="flex items-center gap-2"><Badge variant={dirty ? "outline" : "secondary"}>{dirty ? "Unsaved changes" : `Draft revision ${revision ?? "—"}`}</Badge><Button disabled={!canSave} onClick={() => void saveDraft()}>{saveMutation.isPending ? <LoaderCircleIcon className="animate-spin" /> : <SaveIcon />}{saveMutation.isPending ? "Saving…" : "Save draft"}</Button></div></header>
    {!canEdit && <Alert><CircleAlertIcon /><AlertTitle>Read-only website settings</AlertTitle><AlertDescription>Changing the website draft requires website management permission and an enabled website entitlement.</AlertDescription></Alert>}
    {!canReadContent && <Alert><CircleAlertIcon /><AlertTitle>Website media access unavailable</AlertTitle><AlertDescription>Text settings remain available, but selecting or previewing social sharing images requires website content read permission.</AlertDescription></Alert>}
    <Alert><AlertTitle>Save changes to the draft</AlertTitle><AlertDescription>Saving settings does not publish them. The public website continues to use its current published snapshot until a separately authorized publication.</AlertDescription></Alert>
    {saveError && <Alert variant="destructive"><CircleAlertIcon /><AlertTitle>{revisionConflict ? "Website draft changed elsewhere" : "Settings could not be saved"}</AlertTitle><AlertDescription className="flex flex-wrap items-center justify-between gap-3"><span>{saveError}</span>{revisionConflict && <Button size="sm" variant="outline" onClick={() => void reloadLatest()}>Reload latest draft</Button>}</AlertDescription></Alert>}
    {!revisionConflict && parsed && !parsed.success && dirty && <Alert variant="destructive"><CircleAlertIcon /><AlertTitle>Review settings before saving</AlertTitle><AlertDescription>{parsed.error.issues[0]?.message ?? "One or more settings are invalid."}</AlertDescription></Alert>}
    <div className="flex flex-wrap gap-2 border-b pb-3" role="tablist" aria-label="Website settings categories">{([ ["contact", "Contact"], ["lead-generation", "Lead Generation"], ["seo", "SEO"] ] as const).map(([id, label]) => <Button key={id} type="button" role="tab" aria-selected={tab === id} variant={tab === id ? "default" : "outline"} onClick={() => setTab(id)}>{label}</Button>)}</div>

    {tab === "contact" ? <div className="grid gap-4 lg:grid-cols-2">
      <Card><CardHeader><CardTitle>Public contact</CardTitle><CardDescription>These are website-specific values. They do not change operational institute or employee records. Branch-specific public contact remains in Public Content.</CardDescription></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2">
        <SettingField label="Public phone" hint="Optional. Use an international number when needed."><Input value={draft.contact.phone ?? ""} disabled={readOnly} placeholder="+1 415 555 0123" onChange={(e) => updateContact("phone", e.target.value.trim() ? e.target.value : null)} /></SettingField>
        <SettingField label="Public email" hint="Optional email shown on the public website."><Input type="email" value={draft.contact.email ?? ""} disabled={readOnly} placeholder="admissions@example.org" onChange={(e) => updateContact("email", e.target.value.trim() ? e.target.value : null)} /></SettingField>
        <SettingField className="sm:col-span-2" label="Public address"><Textarea value={draft.contact.address ?? ""} maxLength={500} disabled={readOnly} onChange={(e) => updateContact("address", e.target.value.trim() ? e.target.value : null)} /></SettingField>
        <SettingField label="City"><Input value={draft.contact.city ?? ""} maxLength={120} disabled={readOnly} onChange={(e) => updateContact("city", e.target.value.trim() ? e.target.value : null)} /></SettingField>
        <SettingField label="State / region"><Input value={draft.contact.state ?? ""} maxLength={120} disabled={readOnly} onChange={(e) => updateContact("state", e.target.value.trim() ? e.target.value : null)} /></SettingField>
        <SettingField label="Postal code"><Input value={draft.contact.postal_code ?? ""} maxLength={30} disabled={readOnly} onChange={(e) => updateContact("postal_code", e.target.value.trim() ? e.target.value : null)} /></SettingField>
        <SettingField label="Country code" hint="Two-letter ISO country code."><Input value={draft.contact.country_code} maxLength={2} disabled={readOnly} onChange={(e) => updateContact("country_code", e.target.value.toUpperCase())} /></SettingField>
      </CardContent></Card>
      <Card><CardHeader><CardTitle>WhatsApp</CardTitle><CardDescription>These values prepare a click-to-chat link. They do not send messages or create enquiries.</CardDescription></CardHeader><CardContent className="space-y-4">
        <SettingField label="Public WhatsApp number"><Input value={draft.contact.whatsapp_number ?? ""} disabled={readOnly} placeholder="+1 415 555 0123" onChange={(e) => updateContact("whatsapp_number", e.target.value.trim() ? e.target.value : null)} /></SettingField>
        <SettingField label="Default message" hint={`${draft.contact.whatsapp_message.length}/500 characters`}><Textarea maxLength={500} value={draft.contact.whatsapp_message} disabled={readOnly} onChange={(e) => updateContact("whatsapp_message", e.target.value)} /></SettingField>
        {whatsappPreviewLink && <a className="inline-flex text-sm text-primary underline-offset-4 hover:underline" href={whatsappPreviewLink} target="_blank" rel="noreferrer">Open WhatsApp link preview</a>}
      </CardContent></Card>
      <Card className="lg:col-span-2"><CardHeader><CardTitle>Social media links</CardTitle><CardDescription>Only supported HTTP and HTTPS links are accepted. These same links feed existing header and footer social display.</CardDescription></CardHeader><CardContent className="space-y-3">{draft.contact.social_links.map((item, index) => <div key={`${item.platform}-${index}`} className="grid gap-2 sm:grid-cols-[170px_1fr_auto]"><div className="space-y-1"><Label htmlFor={`social-platform-${index}`}>Platform</Label><select id={`social-platform-${index}`} value={item.platform} disabled={readOnly} className="h-9 w-full rounded-md border bg-background px-3 text-sm" onChange={(e) => { const links = [...draft.contact.social_links]; links[index] = { ...item, platform: e.target.value as SocialPlatform }; updateContact("social_links", links) }}>{socialPlatforms.filter((platform) => platform === item.platform || !draft.contact.social_links.some((link, linkIndex) => linkIndex !== index && link.platform === platform)).map((platform) => <option key={platform} value={platform}>{platform[0].toUpperCase() + platform.slice(1)}</option>)}</select></div><SettingField label="Profile URL"><Input type="url" value={item.url} disabled={readOnly} placeholder="https://…" onChange={(e) => { const links = [...draft.contact.social_links]; links[index] = { ...item, url: e.target.value }; updateContact("social_links", links) }} /></SettingField><Button type="button" size="icon" variant="outline" className="self-end" aria-label={`Remove ${item.platform} link`} disabled={readOnly} onClick={() => updateContact("social_links", draft.contact.social_links.filter((_, itemIndex) => itemIndex !== index))}><Trash2Icon /></Button></div>)}<Button type="button" size="sm" variant="outline" disabled={readOnly || draft.contact.social_links.length >= socialPlatforms.length} onClick={() => { const platform = socialPlatforms.find((candidate) => !draft.contact.social_links.some((item) => item.platform === candidate)); if (platform) updateContact("social_links", [...draft.contact.social_links, { platform, url: "" }]) }}><PlusIcon />Add social link</Button>{draft.contact.social_links.length > 0 && <p className="text-xs text-muted-foreground">Each platform can be added once; URL schemes must be HTTP or HTTPS.</p>}</CardContent></Card>
    </div> : null}

    {tab === "lead-generation" ? <div className="space-y-4">
      <Card><CardHeader><CardTitle>Admission enquiry form</CardTitle><CardDescription>The existing public website endpoint creates a normal CRM enquiry after publication. The public website frontend renders and submits this form.</CardDescription></CardHeader><CardContent className="space-y-4">
        <ToggleRow label="Enable website enquiry form" description="When disabled in the published snapshot, the backend rejects new website form submissions." checked={draft.lead_generation.enabled} disabled={readOnly} onChange={(value) => updateLead("enabled", value)} />
        <SettingField label="Successful submission message" hint={`${draft.lead_generation.success_message.length}/300 characters`}><Textarea maxLength={300} value={draft.lead_generation.success_message} disabled={readOnly} onChange={(e) => updateLead("success_message", e.target.value)} /></SettingField>
        <div className="grid gap-3 sm:grid-cols-3"><ToggleRow label="Floating WhatsApp" checked={draft.lead_generation.floating_whatsapp_enabled} disabled={readOnly} onChange={(value) => updateLead("floating_whatsapp_enabled", value)} /><ToggleRow label="Mobile call button" checked={draft.lead_generation.mobile_call_enabled} disabled={readOnly} onChange={(value) => updateLead("mobile_call_enabled", value)} /><ToggleRow label="Email contact button" checked={draft.lead_generation.email_enabled} disabled={readOnly} onChange={(value) => updateLead("email_enabled", value)} /></div>
        <div className="rounded-lg border bg-muted/30 p-3"><p className="text-sm font-medium">Public enquiry fields and consent enforced by the backend</p><p className="mt-1 text-sm text-muted-foreground">Student name is required. Phone, email, course, branch and message are optional in the current request schema. Visitors must actively confirm contact consent and acknowledge the published privacy policy before submission. Neither consent can be disabled or preselected here.</p><p className="mt-2 text-xs text-muted-foreground">Course and branch context uses public course slugs and branch codes. No public form builder or operational record IDs are exposed.</p></div>
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Enquiry call to action</CardTitle><CardDescription>These controls share Website Editor’s existing header configuration.</CardDescription></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2"><ToggleRow label="Show header enquiry button" checked={draft.header.show_enquiry_cta} disabled={readOnly} onChange={(value) => setDraft((current) => current ? { ...current, header: { ...current.header, show_enquiry_cta: value } } : current)} /><SettingField label="Enquiry button label"><Input maxLength={180} value={draft.header.enquiry_cta_label} disabled={readOnly} onChange={(e) => setDraft((current) => current ? { ...current, header: { ...current.header, enquiry_cta_label: e.target.value } } : current)} /></SettingField><p className="text-xs text-muted-foreground sm:col-span-2">Section CTA actions are configured in the existing Website Editor and remain limited to backend-supported destinations. <Button size="xs" variant="link" className="h-auto p-0" render={<Link href="/website/editor" />}>Open Website Editor</Button></p></CardContent></Card>
      <Card><CardHeader><CardTitle>Privacy policy content</CardTitle><CardDescription>Institute-managed plain text. Your institute is responsible for reviewing and approving this content.</CardDescription></CardHeader><CardContent className="space-y-4">{draft.privacy.sections.map((section, index) => <div key={`privacy-${index}`} className="space-y-3 rounded-lg border p-3"><div className="flex items-center justify-between gap-3"><h3 className="text-sm font-medium">Policy section {index + 1}</h3><Button type="button" size="sm" variant="ghost" aria-label={`Remove privacy section ${index + 1}`} disabled={readOnly} onClick={() => setDraft((current) => current ? { ...current, privacy: { ...current.privacy, sections: current.privacy.sections.filter((_, sectionIndex) => sectionIndex !== index) } } : current)}><Trash2Icon /></Button></div><SettingField label="Heading"><Input maxLength={180} value={section.heading} disabled={readOnly} onChange={(e) => setDraft((current) => current ? { ...current, privacy: { ...current.privacy, sections: current.privacy.sections.map((item, sectionIndex) => sectionIndex === index ? { ...item, heading: e.target.value } : item) } } : current)} /></SettingField><SettingField label="Policy text" hint={`${section.body.length}/3000 characters. Plain text only; HTML is rejected.`}><Textarea maxLength={3000} value={section.body} disabled={readOnly} onChange={(e) => setDraft((current) => current ? { ...current, privacy: { ...current.privacy, sections: current.privacy.sections.map((item, sectionIndex) => sectionIndex === index ? { ...item, body: e.target.value } : item) } } : current)} /></SettingField><div className="rounded-md bg-muted/30 p-3"><p className="text-xs font-medium">Visitor preview</p><h4 className="mt-2 text-sm font-semibold">{section.heading || "Policy section heading"}</h4><p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{section.body || "Policy text preview appears here."}</p></div></div>)}<Button type="button" size="sm" variant="outline" disabled={readOnly || draft.privacy.sections.length >= 20} onClick={() => setDraft((current) => current ? { ...current, privacy: { ...current.privacy, sections: [...current.privacy.sections, { heading: "", body: "" }] } } : current)}><PlusIcon />Add policy section</Button><p className="text-xs text-muted-foreground">A non-empty published privacy section is required by public enquiry intake. This editor does not claim legal compliance.</p></CardContent></Card>
    </div> : null}

    {tab === "seo" ? <div className="space-y-4">
      <Card><CardHeader><CardTitle>Global search appearance</CardTitle><CardDescription>Metadata remains a draft setting until the website is published or republished.</CardDescription></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2">
        <SettingField label="Default website title" hint={`${draft.seo.default_title?.length ?? 0}/180 characters; display lengths are guidance, not ranking rules.`}><Input maxLength={180} value={draft.seo.default_title ?? ""} disabled={readOnly} onChange={(e) => updateSeo("default_title", e.target.value || null)} /></SettingField>
        <SettingField label="Default meta description" hint={`${draft.seo.default_description?.length ?? 0}/320 characters.`}><Textarea maxLength={320} value={draft.seo.default_description ?? ""} disabled={readOnly} onChange={(e) => updateSeo("default_description", e.target.value || null)} /></SettingField>
        <div className="sm:col-span-2"><WebsiteImageField label="Default social sharing image" usage="social_share" value={draft.seo.social_image_asset_id} disabled={readOnly || !canReadContent} onChange={(assetId) => updateSeo("social_image_asset_id", assetId)} onAssetMutation={afterAssetMutation} /></div>
        <ToggleRow className="sm:col-span-2" label="Allow search engine indexing" description="This is separate from publication and website availability. Turning indexing off does not make a published website private; turning it on does not guarantee search inclusion. The public frontend’s robots metadata and sitemap use this preference." checked={draft.seo.indexing_enabled} disabled={readOnly} onChange={(value) => updateSeo("indexing_enabled", value)} />
        <SettingField className="sm:col-span-2" label="Google Search Console HTML verification token" hint="Token only (letters, numbers, underscore or hyphen; up to 200 characters). Publish the token before using Google’s HTML verification method. Saving it does not verify ownership."><Input maxLength={200} value={draft.seo.google_verification ?? ""} disabled={readOnly} autoComplete="off" onChange={(e) => updateSeo("google_verification", e.target.value || null)} /></SettingField>
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Page metadata</CardTitle><CardDescription>Overrides apply only to enabled fixed pages. Clear them to use website-level and content fallbacks.</CardDescription></CardHeader><CardContent className="space-y-4"><div className="space-y-1.5"><Label htmlFor="website-seo-page">Fixed website page</Label><select id="website-seo-page" value={seoPage} className="h-9 w-full max-w-sm rounded-md border bg-background px-3 text-sm" onChange={(e) => setSeoPage(e.target.value as SeoPage)}>{seoPages.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></div><div className="flex flex-wrap gap-2"><Badge variant={configuredPage?.enabled ? "default" : "secondary"}>{configuredPage?.enabled ? "Enabled in draft" : "Disabled in draft"}</Badge><Button type="button" size="sm" variant="outline" disabled={readOnly || !draft.seo.pages[seoPage]} onClick={() => setDraft((current) => { if (!current) return current; const pages = { ...current.seo.pages }; delete pages[seoPage]; return { ...current, seo: { ...current.seo, pages } } })}>Reset page overrides</Button></div><div className="grid gap-4 sm:grid-cols-2"><SettingField label={`${page.label} title override`} hint={`${pageSeo.title?.length ?? 0}/180 characters; leave blank to use fallback.`}><Input maxLength={180} value={pageSeo.title ?? ""} disabled={readOnly} onChange={(e) => updatePageSeo("title", e.target.value || null)} /></SettingField><SettingField label={`${page.label} description override`} hint={`${pageSeo.description?.length ?? 0}/320 characters.`}><Textarea maxLength={320} value={pageSeo.description ?? ""} disabled={readOnly} onChange={(e) => updatePageSeo("description", e.target.value || null)} /></SettingField><div className="sm:col-span-2"><WebsiteImageField label={`${page.label} social image override`} usage="social_share" value={pageSeo.social_image_asset_id ?? null} disabled={readOnly || !canReadContent} onChange={(assetId) => updatePageSeo("social_image_asset_id", assetId)} onAssetMutation={afterAssetMutation} /></div></div></CardContent></Card>
      <Card><CardHeader><CardTitle>Illustrative search result</CardTitle><CardDescription>Search engines may rewrite titles and descriptions. This CRM preview is not a ranking prediction or a live search result.</CardDescription></CardHeader><CardContent><div className="max-w-2xl rounded-lg border bg-background p-4"><p className="truncate text-sm text-emerald-700 dark:text-emerald-400">{canonicalUrl ?? "Effective primary hostname is unavailable"}</p><h3 className="mt-1 truncate text-xl text-blue-700 dark:text-blue-400">{effectiveTitle}</h3><p className="mt-1 line-clamp-3 text-sm text-muted-foreground">{effectiveDescription}</p></div>{domainsQuery.isError && <p className="mt-3 text-sm text-destructive">Effective primary hostname lookup failed; canonical URL cannot be shown accurately.</p>}<p className="mt-2 text-xs text-muted-foreground">Canonical URL is read-only and derived from the effective primary hostname. Public SEO metadata and the JSON sitemap use the published snapshot; XML sitemap and robots.txt generation belong to the public website frontend.</p></CardContent></Card>
    </div> : null}
  </div>
}

function SettingField({ label, hint, className, children }: { label: string; hint?: string; className?: string; children: ReactElement<{ id?: string }> }) {
  const id = useId()
  return <div className={`space-y-1.5 ${className ?? ""}`}><Label htmlFor={id}>{label}</Label>{cloneElement(children, { id })}{hint && <p className="text-xs text-muted-foreground">{hint}</p>}</div>
}

function ToggleRow({ label, description, checked, disabled, onChange, className }: { label: string; description?: string; checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void; className?: string }) {
  return <label className={`flex items-start justify-between gap-4 rounded-lg border p-3 ${className ?? ""}`}><span className="min-w-0"><span className="block text-sm font-medium">{label}</span>{description && <span className="mt-1 block text-xs text-muted-foreground">{description}</span>}</span><input className="mt-0.5 size-4 accent-primary" type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} /></label>
}
