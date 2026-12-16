"use client"

import { useMemo, useState } from "react"
import { CircleAlertIcon, FilePenLineIcon, RefreshCwIcon, SearchIcon, Trash2Icon } from "lucide-react"
import { useRouter } from "next/navigation"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SectionCard } from "@/components/shared/section-card"
import { useBranchesList } from "@/features/branches"
import { useInstitute } from "@/features/institutes"
import { useAdmissionDrafts, useDiscardAdmissionDraft } from "../drafts-hooks"
import { DRAFT_ENTRY_TYPES, DRAFT_STATUSES, type AdmissionDraft } from "../drafts-schema"

const label = (value: string) => value.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())
const entryLabel = (value: string) => value === "existing_student" ? "Existing student" : label(value)

export function AdmissionDraftsView({ canManage }: { canManage: boolean }) {
  const router = useRouter()
  const { selectedBranchId } = useInstitute()
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState<(typeof DRAFT_STATUSES)[number] | "all">("draft")
  const [entryType, setEntryType] = useState<(typeof DRAFT_ENTRY_TYPES)[number] | "all">("all")
  const [branchId, setBranchId] = useState(selectedBranchId ?? "all")
  const [currentStep, setCurrentStep] = useState("all")
  const [offset, setOffset] = useState(0)
  const [limit, setLimit] = useState(20)
  const [actionError, setActionError] = useState<string | null>(null)
  const branches = useBranchesList({ status: "active", limit: 100, offset: 0 })
  const params = useMemo(() => ({ search: search.trim() || undefined, status: status === "all" ? undefined : status, entry_type: entryType === "all" ? undefined : entryType, branch_id: branchId === "all" ? undefined : branchId, current_step: currentStep === "all" ? undefined : Number(currentStep), limit, offset }), [search, status, entryType, branchId, currentStep, limit, offset])
  const query = useAdmissionDrafts(params)
  const discard = useDiscardAdmissionDraft()
  const drafts = query.data?.data.drafts ?? []
  const total = query.data?.pagination.total ?? 0

  const resume = (draft: AdmissionDraft) => {
    const mode = draft.entry_type === "existing_student" ? "existing" : draft.entry_type
    const params = new URLSearchParams({ mode, draftId: draft.id })
    if (draft.student_id) params.set("studentId", draft.student_id)
    if (draft.enquiry_id) params.set("enquiryId", draft.enquiry_id)
    router.push(`/admissions/new?${params.toString()}`)
  }

  const discardDraft = async (draft: AdmissionDraft) => {
    if (!window.confirm("Discard this admission draft? This cannot be undone.")) return
    setActionError(null)
    try { await discard.mutateAsync({ draftId: draft.id, expected_revision: draft.revision, reason: "Discarded from admissions" }) } catch (error) { setActionError(error instanceof Error ? error.message : "Unable to discard this draft.") }
  }

  return <SectionCard title="Admission drafts" description="Resume unfinished admissions without re-entering student, course or fee details."><div className="space-y-4"><div className="flex flex-wrap gap-2"><div className="relative min-w-56 flex-1"><SearchIcon className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" /><Input className="pl-9" value={search} onChange={(event) => { setSearch(event.target.value); setOffset(0) }} placeholder="Search student, enquiry or draft" /></div><Select value={status} onValueChange={(value) => { setStatus((value ?? "all") as typeof status); setOffset(0) }}><SelectTrigger className="w-36"><SelectValue placeholder="Status" /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem>{DRAFT_STATUSES.map((value) => <SelectItem key={value} value={value}>{label(value)}</SelectItem>)}</SelectContent></Select><Select value={entryType} onValueChange={(value) => { setEntryType((value ?? "all") as typeof entryType); setOffset(0) }}><SelectTrigger className="w-40"><SelectValue placeholder="Entry type" /></SelectTrigger><SelectContent><SelectItem value="all">All entry types</SelectItem>{DRAFT_ENTRY_TYPES.map((value) => <SelectItem key={value} value={value}>{entryLabel(value)}</SelectItem>)}</SelectContent></Select><Select value={branchId} onValueChange={(value) => { setBranchId(value ?? "all"); setOffset(0) }}><SelectTrigger className="w-44"><SelectValue placeholder="Branch" /></SelectTrigger><SelectContent><SelectItem value="all">All branches</SelectItem>{(branches.data?.data.branches ?? []).map((branch) => <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>)}</SelectContent></Select><Select value={currentStep} onValueChange={(value) => { setCurrentStep(value ?? "all"); setOffset(0) }}><SelectTrigger className="w-32"><SelectValue placeholder="Step" /></SelectTrigger><SelectContent><SelectItem value="all">Any step</SelectItem><SelectItem value="1">Step 1</SelectItem><SelectItem value="2">Step 2</SelectItem><SelectItem value="3">Step 3</SelectItem></SelectContent></Select></div>{actionError ? <Alert variant="destructive"><CircleAlertIcon /><AlertTitle>Draft action failed</AlertTitle><AlertDescription>{actionError}</AlertDescription></Alert> : null}{query.isPending ? <p className="p-10 text-center text-sm text-muted-foreground">Loading drafts…</p> : query.isError ? <Alert variant="destructive"><CircleAlertIcon /><AlertTitle>Couldn&apos;t load drafts</AlertTitle><AlertDescription className="flex items-center justify-between gap-3"><span>{query.error instanceof Error ? query.error.message : "Request failed"}</span><Button size="xs" variant="outline" onClick={() => void query.refetch()}><RefreshCwIcon />Retry</Button></AlertDescription></Alert> : drafts.length === 0 ? <div className="rounded-xl border border-dashed p-12 text-center"><FilePenLineIcon className="mx-auto size-8 text-muted-foreground" /><h2 className="mt-3 font-semibold">No admission drafts found</h2><p className="mt-1 text-sm text-muted-foreground">Save an in-progress admission to resume it here.</p></div> : <div className="overflow-x-auto rounded-xl border"><table className="w-full text-sm"><thead className="bg-muted/50"><tr><th className="p-3 text-left">Student / enquiry</th><th className="p-3 text-left">Entry</th><th className="p-3 text-left">Course</th><th className="p-3 text-left">Branch</th><th className="p-3 text-left">Progress</th><th className="p-3 text-left">Updated</th><th className="p-3 text-right">Actions</th></tr></thead><tbody>{drafts.map((draft) => <DraftRow key={draft.id} draft={draft} canManage={canManage} onResume={() => resume(draft)} onDiscard={() => void discardDraft(draft)} busy={discard.isPending && discard.variables?.draftId === draft.id} />)}</tbody></table></div>}<div className="flex items-center justify-between border-t pt-4"><span className="text-xs text-muted-foreground">{total ? `${offset + 1}–${Math.min(offset + drafts.length, total)} of ${total}` : "0 records"}</span><div className="flex gap-2"><Select value={String(limit)} onValueChange={(value) => { setLimit(Number(value)); setOffset(0) }}><SelectTrigger className="w-24"><SelectValue /></SelectTrigger><SelectContent>{[20, 50, 100].map((value) => <SelectItem key={value} value={String(value)}>{value} / page</SelectItem>)}</SelectContent></Select><Button size="sm" variant="outline" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - limit))}>Previous</Button><Button size="sm" variant="outline" disabled={offset + limit >= total} onClick={() => setOffset(offset + limit)}>Next</Button></div></div></div></SectionCard>
}

function DraftRow({ draft, canManage, onResume, onDiscard, busy }: { draft: AdmissionDraft; canManage: boolean; onResume: () => void; onDiscard: () => void; busy: boolean }) {
  const student = draft.student as { first_name?: string; last_name?: string; student_code?: string } | null | undefined
  const enquiry = draft.enquiry as { name?: string; phone?: string } | null | undefined
  const branch = draft.branch as { name?: string } | null | undefined
  const course = draft.course as { name?: string } | null | undefined
  const title = student ? `${student.first_name ?? ""} ${student.last_name ?? ""}`.trim() : enquiry?.name ?? String(draft.student_payload.first_name ?? "Unnamed student")
  return <tr className="border-t"><td className="p-3"><span className="block font-medium">{title || "Unnamed student"}</span><span className="text-xs text-muted-foreground">{student?.student_code ?? enquiry?.phone ?? draft.id.slice(0, 8)}</span></td><td className="p-3"><Badge variant="outline">{entryLabel(draft.entry_type)}</Badge></td><td className="p-3 text-xs text-muted-foreground">{course?.name ?? draft.course_id ?? "Not selected"}</td><td className="p-3 text-xs text-muted-foreground">{branch?.name ?? draft.branch_id ?? "Not selected"}</td><td className="p-3"><span className="block">Step {draft.current_step} of 3</span>{draft.live_status?.price_changed ? <Badge variant="destructive" className="mt-1">Price changed</Badge> : null}</td><td className="p-3 text-xs text-muted-foreground">{new Date(draft.updated_at).toLocaleString()}</td><td className="p-3"><div className="flex justify-end gap-2">{draft.status === "draft" && canManage ? <><Button size="sm" onClick={onResume}>Resume</Button><Button size="sm" variant="outline" onClick={onDiscard} disabled={busy}><Trash2Icon />{busy ? "Discarding…" : "Discard"}</Button></> : <Badge variant="outline">{label(draft.status)}</Badge>}</div></td></tr>
}
