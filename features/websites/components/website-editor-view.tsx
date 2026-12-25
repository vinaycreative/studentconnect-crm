"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  ArrowLeftIcon,
  CheckIcon,
  CircleAlertIcon,
  EyeIcon,
  ImageIcon,
  Loader2Icon,
  LockKeyholeIcon,
  MonitorIcon,
  PaletteIcon,
  RefreshCwIcon,
  SaveIcon,
  SmartphoneIcon,
  UploadCloudIcon,
  ShieldAlertIcon,
  TypeIcon,
  FileTextIcon,
  MenuIcon,
  PanelTopIcon,
  PanelBottomIcon,
} from "lucide-react"
import { useForm, useWatch } from "react-hook-form"
import type { ReactNode } from "react"
import { toast } from "sonner"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuthorization, useInstitute } from "@/features/institutes"
import { HttpError } from "@/lib/http"

import { getWebsiteErrorMessage } from "../errors"
import { websiteEditorConfigurationSchema, websiteEditorFieldsSchema, websiteHexColorSchema } from "../editor-schema"
import { usePublishWebsite, useSaveWebsiteConfiguration } from "../hooks/use-website-mutations"
import {
  useWebsiteConfiguration,
  useWebsiteDomainsSummary,
  useWebsiteDraftPreview,
  useWebsiteOverview,
  useWebsiteTemplates,
} from "../hooks/use-website-queries"
import type {
  WebsiteConfigurationResponse,
  WebsiteEditorConfiguration,
  WebsiteEditorPage,
  WebsiteEditorSection,
} from "../types"
import { isWebsiteDraftRevisionPublishable, websiteLifecycleIssueSchema } from "../lifecycle-schema"
import type { WebsiteDraftPreview, WebsiteLifecycleIssue } from "../lifecycle-schema"
import {
  WebsiteFooterPanel,
  WebsiteHeaderPanel,
  WebsiteNavigationPanel,
  WebsitePagesSectionsPanel,
} from "./website-editor-panels"
import { WebsiteAssetPreview, WebsiteImageField } from "./website-media-picker"

type EditorPanel = "template" | "branding" | "appearance" | "pages" | "navigation" | "header" | "footer"

function renderPreviewContent(section: WebsiteEditorSection, configuration: WebsiteEditorConfiguration, assetPreviewUrls?: Record<string, string>): ReactNode {
  if (section.type === "institute_highlights") return section.items.length ? <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">{section.items.map((item, index) => <div key={`${item.label}-${index}`} className="rounded-lg border bg-background/70 p-2"><p className="text-xs text-muted-foreground">{item.label || "Highlight"}</p><p className="text-sm font-semibold">{item.value || "Add a value"}</p></div>)}</div> : <p className="mt-3 text-xs text-muted-foreground">No institute highlights configured.</p>
  if (section.type === "about") return <div className="mt-3 space-y-2 text-sm">{section.image_asset_id && <WebsiteAssetPreview assetId={section.image_asset_id} previewUrl={assetPreviewUrls?.[section.image_asset_id] ?? null} allowAuthorizedLookup={!assetPreviewUrls} alt={`${section.heading ?? "About"} image`} width={480} height={180} className="max-w-full" />}{section.introduction && <p>{section.introduction}</p>}{section.vision && <p><strong>Vision:</strong> {section.vision}</p>}{section.mission && <p><strong>Mission:</strong> {section.mission}</p>}{section.teaching_approach && <p><strong>Teaching approach:</strong> {section.teaching_approach}</p>}{section.facilities?.length ? <ul className="list-disc pl-5">{section.facilities.map((facility, index) => <li key={`${facility.title}-${index}`}><strong>{facility.title}</strong>{facility.description ? ` — ${facility.description}` : ""}</li>)}</ul> : null}{!section.introduction && !section.vision && !section.mission && !section.teaching_approach && !section.facilities?.length && <p className="text-xs text-muted-foreground">No About content configured.</p>}</div>
  if (section.type === "why_choose_us") return section.items.length ? <div className="mt-3 grid gap-2 sm:grid-cols-2">{section.items.map((item, index) => <div key={`${item.title}-${index}`} className="rounded-lg border bg-background/70 p-2"><p className="text-sm font-medium">{item.title}</p><p className="text-xs text-muted-foreground">{item.description}</p></div>)}</div> : <p className="mt-3 text-xs text-muted-foreground">No reasons configured.</p>
  if (section.type === "achievements") return <p className="mt-3 text-xs text-muted-foreground">{section.achievement_ids.length} configured achievement reference{section.achievement_ids.length === 1 ? "" : "s"}. Details appear only when backend eligibility checks pass.</p>
  if (section.type === "testimonials") {
    const testimonials = configuration.testimonials.filter((item) => item.is_visible && item.consent_confirmed_at && !item.consent_withdrawn_at).sort((left, right) => left.display_order - right.display_order)
    return testimonials.length ? <div className="mt-3 grid gap-2 sm:grid-cols-2">{testimonials.map((item) => <blockquote key={item.id} className="rounded-lg border bg-background/70 p-3"><p className="text-sm">“{item.text}”</p><footer className="mt-2 text-xs text-muted-foreground">{item.author_name}{item.course_or_designation ? ` · ${item.course_or_designation}` : ""}{item.rating ? ` · ${item.rating}/5` : ""}</footer></blockquote>)}</div> : <p className="mt-3 text-xs text-muted-foreground">Testimonial presentation: {section.presentation}. No visible testimonials with current consent are configured.</p>
  }
  if (section.type === "featured_courses") return <p className="mt-3 text-xs text-muted-foreground">{section.course_ids.length} configured course reference{section.course_ids.length === 1 ? "" : "s"}.</p>
  if (section.type === "faculty_showcase") return <p className="mt-3 text-xs text-muted-foreground">{section.faculty_ids.length} configured faculty reference{section.faculty_ids.length === 1 ? "" : "s"}.</p>
  if (section.type === "branches") return <p className="mt-3 text-xs text-muted-foreground">{section.branch_ids.length} configured branch reference{section.branch_ids.length === 1 ? "" : "s"}.</p>
  if (section.type === "admission_enquiry") return <span className="mt-3 inline-flex rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">{section.cta_label}</span>
  return null
}
type PreviewMode = "desktop" | "mobile"

const PUBLIC_PREVIEW_PAGES: WebsiteEditorPage["type"][] = ["home", "about", "courses", "faculty", "achievements", "contact"]

function previewConfiguration(preview: WebsiteDraftPreview): WebsiteEditorConfiguration | null {
  const snapshot = preview.snapshot
  const result = websiteEditorConfigurationSchema.safeParse({
    schema_version: snapshot.schema_version,
    template: snapshot.template,
    branding: snapshot.branding,
    appearance: snapshot.appearance,
    header: snapshot.header,
    navigation: snapshot.navigation,
    pages: snapshot.pages,
    testimonials: [],
    footer: snapshot.footer,
    contact: snapshot.contact,
    lead_generation: snapshot.lead_generation,
    privacy: snapshot.privacy,
    seo: snapshot.seo,
  })
  return result.success ? result.data : null
}

function publicationIssuesFromError(error: unknown): WebsiteLifecycleIssue[] {
  if (!(error instanceof HttpError) || !error.data || typeof error.data !== "object") return []
  const body = error.data as { error?: { details?: unknown } }
  if (!Array.isArray(body.error?.details)) return []
  return body.error.details.flatMap((issue) => {
    const parsed = websiteLifecycleIssueSchema.safeParse(issue)
    return parsed.success ? [parsed.data] : []
  })
}

function SnapshotContentSummary({ preview }: { preview: WebsiteDraftPreview }) {
  const groups = [
    { label: "Courses", items: preview.snapshot.content.courses, title: "name", detail: "short_description" },
    { label: "Faculty", items: preview.snapshot.content.faculty, title: "display_name", detail: "designation" },
    { label: "Branches", items: preview.snapshot.content.branches, title: "name", detail: "city" },
    { label: "Achievements", items: preview.snapshot.content.achievements, title: "title", detail: "year" },
    { label: "Testimonials", items: preview.snapshot.content.testimonials, title: "author_name", detail: "text" },
  ]
  return <div className="grid gap-3 md:grid-cols-2">{groups.map((group) => <section key={group.label} className="rounded-lg border p-3"><h3 className="text-sm font-semibold">{group.label} <span className="font-normal text-muted-foreground">({group.items.length})</span></h3>{group.items.length ? <ul className="mt-2 space-y-2">{group.items.slice(0, 4).map((item, index) => <li key={typeof item.id === "string" ? item.id : `${group.label}-${index}`} className="min-w-0"><p className="truncate text-sm font-medium">{String(item[group.title] ?? "")}</p><p className="line-clamp-2 text-xs text-muted-foreground">{String(item[group.detail] ?? "")}</p></li>)}</ul> : <p className="mt-2 text-xs text-muted-foreground">No eligible items in the saved draft preview.</p>}{group.items.length > 4 ? <p className="mt-2 text-xs text-muted-foreground">Showing 4 of {group.items.length} eligible items.</p> : null}</section>)}</div>
}

const FONT_LABELS = {
  "modern-sans": "Modern Sans",
  "classic-serif": "Classic Serif",
  "geometric-sans": "Geometric Sans",
} as const

function isRevisionConflict(error: unknown): boolean {
  return error instanceof HttpError && error.code === "WEBSITE_DRAFT_REVISION_CONFLICT"
}

function editorStatusLabel(status: string | undefined): string {
  if (!status) return "Draft"
  return `${status.charAt(0).toUpperCase()}${status.slice(1)}`
}

const PAGE_LABELS: Record<WebsiteEditorPage["type"], string> = {
  home: "Home", about: "About", courses: "Courses", course_details: "Course details",
  faculty: "Faculty", achievements: "Achievements", contact: "Contact",
}

function emptyWebsiteConfiguration(displayName: string): WebsiteEditorConfiguration {
  return {
    schema_version: 2,
    template: "modern",
    branding: { display_name: displayName, logo_asset_id: null, favicon_asset_id: null },
    appearance: { primary_color: "#1f4b99", secondary_color: "#f0a23b", font: "modern-sans", option: "clean" },
    header: { layout: "standard", show_branding: true, show_enquiry_cta: true, enquiry_cta_label: "Enquire now", show_public_contact: false, show_student_portal_link: false },
    navigation: [{ page: "home", label: "Home", visible: true }],
    pages: [
      { type: "home", enabled: true, sections: [] },
      { type: "about", enabled: true, sections: [] },
      { type: "courses", enabled: true, sections: [] },
      { type: "course_details", enabled: true, sections: [] },
      { type: "faculty", enabled: true, sections: [] },
      { type: "achievements", enabled: true, sections: [] },
      { type: "contact", enabled: true, sections: [] },
    ],
    testimonials: [],
    footer: { layout: "standard", institute_description: "", show_quick_links: true, show_contact: true, show_social_links: false, copyright_text: `© ${new Date().getFullYear()} ${displayName}`, privacy_link_enabled: true },
    contact: { phone: null, email: null, address: null, city: null, state: null, postal_code: null, country_code: "US", whatsapp_number: null, whatsapp_message: "", social_links: [] },
    lead_generation: { enabled: true, success_message: "Thank you for your enquiry. Our team will contact you shortly.", floating_whatsapp_enabled: true, mobile_call_enabled: true, email_enabled: true },
    privacy: { policy_mode: "institute_managed", sections: [] },
    seo: { indexing_enabled: true, default_title: null, default_description: null, social_image_asset_id: null, google_verification: null, pages: {} },
  }
}

function EditorSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading website editor">
      <div className="flex items-center justify-between gap-4 border-b pb-4">
        <div className="space-y-2"><Skeleton className="h-5 w-40" /><Skeleton className="h-3 w-64" /></div>
        <Skeleton className="h-8 w-28" />
      </div>
      <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <Skeleton className="min-h-96 rounded-xl" />
        <Skeleton className="min-h-96 rounded-xl" />
      </div>
    </div>
  )
}

function useUnsavedNavigationGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return

    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ""
    }
    const guardLinks = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const target = event.target
      if (!(target instanceof Element)) return
      const anchor = target.closest("a[href]")
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target || anchor.hasAttribute("download")) return
      const destination = new URL(anchor.href, window.location.href)
      if (destination.origin !== window.location.origin || destination.href === window.location.href) return
      if (window.confirm("You have unsaved website changes. Leave this editor and discard them?")) return
      event.preventDefault()
      event.stopImmediatePropagation()
    }

    window.addEventListener("beforeunload", beforeUnload)
    document.addEventListener("click", guardLinks, true)
    return () => {
      window.removeEventListener("beforeunload", beforeUnload)
      document.removeEventListener("click", guardLinks, true)
    }
  }, [dirty])
}

function WebsiteAppearancePreview({ configuration, selectedPage, mode, assetPreviewUrls, sourceLabel = "Local configuration preview" }: {
  configuration: WebsiteEditorConfiguration
  selectedPage: WebsiteEditorPage["type"]
  mode: PreviewMode
  assetPreviewUrls?: Record<string, string>
  sourceLabel?: string
}) {
  const primary = websiteHexColorSchema.safeParse(configuration.appearance.primary_color).success ? configuration.appearance.primary_color : "#1f4b99"
  const secondary = websiteHexColorSchema.safeParse(configuration.appearance.secondary_color).success ? configuration.appearance.secondary_color : "#f0a23b"
  const fontClass = configuration.appearance.font === "classic-serif" ? "font-serif" : configuration.appearance.font === "geometric-sans" ? "font-sans tracking-tight" : "font-sans"
  const displayName = configuration.branding.display_name
  const page = configuration.pages.find((item) => item.type === selectedPage)
  const visibleNavigation = configuration.navigation.filter((item) => item.visible && configuration.pages.some((candidate) => candidate.type === item.page && candidate.enabled))

  return <div className="min-h-0 rounded-xl border bg-muted/30 p-3 sm:p-5"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2 text-sm font-medium"><EyeIcon className="size-4 text-muted-foreground" />Website preview</div><Badge variant="outline">Draft only · not the published website</Badge></div><div className={`mx-auto min-h-[420px] overflow-hidden rounded-xl border bg-background shadow-sm transition-[max-width] ${mode === "mobile" ? "max-w-[340px]" : "max-w-5xl"}`}><div className="flex h-9 items-center gap-1.5 border-b bg-muted/60 px-3" aria-hidden="true"><span className="size-2 rounded-full bg-muted-foreground/30" /><span className="size-2 rounded-full bg-muted-foreground/30" /><span className="size-2 rounded-full bg-muted-foreground/30" /><span className="ml-2 min-w-0 truncate rounded bg-background px-2 py-0.5 text-[10px] text-muted-foreground">{sourceLabel}</span></div><div className={fontClass}><header className={`flex min-h-14 gap-3 border-b px-4 sm:px-7 ${configuration.header.layout === "centered" ? "flex-col items-center justify-center py-3" : "items-center justify-between"}`}>{configuration.header.show_branding ? <div className="flex min-w-0 items-center gap-2.5"><span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-md text-xs font-bold text-white" style={{ backgroundColor: primary }}>{configuration.branding.logo_asset_id ? <WebsiteAssetPreview assetId={configuration.branding.logo_asset_id} previewUrl={assetPreviewUrls?.[configuration.branding.logo_asset_id] ?? null} allowAuthorizedLookup={!assetPreviewUrls} alt={`${displayName} logo`} width={32} height={32} className="border-0" /> : displayName.trim().slice(0, 1).toUpperCase() || "I"}</span><span className="truncate text-sm font-semibold">{displayName || "Institute name"}</span></div> : null}<div className="flex flex-wrap items-center justify-end gap-2">{visibleNavigation.map((item) => <span key={item.page} className="text-[10px] text-muted-foreground">{item.label}</span>)}{configuration.header.show_public_contact ? <span className="text-[10px] text-muted-foreground">Contact</span> : null}{configuration.header.show_student_portal_link ? <span className="text-[10px] text-muted-foreground">Student Portal</span> : null}{configuration.header.show_enquiry_cta ? <span className="rounded-full px-3 py-1 text-[10px] font-medium" style={{ backgroundColor: `${primary}15`, color: primary }}>{configuration.header.enquiry_cta_label}</span> : null}</div></header><main className="space-y-3 px-4 py-5 sm:px-8 sm:py-8"><div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground"><span className="size-1.5 rounded-full" style={{ backgroundColor: secondary }} />{PAGE_LABELS[selectedPage]} page · draft preview</div>{!page?.enabled ? <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">This page is disabled in the current draft.</div> : page.sections.filter((section) => section.enabled).map((section) => <section key={section.type} className={`rounded-xl border p-4 ${section.layout === "centered" ? "text-center" : ""}`} style={section.type === "hero" ? { background: `linear-gradient(125deg, ${primary}18, ${secondary}25)` } : undefined}><div className="mb-2 flex items-center justify-between gap-2"><h2 className="font-semibold">{section.heading || section.type.replaceAll("_", " ")}</h2><span className="rounded bg-muted px-2 py-0.5 text-[10px] capitalize">{section.layout}</span></div>{section.description ? <p className="text-sm text-muted-foreground">{section.description}</p> : null}{section.type === "hero" ? <div className="mt-3 space-y-2"><WebsiteAssetPreview assetId={section.image_asset_id} previewUrl={section.image_asset_id ? assetPreviewUrls?.[section.image_asset_id] ?? null : null} allowAuthorizedLookup={!assetPreviewUrls} alt={`${section.heading ?? "Hero"} image`} width={640} height={220} className="max-w-full" /><span className="inline-flex rounded-md px-3 py-1.5 text-xs font-medium text-white" style={{ backgroundColor: primary }}>{section.cta_label}</span></div> : renderPreviewContent(section, configuration, assetPreviewUrls)}</section>)}<footer className={`rounded-xl border p-4 ${configuration.footer.layout === "minimal" ? "text-center" : ""}`}><p className="text-xs font-medium">{configuration.footer.copyright_text}</p>{configuration.footer.institute_description ? <p className="mt-1 text-xs text-muted-foreground">{configuration.footer.institute_description}</p> : null}<div className="mt-2 flex flex-wrap gap-2 text-[10px] text-muted-foreground">{configuration.footer.show_quick_links ? <span>Quick links</span> : null}{configuration.footer.show_contact ? <span>Contact</span> : null}{configuration.footer.show_social_links && configuration.contact.social_links.length ? <span>Social</span> : null}{configuration.footer.privacy_link_enabled ? <span>Privacy</span> : null}</div></footer><p className="pt-1 text-center text-xs text-muted-foreground">Illustrative configuration preview only. Public content and responsive rendering are not verified here.</p></main></div></div></div>
}

function WebsiteEditorForInstitute({
  instituteId,
  instituteName,
}: {
  instituteId: string
  instituteName: string
}) {
  const router = useRouter()
  const [panel, setPanel] = useState<EditorPanel>("template")
  const [selectedPage, setSelectedPage] = useState<WebsiteEditorPage["type"]>("home")
  const [previewMode, setPreviewMode] = useState<PreviewMode>("desktop")
  const [savedPreviewOpen, setSavedPreviewOpen] = useState(false)
  const [publishDialogOpen, setPublishDialogOpen] = useState(false)
  const [publishRevision, setPublishRevision] = useState<number | null>(null)
  const [publicationError, setPublicationError] = useState<unknown>(null)
  const [saveError, setSaveError] = useState<unknown>(null)
  const [revisionConflict, setRevisionConflict] = useState(false)
  const saveInFlight = useRef(false)
  const overviewQuery = useWebsiteOverview()
  const overview = overviewQuery.data
  const configured = Boolean(overview?.configured && overview.website)
  const domainsQuery = useWebsiteDomainsSummary({ enabled: configured })
  const templatesQuery = useWebsiteTemplates({ enabled: configured })
  const configurationQuery = useWebsiteConfiguration({ enabled: configured })
  const saveMutation = useSaveWebsiteConfiguration()
  const publishMutation = usePublishWebsite()
  const draftPreviewQuery = useWebsiteDraftPreview()
  const { hasPermission } = useAuthorization()
  const form = useForm<WebsiteEditorConfiguration>({
    resolver: zodResolver(websiteEditorConfigurationSchema),
    defaultValues: emptyWebsiteConfiguration(instituteName),
    mode: "onChange",
  })
  const { reset, formState } = form
  const [editingSnapshot, setEditingSnapshot] = useState<WebsiteConfigurationResponse["data"] | null>(null)
  const initializedForm = useRef(false)
  const values = useWatch({ control: form.control }) as WebsiteEditorConfiguration
  const dirty = formState.isDirty
  useUnsavedNavigationGuard(dirty)

  useEffect(() => {
    if (editingSnapshot && !initializedForm.current) {
      initializedForm.current = true
      reset(editingSnapshot.configuration)
    }
  }, [editingSnapshot, reset])

  if (configurationQuery.data && editingSnapshot === null) {
    setEditingSnapshot(configurationQuery.data)
  }

  const configuration = values ?? editingSnapshot?.configuration ?? configurationQuery.data?.configuration
  const expectedRevision = editingSnapshot?.revision ?? configurationQuery.data?.revision
  const parsedDraft = configuration ? websiteEditorConfigurationSchema.safeParse(configuration) : null
  const canEdit = Boolean(
    overview?.permitted_actions.manage_identity &&
    hasPermission("website.manage") &&
    overview.entitlement.enabled
  )
  const saveBusy = saveMutation.isPending
  const canSave = canEdit && dirty && formState.isValid && parsedDraft?.success === true && Boolean(configuration && expectedRevision) && !saveBusy && !revisionConflict
  const canPreview = Boolean(overview?.permitted_actions.preview && hasPermission("website.read") && hasPermission("website.preview") && hasPermission("website.content.read"))
  const canPublish = Boolean(overview?.permitted_actions.publish && hasPermission("website.read") && hasPermission("website.publish") && hasPermission("website.content.read"))

  async function saveDraft(nextConfiguration: WebsiteEditorConfiguration): Promise<number | null> {
    const snapshot = editingSnapshot
    if (saveInFlight.current || !snapshot || !overview?.website || !canEdit) return null
    saveInFlight.current = true
    setSaveError(null)
    setRevisionConflict(false)
    try {
      const result = await saveMutation.mutateAsync({
        instituteId,
        expectedRevision: snapshot.revision,
        configuration: nextConfiguration,
      })
      setEditingSnapshot({ ...snapshot, ...result })
      reset(result.configuration)
      toast.success("Website draft saved")
      return result.revision
    } catch (error) {
      setSaveError(error)
      if (isRevisionConflict(error)) setRevisionConflict(true)
      return null
    } finally {
      saveInFlight.current = false
    }
  }

  async function saveUnsavedDraft(): Promise<number | null> {
    if (!dirty) return editingSnapshot?.revision ?? configurationQuery.data?.revision ?? null
    let savedRevision: number | null = null
    await form.handleSubmit(async (nextConfiguration) => {
      savedRevision = await saveDraft(nextConfiguration)
    }, () => toast.error("Fix the highlighted draft values before continuing."))()
    return savedRevision
  }

  async function requestSavedDraftPreview(): Promise<WebsiteDraftPreview | null> {
    if (!canPreview) {
      toast.error("Your role cannot access the authenticated draft preview.")
      return null
    }
    const expectedRevision = await saveUnsavedDraft()
    if (expectedRevision === null) return null
    const result = await draftPreviewQuery.refetch()
    if (result.isError || !result.data) {
      setSavedPreviewOpen(true)
      return null
    }
    if (result.data.draft_revision !== expectedRevision) {
      setSaveError(new HttpError("The preview returned a different saved draft revision. Review the latest draft before continuing.", { code: "WEBSITE_DRAFT_REVISION_CONFLICT" }))
      setRevisionConflict(true)
      setSavedPreviewOpen(true)
      return null
    }
    setSavedPreviewOpen(true)
    return result.data
  }

  async function requestPublication() {
    if (!canPublish) return
    setPublicationError(null)
    const expectedRevision = await saveUnsavedDraft()
    if (expectedRevision === null) return
    if (!canPreview) {
      setPublicationError(new HttpError("Your role cannot access the saved-draft preview required for publication review.", { code: "WEBSITE_PREVIEW_FORBIDDEN" }))
      setPublishRevision(null)
      setPublishDialogOpen(true)
      return
    }
    const result = await draftPreviewQuery.refetch()
    if (result.isError || !result.data) {
      setPublicationError(result.error ?? new Error("The saved draft preview could not be loaded."))
      setPublishRevision(null)
      setPublishDialogOpen(true)
      return
    }
    if (result.data.draft_revision !== expectedRevision) {
      setPublicationError(new HttpError("The saved draft changed during publication review. Reload and review the latest revision.", { code: "WEBSITE_DRAFT_REVISION_CONFLICT" }))
      setPublishRevision(null)
      setPublishDialogOpen(true)
      return
    }
    if (!isWebsiteDraftRevisionPublishable(result.data, expectedRevision)) {
      setSavedPreviewOpen(true)
      toast.error("Review the publication blockers in the saved draft preview.")
      return
    }
    setPublishRevision(expectedRevision)
    setPublishDialogOpen(true)
  }

  async function retryPublicationValidation() {
    setPublicationError(null)
    setPublishRevision(null)
    await requestPublication()
  }

  async function publishCurrentDraft() {
    if (publishRevision === null || publishMutation.isPending || !canPublish) return
    setPublicationError(null)
    try {
      const result = await publishMutation.mutateAsync({ instituteId, expectedRevision: publishRevision })
      setPublishDialogOpen(false)
      toast.success(result.website.status === "published" ? "Website publication confirmed" : "Website publication request completed")
    } catch (error) {
      setPublicationError(error)
    }
  }

  async function refreshAfterAssetMutation() {
    if (!dirty) {
      await reloadLatestConfiguration()
      return
    }
    setSaveError(new HttpError("A website asset change advanced the draft revision. Your unsaved editor values are preserved; reload the latest configuration before saving.", { code: "WEBSITE_DRAFT_REVISION_CONFLICT" }))
    setRevisionConflict(true)
  }

  async function reloadLatestConfiguration() {
    if (dirty && !window.confirm("Reload the latest website configuration and discard your unsaved changes?")) return
    const result = await configurationQuery.refetch()
    if (result.isSuccess && result.data) {
      setEditingSnapshot(result.data)
      reset(result.data.configuration)
      initializedForm.current = true
      setSaveError(null)
      setRevisionConflict(false)
      return
    }
    setSaveError(result.error ?? new Error("The latest website configuration could not be loaded."))
  }

  function goBack() {
    if (dirty && !window.confirm("Leave this editor and discard your unsaved website changes?")) return
    router.push("/website")
  }

  if (overviewQuery.isPending) return <EditorSkeleton />
  if (overviewQuery.isError || !overview) {
    return (
      <Alert variant="destructive"><CircleAlertIcon /><AlertTitle>Website editor could not be opened</AlertTitle><AlertDescription className="flex flex-wrap items-center justify-between gap-3"><span>{overviewQuery.error instanceof Error ? overviewQuery.error.message : "The website overview request failed."}</span><Button size="sm" variant="outline" onClick={() => void overviewQuery.refetch()}><RefreshCwIcon />Try again</Button></AlertDescription></Alert>
    )
  }
  if (!configured) {
    return (
      <Card><CardContent className="flex flex-col items-center gap-3 py-12 text-center"><div className="flex size-12 items-center justify-center rounded-full bg-muted"><LockKeyholeIcon className="size-5" /></div><h1 className="text-lg font-semibold">Create your website first</h1><p className="max-w-md text-sm text-muted-foreground">The editor is available after website initialization. It will not create a website automatically.</p><Button render={<Link href="/website" />}>Go to website overview</Button></CardContent></Card>
    )
  }
  if (configurationQuery.isPending || templatesQuery.isPending || (editingSnapshot === null && configurationQuery.isFetching)) return <EditorSkeleton />
  if (!configurationQuery.data) {
    return <Alert variant="destructive"><CircleAlertIcon /><AlertTitle>Website configuration could not be loaded</AlertTitle><AlertDescription className="flex flex-wrap items-center justify-between gap-3"><span>{configurationQuery.error instanceof Error ? configurationQuery.error.message : "The configuration request failed."}</span><Button size="sm" variant="outline" onClick={() => void configurationQuery.refetch()}><RefreshCwIcon />Try again</Button></AlertDescription></Alert>
  }

  const currentSnapshot = editingSnapshot ?? configurationQuery.data
  const currentConfiguration = currentSnapshot.configuration
  const loadedTemplate = templatesQuery.data?.find((item) => item.id === currentConfiguration.template)
  const draftConfiguration = values ?? currentConfiguration

  if (!loadedTemplate) {
    return <Alert variant="destructive"><CircleAlertIcon /><AlertTitle>Website template registry is unavailable</AlertTitle><AlertDescription className="flex flex-wrap items-center justify-between gap-3"><span>{templatesQuery.error instanceof Error ? templatesQuery.error.message : "The selected template is missing from the backend registry."}</span><Button size="sm" variant="outline" onClick={() => void templatesQuery.refetch()}><RefreshCwIcon />Try again</Button></AlertDescription></Alert>
  }

  return (
    <div className="space-y-4 pb-2">
      <header className="flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <Button variant="ghost" size="icon-sm" aria-label="Back to website overview" onClick={goBack}><ArrowLeftIcon /></Button>
          <div className="min-w-0">
            <h1 className="text-base font-semibold">Website editor</h1>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{draftConfiguration.branding.display_name} · {overview.website?.default_hostname}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          <Badge variant={overview.website?.status === "published" ? "default" : "secondary"}>{editorStatusLabel(overview.website?.status)}</Badge>
          <Badge variant={dirty ? "outline" : "secondary"} className={dirty ? "border-amber-500/40 text-amber-700 dark:text-amber-300" : ""}>{dirty ? "Unsaved changes" : `Draft revision ${currentSnapshot.revision}`}</Badge>
          {overview.website?.published_revision !== null && overview.website?.published_revision !== undefined ? <Badge variant="outline">Published revision {overview.website.published_revision}</Badge> : null}
          {overview.website?.has_unpublished_changes ? <Badge variant="outline">Unpublished changes</Badge> : null}
          <Button size="sm" variant="outline" disabled={!canPreview || saveBusy || draftPreviewQuery.isFetching} onClick={() => void requestSavedDraftPreview()}><EyeIcon />Preview saved draft</Button>
          <Button size="sm" disabled={!canPublish || saveBusy || publishMutation.isPending} onClick={() => void requestPublication()}>
            {publishMutation.isPending ? <Loader2Icon className="animate-spin" /> : <UploadCloudIcon />}
            {publishMutation.isPending ? "Publishing…" : overview.website?.status === "published" && overview.website.has_unpublished_changes ? "Publish changes" : overview.website?.status === "published" ? "Republish website" : overview.website?.status === "unpublished" ? "Republish website" : "Publish website"}
          </Button>
          <Button size="sm" disabled={!canSave} onClick={() => void form.handleSubmit(saveDraft)()}>
            {saveBusy ? <Loader2Icon className="animate-spin" /> : <SaveIcon />}
            {saveBusy ? "Saving…" : "Save draft"}
          </Button>
        </div>
      </header>

      {!canEdit ? <Alert><LockKeyholeIcon /><AlertTitle>Read-only website configuration</AlertTitle><AlertDescription>Your current permission or website entitlement does not allow draft configuration changes. Existing configuration remains visible.</AlertDescription></Alert> : null}
      {!canPreview ? <Alert><LockKeyholeIcon /><AlertTitle>Authenticated preview unavailable</AlertTitle><AlertDescription>Preview requires the backend preview and public-content permissions, an eligible subscription, and an initialized website. The local appearance sketch remains illustrative and is not a saved backend preview.</AlertDescription></Alert> : null}
      {!canPublish ? <Alert><LockKeyholeIcon /><AlertTitle>Publication restricted</AlertTitle><AlertDescription>Publishing requires the backend publication and public-content permissions, an active institute, and current website subscription eligibility. Unpublication remains available separately when permitted.</AlertDescription></Alert> : null}
      {configurationQuery.isError ? <Alert variant="destructive"><CircleAlertIcon /><AlertTitle>Latest configuration refresh failed</AlertTitle><AlertDescription className="flex flex-wrap items-center justify-between gap-3"><span>Your loaded editor state is preserved. Retry the read before continuing if another user may have updated this draft.</span><Button size="xs" variant="outline" onClick={() => void configurationQuery.refetch()}>Retry refresh</Button></AlertDescription></Alert> : null}
      {overview.website?.status === "published" ? <Alert><EyeIcon /><AlertTitle>Changes stay in draft</AlertTitle><AlertDescription>Saving branding and appearance will not change the published website. The current public version remains unchanged until a later publication workflow.</AlertDescription></Alert> : null}
      {currentSnapshot.upgrade_available ? <Alert><CircleAlertIcon /><AlertTitle>Configuration was upgraded for editing</AlertTitle><AlertDescription>The backend returned the current schema version. Saving will preserve the full normalized configuration.</AlertDescription></Alert> : null}
      {saveError ? <Alert variant="destructive"><CircleAlertIcon /><AlertTitle>{revisionConflict ? "Website draft changed elsewhere" : "Draft could not be saved"}</AlertTitle><AlertDescription className="space-y-3"><p>{getWebsiteErrorMessage(saveError, "Your changes are still here. Try saving again.")}</p>{revisionConflict ? <Button size="sm" variant="outline" onClick={() => void reloadLatestConfiguration()}><RefreshCwIcon />Reload latest configuration</Button> : null}</AlertDescription></Alert> : null}
      {dirty && parsedDraft && !parsedDraft.success ? <Alert variant="destructive"><CircleAlertIcon /><AlertTitle>Review website configuration</AlertTitle><AlertDescription>{parsedDraft.error.issues[0]?.message ?? "One or more configuration values are invalid."}</AlertDescription></Alert> : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(280px,340px)_minmax(0,1fr)]">
        <section className="min-w-0 rounded-xl border bg-card">
          <div className="border-b p-3">
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1 sm:grid-cols-4" role="tablist" aria-label="Website customization">
              {([
                ["template", "Template", TypeIcon],
                ["branding", "Branding", ImageIcon],
                ["appearance", "Appearance", PaletteIcon],
                ["pages", "Pages & sections", FileTextIcon],
                ["navigation", "Navigation", MenuIcon],
                ["header", "Header", PanelTopIcon],
                ["footer", "Footer", PanelBottomIcon],
              ] as const).map(([id, label, Icon]) => (
                <button key={id} type="button" role="tab" aria-selected={panel === id} onClick={() => setPanel(id)} className={`flex min-h-9 items-center justify-center gap-1 rounded-md px-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${panel === id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
                  <Icon className="size-3.5" />{label}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-5 p-4" role="tabpanel">
            {panel === "template" ? (
              <div className="space-y-4">
                <div><h2 className="font-semibold">Template</h2><p className="mt-1 text-sm text-muted-foreground">The template is stored with your draft configuration and keeps its current content.</p></div>
                {templatesQuery.isError ? <Alert variant="destructive"><CircleAlertIcon /><AlertTitle>Template options could not be loaded</AlertTitle><AlertDescription className="flex flex-wrap items-center justify-between gap-3"><span>{templatesQuery.error instanceof Error ? templatesQuery.error.message : "Template registry request failed."}</span><Button size="xs" variant="outline" onClick={() => void templatesQuery.refetch()}>Retry</Button></AlertDescription></Alert> : loadedTemplate ? <button type="button" disabled className="w-full rounded-xl border border-primary/50 bg-primary/5 p-4 text-left ring-1 ring-primary/10"><div className="flex items-start justify-between gap-3"><div><p className="font-semibold">{loadedTemplate.display_name}</p><p className="mt-1 text-sm text-muted-foreground">{loadedTemplate.description}</p></div><Badge><CheckIcon />Selected</Badge></div><div className="mt-4 rounded-lg border bg-background p-3"><div className="h-2 w-24 rounded bg-primary/50" /><div className="mt-2 h-2 w-40 max-w-full rounded bg-muted-foreground/20" /><div className="mt-1.5 h-2 w-32 max-w-full rounded bg-muted-foreground/20" /></div><p className="mt-3 text-xs text-muted-foreground">Only the production-ready template returned by the backend is available.</p></button> : <Alert><CircleAlertIcon /><AlertTitle>Current template unavailable</AlertTitle><AlertDescription>The saved template identifier is not present in the backend registry. It has been preserved and no replacement was selected.</AlertDescription></Alert>}
              </div>
            ) : null}

            {panel === "branding" ? (
              <div className="space-y-5">
                <div><h2 className="font-semibold">Branding</h2><p className="mt-1 text-sm text-muted-foreground">These values change the public website identity only.</p></div>
                <div className="space-y-2"><Label htmlFor="website-display-name">Website display name</Label><Input id="website-display-name" maxLength={180} disabled={!canEdit} aria-invalid={Boolean(form.formState.errors.branding?.display_name)} {...form.register("branding.display_name")} />{form.formState.errors.branding?.display_name ? <p className="text-xs text-destructive">{form.formState.errors.branding.display_name.message}</p> : <p className="text-xs text-muted-foreground">Does not change your operational institute name or website address.</p>}</div>
                <Separator />
                <WebsiteImageField label="Website logo" usage="logo" value={values.branding.logo_asset_id} disabled={!canEdit} onChange={(assetId) => form.setValue("branding.logo_asset_id", assetId, { shouldDirty: true, shouldValidate: true })} onAssetMutation={() => void refreshAfterAssetMutation()} />
                <WebsiteImageField label="Favicon" usage="favicon" value={values.branding.favicon_asset_id} disabled={!canEdit} onChange={(assetId) => form.setValue("branding.favicon_asset_id", assetId, { shouldDirty: true, shouldValidate: true })} onAssetMutation={() => void refreshAfterAssetMutation()} />
              </div>
            ) : null}

            {panel === "appearance" ? (
              <div className="space-y-5">
                <div><h2 className="font-semibold">Appearance</h2><p className="mt-1 text-sm text-muted-foreground">Choose supported colors and a template font combination.</p></div>
                {(["primary_color", "secondary_color"] as const).map((field) => {
                  const label = field === "primary_color" ? "Primary color" : "Secondary color"
                  const value = values.appearance[field] ?? ""
                  const valid = websiteEditorFieldsSchema.shape[field === "primary_color" ? "primaryColor" : "secondaryColor"].safeParse(value).success
                  return <div key={field} className="space-y-2"><Label htmlFor={field}>{label}</Label><div className="flex gap-2"><Input id={`${field}-picker`} type="color" aria-label={`${label} picker`} className="h-10 w-14 shrink-0 cursor-pointer p-1" disabled={!canEdit} value={valid ? value : "#ffffff"} onChange={(event) => form.setValue(`appearance.${field}`, event.target.value, { shouldDirty: true, shouldValidate: true })} /><Input id={field} aria-label={`${label} hexadecimal value`} className="font-mono uppercase" disabled={!canEdit} placeholder="#1F4B99" aria-invalid={Boolean(form.formState.errors.appearance?.[field])} {...form.register(`appearance.${field}`)} /></div>{form.formState.errors.appearance?.[field] ? <p className="text-xs text-destructive">Enter a six-digit hexadecimal color such as #1F4B99.</p> : <p className="text-xs text-muted-foreground">Use the six-digit hexadecimal format #RRGGBB.</p>}</div>
                })}
                <fieldset className="space-y-2"><legend className="text-sm font-medium">Font combination</legend><p className="text-xs text-muted-foreground">Options are supplied by the selected template.</p><div className="space-y-2">{(loadedTemplate.appearance.fonts ?? []).map((font) => { const selected = values.appearance.font === font; return <button key={font} type="button" disabled={!canEdit} aria-pressed={selected} onClick={() => form.setValue("appearance.font", font, { shouldDirty: true, shouldValidate: true })} className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60 ${selected ? "border-primary bg-primary/5" : "hover:bg-muted/60"}`}><span><span className={`block font-medium ${font === "classic-serif" ? "font-serif" : "font-sans"}`}>{FONT_LABELS[font]}</span><span className="mt-0.5 block text-xs text-muted-foreground">{font}</span></span>{selected ? <CheckIcon className="size-4 text-primary" /> : null}</button>})}</div></fieldset>
              </div>
            ) : null}

            {panel === "pages" ? <WebsitePagesSectionsPanel configuration={draftConfiguration} template={loadedTemplate} canEdit={canEdit} selectedPage={selectedPage} setSelectedPage={setSelectedPage} updateConfiguration={(update) => form.reset(update(form.getValues()), { keepDefaultValues: true })} onAssetMutation={() => void refreshAfterAssetMutation()} /> : null}
            {panel === "navigation" ? <WebsiteNavigationPanel configuration={draftConfiguration} canEdit={canEdit} updateConfiguration={(update) => form.reset(update(form.getValues()), { keepDefaultValues: true })} /> : null}
            {panel === "header" ? <WebsiteHeaderPanel configuration={draftConfiguration} template={loadedTemplate} canEdit={canEdit} updateConfiguration={(update) => form.reset(update(form.getValues()), { keepDefaultValues: true })} /> : null}
            {panel === "footer" ? <WebsiteFooterPanel configuration={draftConfiguration} template={loadedTemplate} canEdit={canEdit} updateConfiguration={(update) => form.reset(update(form.getValues()), { keepDefaultValues: true })} /> : null}
          </div>
        </section>

        <section className="min-w-0 space-y-3" aria-label="Website appearance preview">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-sm font-semibold">Preview</h2><p className="text-xs text-muted-foreground">A lightweight appearance preview, not a rendered website.</p></div>
            <div className="flex items-center gap-1 rounded-lg border bg-background p-1" aria-label="Preview size">
              <Button type="button" size="sm" variant={previewMode === "desktop" ? "secondary" : "ghost"} aria-pressed={previewMode === "desktop"} onClick={() => setPreviewMode("desktop")}><MonitorIcon />Desktop</Button>
              <Button type="button" size="sm" variant={previewMode === "mobile" ? "secondary" : "ghost"} aria-pressed={previewMode === "mobile"} onClick={() => setPreviewMode("mobile")}><SmartphoneIcon />Mobile</Button>
            </div>
          </div>
          <WebsiteAppearancePreview configuration={draftConfiguration} selectedPage={selectedPage} mode={previewMode} />
        </section>
      </div>

      <Dialog open={savedPreviewOpen} onOpenChange={setSavedPreviewOpen}>
        <DialogContent className="max-h-[92vh] max-w-6xl overflow-y-auto">
          <DialogHeader><DialogTitle>Saved website draft preview</DialogTitle><DialogDescription>This authenticated preview comes from the backend’s saved draft snapshot. It is separate from the local editor sketch and does not open a public website.</DialogDescription></DialogHeader>
          {draftPreviewQuery.isFetching ? <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground"><Loader2Icon className="size-4 animate-spin" />Loading saved draft preview…</div> : null}
          {draftPreviewQuery.isError ? <Alert variant="destructive"><CircleAlertIcon /><AlertTitle>Saved preview unavailable</AlertTitle><AlertDescription className="space-y-3"><p>{getWebsiteErrorMessage(draftPreviewQuery.error, "The saved preview could not be loaded.")}</p><Button size="sm" variant="outline" onClick={() => void requestSavedDraftPreview()}><RefreshCwIcon />Retry preview</Button></AlertDescription></Alert> : null}
          {draftPreviewQuery.data && !draftPreviewQuery.isFetching ? (() => {
            const preview = draftPreviewQuery.data
            const savedConfiguration = previewConfiguration(preview)
            const assetPreviewUrls = Object.fromEntries(Object.entries(preview.asset_previews).map(([id, item]) => [id, item.url]))
            return <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2"><Badge variant="outline">Saved draft revision {preview.draft_revision}</Badge><Badge variant="secondary">{editorStatusLabel(preview.website.status)}</Badge><Badge variant={preview.effective_availability.available ? "default" : "secondary"}>{preview.effective_availability.available ? "Effective availability: available" : `Effective availability: ${preview.effective_availability.reason ?? "unavailable"}`}</Badge></div>
              {!preview.validation.can_publish ? <Alert variant="destructive"><ShieldAlertIcon /><AlertTitle>Publication is blocked</AlertTitle><AlertDescription>{preview.validation.errors.length ? <ul className="list-disc space-y-1 pl-5">{preview.validation.errors.map((item, index) => <li key={`${item.code}-${item.path}-${index}`}>{item.message} <span className="text-xs">({item.path})</span></li>)}</ul> : "The backend has not approved this revision for publication."}</AlertDescription></Alert> : <Alert><CheckIcon /><AlertTitle>This revision passed backend publication checks</AlertTitle><AlertDescription>Publication still requires confirmation and a matching current revision.</AlertDescription></Alert>}
              {preview.validation.warnings.length ? <Alert><CircleAlertIcon /><AlertTitle>Publication warnings</AlertTitle><AlertDescription><ul className="list-disc pl-5">{preview.validation.warnings.map((item, index) => <li key={`${item.code}-${item.path}-${index}`}>{item.message}</li>)}</ul></AlertDescription></Alert> : null}
              {preview.validation.suppressed.length ? <Alert><CircleAlertIcon /><AlertTitle>Content suppressed by backend eligibility checks</AlertTitle><AlertDescription><ul className="list-disc pl-5">{preview.validation.suppressed.map((item, index) => <li key={`${item.code}-${item.path}-${index}`}>{item.message}</li>)}</ul></AlertDescription></Alert> : null}
              <div className="flex flex-wrap items-center gap-2">{PUBLIC_PREVIEW_PAGES.filter((page) => savedConfiguration?.pages.some((item) => item.type === page)).map((page) => <Button key={page} size="xs" variant={selectedPage === page ? "secondary" : "outline"} onClick={() => setSelectedPage(page)}>{PAGE_LABELS[page]}</Button>)}<div className="ml-auto flex gap-1"><Button size="sm" variant={previewMode === "desktop" ? "secondary" : "ghost"} onClick={() => setPreviewMode("desktop")}><MonitorIcon />Desktop</Button><Button size="sm" variant={previewMode === "mobile" ? "secondary" : "ghost"} onClick={() => setPreviewMode("mobile")}><SmartphoneIcon />Mobile</Button></div></div>
              {savedConfiguration ? <WebsiteAppearancePreview configuration={savedConfiguration} selectedPage={selectedPage} mode={previewMode} assetPreviewUrls={assetPreviewUrls} sourceLabel={`Backend saved snapshot · revision ${preview.draft_revision}`} /> : <Alert variant="destructive"><CircleAlertIcon /><AlertTitle>Preview format unavailable</AlertTitle><AlertDescription>The backend snapshot did not match the editor’s supported preview shape. No content was altered.</AlertDescription></Alert>}
              <SnapshotContentSummary preview={preview} />
            </div>
          })() : null}
          <DialogFooter><Button variant="outline" onClick={() => setSavedPreviewOpen(false)}>Close preview</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={publishDialogOpen} onOpenChange={(open) => { if (!publishMutation.isPending) setPublishDialogOpen(open) }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Confirm website publication</DialogTitle><DialogDescription>Review the exact saved revision before asking the backend to publish it.</DialogDescription></DialogHeader>
          <div className="space-y-3 text-sm"><div className="rounded-lg border bg-muted/20 p-3"><p><strong>Website:</strong> {draftConfiguration.branding.display_name}</p><p className="mt-1 break-all"><strong>Effective hostname:</strong> {domainsQuery.data?.effective_primary_hostname ?? overview.website?.default_hostname}</p><p className="mt-1"><strong>Draft revision:</strong> {publishRevision ?? "Loading"}</p><p className="mt-1"><strong>Current status:</strong> {editorStatusLabel(overview.website?.status)}</p></div>{draftPreviewQuery.data?.draft_revision === publishRevision && draftPreviewQuery.data.validation.warnings.length ? <Alert><CircleAlertIcon /><AlertTitle>Review publication warnings</AlertTitle><AlertDescription><ul className="list-disc pl-5">{draftPreviewQuery.data.validation.warnings.map((item, index) => <li key={`${item.code}-${item.path}-${index}`}>{item.message}</li>)}</ul></AlertDescription></Alert> : null}<p>Only this confirmed saved revision is sent. The backend checks publication eligibility again and rejects stale or blocked revisions. Public serving depends on deployment and effective website availability; this action does not guarantee DNS propagation, public rendering, or search indexing.</p></div>
          {publicationError ? <Alert variant="destructive"><CircleAlertIcon /><AlertTitle>{isRevisionConflict(publicationError) ? "Draft revision changed" : "Publication was not confirmed"}</AlertTitle><AlertDescription className="space-y-3"><p>{getWebsiteErrorMessage(publicationError, "The backend rejected the publication request.")}</p>{publicationIssuesFromError(publicationError).length ? <ul className="list-disc pl-5">{publicationIssuesFromError(publicationError).map((item, index) => <li key={`${item.code}-${item.path}-${index}`}>{item.message}</li>)}</ul> : null}{isRevisionConflict(publicationError) ? <Button size="sm" variant="outline" onClick={async () => { await reloadLatestConfiguration(); await overviewQuery.refetch(); setPublicationError(null); setPublishRevision(null); setPublishDialogOpen(false) }}><RefreshCwIcon />Reload and review current draft</Button> : null}{publishRevision === null && !isRevisionConflict(publicationError) ? <Button size="sm" variant="outline" onClick={() => void retryPublicationValidation()}><RefreshCwIcon />Retry draft validation</Button> : null}</AlertDescription></Alert> : null}
          <DialogFooter><Button variant="outline" disabled={publishMutation.isPending} onClick={() => setPublishDialogOpen(false)}>Cancel</Button><Button disabled={publishRevision === null || publishMutation.isPending} onClick={() => void publishCurrentDraft()}>{publishMutation.isPending ? <Loader2Icon className="animate-spin" /> : <UploadCloudIcon />}{publishMutation.isPending ? "Publishing…" : "Confirm publication"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export function WebsiteEditorView() {
  const { instituteId, activeInstitute, isReady, isSwitching } = useInstitute()
  if (!isReady || isSwitching || !instituteId) return <EditorSkeleton />
  return <WebsiteEditorForInstitute key={instituteId} instituteId={instituteId} instituteName={activeInstitute?.name ?? "your institute"} />
}
