"use client"

import { useMemo, useState } from "react"
import { toast } from "sonner"
import { ArchiveIcon, BookOpenIcon, ChevronRightIcon, CircleAlertIcon, ExternalLinkIcon, FileImageIcon, FileTextIcon, Link2Icon, PlusIcon, RefreshCwIcon, SearchIcon, VideoIcon } from "lucide-react"

import { PageHeader } from "@/components/shared/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { useBatchesList } from "@/features/batches"
import { useBranchesList } from "@/features/branches"
import { useCoursesList } from "@/features/courses"
import { useMembersList } from "@/features/members"
import { useAuthorization, useInstitute, useInstituteEntitlements } from "@/features/institutes"
import { hasBranchAccess } from "@/features/institutes/authorization"
import { useSubjectsList } from "@/features/subjects"
import { createMaterialPayloadSchema, MATERIAL_STATUSES, MATERIAL_TYPES, type CreateMaterialInput, type MaterialTarget } from "../schema"
import type { AcademicMaterialWithTargets } from "../types"
import { getMaterialErrorMessage } from "../errors"
import { useMaterialMutations } from "../hooks/use-material-mutations"
import { useMaterialDetails, useMaterialsList } from "../hooks/use-materials"

const PAGE_SIZE = 20
const EMPTY: never[] = []
type FormState = { title: string; description: string; resource_type: (typeof MATERIAL_TYPES)[number]; subject_id: string; file_id: string; external_url: string }
const emptyForm: FormState = { title: "", description: "", resource_type: "document", subject_id: "", file_id: "", external_url: "" }

function label(value: string) { return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) }
function dateTime(value: string | null) { return value ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "—" }
function typeIcon(type: string) {
  if (type === "image") return <FileImageIcon className="size-4"/>
  if (type === "external_link") return <Link2Icon className="size-4"/>
  if (type === "video_link") return <VideoIcon className="size-4"/>
  return <FileTextIcon className="size-4"/>
}
function targetList(targets: MaterialTarget[], courses: { id: string; name: string }[], batches: { id: string; name: string }[]) {
  return targets.map((target) => "course_id" in target
    ? courses.find((course) => course.id === target.course_id)?.name ?? `Course ${target.course_id.slice(0, 8)}`
    : batches.find((batch) => batch.id === target.batch_id)?.name ?? `Batch ${target.batch_id.slice(0, 8)}`)
}
function toMaterialTargets(targets: AcademicMaterialWithTargets["targets"]): MaterialTarget[] {
  const result: MaterialTarget[] = []
  for (const target of targets) {
    if (target.course_id) result.push({ course_id: target.course_id })
    else if (target.batch_id) result.push({ batch_id: target.batch_id })
  }
  return result
}
function sameTarget(left: MaterialTarget, right: MaterialTarget) {
  return "course_id" in left && "course_id" in right
    ? left.course_id === right.course_id
    : "batch_id" in left && "batch_id" in right && left.batch_id === right.batch_id
}

function MaterialFormDialog({ open, onOpenChange, material, subjects, initialKey, pending, error, onSave }: {
  open: boolean; onOpenChange: (open: boolean) => void; material: AcademicMaterialWithTargets | null; subjects: { id: string; name: string; status: string }[]; initialKey: number; pending: boolean; error: unknown; onSave: (input: CreateMaterialInput) => Promise<void>
}) {
  return <MaterialForm key={`${initialKey}-${material?.id ?? "new"}`} open={open} onOpenChange={onOpenChange} material={material} subjects={subjects} pending={pending} error={error} onSave={onSave}/>
}

function MaterialForm({ open, onOpenChange, material, subjects, pending, error, onSave }: {
  open: boolean; onOpenChange: (open: boolean) => void; material: AcademicMaterialWithTargets | null; subjects: { id: string; name: string; status: string }[]; pending: boolean; error: unknown; onSave: (input: CreateMaterialInput) => Promise<void>
}) {
  const [form, setForm] = useState<FormState>(() => material ? {
    title: material.title, description: material.description ?? "", resource_type: material.resource_type,
    subject_id: material.subject_id ?? "", file_id: material.file_id ?? "", external_url: material.external_url ?? "",
  } : emptyForm)
  const [fieldError, setFieldError] = useState("")
  const set = (key: keyof FormState, value: string) => setForm((current) => ({ ...current, [key]: value }))
  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const input = {
      title: form.title,
      description: form.description.trim() || null,
      resource_type: form.resource_type,
      subject_id: form.subject_id || null,
      file_id: form.resource_type === "document" || form.resource_type === "image" ? form.file_id.trim() || null : null,
      external_url: form.resource_type === "external_link" || form.resource_type === "video_link" ? form.external_url.trim() || null : null,
    }
    const parsed = createMaterialPayloadSchema.safeParse(input)
    if (!parsed.success) { setFieldError(parsed.error.issues[0]?.message ?? "Check the material details."); return }
    setFieldError("")
    await onSave(parsed.data)
  }
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
    <DialogHeader><DialogTitle>{material ? "Edit draft material" : "Create material draft"}</DialogTitle><DialogDescription>Materials start as drafts. Choose a resource type supported by the backend.</DialogDescription></DialogHeader>
    <form onSubmit={(event) => void save(event)} className="space-y-4">
      <label className="block space-y-1.5 text-sm font-medium">Title<Input autoFocus required maxLength={200} value={form.title} onChange={(event) => set("title", event.target.value)} placeholder="e.g. Chapter 1 study notes"/></label>
      <label className="block space-y-1.5 text-sm font-medium">Description <span className="font-normal text-muted-foreground">(optional)</span><Textarea rows={3} maxLength={4000} value={form.description} onChange={(event) => set("description", event.target.value)} placeholder="Add context for students"/></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1.5 text-sm font-medium">Resource type<Select value={form.resource_type} onValueChange={(value) => { if (value) { set("resource_type", value); set("file_id", ""); set("external_url", "") } }}><SelectTrigger className="w-full"><SelectValue/></SelectTrigger><SelectContent>{MATERIAL_TYPES.map((type) => <SelectItem key={type} value={type}>{label(type)}</SelectItem>)}</SelectContent></Select></label>
        <label className="block space-y-1.5 text-sm font-medium">Subject <span className="font-normal text-muted-foreground">(optional)</span><Select value={form.subject_id || "none"} onValueChange={(value) => value && set("subject_id", value === "none" ? "" : value)}><SelectTrigger className="w-full"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="none">No subject</SelectItem>{subjects.filter((subject) => subject.status === "active" || subject.id === material?.subject_id).map((subject) => <SelectItem key={subject.id} value={subject.id}>{subject.name}{subject.status !== "active" ? " · inactive" : ""}</SelectItem>)}</SelectContent></Select></label>
      </div>
      {form.resource_type === "document" || form.resource_type === "image" ? <div className="space-y-2 rounded-lg border p-3"><label className="block space-y-1.5 text-sm font-medium">Existing private file ID<Input value={form.file_id} onChange={(event) => set("file_id", event.target.value)} placeholder="UUID from an approved private-file workflow"/></label><p className="text-xs text-muted-foreground">BE-09 accepts a reference to an existing private file only. CRM upload, file selection, preview, and download are not available in the current backend.</p></div> : <label className="block space-y-1.5 text-sm font-medium">Public HTTPS URL<Input type="url" value={form.external_url} onChange={(event) => set("external_url", event.target.value)} placeholder="https://example.com/resource" required/></label>}
      {fieldError ? <p role="alert" className="text-sm text-destructive">{fieldError}</p> : null}
      {error ? <p role="alert" className="text-sm text-destructive">{getMaterialErrorMessage(error)}</p> : null}
      <DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" disabled={pending}>{pending ? "Saving…" : material ? "Save draft" : "Create draft"}</Button></DialogFooter>
    </form>
  </DialogContent></Dialog>
}

function AudienceDialog({ open, onOpenChange, material, courses, batches, pending, error, onSave }: {
  open: boolean; onOpenChange: (open: boolean) => void; material: AcademicMaterialWithTargets | null; courses: { id: string; name: string }[]; batches: { id: string; name: string }[]; pending: boolean; error: unknown; onSave: (targets: MaterialTarget[]) => Promise<void>
}) {
  const [selected, setSelected] = useState<MaterialTarget[]>(() => material ? toMaterialTargets(material.targets) : [])
  const isSelected = (target: MaterialTarget) => selected.some((item) => sameTarget(item, target))
  const toggle = (target: MaterialTarget) => setSelected((current) => current.some((item) => sameTarget(item, target)) ? current.filter((item) => !sameTarget(item, target)) : [...current, target])
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"><DialogHeader><DialogTitle>Manage audience</DialogTitle><DialogDescription>Choose courses and/or batches. One material can target multiple audiences. Publishing requires at least one target.</DialogDescription></DialogHeader>
    <div className="space-y-4">{courses.length ? <section><h3 className="mb-2 text-sm font-medium">Courses</h3><div className="max-h-40 space-y-2 overflow-y-auto rounded-lg border p-3">{courses.map((course) => <label key={course.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={isSelected({ course_id: course.id })} onChange={() => toggle({ course_id: course.id })}/>{course.name}</label>)}</div></section> : null}{batches.length ? <section><h3 className="mb-2 text-sm font-medium">Batches</h3><div className="max-h-52 space-y-2 overflow-y-auto rounded-lg border p-3">{batches.map((batch) => <label key={batch.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={isSelected({ batch_id: batch.id })} onChange={() => toggle({ batch_id: batch.id })}/>{batch.name}</label>)}</div></section> : null}{!courses.length && !batches.length ? <p className="text-sm text-muted-foreground">No eligible courses or batches are available with your current access.</p> : null}{error ? <Alert variant="destructive"><AlertDescription>{getMaterialErrorMessage(error)}</AlertDescription></Alert> : null}</div>
    <DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button disabled={pending} onClick={() => void onSave(selected)}>{pending ? "Saving…" : "Save audience"}</Button></DialogFooter>
  </DialogContent></Dialog>
}

function MaterialDetails({ materialId, onOpenChange, canManage, courses, batches, subjects, creatorName, onEdit, onManageAudience, onTransition, transitionPending, transitionError }: {
  materialId: string | null; onOpenChange: (open: boolean) => void; canManage: boolean; courses: { id: string; name: string }[]; batches: { id: string; name: string }[]; subjects: { id: string; name: string }[]; creatorName: (id: string) => string; onEdit: (material: AcademicMaterialWithTargets) => void; onManageAudience: (material: AcademicMaterialWithTargets) => void; onTransition: (material: AcademicMaterialWithTargets, action: "publish" | "unpublish" | "archive") => void; transitionPending: boolean; transitionError: unknown
}) {
  const query = useMaterialDetails(materialId)
  const material = query.data
  const targets = material ? targetList(toMaterialTargets(material.targets), courses, batches) : []
  return <Sheet open={Boolean(materialId)} onOpenChange={onOpenChange}><SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl"><SheetHeader><SheetTitle>{material?.title ?? "Material details"}</SheetTitle><SheetDescription>{material ? `${label(material.resource_type)} · Created ${dateTime(material.created_at)}` : "Academic material"}</SheetDescription></SheetHeader>
    {query.isPending ? <div className="space-y-3 p-4"><Skeleton className="h-12 w-full"/><Skeleton className="h-28 w-full"/><Skeleton className="h-8 w-1/2"/></div> : query.isError ? <Alert variant="destructive" className="m-4"><CircleAlertIcon/><AlertDescription>{getMaterialErrorMessage(query.error)}</AlertDescription><Button size="sm" variant="outline" onClick={() => void query.refetch()}><RefreshCwIcon/>Retry</Button></Alert> : material ? <div className="space-y-5 p-4">
      <div className="flex flex-wrap items-center gap-2">{typeIcon(material.resource_type)}<Badge variant={material.status === "published" ? "default" : "outline"}>{label(material.status)}</Badge>{material.published_at ? <span className="text-xs text-muted-foreground">Published {dateTime(material.published_at)}</span> : null}</div>
      <p className="whitespace-pre-wrap text-sm text-muted-foreground">{material.description || "No description provided."}</p>
      <div className="grid gap-3 rounded-lg border p-3 text-sm"><div><span className="text-muted-foreground">Subject</span><p className="font-medium">{subjects.find((item) => item.id === material.subject_id)?.name ?? (material.subject_id ? `Subject ${material.subject_id.slice(0, 8)}` : "No subject")}</p></div><div><span className="text-muted-foreground">Audience</span><p className="font-medium">{targets.length ? targets.join(" · ") : "No targets assigned"}</p></div><div><span className="text-muted-foreground">Created by</span><p className="font-medium">{creatorName(material.created_by)}</p></div><div><span className="text-muted-foreground">Last updated</span><p className="font-medium">{dateTime(material.updated_at)}</p></div></div>
      {material.external_url ? <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">External resource</p><a className="mt-1 inline-flex max-w-full items-center gap-1 break-all text-sm text-primary underline-offset-4 hover:underline" href={material.external_url} target="_blank" rel="noopener noreferrer">{material.external_url}<ExternalLinkIcon className="size-3 shrink-0"/></a></div> : material.file_id ? <Alert><FileTextIcon/><AlertTitle>Private file reference</AlertTitle><AlertDescription>BE-09 stores only the private file ID. No upload, preview, download, or signed URL endpoint is available. Reference: <code className="break-all">{material.file_id}</code></AlertDescription></Alert> : null}
      {transitionError ? <Alert variant="destructive"><AlertDescription>{getMaterialErrorMessage(transitionError)}</AlertDescription></Alert> : null}
      {canManage ? <div className="space-y-2 border-t pt-4"><div className="flex flex-wrap gap-2">{material.status === "draft" ? <><Button size="sm" variant="outline" onClick={() => onEdit(material)}>Edit draft</Button><Button size="sm" variant="outline" onClick={() => onManageAudience(material)}>Manage audience</Button><Button size="sm" onClick={() => onTransition(material, "publish")} disabled={transitionPending || material.targets.length === 0}>Publish</Button></> : null}{material.status === "published" ? <Button size="sm" variant="outline" onClick={() => onTransition(material, "unpublish")} disabled={transitionPending}>Unpublish</Button> : null}{material.status !== "archived" ? <Button size="sm" variant="destructive" onClick={() => onTransition(material, "archive")} disabled={transitionPending}><ArchiveIcon/>Archive</Button> : null}</div>{material.status === "draft" && material.targets.length === 0 ? <p className="text-xs text-muted-foreground">Add a course or batch audience before publishing.</p> : null}</div> : null}
    </div> : null}
  </SheetContent></Sheet>
}

export function MaterialManagementView({ initialFilters }: { initialFilters?: { branch_id?: string; course_id?: string; batch_id?: string; subject_id?: string } }) {
  const { activeInstitute } = useInstitute()
  const { authorization, authorizedBranches, isReady, canAccess } = useAuthorization()
  const { businessOperationsEnabled, getEntitlement, isLoading: entitlementsLoading } = useInstituteEntitlements()
  const canRead = isReady && canAccess({ anyPermissions: ["academic.materials.read", "academic.materials.manage"] })
  const canManagePermission = isReady && canAccess({ anyPermissions: ["academic.materials.manage"] })
  const canReadBranches = canAccess({ anyPermissions: ["branches.read", "branches.manage"] })
  const canReadCourses = canAccess({ anyPermissions: ["academic.courses.read", "academic.courses.manage"] })
  const canReadBatches = canAccess({ anyPermissions: ["academic.batches.read", "academic.batches.manage"] })
  const canReadSubjects = canAccess({ anyPermissions: ["academic.subjects.read", "academic.subjects.manage"] })
  const canReadMembers = canAccess({ anyPermissions: ["members.read", "members.manage"] })
  const canManage = canManagePermission && activeInstitute?.status === "active" && businessOperationsEnabled && !entitlementsLoading && getEntitlement("academic.enabled")?.is_enabled === true
  const mutations = useMaterialMutations()

  const [branchFilter, setBranchFilter] = useState(initialFilters?.branch_id ?? "all")
  const [courseFilter, setCourseFilter] = useState(initialFilters?.course_id ?? "all")
  const [batchFilter, setBatchFilter] = useState(initialFilters?.batch_id ?? "all")
  const [subjectFilter, setSubjectFilter] = useState(initialFilters?.subject_id ?? "all")
  const [typeFilter, setTypeFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")
  const [creatorFilter, setCreatorFilter] = useState("all")
  const [search, setSearch] = useState("")
  const [appliedSearch, setAppliedSearch] = useState("")
  const [page, setPage] = useState(0)
  const [formOpen, setFormOpen] = useState(false)
  const [formVersion, setFormVersion] = useState(0)
  const [editing, setEditing] = useState<AcademicMaterialWithTargets | null>(null)
  const [detailsId, setDetailsId] = useState<string | null>(null)
  const [audienceMaterial, setAudienceMaterial] = useState<AcademicMaterialWithTargets | null>(null)
  const [pendingTransition, setPendingTransition] = useState<{ material: AcademicMaterialWithTargets; action: "publish" | "unpublish" | "archive" } | null>(null)

  const branchesQuery = useBranchesList({ status: "active", limit: 100, offset: 0 }, { enabled: isReady && canReadBranches })
  const branches = useMemo(() => (branchesQuery.data?.data.branches ?? authorizedBranches).filter((branch) => branch.status === "active" && hasBranchAccess(authorization, branch.id)), [branchesQuery.data, authorizedBranches, authorization])
  const branchId = branchFilter === "all" ? undefined : branchFilter
  const coursesQuery = useCoursesList({ branch_id: branchId, status: "active", limit: 100, offset: 0 }, { enabled: isReady && canReadCourses })
  const batchesQuery = useBatchesList({ branch_id: branchId, status: "active", limit: 100, offset: 0 }, { enabled: isReady && canReadBatches })
  const subjectsQuery = useSubjectsList({ include_archived: true, limit: 100, offset: 0 }, { enabled: isReady && canReadSubjects })
  const membersQuery = useMembersList({ status: "active", limit: 100, offset: 0 }, { enabled: isReady && canReadMembers })
  const courses = coursesQuery.data?.data.courses ?? EMPTY
  const batches = (batchesQuery.data?.data.batches ?? EMPTY).filter((batch) => !branchId || batch.branch_id === branchId)
  const subjects = subjectsQuery.data?.data.subjects ?? EMPTY
  const members = membersQuery.data?.data.members ?? EMPTY
  const creatorById = useMemo(() => new Map(members.flatMap((member) => member.auth_id ? [[member.auth_id, `${member.first_name} ${member.last_name ?? ""}`.trim()] as const] : [[member.id, `${member.first_name} ${member.last_name ?? ""}`.trim()] as const])), [members])
  const apiParams = useMemo(() => ({
    status: statusFilter === "all" ? undefined : statusFilter as (typeof MATERIAL_STATUSES)[number],
    resource_type: typeFilter === "all" ? undefined : typeFilter as (typeof MATERIAL_TYPES)[number],
    subject_id: subjectFilter === "all" ? undefined : subjectFilter,
    course_id: courseFilter === "all" ? undefined : courseFilter,
    batch_id: batchFilter === "all" ? undefined : batchFilter,
    search: appliedSearch || undefined,
  }), [statusFilter, typeFilter, subjectFilter, courseFilter, batchFilter, appliedSearch])
  const materialsQuery = useMaterialsList(apiParams, { enabled: canRead })
  const allMaterials = materialsQuery.data ?? EMPTY
  const branchCourseIds = useMemo(() => new Set(courses.map((course) => course.id)), [courses])
  const branchBatchIds = useMemo(() => new Set(batches.map((batch) => batch.id)), [batches])
  const filtered = allMaterials.filter((material) => {
    if (branchId && !toMaterialTargets(material.targets).some((target) => "batch_id" in target ? branchBatchIds.has(target.batch_id) : branchCourseIds.has(target.course_id))) return false
    if (creatorFilter !== "all" && material.created_by !== creatorFilter) return false
    return true
  })
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const visible = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
  const targetLabels = (material: AcademicMaterialWithTargets) => targetList(toMaterialTargets(material.targets), courses, batches)
  const creatorName = (id: string) => creatorById.get(id) ?? `Staff ${id.slice(0, 8)}`

  const resetFilters = () => { setBranchFilter("all"); setCourseFilter("all"); setBatchFilter("all"); setSubjectFilter("all"); setTypeFilter("all"); setStatusFilter("all"); setCreatorFilter("all"); setSearch(""); setAppliedSearch(""); setPage(0) }
  const openCreate = () => { setEditing(null); mutations.create.reset(); setFormVersion((version) => version + 1); setFormOpen(true) }
  const openEdit = (material: AcademicMaterialWithTargets) => { setEditing(material); mutations.update.reset(); setDetailsId(null); setFormVersion((version) => version + 1); setFormOpen(true) }
  const openAudience = (material: AcademicMaterialWithTargets) => { mutations.targets.reset(); setAudienceMaterial(material) }
  const confirmTransition = (material: AcademicMaterialWithTargets, action: "publish" | "unpublish" | "archive") => { mutations.lifecycle.reset(); setPendingTransition({ material, action }) }
  const saveMaterial = async (input: CreateMaterialInput) => {
    try {
      if (editing) {
        await mutations.update.mutateAsync({ id: editing.id, input })
        toast.success("Draft updated")
        setFormOpen(false); setEditing(null); setDetailsId(editing.id)
      } else {
        const result = await mutations.create.mutateAsync(input)
        if (!result.targets.length) {
          setFormOpen(false); setDetailsId(result.material.id)
          toast.success("Draft created. Set its audience before publishing.")
        } else {
          setFormOpen(false); setDetailsId(result.material.id); toast.success("Draft created")
        }
      }
    } catch (error) { toast.error(getMaterialErrorMessage(error)) }
  }
  const saveAudience = async (targets: MaterialTarget[]) => {
    if (!audienceMaterial) return
    try {
      await mutations.targets.mutateAsync({ id: audienceMaterial.id, input: { targets } })
      toast.success("Audience updated")
      setAudienceMaterial(null)
      await materialsQuery.refetch()
    } catch (error) { toast.error(getMaterialErrorMessage(error, "The draft was saved, but its audience could not be updated. Retry audience setup.")) }
  }
  const performTransition = async () => {
    if (!pendingTransition) return
    const { material, action } = pendingTransition
    try {
      await mutations.lifecycle.mutateAsync({ id: material.id, action })
      toast.success(action === "archive" ? "Material archived" : action === "publish" ? "Material published" : "Material returned to draft")
      setPendingTransition(null)
      setDetailsId(action === "archive" ? null : material.id)
      await materialsQuery.refetch()
    } catch (error) { toast.error(getMaterialErrorMessage(error)) }
  }

  const dataLoading = (canReadCourses && coursesQuery.isPending) || (canReadBatches && batchesQuery.isPending)
  return <div className="space-y-5 p-4 sm:p-6">
    <PageHeader title="Academic materials" description="Organize resources and share them with the right courses and batches." actions={canManage ? <Button onClick={openCreate}><PlusIcon/>Add material</Button> : null}/>
    {!canManage && canManagePermission && !entitlementsLoading ? <Alert><CircleAlertIcon/><AlertTitle>Changes unavailable</AlertTitle><AlertDescription>Material changes require an active institute, subscription, and academic entitlement.</AlertDescription></Alert> : null}
    <Alert><CircleAlertIcon/><AlertTitle>Private file transfer is not available yet</AlertTitle><AlertDescription>BE-09 can attach an existing private file ID, but it does not provide upload, file selection, preview, or download. Link resources are fully supported.</AlertDescription></Alert>
    {!canRead ? <Alert variant="destructive"><CircleAlertIcon/><AlertTitle>Access denied</AlertTitle><AlertDescription>You do not have permission to view academic materials.</AlertDescription></Alert> : <section className="rounded-xl border bg-card">
      <div className="grid gap-3 border-b p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-1 text-xs text-muted-foreground">Branch<Select value={branchFilter} onValueChange={(value) => { if (value) { setBranchFilter(value); setCourseFilter("all"); setBatchFilter("all"); setPage(0) } }}><SelectTrigger className="w-full"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">All accessible branches</SelectItem>{branches.map((branch) => <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>)}</SelectContent></Select></label>
        <label className="space-y-1 text-xs text-muted-foreground">Course<Select value={courseFilter} onValueChange={(value) => { if (value) { setCourseFilter(value); setPage(0) } }}><SelectTrigger className="w-full"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">All courses</SelectItem>{courses.map((course) => <SelectItem key={course.id} value={course.id}>{course.name}</SelectItem>)}</SelectContent></Select></label>
        <label className="space-y-1 text-xs text-muted-foreground">Batch<Select value={batchFilter} onValueChange={(value) => { if (value) { setBatchFilter(value); setPage(0) } }}><SelectTrigger className="w-full"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">All batches</SelectItem>{batches.map((batch) => <SelectItem key={batch.id} value={batch.id}>{batch.name}</SelectItem>)}</SelectContent></Select></label>
        <label className="space-y-1 text-xs text-muted-foreground">Subject<Select value={subjectFilter} onValueChange={(value) => { if (value) { setSubjectFilter(value); setPage(0) } }}><SelectTrigger className="w-full"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">All subjects</SelectItem>{subjects.map((subject) => <SelectItem key={subject.id} value={subject.id}>{subject.name}</SelectItem>)}</SelectContent></Select></label>
        <label className="space-y-1 text-xs text-muted-foreground">Resource type<Select value={typeFilter} onValueChange={(value) => { if (value) { setTypeFilter(value); setPage(0) } }}><SelectTrigger className="w-full"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">All types</SelectItem>{MATERIAL_TYPES.map((type) => <SelectItem key={type} value={type}>{label(type)}</SelectItem>)}</SelectContent></Select></label>
        <label className="space-y-1 text-xs text-muted-foreground">Publication status<Select value={statusFilter} onValueChange={(value) => { if (value) { setStatusFilter(value); setPage(0) } }}><SelectTrigger className="w-full"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem>{MATERIAL_STATUSES.map((status) => <SelectItem key={status} value={status}>{label(status)}</SelectItem>)}</SelectContent></Select></label>
        <label className="space-y-1 text-xs text-muted-foreground">Created by<Select value={creatorFilter} onValueChange={(value) => { if (value) { setCreatorFilter(value); setPage(0) } }}><SelectTrigger className="w-full"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">Anyone</SelectItem>{[...new Set(allMaterials.map((material) => material.created_by))].map((id) => <SelectItem key={id} value={id}>{creatorName(id)}</SelectItem>)}</SelectContent></Select></label>
        <div className="flex gap-2"><div className="relative min-w-0 flex-1"><SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"/><Input aria-label="Search materials" className="pl-8" maxLength={100} placeholder="Search titles…" value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { setAppliedSearch(search.trim()); setPage(0) } }}/></div><Button variant="outline" onClick={() => { setAppliedSearch(search.trim()); setPage(0) }}>Search</Button></div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"><p className="text-sm text-muted-foreground"><span className="font-medium text-foreground">{filtered.length}</span> materials</p><div className="flex gap-1"><Button variant="ghost" size="sm" onClick={resetFilters}>Reset</Button><Button variant="ghost" size="sm" onClick={() => void materialsQuery.refetch()} disabled={materialsQuery.isFetching}><RefreshCwIcon className={materialsQuery.isFetching ? "animate-spin" : ""}/>Refresh</Button></div></div>
      {materialsQuery.isError ? <Alert variant="destructive" className="m-4"><CircleAlertIcon/><AlertTitle>Materials could not be loaded</AlertTitle><AlertDescription>{getMaterialErrorMessage(materialsQuery.error)}</AlertDescription><Button size="sm" variant="outline" onClick={() => void materialsQuery.refetch()}>Retry</Button></Alert> : materialsQuery.isPending || dataLoading ? <div className="space-y-2 p-4">{Array.from({ length: 5 }, (_, index) => <div key={index} className="flex gap-3 rounded-lg border p-4"><Skeleton className="size-10"/><div className="flex-1 space-y-2"><Skeleton className="h-4 w-1/3"/><Skeleton className="h-3 w-2/3"/></div><Skeleton className="h-6 w-20"/></div>)}</div> : visible.length ? <div className="divide-y">
        {visible.map((material) => <button key={material.id} type="button" onClick={() => setDetailsId(material.id)} className="flex w-full items-start gap-3 px-4 py-4 text-left transition-colors hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">{typeIcon(material.resource_type)}</span><span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-2"><span className="truncate font-medium">{material.title}</span><Badge variant={material.status === "published" ? "default" : "outline"}>{label(material.status)}</Badge></span><span className="mt-1 block truncate text-sm text-muted-foreground">{material.description || "No description"}</span><span className="mt-2 flex flex-wrap gap-x-2 gap-y-1 text-xs text-muted-foreground"><span>{subjects.find((subject) => subject.id === material.subject_id)?.name ?? (material.subject_id ? `Subject ${material.subject_id.slice(0, 8)}` : "No subject")}</span><span>·</span><span>{targetLabels(material).join(", ") || "No audience"}</span><span>·</span><span>{creatorName(material.created_by)}</span><span>·</span><span>Created {dateTime(material.created_at)}</span></span></span><ChevronRightIcon className="mt-1 size-4 shrink-0 text-muted-foreground"/>
        </button>)}
      </div> : <div className="p-12 text-center"><BookOpenIcon className="mx-auto size-8 text-muted-foreground"/><p className="mt-3 font-medium">No materials found</p><p className="mt-1 text-sm text-muted-foreground">Adjust the filters or create the first material draft.</p>{canManage ? <Button variant="outline" className="mt-4" onClick={openCreate}><PlusIcon/>Add material</Button> : null}</div>}
      {pageCount > 1 ? <div className="flex items-center justify-between border-t px-4 py-3 text-sm"><span className="text-muted-foreground">Page {page + 1} of {pageCount}</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((value) => value - 1)}>Previous</Button><Button variant="outline" size="sm" disabled={page + 1 >= pageCount} onClick={() => setPage((value) => value + 1)}>Next</Button></div></div> : null}
    </section>}
    <MaterialFormDialog open={formOpen} onOpenChange={(open) => { setFormOpen(open); if (!open) setEditing(null) }} material={editing} subjects={subjects} initialKey={formVersion} pending={editing ? mutations.update.isPending : mutations.create.isPending} error={editing ? mutations.update.error : mutations.create.error} onSave={saveMaterial}/>
    <MaterialDetails materialId={detailsId} onOpenChange={(open) => { if (!open) setDetailsId(null) }} canManage={canManage} courses={courses} batches={batches} subjects={subjects} creatorName={creatorName} onEdit={openEdit} onManageAudience={openAudience} onTransition={confirmTransition} transitionPending={mutations.lifecycle.isPending} transitionError={mutations.lifecycle.error}/>
    <AudienceDialog key={audienceMaterial?.id ?? "none"} open={Boolean(audienceMaterial)} onOpenChange={(open) => { if (!open) setAudienceMaterial(null) }} material={audienceMaterial} courses={courses} batches={batches} pending={mutations.targets.isPending} error={mutations.targets.error} onSave={saveAudience}/>
    <Dialog open={Boolean(pendingTransition)} onOpenChange={(open) => { if (!open && !mutations.lifecycle.isPending) setPendingTransition(null) }}><DialogContent><DialogHeader><DialogTitle>{pendingTransition?.action === "archive" ? "Archive material?" : pendingTransition?.action === "publish" ? "Publish material?" : "Unpublish material?"}</DialogTitle><DialogDescription>{pendingTransition?.action === "archive" ? "Archiving is permanent. There is no restore or delete endpoint. The item will no longer be available to eligible students." : pendingTransition?.action === "publish" ? "Publishing makes this material available to eligible students in its course or batch audience." : "Unpublishing returns this material to draft and removes it from eligible student results."}</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={() => setPendingTransition(null)} disabled={mutations.lifecycle.isPending}>Cancel</Button><Button variant={pendingTransition?.action === "archive" ? "destructive" : "default"} disabled={mutations.lifecycle.isPending} onClick={() => void performTransition()}>{mutations.lifecycle.isPending ? "Saving…" : pendingTransition?.action === "archive" ? "Archive permanently" : pendingTransition?.action === "publish" ? "Publish material" : "Unpublish"}</Button></DialogFooter></DialogContent></Dialog>
  </div>
}
