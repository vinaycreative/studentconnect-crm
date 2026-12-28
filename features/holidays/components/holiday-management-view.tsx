"use client"

import { useMemo, useState } from "react"
import { toast } from "sonner"
import { CalendarDaysIcon, CircleAlertIcon, Clock3Icon, MessageSquareTextIcon, MoreHorizontalIcon, PencilIcon, PlusIcon, RefreshCwIcon, Trash2Icon } from "lucide-react"
import { ContextualCommunicationSheet } from "@/features/communication/components/contextual-communication-sheet"
import { COMMUNICATION_PERMISSIONS } from "@/features/communication/constants"
import type { ContextualComposerContext } from "@/features/communication/contextual.utils"

import { PageHeader } from "@/components/shared/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { useBranchesList } from "@/features/branches"
import { useAuthorization, useInstitute, useInstituteEntitlements } from "@/features/institutes"
import { hasBranchAccess } from "@/features/institutes/authorization"
import { useTimetableHolidays } from "@/features/timetables/hooks/use-timetables"
import { holidayMutationPayloadSchema } from "@/features/timetables/schema"
import type { AcademicHoliday } from "@/features/timetables/types"
import { getHolidayErrorMessage } from "../errors"
import { useHolidayMutations } from "../hooks/use-holiday-mutations"

type FormValues = { name: string; description: string; branch_id: string; start_date: string; end_date: string }
const emptyForm: FormValues = { name: "", description: "", branch_id: "institute", start_date: "", end_date: "" }
const PAGE_SIZE = 20
type BranchOption = { id: string; name: string; status: "active" | "inactive" | "archived" }

function dateLabel(date: string) {
  return new Intl.DateTimeFormat(undefined, { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" }).format(new Date(`${date}T00:00:00.000Z`))
}
function duration(start: string, end: string) {
  const days = Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000) + 1
  return `${days} ${days === 1 ? "day" : "days"}`
}
function HolidayFormDialog({ open, onOpenChange, holiday, branches, canInstituteWide, pending, onSave, error }: {
  open: boolean; onOpenChange: (open: boolean) => void; holiday: AcademicHoliday | null; branches: BranchOption[]; canInstituteWide: boolean; pending: boolean; onSave: (values: FormValues) => void; error: unknown
}) {
  const [values, setValues] = useState<FormValues>(emptyForm)
  const [fieldError, setFieldError] = useState("")
  const [lastOpen, setLastOpen] = useState(false)
  if (open && !lastOpen) {
    setValues(holiday ? { name: holiday.name, description: holiday.description ?? "", branch_id: holiday.branch_id ?? "institute", start_date: holiday.start_date, end_date: holiday.end_date } : emptyForm)
    setFieldError("")
  }
  if (open !== lastOpen) setLastOpen(open)
  const set = (key: keyof FormValues, value: string) => setValues((current) => ({ ...current, [key]: value }))
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const parsed = holidayMutationPayloadSchema.safeParse({ ...values, description: values.description.trim() || null, branch_id: values.branch_id === "institute" ? null : values.branch_id })
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? "Check the holiday details.")
      return
    }
    setFieldError("")
    onSave({ ...parsed.data, branch_id: parsed.data.branch_id ?? "institute", description: parsed.data.description ?? "" })
  }
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="sm:max-w-xl">
    <DialogHeader><DialogTitle>{holiday ? "Edit holiday" : "Add holiday"}</DialogTitle><DialogDescription>Dates are inclusive. Holidays may overlap; existing lectures and attendance are not changed.</DialogDescription></DialogHeader>
    <form onSubmit={submit} className="space-y-4">
      <label className="block space-y-1.5 text-sm font-medium">Holiday name<Input autoFocus value={values.name} maxLength={160} onChange={(event) => set("name", event.target.value)} placeholder="e.g. Winter break" required /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1.5 text-sm font-medium">Starts on<Input type="date" value={values.start_date} onChange={(event) => set("start_date", event.target.value)} required /></label>
        <label className="block space-y-1.5 text-sm font-medium">Ends on<Input type="date" value={values.end_date} min={values.start_date || undefined} onChange={(event) => set("end_date", event.target.value)} required /></label>
      </div>
      <label className="block space-y-1.5 text-sm font-medium">Applies to<Select value={values.branch_id} onValueChange={(value) => value && set("branch_id", value)}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent>{canInstituteWide ? <SelectItem value="institute">All branches · institute-wide</SelectItem> : null}{branches.map((branch) => <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>)}</SelectContent></Select></label>
      {holiday?.branch_id && !branches.some((branch) => branch.id === holiday.branch_id) ? <p className="text-xs text-muted-foreground">Current branch is inactive or unavailable. You can edit this holiday without reassigning it.</p> : null}
      <label className="block space-y-1.5 text-sm font-medium">Description <span className="font-normal text-muted-foreground">(optional)</span><Textarea value={values.description} maxLength={4000} rows={3} onChange={(event) => set("description", event.target.value)} placeholder="Add any helpful context" /></label>
      {fieldError ? <p role="alert" className="text-sm text-destructive">{fieldError}</p> : null}
      {error ? <p role="alert" className="text-sm text-destructive">{getHolidayErrorMessage(error)}</p> : null}
      <DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" disabled={pending}>{pending ? "Saving…" : holiday ? "Save changes" : "Create holiday"}</Button></DialogFooter>
    </form>
  </DialogContent></Dialog>
}

export function HolidayManagementView() {
  const { activeInstitute } = useInstitute()
  const { authorization, authorizedBranches, isReady: authReady, canAccess, hasAllBranchAccess: allBranchAccess } = useAuthorization()
  const { businessOperationsEnabled, getEntitlement, isLoading: entitlementsLoading } = useInstituteEntitlements()
  const canManagePermission = canAccess({ anyPermissions: ["academic.timetables.manage"] })
  const canReadBranches = canAccess({ anyPermissions: ["branches.read", "branches.manage"] })
  const canNotifyHoliday = authReady && businessOperationsEnabled && canAccess({ anyPermissions: [COMMUNICATION_PERMISSIONS.requestsSend] }) && canAccess({ anyPermissions: ["academic.timetables.read", "academic.timetables.manage"] })
  const [commContext, setCommContext] = useState<ContextualComposerContext | null>(null)
  const branchesQuery = useBranchesList({ status: "active", limit: 100, offset: 0 }, { enabled: authReady && canReadBranches })
  const branches = useMemo<BranchOption[]>(() => (branchesQuery.data?.data.branches ?? authorizedBranches).filter((branch) => branch.status === "active" && hasBranchAccess(authorization, branch.id)).map(({ id, name, status }) => ({ id, name, status })), [authorization, branchesQuery.data, authorizedBranches])
  const canManage = canManagePermission && activeInstitute?.status === "active" && businessOperationsEnabled && !entitlementsLoading && getEntitlement("academic.enabled")?.is_enabled === true
  const mutations = useHolidayMutations()
  const [branchFilter, setBranchFilter] = useState("all")
  const [scopeFilter, setScopeFilter] = useState("all")
  const [fromDate, setFromDate] = useState("")
  const [toDate, setToDate] = useState("")
  const [page, setPage] = useState(0)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<AcademicHoliday | null>(null)
  const [selected, setSelected] = useState<AcademicHoliday | null>(null)
  const [deleting, setDeleting] = useState<AcademicHoliday | null>(null)
  const [deleteError, setDeleteError] = useState<unknown>(null)
  const query = useTimetableHolidays({ branch_id: branchFilter === "all" ? undefined : branchFilter, from_date: fromDate || undefined, to_date: toDate || undefined })
  const branchNames = useMemo(() => new Map(branches.map((branch) => [branch.id, branch.name])), [branches])
  const holidays = (query.data ?? []).filter((holiday) => scopeFilter === "all" || (scopeFilter === "institute" ? holiday.branch_id === null : holiday.branch_id !== null))
    .sort((a, b) => a.start_date.localeCompare(b.start_date) || a.name.localeCompare(b.name))
  const pageCount = Math.max(1, Math.ceil(holidays.length / PAGE_SIZE))
  const visible = holidays.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
  const activeCount = holidays.filter((holiday) => holiday.end_date >= new Date().toISOString().slice(0, 10)).length
  const scopeLabel = (holiday: AcademicHoliday) => holiday.branch_id ? branchNames.get(holiday.branch_id) ?? "Branch holiday" : "Institute-wide"

  const save = async (values: FormValues) => {
    const payload = { ...values, branch_id: values.branch_id === "institute" ? null : values.branch_id, description: values.description.trim() || null }
    try {
      if (editing) {
        await mutations.update.mutateAsync({ id: editing.id, input: payload })
        toast.success("Holiday updated")
      } else {
        await mutations.create.mutateAsync(payload)
        toast.success("Holiday created")
      }
      setFormOpen(false); setEditing(null)
    } catch (error) { toast.error(getHolidayErrorMessage(error)) }
  }
  const remove = async () => {
    if (!deleting) return
    setDeleteError(null)
    try { await mutations.remove.mutateAsync(deleting.id); toast.success("Holiday deleted"); setDeleting(null); setSelected(null) }
    catch (error) { setDeleteError(error) }
  }

  return <div className="space-y-5 p-4 sm:p-6">
    <PageHeader title="Holidays" description="Manage institute and branch holidays used by future timetable generation." actions={canManage ? <Button onClick={() => { setEditing(null); setFormOpen(true); mutations.create.reset() }}><PlusIcon/>Add holiday</Button> : null}/>
    {!canManage && canManagePermission && !entitlementsLoading ? <Alert><CircleAlertIcon/><AlertTitle>Holiday changes are unavailable</AlertTitle><AlertDescription>Managing holidays requires an active institute, subscription, and academic entitlement.</AlertDescription></Alert> : null}
    <section className="rounded-xl border bg-card">
      <div className="grid gap-3 border-b p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-1 text-xs text-muted-foreground">Branch<Select value={branchFilter} onValueChange={(value) => { if (value) { setBranchFilter(value); setPage(0) } }}><SelectTrigger className="w-full"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">All accessible branches</SelectItem>{branches.map((branch) => <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>)}</SelectContent></Select></label>
        <label className="space-y-1 text-xs text-muted-foreground">Scope<Select value={scopeFilter} onValueChange={(value) => { if (value) { setScopeFilter(value); setPage(0) } }}><SelectTrigger className="w-full"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="all">All scopes</SelectItem><SelectItem value="institute">Institute-wide</SelectItem><SelectItem value="branch">Branch-specific</SelectItem></SelectContent></Select></label>
        <label className="space-y-1 text-xs text-muted-foreground">From date<Input aria-label="From date" type="date" value={fromDate} onChange={(event) => { setFromDate(event.target.value); setPage(0) }}/></label>
        <label className="space-y-1 text-xs text-muted-foreground">To date<Input aria-label="To date" type="date" min={fromDate || undefined} value={toDate} onChange={(event) => { setToDate(event.target.value); setPage(0) }}/></label>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"><p className="text-sm text-muted-foreground"><span className="font-medium text-foreground">{holidays.length}</span> holidays · <span className="font-medium text-foreground">{activeCount}</span> current or upcoming</p><Button variant="ghost" size="sm" onClick={() => void query.refetch()} disabled={query.isFetching}><RefreshCwIcon className={query.isFetching ? "animate-spin" : ""}/>Refresh</Button></div>
      {query.isError ? <Alert variant="destructive" className="m-4"><CircleAlertIcon/><AlertTitle>Holidays could not be loaded</AlertTitle><AlertDescription>{getHolidayErrorMessage(query.error, "Check your access, then retry.")}</AlertDescription><Button size="sm" variant="outline" onClick={() => void query.refetch()}>Retry</Button></Alert> : null}
      {query.isPending ? <div className="p-12 text-center text-sm text-muted-foreground">Loading holidays…</div> : !holidays.length && !query.isError ? <div className="p-12 text-center"><CalendarDaysIcon className="mx-auto size-8 text-muted-foreground"/><p className="mt-3 font-medium">No holidays found</p><p className="mt-1 text-sm text-muted-foreground">Try changing the filters or add the first holiday.</p>{canManage ? <Button className="mt-4" variant="outline" onClick={() => { setEditing(null); setFormOpen(true) }}><PlusIcon/>Add holiday</Button> : null}</div> : visible.length ? <div className="divide-y">
        {visible.map((holiday) => <div key={holiday.id} className="flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-muted/30">
          <button type="button" onClick={() => setSelected(holiday)} className="flex min-w-0 flex-1 items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground"><CalendarDaysIcon className="size-5"/></span>
            <span className="min-w-0 flex-1"><span className="block truncate font-medium">{holiday.name}</span><span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground"><span>{dateLabel(holiday.start_date)}{holiday.end_date !== holiday.start_date ? ` – ${dateLabel(holiday.end_date)}` : ""}</span><span>·</span><span>{duration(holiday.start_date, holiday.end_date)}</span></span></span>
            <Badge variant="outline" className="hidden sm:inline-flex">{scopeLabel(holiday)}</Badge>
          </button>
          <div className="flex items-center gap-1"><Button variant="ghost" size="icon-sm" aria-label={`View ${holiday.name}`} onClick={() => setSelected(holiday)}><MoreHorizontalIcon/></Button>{canManage ? <><Button variant="ghost" size="icon-sm" aria-label={`Edit ${holiday.name}`} onClick={() => { setEditing(holiday); mutations.update.reset(); setFormOpen(true) }}><PencilIcon/></Button><Button variant="ghost" size="icon-sm" aria-label={`Delete ${holiday.name}`} onClick={() => { setDeleting(holiday); setDeleteError(null) }}><Trash2Icon className="text-destructive"/></Button></> : null}</div>
        </div>)}
      </div> : null}
      {pageCount > 1 ? <div className="flex items-center justify-between border-t px-4 py-3 text-sm"><span className="text-muted-foreground">Page {page + 1} of {pageCount}</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((value) => value - 1)}>Previous</Button><Button variant="outline" size="sm" disabled={page + 1 >= pageCount} onClick={() => setPage((value) => value + 1)}>Next</Button></div></div> : null}
    </section>
    <HolidayFormDialog open={formOpen} onOpenChange={(open) => { setFormOpen(open); if (!open) setEditing(null) }} holiday={editing} branches={branches} canInstituteWide={allBranchAccess()} pending={mutations.create.isPending || mutations.update.isPending} error={editing ? mutations.update.error : mutations.create.error} onSave={(values) => void save(values)}/>
    <Dialog open={Boolean(selected)} onOpenChange={(open) => { if (!open) setSelected(null) }}><DialogContent><DialogHeader><DialogTitle>{selected?.name}</DialogTitle><DialogDescription>{selected ? `${scopeLabel(selected)} · ${duration(selected.start_date, selected.end_date)}` : "Holiday details"}</DialogDescription></DialogHeader>{selected ? <div className="space-y-4 text-sm"><div className="flex items-center gap-2 rounded-lg border p-3"><CalendarDaysIcon className="size-4 text-muted-foreground"/><span>{dateLabel(selected.start_date)}{selected.end_date !== selected.start_date ? ` – ${dateLabel(selected.end_date)}` : ""}</span></div>{selected.description ? <p className="whitespace-pre-wrap text-muted-foreground">{selected.description}</p> : <p className="text-muted-foreground">No description provided.</p>}<p className="flex items-start gap-2 text-xs text-muted-foreground"><Clock3Icon className="mt-0.5 size-3.5 shrink-0"/>This holiday guides future timetable generation. Existing lectures and attendance remain unchanged.</p></div> : null}<DialogFooter>{selected && canNotifyHoliday ? <Button onClick={() => { setCommContext({ sourceReference: { resource_type: "holiday", resource_id: selected.id }, resourceTitle: selected.name, resourceSubtitle: `${scopeLabel(selected)} · ${duration(selected.start_date, selected.end_date)}`, details: [{ label: "Start", value: dateLabel(selected.start_date) }, { label: "End", value: dateLabel(selected.end_date) }, { label: "Scope", value: scopeLabel(selected) }] }); setSelected(null) }}><MessageSquareTextIcon/>Notify recipients</Button> : null}{canManage ? <><Button variant="outline" onClick={() => { setEditing(selected); setFormOpen(true); setSelected(null) }}><PencilIcon/>Edit</Button><Button variant="destructive" onClick={() => { setDeleting(selected); setSelected(null); setDeleteError(null) }}><Trash2Icon/>Delete</Button></> : <Button variant="outline" onClick={() => setSelected(null)}>Close</Button>}</DialogFooter></DialogContent></Dialog>
    <ContextualCommunicationSheet open={Boolean(commContext)} onOpenChange={(next) => { if (!next) setCommContext(null) }} context={commContext} />
    <Dialog open={Boolean(deleting)} onOpenChange={(open) => { if (!open && !mutations.remove.isPending) setDeleting(null) }}><DialogContent><DialogHeader><DialogTitle>Delete “{deleting?.name}”?</DialogTitle><DialogDescription>This permanently removes the holiday configuration. Future generation may include its dates if they are still in range. Existing lectures and attendance are not deleted or changed.</DialogDescription></DialogHeader>{deleteError ? <Alert variant="destructive"><CircleAlertIcon/><AlertDescription>{getHolidayErrorMessage(deleteError)}</AlertDescription></Alert> : null}<DialogFooter><Button variant="outline" onClick={() => setDeleting(null)} disabled={mutations.remove.isPending}>Keep holiday</Button><Button variant="destructive" onClick={() => void remove()} disabled={mutations.remove.isPending}><Trash2Icon/>{mutations.remove.isPending ? "Deleting…" : "Delete permanently"}</Button></DialogFooter></DialogContent></Dialog>
  </div>
}
