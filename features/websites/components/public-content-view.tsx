"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Award, BookOpen, Building2, MessageSquareQuote, UserRound, Search, Pencil, Trash2, ShieldAlert, CheckCircle2 } from "lucide-react"
import { toast } from "sonner"

import { PageHeader } from "@/components/shared/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useInstitute, useAuthorization } from "@/features/institutes"
import { useInstituteStore } from "@/features/institutes/store"
import { HttpError } from "@/lib/http"
import type { LucideIcon } from "lucide-react"

import { getWebsiteOverview } from "../api"
import { getWebsiteBranches, getWebsiteCourses, getWebsiteFaculty, removeWebsiteProfile, revokeWebsiteProfile, saveWebsiteBranchProfile, saveWebsiteCourseProfile, saveWebsiteFacultyProfile, withdrawFacultyConsent } from "../content-api"
import { useSaveWebsiteConfiguration } from "../hooks/use-website-mutations"
import { useWebsiteConfiguration, useWebsiteOverview } from "../hooks/use-website-queries"
import { websiteQueryKeys } from "../keys"
import { WebsiteAchievementsPanel, WebsiteTestimonialsPanel } from "./website-marketing-content"
import { WebsiteImageField } from "./website-media-picker"

type Kind = "courses" | "faculty" | "branches"
type Item = { id: string; label: string; summary: string; status: string; configured: boolean; eligible: boolean; profile: Record<string, unknown> | null; raw: unknown }
const blankCourse: Record<string, unknown> = { short_description:"", description:"", eligibility:"", highlights:[], cover_asset_id:null, price_display_mode:"hidden", display_price:null, seo:{title:null,description:null,social_image_asset_id:null}, is_visible:false, display_order:0 }
const blankFaculty: Record<string, unknown> = { display_name:"", designation:"", qualification:"", experience_years:null, specializations:[], biography:"", photo_asset_id:null, is_visible:false, display_order:0 }
const blankBranch: Record<string, unknown> = { description:"", public_phone:null, public_email:null, whatsapp_number:null, opening_hours:{}, maps_url:null, cover_asset_id:null, is_visible:false, display_order:0 }
function message(error: unknown) { return error instanceof HttpError ? `${error.code ? `${error.code}: ` : ""}${error.message}` : error instanceof Error ? error.message : "Request failed. Try again." }
function asText(value: unknown) { return value == null ? "" : String(value) }
function hasCurrentConsent(profile: Record<string, unknown> | null) { return Boolean(profile?.consent_confirmed_at && !profile.consent_withdrawn_at) }

export function PublicContentView() {
  const { instituteId, isReady, isSwitching } = useInstitute()
  if (!isReady || isSwitching || !instituteId) return <Card><CardContent className="py-10 text-center text-muted-foreground">Loading institute context…</CardContent></Card>
  return <PublicContentWorkspace key={instituteId} />
}

function PublicContentWorkspace() {
  const { instituteId, isReady, isSwitching } = useInstitute()
  const auth = useAuthorization()
  const queryClient = useQueryClient()
  const [kind, setKind] = useState<Kind>("courses")
  const [activeTab, setActiveTab] = useState<Kind | "achievements" | "testimonials">("courses")
  const [search, setSearch] = useState("")
  const [selected, setSelected] = useState<Item | null>(null)
  const [selectedInstituteId, setSelectedInstituteId] = useState<string | null>(null)
  const [form, setForm] = useState<Record<string, unknown>>({})
  const [confirm, setConfirm] = useState<"remove" | "withdraw" | "revoke" | null>(null)
  const [revocationReason, setRevocationReason] = useState("")
  const configurationQuery = useWebsiteConfiguration()
  const overviewQuery = useWebsiteOverview()
  const saveConfiguration = useSaveWebsiteConfiguration()
  const canRead = auth.hasPermission("website.content.read")
  const canManage = auth.hasPermission("website.content.manage")
  const canManageWebsite = auth.hasPermission("website.manage")
  const canEditProfiles = canManage && Boolean(overviewQuery.data?.configured && overviewQuery.data.entitlement.enabled)
  const canEditConfiguration = canManageWebsite && Boolean(overviewQuery.data?.configured && overviewQuery.data.entitlement.enabled)
  const canConsent = auth.hasPermission("website.consent.manage")
  const canRevoke = auth.hasPermission("website.content.revoke")
  const enabled = !!instituteId && isReady && !isSwitching && canRead && activeTab !== "achievements" && activeTab !== "testimonials"
  const queryKey = [...websiteQueryKeys.root(instituteId), "public-content", kind, search]
  const query = useQuery({ queryKey, enabled, queryFn: ({signal}) => {
    if (!instituteId) throw new Error("Choose an institute first.")
    const params = { search, limit:50, offset:0, signal }
    if (kind === "courses") return getWebsiteCourses(instituteId, params)
    if (kind === "faculty") return getWebsiteFaculty(instituteId, params)
    return getWebsiteBranches(instituteId, params)
  } })
  const list: Item[] = useMemo(() => {
    const response = query.data as unknown as {data:Record<string,Record<string, unknown>[]>} | undefined
    const rows: Record<string, unknown>[] = response?.data[kind] ?? []
    return rows.map((r) => {
      const op = (r.course ?? r.professor ?? r.branch) as Record<string, unknown>
      const profile = (r.profile ?? null) as Record<string, unknown> | null
      return { id:String(op.id), label: kind === "courses" ? String(op.name) : kind === "faculty" ? String(profile?.display_name || op.professor_code || "Faculty member") : String(op.name), summary: kind === "courses" ? [op.duration_value && op.duration_unit ? `${op.duration_value} ${op.duration_unit}` : null, op.description].filter(Boolean).join(" · ") : kind === "faculty" ? [profile?.designation, op.qualifications].filter(Boolean).join(" · ") : [op.address,op.city,op.state].filter(Boolean).join(", "), status:String(op.status), configured:Boolean(r.configured), eligible:Boolean(r.eligible), profile, raw:r }
    })
  }, [query.data, kind])
  const refresh = async () => { await queryClient.invalidateQueries({queryKey:websiteQueryKeys.root(instituteId)}); await queryClient.invalidateQueries({queryKey:[...websiteQueryKeys.root(instituteId),"public-content"]}) }
  const save = useMutation({ mutationFn: async () => {
    if (!instituteId || !selected || selectedInstituteId !== instituteId) throw new HttpError("Institute changed. Reopen this profile before saving.",{code:"INSTITUTE_CONTEXT_MISMATCH"})
    if (!canEditProfiles) throw new HttpError("Website profile editing requires an initialized website, website.content.manage, and the website entitlement.",{code:"ENTITLEMENT_DISABLED"})
    if (useInstituteStore.getState().activeInstituteId !== instituteId || useInstituteStore.getState().isSwitching) throw new HttpError("Institute changed. Reopen this profile before saving.",{code:"INSTITUTE_CONTEXT_MISMATCH"})
    const id=selected.id
    if (kind === "courses") return saveWebsiteCourseProfile(instituteId,id,{...form, slug: asText(form.slug) || undefined, highlights: asText(form.highlightsText) ? JSON.parse(asText(form.highlightsText)) : [], display_price: form.price_display_mode === "hidden" ? null : Number(form.display_price)})
    if (kind === "faculty") return saveWebsiteFacultyProfile(instituteId,id,{...form, experience_years: form.experience_years === "" ? null : Number(form.experience_years), specializations: asText(form.specializationsText) ? asText(form.specializationsText).split(",").map(s=>s.trim()).filter(Boolean) : []})
    return saveWebsiteBranchProfile(instituteId,id,{...form, public_phone:asText(form.public_phone) || null, public_email:asText(form.public_email) || null, whatsapp_number:asText(form.whatsapp_number) || null, maps_url:asText(form.maps_url) || null, opening_hours:asText(form.opening_hours) ? JSON.parse(asText(form.opening_hours)) : {}})
  }, onSuccess: async () => { toast.success("Website profile saved to draft"); setSelected(null); await refresh() }, onError: e => toast.error(message(e)) })
  const remove = useMutation({ mutationFn: async () => { if (!instituteId || !selected || selectedInstituteId !== instituteId) throw new HttpError("Institute changed. Reopen this profile before removing it.",{code:"INSTITUTE_CONTEXT_MISMATCH"}); if(!canEditProfiles)throw new HttpError("Profile removal requires website.content.manage and the website entitlement.",{code:"ENTITLEMENT_DISABLED"}); const overview=await getWebsiteOverview(instituteId); if (!overview.website) throw new Error("Website is not configured."); return removeWebsiteProfile(instituteId,kind,selected.id,overview.website.draft_revision) }, onSuccess: async()=>{toast.success("Website profile removed; the operational record remains.");setSelected(null);setSelectedInstituteId(null);setConfirm(null);await refresh()},onError:e=>toast.error(message(e)) })
  const withdraw = useMutation({mutationFn:async()=>{if(!instituteId||!selected||selectedInstituteId!==instituteId)throw new HttpError("Institute changed. Reopen this profile before withdrawing consent.",{code:"INSTITUTE_CONTEXT_MISMATCH"});return withdrawFacultyConsent(instituteId,selected.id)},onSuccess:async()=>{toast.success("Faculty consent withdrawn and profile hidden.");setConfirm(null);setSelected(null);setSelectedInstituteId(null);await refresh()},onError:e=>toast.error(message(e))})
  const revoke = useMutation({mutationFn:async()=>{if(!instituteId||!selected||selectedInstituteId!==instituteId)throw new HttpError("Institute changed. Reopen this profile before revoking it.",{code:"INSTITUTE_CONTEXT_MISMATCH"});const target_type=kind==="courses"?"course_profile":kind==="faculty"?"faculty_profile":"branch_profile";return revokeWebsiteProfile(instituteId,{target_type,target_id:selected.profile?.id,reason:revocationReason})},onSuccess:async()=>{toast.success("Public content immediately revoked.");setConfirm(null);setSelected(null);setSelectedInstituteId(null);setRevocationReason("");await refresh()},onError:e=>toast.error(message(e))})
  const sectionConfig = configurationQuery.data?.configuration
  const sectionType = kind === "courses" ? "featured_courses" : kind === "faculty" ? "faculty_showcase" : "branches"
  const sectionKey = kind === "courses" ? "course_ids" : kind === "faculty" ? "faculty_ids" : "branch_ids"
  const homePage = sectionConfig?.pages.find(page=>page.type==="home")
  const featuredSection = homePage?.sections.find(section=>section.type===sectionType) as unknown as (Record<string, unknown> & {enabled:boolean}) | undefined
  const selectedProfileIds = Array.isArray(featuredSection?.[sectionKey]) ? featuredSection[sectionKey] as string[] : []
  async function toggleFeatured(profileId: string, checked: boolean) {
    if (!instituteId || !configurationQuery.data || !sectionConfig) return
    const ids = checked ? [...selectedProfileIds, profileId] : selectedProfileIds.filter(id=>id!==profileId)
    const pages = sectionConfig.pages.map(page=> page.type!=="home" ? page : ({...page,sections:page.sections.map(section=>section.type!==sectionType?section:{...section,[sectionKey]:ids})} as typeof page))
    try { await saveConfiguration.mutateAsync({instituteId,expectedRevision:configurationQuery.data.revision,configuration:{...sectionConfig,pages}}); toast.success("Featured content selection saved to draft") }
    catch(error) { toast.error(message(error)) }
  }
  function openItem(item: Item) {
    setSelectedInstituteId(instituteId ?? null)
    setSelected(item)
  }

  function edit(item: Item) {
    const p: Record<string, unknown> = item.profile ?? (kind==="courses"?blankCourse:kind==="faculty"?blankFaculty:blankBranch)
    const next: Record<string,unknown> = {...p, is_visible:Boolean(p.is_visible), display_order:Number(p.display_order??0)}
    if (kind==="courses") { next.slug=asText(p.slug);next.price_display_mode=p.price_display_mode??"hidden";next.display_price=asText(p.display_price);next.highlightsText=JSON.stringify(p.highlights??[],null,2) }
    if (kind==="faculty") {next.experience_years=asText(p.experience_years);next.specializationsText=Array.isArray(p.specializations)?p.specializations.join(", "):""}
    if (kind==="branches") next.opening_hours=JSON.stringify(p.opening_hours??{},null,2)
    openItem(item);setForm(next)
  }
  const tabs: {id:Kind;label:string;icon:LucideIcon}[]=[{id:"courses",label:"Courses",icon:BookOpen},{id:"faculty",label:"Faculty",icon:UserRound},{id:"branches",label:"Branches",icon:Building2}]
  const workspaceTabs: {id:Kind | "achievements" | "testimonials";label:string;icon:LucideIcon}[]=[...tabs,{id:"achievements",label:"Achievements",icon:Award},{id:"testimonials",label:"Testimonials",icon:MessageSquareQuote}]
  const recordLabel = kind === "courses" ? "course" : kind === "faculty" ? "faculty" : "branch"
  const courseSeo = (form.seo && typeof form.seo === "object" ? form.seo : {}) as { title?: string | null; description?: string | null; social_image_asset_id?: string | null }
  if (!canRead) return <Card><CardHeader><CardTitle>Public Content access required</CardTitle><CardDescription>You need website.content.read permission to view website profiles.</CardDescription></CardHeader></Card>
  if (overviewQuery.data?.configured === false) return <Card><CardHeader><CardTitle>Set up your website first</CardTitle><CardDescription>Public content needs an initialized website. Opening setup will not create one automatically.</CardDescription></CardHeader><CardContent><Button render={<Link href="/website"/>}>Open Website setup</Button></CardContent></Card>
  if (query.isError && query.error instanceof HttpError && query.error.code === "WEBSITE_NOT_CONFIGURED") return <Card><CardHeader><CardTitle>Set up your website first</CardTitle><CardDescription>Public content profiles need an initialized website. Opening the setup page will not create one automatically.</CardDescription></CardHeader><CardContent><Button render={<Link href="/website"/>}>Open Website setup</Button></CardContent></Card>
  if (activeTab === "achievements" || activeTab === "testimonials") return <div className="space-y-5"><PageHeader title="Public Content" description="Manage eligible achievements and consented testimonials for your website draft."/><div className="flex flex-wrap gap-2" role="tablist" aria-label="Public content type">{workspaceTabs.map(t=>{const Icon=t.icon;return <Button key={t.id} role="tab" aria-selected={activeTab===t.id} variant={activeTab===t.id?"default":"outline"} onClick={()=>{setActiveTab(t.id);if(t.id==="courses"||t.id==="faculty"||t.id==="branches")setKind(t.id)}}><Icon className="mr-2 size-4"/>{t.label}</Button>})}</div>{activeTab==="achievements"?<WebsiteAchievementsPanel key={instituteId ?? "none"}/>:<WebsiteTestimonialsPanel key={instituteId ?? "none"}/>}</div>
  return <div className="space-y-5">
    <PageHeader title="Public Content" description="Manage website profiles for your existing courses, faculty and branches. Changes remain in draft until publication." />
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Public content type">{workspaceTabs.map(t=>{const Icon=t.icon;return <Button key={t.id} role="tab" aria-selected={activeTab===t.id} variant={activeTab===t.id?"default":"outline"} onClick={()=>{setActiveTab(t.id);if(t.id==="courses"||t.id==="faculty"||t.id==="branches"){setKind(t.id);setSearch("")}}}><Icon className="mr-2 size-4"/>{t.label}</Button>})}</div>
    {configurationQuery.isSuccess&&featuredSection&&<Card><CardHeader><CardTitle className="text-base">Homepage {tabs.find(t=>t.id===kind)?.label} selection</CardTitle><CardDescription>{featuredSection.enabled?"Choose configured profiles for this existing section. Selection saves the website draft and does not publish it.":"This homepage section is disabled. Enable it in Website Editor before selecting profiles."}</CardDescription></CardHeader><CardContent className="flex flex-wrap gap-3">{list.filter(item=>item.configured&&item.eligible&&item.profile).map(item=><label key={item.id} className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm"><input type="checkbox" checked={selectedProfileIds.includes(item.profile!.id as string)} disabled={!featuredSection.enabled||!canEditConfiguration||saveConfiguration.isPending} onChange={e=>void toggleFeatured(item.profile!.id as string,e.target.checked)}/>{item.label}</label>)}{!list.some(item=>item.configured&&item.eligible&&item.profile)&&<p className="text-sm text-muted-foreground">Configure an eligible public profile to add it here.</p>}</CardContent></Card>}
    <Card><CardHeader className="pb-3"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><CardTitle>{tabs.find(t=>t.id===kind)?.label}</CardTitle><CardDescription>Operational records are read-only here. Configure a separate public website profile.</CardDescription></div><div className="relative w-full sm:max-w-xs"><Search className="absolute left-3 top-2.5 size-4 text-muted-foreground"/><Input className="pl-9" aria-label={`Search ${kind}`} placeholder="Search records" value={search} onChange={e=>setSearch(e.target.value)}/></div></div></CardHeader><CardContent>
      {query.isPending?<p className="py-10 text-center text-muted-foreground">Loading {kind}…</p>:query.isError?<div className="space-y-3 py-8 text-center"><p className="text-destructive">Could not load website content: {message(query.error)}</p><Button variant="outline" onClick={()=>void query.refetch()}>Try again</Button></div>:list.length===0?<p className="py-10 text-center text-muted-foreground">No matching operational records found.</p>:<div className="divide-y">{list.map(item=><div key={item.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="font-medium">{item.label}</p><p className="truncate text-sm text-muted-foreground">{item.summary||"No public summary"}</p><div className="mt-2 flex flex-wrap gap-2"><Badge variant={item.eligible?"secondary":"destructive"}>{item.eligible?`Operational: ${item.status}`:`Ineligible: ${item.status}`}</Badge><Badge variant={item.configured?"outline":"secondary"}>{item.configured?(Boolean(item.profile?.is_visible)?"Visible in draft":"Configured · hidden in draft"):"Not configured"}</Badge>{kind==="faculty"&&<Badge variant={hasCurrentConsent(item.profile)?"outline":"destructive"}>{hasCurrentConsent(item.profile)?"Consent confirmed":"Consent required"}</Badge>}</div></div><div className="flex flex-wrap gap-2"><Button variant="outline" disabled={!canEditProfiles||isSwitching} onClick={()=>edit(item)}><Pencil className="mr-2 size-4"/>{item.configured?"Edit profile":"Configure"}</Button>{item.configured&&canEditProfiles&&<Button variant="ghost" size="icon" aria-label="Remove website profile" onClick={()=>{openItem(item);setConfirm("remove")}}><Trash2 className="size-4"/></Button>}{kind==="faculty"&&item.configured&&canConsent&&hasCurrentConsent(item.profile)&&<Button variant="outline" disabled={isSwitching} onClick={()=>{openItem(item);setConfirm("withdraw")}}>Withdraw consent</Button>}{item.configured&&canRevoke&&<Button variant="destructive" size="icon" aria-label="Immediately revoke public profile" disabled={isSwitching} onClick={()=>{openItem(item);setRevocationReason("");setConfirm("revoke")}}><ShieldAlert className="size-4"/></Button>}</div></div>)}</div>}
    </CardContent></Card>
    {selected&&<Dialog open onOpenChange={o=>{if(!o&&!save.isPending)setSelected(null)}}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>{selected.configured?"Edit":"Configure"} {recordLabel} · {selected.label}</DialogTitle><DialogDescription>Changes save to the website draft only. Operational details are unchanged.</DialogDescription></DialogHeader><div className="grid gap-4 sm:grid-cols-2">
      {kind==="courses"&&<><Field label="Public slug" value={form.slug} onChange={v=>setForm({...form,slug:v})} placeholder="algebra-foundations"/><Field label="Short description" value={form.short_description} onChange={v=>setForm({...form,short_description:v})}/><div className="sm:col-span-2"><Label>Marketing description</Label><Textarea value={asText(form.description)} onChange={e=>setForm({...form,description:e.target.value})}/></div><div className="sm:col-span-2"><Label>Eligibility information</Label><Textarea value={asText(form.eligibility)} onChange={e=>setForm({...form,eligibility:e.target.value})}/></div><div className="sm:col-span-2"><Label>Highlights (JSON array of title/description)</Label><Textarea value={asText(form.highlightsText)||"[]"} onChange={e=>setForm({...form,highlightsText:e.target.value})}/></div><WebsiteImageField className="sm:col-span-2" label="Course cover image" usage="course_cover" value={typeof form.cover_asset_id === "string" ? form.cover_asset_id : null} disabled={!canEditProfiles || isSwitching} onChange={(assetId) => setForm({...form,cover_asset_id:assetId})}/><Field label="Marketing price mode (hidden, starting_from, fixed)" value={form.price_display_mode} onChange={v=>setForm({...form,price_display_mode:v})}/>{form.price_display_mode!=="hidden"&&<Field label="Marketing price" type="number" value={form.display_price} onChange={v=>setForm({...form,display_price:v})}/>}</>}
      {kind==="courses"&&<details className="sm:col-span-2 rounded-lg border p-3"><summary className="cursor-pointer text-sm font-medium">Course SEO settings</summary><p className="mb-3 mt-2 text-xs text-muted-foreground">Overrides use this course’s existing profile API and remain part of the website draft until publication.</p><div className="grid gap-3 sm:grid-cols-2"><Field label="Course page title override" value={courseSeo.title} maxLength={180} onChange={value=>setForm({...form,seo:{...courseSeo,title:value||null}})}/><div className="space-y-1.5"><Label htmlFor="website-course-seo-description">Course page description override</Label><Textarea id="website-course-seo-description" maxLength={320} value={courseSeo.description??""} onChange={e=>setForm({...form,seo:{...courseSeo,description:e.target.value||null}})}/><p className="text-xs text-muted-foreground">{courseSeo.description?.length??0}/320 characters</p></div><WebsiteImageField className="sm:col-span-2" label="Course social sharing image override" usage="social_share" value={courseSeo.social_image_asset_id??null} disabled={!canEditProfiles||isSwitching} onChange={assetId=>setForm({...form,seo:{...courseSeo,social_image_asset_id:assetId}})}/></div></details>}
      {kind==="faculty"&&<><Field label="Public display name" value={form.display_name} onChange={v=>setForm({...form,display_name:v})}/><Field label="Designation" value={form.designation} onChange={v=>setForm({...form,designation:v})}/><Field label="Qualifications" value={form.qualification} onChange={v=>setForm({...form,qualification:v})}/><Field label="Experience (years)" type="number" value={form.experience_years} onChange={v=>setForm({...form,experience_years:v})}/><Field label="Specializations (comma separated)" value={form.specializationsText} onChange={v=>setForm({...form,specializationsText:v})}/><div className="sm:col-span-2"><Label>Public biography</Label><Textarea value={asText(form.biography)} onChange={e=>setForm({...form,biography:e.target.value})}/></div><WebsiteImageField className="sm:col-span-2" label="Faculty photo" usage="faculty_photo" value={typeof form.photo_asset_id === "string" ? form.photo_asset_id : null} disabled={!canEditProfiles || isSwitching} onChange={(assetId) => setForm({...form,photo_asset_id:assetId})}/><p className="sm:col-span-2 text-sm text-muted-foreground">Selecting a photo does not confirm public consent. Confirm consent separately only after the faculty member approves this use.</p>{canEditProfiles&&canConsent&&!hasCurrentConsent(selected.profile)&&<Button type="button" variant="outline" className="sm:col-span-2" onClick={()=>setForm({...form,consent_action:"confirm"})}><CheckCircle2 className="mr-2 size-4"/>Explicitly confirm consent on save</Button>}</>}
      {kind==="branches"&&<><div className="sm:col-span-2"><Label>Public description</Label><Textarea value={asText(form.description)} onChange={e=>setForm({...form,description:e.target.value})}/></div><Field label="Public phone" value={form.public_phone} onChange={v=>setForm({...form,public_phone:v})}/><Field label="Public email" value={form.public_email} onChange={v=>setForm({...form,public_email:v})}/><Field label="WhatsApp number" value={form.whatsapp_number} onChange={v=>setForm({...form,whatsapp_number:v})}/><Field label="Maps URL" value={form.maps_url} onChange={v=>setForm({...form,maps_url:v})}/><WebsiteImageField className="sm:col-span-2" label="Branch cover image" usage="branch_cover" value={typeof form.cover_asset_id === "string" ? form.cover_asset_id : null} disabled={!canEditProfiles || isSwitching} onChange={(assetId) => setForm({...form,cover_asset_id:assetId})}/><div className="sm:col-span-2"><Label>Opening hours (JSON weekday to {`{closed, open, close}`})</Label><Textarea value={asText(form.opening_hours)||"{}"} onChange={e=>setForm({...form,opening_hours:e.target.value})}/></div></>}
      <Field label="Display order" type="number" value={form.display_order} onChange={v=>setForm({...form,display_order:v})}/><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!form.is_visible} onChange={e=>setForm({...form,is_visible:e.target.checked})}/>Visible in draft{!selected.eligible?" (currently ineligible)":""}</label>
    </div><DialogFooter><Button variant="outline" onClick={()=>setSelected(null)}>Cancel</Button><Button disabled={!canEditProfiles||isSwitching||save.isPending} onClick={()=>save.mutate()}>{save.isPending?"Saving…":"Save draft profile"}</Button></DialogFooter></DialogContent></Dialog>}
    <Dialog open={!!confirm} onOpenChange={o=>!o&&setConfirm(null)}><DialogContent><DialogHeader><DialogTitle>{confirm==="remove"?"Remove website profile?":confirm==="withdraw"?"Withdraw faculty consent?":"Immediately revoke public content?"}</DialogTitle><DialogDescription>{confirm==="remove"?"This removes only the website profile and may be blocked while a draft section references it. It never deletes the operational record.":confirm==="withdraw"?"Consent withdrawal immediately hides the faculty profile, including affected published content. This cannot be undone by a normal profile edit.":"This immediately suppresses the selected profile from public delivery. Revocation is permanent; create a new eligible profile to restore public content."}</DialogDescription></DialogHeader>{confirm==="revoke"&&<div className="space-y-2"><Label htmlFor="website-revocation-reason">Reason (required)</Label><Textarea id="website-revocation-reason" value={revocationReason} onChange={e=>setRevocationReason(e.target.value)} maxLength={1000}/></div>}<DialogFooter><Button variant="outline" onClick={()=>setConfirm(null)}>Cancel</Button><Button variant={confirm==="revoke"?"destructive":"default"} disabled={remove.isPending||withdraw.isPending||revoke.isPending||(confirm==="revoke"&&!revocationReason.trim())} onClick={()=>confirm==="remove"?remove.mutate():confirm==="withdraw"?withdraw.mutate():revoke.mutate()}>{confirm==="remove"?"Remove profile":confirm==="withdraw"?"Withdraw consent":"Revoke now"}</Button></DialogFooter></DialogContent></Dialog>
  </div>
}
function Field({label,value,onChange,type="text",placeholder,maxLength}:{label:string;value:unknown;onChange:(v:string)=>void;type?:string;placeholder?:string;maxLength?:number}) { return <div className="space-y-1.5"><Label>{label}</Label><Input type={type} value={asText(value)} placeholder={placeholder} maxLength={maxLength} onChange={e=>onChange(e.target.value)}/></div> }
