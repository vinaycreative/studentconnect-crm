"use client"

import { useId, useState } from "react"
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, Trash2Icon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

import { websiteSectionTypesByPage } from "../editor-schema"
import { moveWebsiteNavigationItem, moveWebsitePageSection, setWebsitePageEnabled } from "../editor-transforms"
import type { WebsiteEditorConfiguration, WebsiteEditorPage, WebsiteEditorSection, WebsiteTemplate } from "../types"
import { WebsiteImageField } from "./website-media-picker"

type ConfigUpdater = (update: (current: WebsiteEditorConfiguration) => WebsiteEditorConfiguration) => void
type PageType = WebsiteEditorPage["type"]

const PAGE_LABELS: Record<PageType, string> = {
  home: "Home",
  about: "About",
  courses: "Courses",
  course_details: "Course details",
  faculty: "Faculty",
  achievements: "Achievements",
  contact: "Contact",
}

const PAGE_ROUTES: Record<PageType, string> = {
  home: "/",
  about: "/about",
  courses: "/courses",
  course_details: "/courses/:courseSlug (generated)",
  faculty: "/faculty",
  achievements: "/achievements",
  contact: "/contact",
}

const NAV_PAGE_TYPES = ["home", "about", "courses", "faculty", "achievements", "contact"] as const

function sectionLabel(type: WebsiteEditorSection["type"]): string {
  return type.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function changePage(
  configuration: WebsiteEditorConfiguration,
  pageType: PageType,
  updater: (page: WebsiteEditorPage) => WebsiteEditorPage
): WebsiteEditorConfiguration {
  return {
    ...configuration,
    pages: configuration.pages.map((page) => page.type === pageType ? updater(page) : page),
  }
}

function changeSection(
  configuration: WebsiteEditorConfiguration,
  pageType: PageType,
  index: number,
  updater: (section: WebsiteEditorSection) => WebsiteEditorSection
): WebsiteEditorConfiguration {
  return changePage(configuration, pageType, (page) => ({
    ...page,
    sections: page.sections.map((section, sectionIndex) => sectionIndex === index ? updater(section) : section),
  }))
}

function TextField({ label, value, onChange, disabled, maxLength = 180 }: {
  label: string
  value: string
  onChange: (value: string) => void
  disabled: boolean
  maxLength?: number
}) {
  const id = useId()
  return <div className="space-y-1.5"><Label htmlFor={id}>{label}</Label><Input id={id} value={value} maxLength={maxLength} disabled={disabled} onChange={(event) => onChange(event.target.value)} /></div>
}

function LongTextField({ label, value, onChange, disabled, maxLength = 2000 }: {
  label: string
  value: string
  onChange: (value: string) => void
  disabled: boolean
  maxLength?: number
}) {
  const id = useId()
  return <div className="space-y-1.5"><Label htmlFor={id}>{label}</Label><Textarea id={id} value={value} maxLength={maxLength} disabled={disabled} rows={3} onChange={(event) => onChange(event.target.value)} /></div>
}

function Toggle({ label, checked, disabled, onChange }: {
  label: string
  checked: boolean
  disabled: boolean
  onChange: (checked: boolean) => void
}) {
  return <label className="flex min-h-10 items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm"><span>{label}</span><input type="checkbox" className="size-4 accent-primary" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} /></label>
}

function LayoutPicker({ value, options, label, disabled, onChange }: {
  value: string
  options: readonly string[]
  label: string
  disabled: boolean
  onChange: (value: string) => void
}) {
  return <div className="space-y-1.5"><Label>{label}</Label><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{options.map((option) => <button key={option} type="button" aria-pressed={value === option} disabled={disabled} onClick={() => onChange(option)} className={`min-h-16 rounded-lg border p-2 text-left text-xs capitalize focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60 ${value === option ? "border-primary bg-primary/5" : "hover:bg-muted/50"}`}><span className="mb-2 block h-5 rounded border bg-muted/40" /><span className="font-medium">{option.replaceAll("_", " ")}</span></button>)}</div></div>
}

function SectionSpecificFields({ section, disabled, update, onAssetMutation }: {
  section: WebsiteEditorSection
  disabled: boolean
  update: (next: WebsiteEditorSection) => void
  onAssetMutation?: () => void
}) {
  if (section.type === "hero") return <div className="grid gap-3 sm:grid-cols-2"><WebsiteImageField label="Hero image" usage="hero" value={section.image_asset_id} onChange={(image_asset_id) => update({ ...section, image_asset_id })} disabled={disabled} className="sm:col-span-2" onAssetMutation={onAssetMutation} /><TextField label="Call to action label" value={section.cta_label ?? ""} disabled={disabled} onChange={(value) => update({ ...section, cta_label: value })} /><div className="space-y-1.5"><Label>Call to action</Label><select className="h-9 w-full rounded-md border bg-background px-3 text-sm" value={section.cta_action ?? "contact"} disabled={disabled} onChange={(event) => update({ ...section, cta_action: event.target.value as typeof section.cta_action })}><option value="contact">Contact</option><option value="courses">Courses</option><option value="enquiry">Enquiry</option></select></div></div>

  if (section.type === "about") return <div className="grid gap-3"><WebsiteImageField label="About section image" usage="section_image" value={section.image_asset_id} onChange={(image_asset_id) => update({ ...section, image_asset_id })} disabled={disabled} onAssetMutation={onAssetMutation} />{(["introduction", "vision", "mission", "teaching_approach"] as const).map((key) => <LongTextField key={key} label={key.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())} value={section[key] ?? ""} disabled={disabled} maxLength={3000} onChange={(value) => update({ ...section, [key]: value })} />)}<div className="space-y-2"><p className="text-sm font-medium">Facilities</p>{(section.facilities ?? []).map((facility, index) => <div key={index} className="grid gap-2 rounded-lg border p-2 sm:grid-cols-[1fr_1.4fr_auto]"><Input aria-label="Facility title" value={facility.title} maxLength={180} disabled={disabled} onChange={(event) => update({ ...section, facilities: (section.facilities ?? []).map((item, i) => i === index ? { ...item, title: event.target.value } : item) })} /><Input aria-label="Facility description" value={facility.description} maxLength={2000} disabled={disabled} onChange={(event) => update({ ...section, facilities: (section.facilities ?? []).map((item, i) => i === index ? { ...item, description: event.target.value } : item) })} /><Button type="button" size="icon-sm" variant="ghost" aria-label="Remove facility" disabled={disabled} onClick={() => update({ ...section, facilities: section.facilities?.filter((_, i) => i !== index) })}><Trash2Icon /></Button></div>)}<Button type="button" size="sm" variant="outline" disabled={disabled || (section.facilities?.length ?? 0) >= 12} onClick={() => update({ ...section, facilities: [...(section.facilities ?? []), { title: "New facility", description: "" }] })}><PlusIcon />Add facility</Button></div></div>

  if (section.type === "institute_highlights") return <div className="space-y-2"><p className="text-sm font-medium">Highlights</p>{section.items.map((item, index) => <div key={index} className="grid gap-2 rounded-lg border p-2 sm:grid-cols-[1fr_1fr_1fr_auto]"><Input aria-label="Highlight label" value={item.label} maxLength={180} disabled={disabled} onChange={(event) => update({ ...section, items: section.items.map((row, i) => i === index ? { ...row, label: event.target.value } : row) })} /><Input aria-label="Highlight value" value={item.value} maxLength={180} disabled={disabled} onChange={(event) => update({ ...section, items: section.items.map((row, i) => i === index ? { ...row, value: event.target.value } : row) })} /><select aria-label="Highlight icon" className="h-9 rounded-md border bg-background px-2 text-sm" value={item.icon ?? ""} disabled={disabled} onChange={(event) => update({ ...section, items: section.items.map((row, i) => i === index ? { ...row, icon: event.target.value ? event.target.value as NonNullable<typeof item.icon> : undefined } : row) })}><option value="">No icon</option><option value="experience">Experience</option><option value="students">Students</option><option value="awards">Awards</option><option value="faculty">Faculty</option><option value="branches">Branches</option><option value="custom">Custom</option></select><Button type="button" size="icon-sm" variant="ghost" aria-label="Remove highlight" disabled={disabled} onClick={() => update({ ...section, items: section.items.filter((_, i) => i !== index) })}><Trash2Icon /></Button></div>)}<Button type="button" size="sm" variant="outline" disabled={disabled || section.items.length >= 8} onClick={() => update({ ...section, items: [...section.items, { label: "New highlight", value: "Add value" }] })}><PlusIcon />Add highlight</Button></div>

  if (section.type === "why_choose_us") return <div className="space-y-2"><p className="text-sm font-medium">Reasons</p>{section.items.map((item, index) => <div key={index} className="grid gap-2 rounded-lg border p-2 sm:grid-cols-[1fr_1.4fr_auto]"><Input aria-label="Reason title" value={item.title} maxLength={180} disabled={disabled} onChange={(event) => update({ ...section, items: section.items.map((row, i) => i === index ? { ...row, title: event.target.value } : row) })} /><Input aria-label="Reason description" value={item.description} maxLength={2000} disabled={disabled} onChange={(event) => update({ ...section, items: section.items.map((row, i) => i === index ? { ...row, description: event.target.value } : row) })} /><Button type="button" size="icon-sm" variant="ghost" aria-label="Remove reason" disabled={disabled} onClick={() => update({ ...section, items: section.items.filter((_, i) => i !== index) })}><Trash2Icon /></Button></div>)}<Button type="button" size="sm" variant="outline" disabled={disabled || section.items.length >= 12} onClick={() => update({ ...section, items: [...section.items, { title: "New reason", description: "" }] })}><PlusIcon />Add reason</Button></div>

  if (section.type === "testimonials") return <div className="space-y-1.5"><Label>Presentation</Label><select className="h-9 w-full rounded-md border bg-background px-3 text-sm" value={section.presentation} disabled={disabled} onChange={(event) => update({ ...section, presentation: event.target.value as typeof section.presentation })}><option value="cards">Cards</option><option value="quotes">Quotes</option><option value="carousel">Carousel</option></select><p className="text-xs text-muted-foreground">Testimonial records remain managed in their dedicated workflow.</p></div>

  if (section.type === "admission_enquiry") return <div className="grid gap-3 sm:grid-cols-2"><TextField label="Call to action label" value={section.cta_label} disabled={disabled} onChange={(value) => update({ ...section, cta_label: value })} /><div className="space-y-1.5"><Label>Presentation</Label><select className="h-9 w-full rounded-md border bg-background px-3 text-sm" value={section.presentation} disabled={disabled} onChange={(event) => update({ ...section, presentation: event.target.value as typeof section.presentation })}><option value="button">Button</option><option value="compact">Compact</option><option value="full">Full</option></select></div></div>

  const preservedCount = section.type === "featured_courses" ? section.course_ids.length : section.type === "faculty_showcase" ? section.faculty_ids.length : section.type === "achievements" ? section.achievement_ids.length : section.branch_ids.length
  return <p className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">{preservedCount} existing content reference{preservedCount === 1 ? "" : "s"} preserved. Selection is managed in its dedicated public content task.</p>
}

export function WebsitePagesSectionsPanel({ configuration, template, canEdit, selectedPage, setSelectedPage, updateConfiguration, onAssetMutation }: {
  configuration: WebsiteEditorConfiguration
  template: WebsiteTemplate
  canEdit: boolean
  selectedPage: PageType
  setSelectedPage: (page: PageType) => void
  updateConfiguration: ConfigUpdater
  onAssetMutation?: () => void
}) {
  const page = configuration.pages.find((item) => item.type === selectedPage) ?? configuration.pages[0]
  const supportedTypes = template.sections[page.type] ?? websiteSectionTypesByPage[page.type]
  const pageEnabled = page.enabled

  function setEnabled(enabled: boolean) {
    if (page.type === "home") return
    updateConfiguration((current) => setWebsitePageEnabled(current, page.type, enabled))
  }

  return <div className="space-y-4">
    <div><h2 className="font-semibold">Pages &amp; sections</h2><p className="mt-1 text-sm text-muted-foreground">Choose a fixed page, then edit its supported sections.</p></div>
    <div className="grid gap-3 xl:grid-cols-[190px_minmax(0,1fr)]">
      <nav aria-label="Website pages" className="grid gap-1 self-start sm:grid-cols-2 xl:grid-cols-1">{configuration.pages.map((item) => <button key={item.type} type="button" aria-current={page.type === item.type ? "page" : undefined} onClick={() => setSelectedPage(item.type)} className={`rounded-lg border px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${page.type === item.type ? "border-primary bg-primary/5" : "hover:bg-muted/50"}`}><span className="block text-sm font-medium">{PAGE_LABELS[item.type]}</span><span className="block truncate text-[11px] text-muted-foreground">{item.enabled ? PAGE_ROUTES[item.type] : "Disabled"}</span></button>)}</nav>
      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3"><div><h3 className="font-medium">{PAGE_LABELS[page.type]}</h3><p className="text-xs text-muted-foreground">{page.type === "course_details" ? "Generated from eligible published courses; public detail routes require Courses and Course Details enabled." : PAGE_ROUTES[page.type]}</p></div><Toggle label={page.type === "home" ? "Required page" : "Page enabled"} checked={pageEnabled} disabled={!canEdit || page.type === "home"} onChange={setEnabled} /></div>
        {!pageEnabled ? <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">This page is disabled. Its sections and content remain saved and can be restored by enabling the page.</div> : <div className="space-y-2">{page.sections.map((section, index) => <details key={section.type} open={index === 0} className="group rounded-xl border"><summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 p-3 [&::-webkit-details-marker]:hidden"><span className="min-w-0 flex-1 text-sm font-medium capitalize">{sectionLabel(section.type)}</span><span className="text-xs text-muted-foreground">{section.layout}</span><span className="sr-only">Open section settings</span></summary><div className="space-y-3 border-t p-3"><div className="flex flex-wrap items-center gap-2"><Toggle label="Section enabled" checked={section.enabled} disabled={!canEdit} onChange={(enabled) => updateConfiguration((current) => changeSection(current, page.type, index, (currentSection) => ({ ...currentSection, enabled })))} /><div className="ml-auto flex gap-1"><Button type="button" size="icon-sm" variant="outline" aria-label={`Move ${sectionLabel(section.type)} up`} disabled={!canEdit || index === 0} onClick={() => updateConfiguration((current) => moveWebsitePageSection(current, page.type, index, -1))}><ArrowUpIcon /></Button><Button type="button" size="icon-sm" variant="outline" aria-label={`Move ${sectionLabel(section.type)} down`} disabled={!canEdit || index === page.sections.length - 1} onClick={() => updateConfiguration((current) => moveWebsitePageSection(current, page.type, index, 1))}><ArrowDownIcon /></Button></div></div>
          <LayoutPicker label="Section layout" value={section.layout} options={template.layouts} disabled={!canEdit} onChange={(layout) => updateConfiguration((current) => changeSection(current, page.type, index, (currentSection) => ({ ...currentSection, layout: layout as WebsiteEditorSection["layout"] })))} />
          <TextField label="Section heading" value={section.heading ?? ""} maxLength={180} disabled={!canEdit} onChange={(heading) => updateConfiguration((current) => changeSection(current, page.type, index, (currentSection) => ({ ...currentSection, heading: heading || undefined })))} />
          <LongTextField label="Section description" value={section.description ?? ""} disabled={!canEdit} onChange={(description) => updateConfiguration((current) => changeSection(current, page.type, index, (currentSection) => ({ ...currentSection, description: description || undefined })))} />
          <SectionSpecificFields section={section} disabled={!canEdit} update={(next) => updateConfiguration((current) => changeSection(current, page.type, index, () => next))} onAssetMutation={onAssetMutation} />
        </div></details>)}
          {page.sections.length === 0 ? <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">No sections are configured for this page. Add a supported section to begin.</p> : null}
          <AddSectionControl disabled={!canEdit || page.sections.length >= 10} supportedTypes={supportedTypes.filter((type) => !page.sections.some((section) => section.type === type))} onAdd={(type) => updateConfiguration((current) => changePage(current, page.type, (currentPage) => ({ ...currentPage, sections: [...currentPage.sections, createSection(type)] })))} />
        </div>}
      </div>
    </div>
  </div>
}

function AddSectionControl({ disabled, supportedTypes, onAdd }: {
  disabled: boolean
  supportedTypes: readonly string[]
  onAdd: (type: WebsiteEditorSection["type"]) => void
}) {
  const [selected, setSelected] = useState("")
  return <div className="flex flex-wrap gap-2"><select aria-label="Add supported section" value={selected} onChange={(event) => setSelected(event.target.value)} disabled={disabled || !supportedTypes.length} className="h-9 min-w-0 flex-1 rounded-md border bg-background px-3 text-sm"><option value="">Add supported section…</option>{supportedTypes.map((type) => <option key={type} value={type}>{sectionLabel(type as WebsiteEditorSection["type"])}</option>)}</select><Button type="button" variant="outline" disabled={disabled || !supportedTypes.length || !selected} onClick={() => { onAdd(selected as WebsiteEditorSection["type"]); setSelected("") }}><PlusIcon />Add section</Button></div>
}

function createSection(type: WebsiteEditorSection["type"]): WebsiteEditorSection {
  const base = { enabled: true, layout: "standard" as const }
  switch (type) {
    case "hero": return { ...base, type, layout: "split", image_asset_id: null, cta_label: "Contact us", cta_action: "contact" }
    case "institute_highlights": return { ...base, type, items: [] }
    case "about": return { ...base, type, image_asset_id: null }
    case "featured_courses": return { ...base, type, course_ids: [] }
    case "why_choose_us": return { ...base, type, items: [] }
    case "faculty_showcase": return { ...base, type, faculty_ids: [] }
    case "achievements": return { ...base, type, achievement_ids: [] }
    case "testimonials": return { ...base, type, presentation: "cards" }
    case "branches": return { ...base, type, branch_ids: [] }
    case "admission_enquiry": return { ...base, type, cta_label: "Enquire now", presentation: "button" }
  }
}

export function WebsiteNavigationPanel({ configuration, canEdit, updateConfiguration }: {
  configuration: WebsiteEditorConfiguration
  canEdit: boolean
  updateConfiguration: ConfigUpdater
}) {
  const enabled = new Set(configuration.pages.filter((page) => page.enabled).map((page) => page.type))
  return <div className="space-y-4"><div><h2 className="font-semibold">Navigation</h2><p className="mt-1 text-sm text-muted-foreground">Destinations use fixed public routes. Hidden labels and order are retained.</p></div><div className="space-y-2">{configuration.navigation.map((item, index) => <div key={item.page} className="grid gap-2 rounded-xl border p-3 md:grid-cols-[minmax(0,1fr)_auto_auto]"><div className="grid gap-2 sm:grid-cols-[1fr_1fr]"><TextField label="Label" value={item.label} disabled={!canEdit} onChange={(label) => updateConfiguration((current) => ({ ...current, navigation: current.navigation.map((entry) => entry.page === item.page ? { ...entry, label } : entry) }))} /><div className="space-y-1.5"><Label>Fixed destination</Label><Input value={PAGE_ROUTES[item.page]} disabled readOnly /></div></div><Toggle label={enabled.has(item.page) ? "Visible" : "Hidden: page disabled"} checked={item.visible} disabled={!canEdit || !enabled.has(item.page)} onChange={(visible) => updateConfiguration((current) => ({ ...current, navigation: current.navigation.map((entry) => entry.page === item.page ? { ...entry, visible } : entry) }))} /><div className="flex gap-1"><Button type="button" size="icon-sm" variant="outline" aria-label={`Move ${item.label} up`} disabled={!canEdit || index === 0} onClick={() => updateConfiguration((current) => moveWebsiteNavigationItem(current, index, -1))}><ArrowUpIcon /></Button><Button type="button" size="icon-sm" variant="outline" aria-label={`Move ${item.label} down`} disabled={!canEdit || index === configuration.navigation.length - 1} onClick={() => updateConfiguration((current) => moveWebsiteNavigationItem(current, index, 1))}><ArrowDownIcon /></Button><Button type="button" size="icon-sm" variant="ghost" aria-label={`Remove ${item.label} from navigation`} disabled={!canEdit} onClick={() => updateConfiguration((current) => ({ ...current, navigation: current.navigation.filter((entry) => entry.page !== item.page) }))}><Trash2Icon /></Button></div></div>)}</div><AddNavigationControl configuration={configuration} enabled={enabled} canEdit={canEdit} updateConfiguration={updateConfiguration} /><p className="text-xs text-muted-foreground">The backend allows six unique destinations. Course Details is generated and is not a navigation destination.</p></div>
}

function AddNavigationControl({ configuration, enabled, canEdit, updateConfiguration }: {
  configuration: WebsiteEditorConfiguration
  enabled: Set<PageType>
  canEdit: boolean
  updateConfiguration: ConfigUpdater
}) {
  const [selected, setSelected] = useState("")
  const available = NAV_PAGE_TYPES.filter((page) => enabled.has(page) && !configuration.navigation.some((item) => item.page === page))
  return <div className="flex flex-wrap gap-2"><select aria-label="Add navigation destination" value={selected} onChange={(event) => setSelected(event.target.value)} disabled={!canEdit || configuration.navigation.length >= 6} className="h-9 min-w-0 flex-1 rounded-md border bg-background px-3 text-sm"><option value="">Add enabled page…</option>{available.map((page) => <option key={page} value={page}>{PAGE_LABELS[page]}</option>)}</select><Button type="button" variant="outline" disabled={!canEdit || !selected || configuration.navigation.length >= 6} onClick={() => { const page = selected as (typeof NAV_PAGE_TYPES)[number]; updateConfiguration((current) => ({ ...current, navigation: [...current.navigation, { page, label: PAGE_LABELS[page], visible: enabled.has(page) }] })); setSelected("") }}><PlusIcon />Add item</Button></div>
}

export function WebsiteHeaderPanel({ configuration, template, canEdit, updateConfiguration }: {
  configuration: WebsiteEditorConfiguration
  template: WebsiteTemplate
  canEdit: boolean
  updateConfiguration: ConfigUpdater
}) {
  const updateHeader = (key: keyof WebsiteEditorConfiguration["header"], value: string | boolean) => updateConfiguration((current) => ({ ...current, header: { ...current.header, [key]: value } }))
  return <div className="space-y-4"><div><h2 className="font-semibold">Header</h2><p className="mt-1 text-sm text-muted-foreground">Header options reuse website branding and navigation configuration.</p></div><LayoutPicker label="Header layout" value={configuration.header.layout} options={template.header_layouts} disabled={!canEdit} onChange={(value) => updateHeader("layout", value)} /><div className="grid gap-2 sm:grid-cols-2">{([ ["show_branding", "Show institute branding"], ["show_enquiry_cta", "Show enquiry call to action"], ["show_public_contact", "Show public contact"], ["show_student_portal_link", "Show Student Portal link"] ] as const).map(([key, label]) => <Toggle key={key} label={label} checked={configuration.header[key]} disabled={!canEdit} onChange={(checked) => updateHeader(key, checked)} />)}</div><TextField label="Enquiry call to action label" value={configuration.header.enquiry_cta_label} disabled={!canEdit || !configuration.header.show_enquiry_cta} onChange={(value) => updateHeader("enquiry_cta_label", value)} /></div>
}

export function WebsiteFooterPanel({ configuration, template, canEdit, updateConfiguration }: {
  configuration: WebsiteEditorConfiguration
  template: WebsiteTemplate
  canEdit: boolean
  updateConfiguration: ConfigUpdater
}) {
  const updateFooter = (key: keyof WebsiteEditorConfiguration["footer"], value: string | boolean) => updateConfiguration((current) => ({ ...current, footer: { ...current.footer, [key]: value } }))
  return <div className="space-y-4"><div><h2 className="font-semibold">Footer</h2><p className="mt-1 text-sm text-muted-foreground">Contact and social values remain in the existing Contact configuration.</p></div><LayoutPicker label="Footer layout" value={configuration.footer.layout} options={template.footer_layouts} disabled={!canEdit} onChange={(value) => updateFooter("layout", value)} /><LongTextField label="Institute information" value={configuration.footer.institute_description} disabled={!canEdit} onChange={(value) => updateFooter("institute_description", value)} /><div className="grid gap-2 sm:grid-cols-2">{([ ["show_quick_links", "Show quick links"], ["show_contact", "Show public contact"], ["show_social_links", "Show social links"], ["privacy_link_enabled", "Show privacy policy link"] ] as const).map(([key, label]) => <Toggle key={key} label={label} checked={configuration.footer[key]} disabled={!canEdit} onChange={(checked) => updateFooter(key, checked)} />)}</div><TextField label="Copyright text" value={configuration.footer.copyright_text} disabled={!canEdit} maxLength={180} onChange={(value) => updateFooter("copyright_text", value)} /><p className="text-xs text-muted-foreground">Student Portal visibility is a Header setting in the backend configuration contract.</p></div>
}

