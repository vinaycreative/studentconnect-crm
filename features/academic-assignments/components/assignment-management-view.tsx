"use client"

import { useMemo, useState } from "react"
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { ArchiveIcon, BookOpenCheckIcon, CircleAlertIcon, ExternalLinkIcon, FileTextIcon, MessageSquareTextIcon, PlusIcon, RefreshCwIcon, SearchIcon, UsersIcon, XIcon } from "lucide-react"
import { ContextualCommunicationSheet } from "@/features/communication/components/contextual-communication-sheet"
import { COMMUNICATION_PERMISSIONS } from "@/features/communication/constants"
import type { ContextualComposerContext } from "@/features/communication/contextual.utils"
import { ResourceQuotaBadge } from "@/features/subscriptions"
import { PageHeader } from "@/components/shared/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { useAuthorization, useInstitute, useInstituteEntitlements } from "@/features/institutes"
import { listBatches } from "@/features/batches/api"
import type { AcademicBatch } from "@/features/batches/types"
import { getEnrollment, listEnrollments, useEnrollmentDetails } from "@/features/admissions"
import type { Enrollment } from "@/features/admissions/types"
import { admissionQueryKeys } from "@/features/admissions"
import { useBranchesList } from "@/features/branches"
import { useCoursesList } from "@/features/courses"
import { useMembersList } from "@/features/members"
import { useStudentDetails } from "@/features/students/hooks/use-students"
import { useSubjectsList } from "@/features/subjects"
import { ASSIGNMENT_API_LIMIT, ASSIGNMENT_PAGE_SIZE, ASSIGNMENT_STATUSES, SUBMISSION_MODES, assignmentPayloadSchema, validateEvaluationPayload, type Assignment, type AssignmentPayload, type AssignmentTargetInput } from "../schema"
import { getAssignmentErrorMessage } from "../errors"
import { useAssignments, useAssignmentDetails, useAssignmentSubmissions, useAssignmentSummary, useSubmissionDetails } from "../hooks/use-assignments"
import { useAssignmentMutations } from "../hooks/use-assignment-mutations"
import { useEvaluateSubmission } from "../hooks/use-evaluation-mutation"
import { academicAssignmentKeys } from "../keys"
import type { AssignmentSubmission } from "../schema"

type TargetRef = { batch_id?: string; enrollment_id?: string }
type TargetChoice = { key: string; value: TargetRef; label: string; detail: string }
type FormState = { title: string; description: string; submission_mode: typeof SUBMISSION_MODES[number]; subject_id: string; max_marks: string; due_at: string; attachments: { file_id: string; name: string }[] }
const emptyForm: FormState = { title: "", description: "", submission_mode: "either", subject_id: "", max_marks: "", due_at: "", attachments: [] }
const EMPTY_BATCHES: AcademicBatch[] = []
const EMPTY_ENROLLMENTS: Enrollment[] = []

function readable(value: string) { return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) }
function dateTime(value: string | null | undefined, timezone?: string) { if (!value) return "—"; try { return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", ...(timezone ? { timeZone: timezone } : {}) }).format(new Date(value)) } catch { return value } }
function instituteDate(value: string | null | undefined, timezone: string) { if (!value) return ""; const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(value)); const values = Object.fromEntries(parts.map((part) => [part.type, part.value])); return `${values.year}-${values.month}-${values.day}` }
function studentInitials(first?: string, last?: string | null) { return `${first?.[0] ?? "?"}${last?.[0] ?? ""}`.toUpperCase() }
function makeOffsetIso(localValue: string, timezone: string) {
  if (!localValue) return null
  const [datePart, timePart = "00:00"] = localValue.split("T")
  const [year, month, day] = datePart.split("-").map(Number)
  const [hour, minute] = timePart.split(":").map(Number)
  const wallTime = Date.UTC(year, month - 1, day, hour, minute)
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(wallTime))
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  const represented = Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day), Number(values.hour), Number(values.minute))
  return new Date(wallTime - (represented - wallTime)).toISOString()
}
function localDateTime(value: string | null, timezone: string) {
  if (!value) return ""
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(value))
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`
}

function useAudienceCatalog(enabled: boolean, includeBatches: boolean, includeEnrollments: boolean) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({
    queryKey: ["academic-assignment-target-catalog", instituteId],
    enabled: Boolean(instituteId && isReady && !isSwitching && enabled),
    staleTime: 30_000,
    queryFn: async ({ signal }) => {
      if (!instituteId) throw new Error("Active institute UUID is required.")
      const batchesPromise = includeBatches ? (async () => { const all: AcademicBatch[] = []; let offset = 0; let total = 0; do { const page = await listBatches(instituteId, { include_archived: true, limit: ASSIGNMENT_API_LIMIT, offset }, { signal }); all.push(...page.data.batches); total = page.pagination.total; offset += page.data.batches.length; if (!page.data.batches.length) break } while (offset < total); return all })() : Promise.resolve([] as AcademicBatch[])
      const enrollmentsPromise = includeEnrollments ? Promise.all(["active", "on_hold"].map(async (status) => { const all: Enrollment[] = []; let offset = 0; let total = 0; do { const page = await listEnrollments(instituteId, { status: status as "active" | "on_hold", limit: ASSIGNMENT_API_LIMIT, offset }, { signal }); all.push(...page.data.enrollments); total = page.pagination.total; offset += page.data.enrollments.length; if (!page.data.enrollments.length) break } while (offset < total); return all })).then((groups) => groups.flat()) : Promise.resolve([] as Enrollment[])
      const [batches, enrollments] = await Promise.all([batchesPromise, enrollmentsPromise])
      return { batches, enrollments }
    },
  })
}

function AssignmentFormDialog({ open, onOpenChange, assignment, subjects, batches, enrollments, courses, branches, timezone, onSave, pending, error }: {
  open: boolean; onOpenChange: (open: boolean) => void; assignment: Assignment | null; subjects: { id: string; name: string; status?: string }[]; batches: AcademicBatch[]; enrollments: Enrollment[]; courses: { id: string; name: string }[]; branches: { id: string; name: string }[]; timezone: string; onSave: (input: AssignmentPayload, targets: AssignmentTargetInput[]) => Promise<void>; pending: boolean; error: unknown
}) {
  const [form, setForm] = useState<FormState>(() => assignment ? { title: assignment.title, description: assignment.description ?? "", submission_mode: assignment.submission_mode, subject_id: assignment.subject_id ?? "", max_marks: assignment.max_marks === null ? "" : String(assignment.max_marks), due_at: localDateTime(assignment.due_at, timezone), attachments: assignment.attachments.map((attachment) => ({ ...attachment })) } : emptyForm)
  const [selectedTargets, setSelectedTargets] = useState<string[]>(() => assignment?.targets?.map((target) => target.batch_id ? `batch:${target.batch_id}` : `enrollment:${target.enrollment_id}`) ?? [])
  const [targetSearch, setTargetSearch] = useState("")
  const [fieldError, setFieldError] = useState("")
  const choices = useMemo<TargetChoice[]>(() => [
    ...batches.filter((batch) => batch.status === "active" || batch.status === "upcoming").map((batch) => ({ key: `batch:${batch.id}`, value: { batch_id: batch.id }, label: batch.name, detail: `${batch.course.name} · ${batch.branch.name} · batch` })),
    ...enrollments.map((enrollment) => ({ key: `enrollment:${enrollment.id}`, value: { enrollment_id: enrollment.id }, label: enrollment.enrollment_code, detail: `${enrollment.status.replace("_", " ")} enrollment · ${courses.find((item) => item.id === enrollment.course_id)?.name ?? `Course ${enrollment.course_id.slice(0, 8)}`} · ${branches.find((item) => item.id === enrollment.branch_id)?.name ?? `Branch ${enrollment.branch_id.slice(0, 8)}`} · individual` })),
  ].filter((item) => `${item.label} ${item.detail}`.toLowerCase().includes(targetSearch.toLowerCase())), [batches, branches, courses, enrollments, targetSearch])
  const toggleTarget = (key: string) => setSelectedTargets((current) => current.includes(key) ? current.filter((target) => target !== key) : current.length >= 500 ? current : [...current, key])
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setFieldError("")
    const attachments = form.attachments.filter((attachment) => attachment.file_id || attachment.name)
    const parsed = assignmentPayloadSchema.safeParse({ title: form.title, description: form.description || null, submission_mode: form.submission_mode, subject_id: form.subject_id || null, max_marks: form.max_marks ? Number(form.max_marks) : null, due_at: makeOffsetIso(form.due_at, timezone), attachments })
    if (!parsed.success) { setFieldError(parsed.error.issues[0]?.message ?? "Review the assignment details."); return }
    if (attachments.some((attachment) => !attachment.file_id || !attachment.name)) { setFieldError("Enter both an existing private file ID and its name for each file, or remove the incomplete row."); return }
    const targets = selectedTargets.map((key) => { const [kind, id] = key.split(":"); return kind === "batch" ? { batch_id: id } : { enrollment_id: id } })
    await onSave(parsed.data, targets)
  }
  const update = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((current) => ({ ...current, [key]: value }))
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl"><form onSubmit={(event) => void submit(event)}><DialogHeader><DialogTitle>{assignment ? "Edit draft assignment" : "New assignment"}</DialogTitle><DialogDescription>Set the assignment details and choose batch or individual enrollment targets. Publication time is recorded by the backend.</DialogDescription></DialogHeader>
    <div className="space-y-4 py-4">
      <label className="grid gap-1.5 text-sm font-medium">Assignment title<Input maxLength={200} required value={form.title} onChange={(event) => update("title", event.target.value)} /></label>
      <label className="grid gap-1.5 text-sm font-medium">Description and instructions<Textarea maxLength={4000} rows={4} value={form.description} onChange={(event) => update("description", event.target.value)} placeholder="What should students complete?" /></label>
      <div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1.5 text-sm font-medium">Subject<Select value={form.subject_id || "none"} onValueChange={(value) => update("subject_id", value === "none" ? "" : value ?? "")}><SelectTrigger><SelectValue placeholder="No subject" /></SelectTrigger><SelectContent><SelectItem value="none">No subject</SelectItem>{subjects.filter((subject) => subject.status === "active" || subject.id === assignment?.subject_id).map((subject) => <SelectItem key={subject.id} value={subject.id}>{subject.name}{subject.status !== "active" ? " · inactive" : ""}</SelectItem>)}</SelectContent></Select></label>
        <label className="grid gap-1.5 text-sm font-medium">Submission mode<Select value={form.submission_mode} onValueChange={(value) => update("submission_mode", (value ?? "either") as FormState["submission_mode"])}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="online">Online</SelectItem><SelectItem value="offline">Offline</SelectItem><SelectItem value="either">Online or offline</SelectItem></SelectContent></Select></label>
        <label className="grid gap-1.5 text-sm font-medium">Maximum marks (optional)<Input type="number" min="0.01" max="999999.99" step="0.01" value={form.max_marks} onChange={(event) => update("max_marks", event.target.value)} placeholder="Ungraded" /></label>
        <label className="grid gap-1.5 text-sm font-medium">Submission deadline (optional)<Input type="datetime-local" value={form.due_at} onChange={(event) => update("due_at", event.target.value)} /><span className="text-xs text-muted-foreground">Institute time: {timezone}. Late submissions remain open until you close the assignment.</span></label>
      </div>
      <div className="space-y-2 rounded-lg border p-3"><div className="flex items-center justify-between gap-2"><div className="flex items-center gap-2 text-sm font-medium"><FileTextIcon className="size-4" />Existing private file references</div><Button type="button" size="sm" variant="outline" disabled={form.attachments.length >= 20} onClick={() => update("attachments", [...form.attachments, { file_id: "", name: "" }])}><PlusIcon />Add reference</Button></div>{form.attachments.map((attachment, index) => <div key={index} className="flex flex-wrap gap-2"><Input aria-label={`Private file ID ${index + 1}`} className="min-w-48 flex-1" placeholder="Existing file UUID" value={attachment.file_id} onChange={(event) => update("attachments", form.attachments.map((item, itemIndex) => itemIndex === index ? { ...item, file_id: event.target.value } : item))} /><Input aria-label={`Private file name ${index + 1}`} className="min-w-36 flex-1" placeholder="File name" value={attachment.name} onChange={(event) => update("attachments", form.attachments.map((item, itemIndex) => itemIndex === index ? { ...item, name: event.target.value } : item))} /><Button type="button" variant="ghost" size="icon" aria-label={`Remove file reference ${index + 1}`} onClick={() => update("attachments", form.attachments.filter((_, itemIndex) => itemIndex !== index))}><XIcon /></Button></div>)}<p className="text-xs text-muted-foreground">BE-10 accepts existing file IDs only. Upload, file search, preview, and download are not available here.</p></div>
      {!assignment ? <section className="space-y-2"><div className="flex items-center justify-between"><div><h3 className="text-sm font-medium">Audience</h3><p className="text-xs text-muted-foreground">Choose batches or active/on-hold individual enrollments.</p></div><Badge variant="outline">{selectedTargets.length} selected</Badge></div><Input aria-label="Search audience" placeholder="Search batches or enrollment codes" value={targetSearch} onChange={(event) => setTargetSearch(event.target.value)} /><div className="max-h-48 divide-y overflow-y-auto rounded-lg border">{choices.length ? choices.map((choice) => <label key={choice.key} className="flex cursor-pointer items-start gap-3 p-3 text-sm hover:bg-muted/40"><input type="checkbox" className="mt-1 accent-primary" checked={selectedTargets.includes(choice.key)} onChange={() => toggleTarget(choice.key)} /><span className="min-w-0"><span className="block font-medium">{choice.label}</span><span className="block text-xs text-muted-foreground">{choice.detail}</span></span></label>) : <p className="p-5 text-center text-sm text-muted-foreground">No accessible target matches.</p>}</div></section> : null}
      {fieldError ? <p role="alert" className="text-sm text-destructive">{fieldError}</p> : null}{error ? <Alert variant="destructive"><CircleAlertIcon /><AlertDescription>{getAssignmentErrorMessage(error)}</AlertDescription></Alert> : null}
    </div><DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" disabled={pending}>{pending ? "Saving…" : assignment ? "Save draft" : "Create draft"}</Button></DialogFooter></form></DialogContent></Dialog>
}

function TargetDialog({ assignment, batches, enrollments, open, onOpenChange, pending, error, onSave }: { assignment: Assignment; batches: AcademicBatch[]; enrollments: Enrollment[]; open: boolean; onOpenChange: (open: boolean) => void; pending: boolean; error: unknown; onSave: (targets: AssignmentTargetInput[]) => Promise<void> }) {
  const [selected, setSelected] = useState<string[]>(() => assignment.targets?.map((target) => target.batch_id ? `batch:${target.batch_id}` : `enrollment:${target.enrollment_id}`) ?? [])
  const published = assignment.status !== "draft"
  const batchNames = new Map(batches.map((batch) => [batch.id, `${batch.name} · ${batch.course.name}`]))
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl"><DialogHeader><DialogTitle>{published ? "Add individual recipients" : "Choose assignment audience"}</DialogTitle><DialogDescription>{published ? "Published batch audiences are fixed. You can add eligible individual enrollments." : "Select any combination of batches and individual enrollments. The backend resolves overlapping recipients."}</DialogDescription></DialogHeader><div className="max-h-[55vh] divide-y overflow-y-auto rounded-lg border">
    {assignment.targets?.map((target) => <div key={target.id ?? target.batch_id ?? target.enrollment_id} className="flex items-center gap-3 p-3 text-sm"><input type="checkbox" checked disabled={published} onChange={() => undefined} /><span>{target.batch_id ? batchNames.get(target.batch_id) ?? `Batch ${target.batch_id.slice(0, 8)}` : `Enrollment ${target.enrollment_id?.slice(0, 8)}`}</span><Badge className="ml-auto" variant="outline">Current</Badge></div>)}
    {!published ? batches.filter((batch) => batch.status === "active" || batch.status === "upcoming").filter((batch) => !assignment.targets?.some((target) => target.batch_id === batch.id)).map((batch) => { const key = `batch:${batch.id}`; return <label key={key} className="flex cursor-pointer items-center gap-3 p-3 text-sm hover:bg-muted/40"><input type="checkbox" checked={selected.includes(key)} onChange={() => setSelected((prev) => prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key])} />{batch.name}<span className="ml-auto text-xs text-muted-foreground">{batch.course.name}</span></label> }) : null}
    {enrollments.filter((enrollment) => !assignment.targets?.some((target) => target.enrollment_id === enrollment.id)).map((enrollment) => { const key = `enrollment:${enrollment.id}`; return <label key={key} className="flex cursor-pointer items-center gap-3 p-3 text-sm hover:bg-muted/40"><input type="checkbox" checked={selected.includes(key)} onChange={() => setSelected((prev) => prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key])} />{enrollment.enrollment_code}<span className="ml-auto text-xs text-muted-foreground">{enrollment.status.replace("_", " ")}</span></label> })}
    </div>{error ? <Alert variant="destructive"><AlertDescription>{getAssignmentErrorMessage(error)}</AlertDescription></Alert> : null}<DialogFooter><Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button disabled={pending} onClick={() => void onSave(selected.map((key) => { const [kind, id] = key.split(":"); return kind === "batch" ? { batch_id: id } : { enrollment_id: id } }))}>{pending ? "Saving…" : "Save audience"}</Button></DialogFooter></DialogContent></Dialog>
}

function SubmissionIdentity({ submission, batches, publishedAt, timezone }: { submission: AssignmentSubmission; batches: AcademicBatch[]; publishedAt: string | null; timezone: string }) {
  const enrollment = useEnrollmentDetails(submission.enrollment_id)
  const studentId = enrollment.data?.student_id ?? null
  const student = useStudentDetails(studentId, Boolean(studentId))
  const studentName = student.data ? `${student.data.first_name} ${student.data.last_name ?? ""}`.trim() : "Student details unavailable"
  const publishedDate = instituteDate(publishedAt, timezone)
  const effectiveBatch = enrollment.data?.batch_assignments?.find((item) => item.start_date <= publishedDate && (!item.end_date || item.end_date >= publishedDate))
  const batch = effectiveBatch ? batches.find((item) => item.id === effectiveBatch.batch_id) : null
  const batchLabel = batch ? `${batch.name} · ${batch.course.name}` : null
  const initials = studentInitials(student.data?.first_name, student.data?.last_name)
  return <div className="flex min-w-48 items-center gap-2.5"><Avatar className="size-8"><AvatarImage src={student.data?.photo_url ?? undefined} alt="" /><AvatarFallback>{initials}</AvatarFallback></Avatar><div className="min-w-0"><p className="truncate font-medium">{studentName}</p><p className="text-xs text-muted-foreground">{student.data?.student_code ?? submission.enrollment_id.slice(0, 8)}{batchLabel ? ` · ${batchLabel}` : ""}</p></div></div>
}

function SubmissionDetail({ assignmentId, submissionId, open, onOpenChange, batches, canManage, submissions, creatorName, onSelectSubmission }: { assignmentId: string; submissionId: string | null; open: boolean; onOpenChange: (open: boolean) => void; batches: AcademicBatch[]; canManage: boolean; submissions: AssignmentSubmission[]; creatorName: (id: string) => string; onSelectSubmission: (id: string) => void }) {
  const query = useAssignmentDetails(assignmentId)
  const submissionQuery = useSubmissionDetails(assignmentId, submissionId)
  const submission = submissionQuery.data
  const { activeInstitute } = useInstitute()
  const [dirty, setDirty] = useState(false)
  const currentIndex = submissions.findIndex((item) => item.id === submissionId)
  const requestClose = (next: boolean) => { if (!next && dirty && !window.confirm("Discard unsaved evaluation changes?")) return; if (!next) setDirty(false); onOpenChange(next) }
  const move = (index: number) => { if (dirty && !window.confirm("Discard unsaved evaluation changes and open another submission?")) return; setDirty(false); const target = submissions[index]; if (target) onSelectSubmission(target.id) }
  return <Sheet open={open} onOpenChange={requestClose}><SheetContent side="right" className="w-full overflow-y-auto sm:max-w-2xl"><SheetHeader><SheetTitle>Review submission</SheetTitle><SheetDescription>{query.data?.title ?? "Student work"}</SheetDescription></SheetHeader>
    {currentIndex >= 0 ? <div className="flex items-center justify-between gap-2 border-b px-4 py-2"><p className="text-xs text-muted-foreground">Submission {currentIndex + 1} of {submissions.length}</p><div className="flex gap-2"><Button size="sm" variant="outline" disabled={currentIndex <= 0} onClick={() => move(currentIndex - 1)}>Previous</Button><Button size="sm" variant="outline" disabled={currentIndex < 0 || currentIndex + 1 >= submissions.length} onClick={() => move(currentIndex + 1)}>Next</Button></div></div> : null}
    {submissionQuery.isPending || query.isPending ? <div className="space-y-3 p-4"><Skeleton className="h-12 w-full" /><Skeleton className="h-24 w-full" /><Skeleton className="h-40 w-full" /></div> : submissionQuery.isError || query.isError ? <Alert variant="destructive" className="m-4"><AlertDescription>{getAssignmentErrorMessage(submissionQuery.error ?? query.error, "Unable to load this submission.")}</AlertDescription><Button size="sm" variant="outline" onClick={() => { void submissionQuery.refetch(); void query.refetch() }}>Retry</Button></Alert> : submission && query.data ? <div className="space-y-4 p-4"><SubmissionStudentContext enrollmentId={submission.enrollment_id} batches={batches} publishedAt={query.data.published_at} timezone={activeInstitute?.timezone ?? "UTC"} /><div className="rounded-lg border p-3"><div className="flex flex-wrap items-center justify-between gap-2"><Badge variant={submission.status === "evaluated" ? "secondary" : submission.status === "returned" ? "outline" : "outline"}>{submission.status === "submitted" ? "Pending evaluation" : readable(submission.status)}</Badge>{submission.is_late ? <Badge variant="destructive">Late submission</Badge> : <Badge variant="secondary">On time</Badge>}</div><p className="mt-3 text-xs text-muted-foreground">Submitted {dateTime(submission.submitted_at, activeInstitute?.timezone)}</p><p className="mt-1 text-xs text-muted-foreground">{readable(submission.submission_type)} submission · Enrollment {submission.enrollment_id.slice(0, 8)}</p><p className="mt-2 text-sm font-medium">{query.data.title}</p><p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{query.data.description || "No assignment instructions."}</p><p className="mt-2 text-xs text-muted-foreground">Maximum marks: {query.data.max_marks ?? "Ungraded"}</p></div><section><h3 className="mb-2 text-sm font-medium">Student response</h3><p className="min-h-20 whitespace-pre-wrap rounded-lg border bg-muted/20 p-3 text-sm">{submission.submission_text || "No written response was included."}</p></section><section><h3 className="mb-2 text-sm font-medium">Submitted files</h3>{submission.attachments.length ? <div className="space-y-2">{submission.attachments.map((file) => <div key={file.file_id} className="rounded-lg border p-3"><p className="text-sm font-medium">{file.name}</p><p className="mt-1 break-all text-xs text-muted-foreground">Private reference · {file.file_id}</p></div>)}<p className="text-xs text-muted-foreground">Files can’t be previewed or downloaded: BE-10 exposes no authorized file access route.</p></div> : <p className="text-sm text-muted-foreground">No files attached.</p>}</section><EvaluationForm key={submission.id} assignment={query.data} submission={submission} canManage={canManage} creatorName={creatorName} onDirtyChange={setDirty} /></div> : null}
  </SheetContent></Sheet>
}

function EvaluationForm({ assignment, submission, canManage, creatorName, onDirtyChange }: { assignment: Assignment; submission: AssignmentSubmission; canManage: boolean; creatorName: (id: string) => string; onDirtyChange: (dirty: boolean) => void }) {
  const [marks, setMarks] = useState(submission.marks_obtained === null ? "" : String(submission.marks_obtained))
  const [feedback, setFeedback] = useState(submission.feedback ?? "")
  const [returnToStudent, setReturnToStudent] = useState(submission.status === "returned")
  const [fieldError, setFieldError] = useState("")
  const mutation = useEvaluateSubmission()
  const alreadyEvaluated = submission.status !== "submitted"
  async function save(event: React.FormEvent) {
    event.preventDefault(); setFieldError("")
    const parsed = validateEvaluationPayload({ marks_obtained: marks.trim() ? Number(marks) : null, feedback: feedback.trim() || null, return_to_student: returnToStudent }, assignment.max_marks)
    if (!parsed.success) { setFieldError(parsed.message); return }
    try { await mutation.mutateAsync({ assignmentId: assignment.id, submissionId: submission.id, input: parsed.data }); onDirtyChange(false); toast.success(returnToStudent ? "Evaluation saved and returned to the student." : "Evaluation saved.") }
    catch (error) { setFieldError(getAssignmentErrorMessage(error, "Evaluation could not be saved.")) }
  }
  const markDirty = () => onDirtyChange(true)
  return <section className="space-y-3 rounded-xl border p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="text-sm font-semibold">Evaluation</h3><p className="text-xs text-muted-foreground">{alreadyEvaluated ? `${readable(submission.status)} · ${dateTime(submission.evaluated_at)}` : "Not evaluated yet"}</p></div>{alreadyEvaluated && submission.evaluated_by ? <Badge variant="outline">By {creatorName(submission.evaluated_by)}</Badge> : null}</div>{submission.marks_obtained !== null || submission.feedback ? <div className="rounded-lg bg-muted/30 p-3 text-sm">{submission.marks_obtained !== null ? <p className="font-medium">{submission.marks_obtained} / {assignment.max_marks ?? "—"} marks</p> : <p className="font-medium">No marks recorded</p>}{submission.feedback ? <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{submission.feedback}</p> : null}<p className="mt-2 text-xs text-muted-foreground">Evaluation changes replace the current result; the backend does not retain earlier versions.</p></div> : null}{canManage ? <form onSubmit={(event) => void save(event)} className="space-y-3"><label className="grid gap-1.5 text-sm font-medium">Awarded marks{assignment.max_marks === null ? <Input type="number" disabled value="" placeholder="Ungraded assignment" /> : <Input type="number" min="0" max={assignment.max_marks} step="0.01" value={marks} onChange={(event) => { setMarks(event.target.value); markDirty() }} placeholder={`0–${assignment.max_marks}`} />}<span className="text-xs text-muted-foreground">Zero is valid. Leave blank to record no marks.</span></label><label className="grid gap-1.5 text-sm font-medium">Teacher feedback<Textarea maxLength={4000} rows={4} value={feedback} onChange={(event) => { setFeedback(event.target.value); markDirty() }} placeholder="Add feedback for the student" /></label><label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={returnToStudent} onChange={(event) => { setReturnToStudent(event.target.checked); markDirty() }} className="mt-1 accent-primary" /><span><span className="font-medium">Return to student</span><span className="block text-xs text-muted-foreground">The API marks the submission as returned. A later resubmission replaces this current record.</span></span></label>{fieldError ? <p role="alert" className="text-sm text-destructive">{fieldError}</p> : null}<div className="flex justify-end"><Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Saving…" : returnToStudent ? "Save and return" : alreadyEvaluated ? "Save correction" : "Save evaluation"}</Button></div></form> : <p className="text-xs text-muted-foreground">Evaluation controls require assignment manage access.</p>}</section>
}

function SubmissionStudentContext({ enrollmentId, batches, publishedAt, timezone }: { enrollmentId: string; batches: AcademicBatch[]; publishedAt: string | null; timezone: string }) {
  const enrollment = useEnrollmentDetails(enrollmentId)
  const studentId = enrollment.data?.student_id ?? null
  const student = useStudentDetails(studentId, Boolean(studentId))
  const profile = student.data
  const name = profile ? `${profile.first_name} ${profile.last_name ?? ""}`.trim() : enrollment.isPending ? "Loading student…" : "Student details unavailable"
  const publishedDate = instituteDate(publishedAt, timezone)
  const effectiveBatch = enrollment.data?.batch_assignments?.find((item) => item.start_date <= publishedDate && (!item.end_date || item.end_date >= publishedDate))
  const batch = effectiveBatch ? batches.find((item) => item.id === effectiveBatch.batch_id) : null
  const course = batch?.course.name ?? (enrollment.data?.course_id ? `Course ${enrollment.data.course_id.slice(0, 8)}` : null)
  return <div className="flex items-center gap-3 rounded-lg border p-3"><Avatar className="size-11"><AvatarImage src={profile?.photo_url ?? undefined} alt="" /><AvatarFallback>{studentInitials(profile?.first_name, profile?.last_name)}</AvatarFallback></Avatar><div className="min-w-0"><p className="truncate font-medium">{name}</p><p className="text-xs text-muted-foreground">{profile?.student_code ?? `Enrollment ${enrollmentId.slice(0, 8)}`}{course ? ` · ${course}` : ""}{batch ? ` · ${batch.name}` : ""}</p></div></div>
}

function AssignmentDetails({ assignmentId, open, onOpenChange, batches, enrollments, subjects, creatorName, canManage, canReadEnrollments, onTransition, transitionPending, transitionError, onManageTargets, onSelectSubmission }: { assignmentId: string | null; open: boolean; onOpenChange: (open: boolean) => void; batches: AcademicBatch[]; enrollments: Enrollment[]; subjects: { id: string; name: string }[]; creatorName: (id: string) => string; canManage: boolean; canReadEnrollments: boolean; onTransition: (assignment: Assignment, action: "publish" | "close" | "cancel" | "archive") => void; transitionPending: boolean; transitionError: unknown; onManageTargets: (assignment: Assignment) => void; onSelectSubmission: (id: string, queue?: AssignmentSubmission[]) => void }) {
  const [offset, setOffset] = useState(0)
  const [studentSearch, setStudentSearch] = useState("")
  const [submissionStatus, setSubmissionStatus] = useState("all")
  const [batchFilter, setBatchFilter] = useState("all")
  const [submissionTiming, setSubmissionTiming] = useState("all")
  const { activeInstitute, instituteId } = useInstitute()
  const { isReady, canAccess } = useAuthorization()
  const { businessOperationsEnabled } = useInstituteEntitlements()
  const [commContext, setCommContext] = useState<ContextualComposerContext | null>(null)
  const canSendAssignmentReminder = isReady && businessOperationsEnabled && canAccess({ anyPermissions: [COMMUNICATION_PERMISSIONS.requestsSend] }) && canAccess({ anyPermissions: ["academic.assignments.read", "academic.assignments.manage"] })
  const detail = useAssignmentDetails(assignmentId, { enabled: open })
  const summary = useAssignmentSummary(assignmentId, { enabled: open })
  const submissions = useAssignmentSubmissions(assignmentId, { enabled: open })
  const assignment = detail.data
  const counts = summary.data
  const allSubmissions = submissions.data?.data.submissions ?? []
  const uniqueEnrollmentIds = [...new Set(allSubmissions.map((submission) => submission.enrollment_id))]
  const enrollmentContexts = useQueries({ queries: batchFilter !== "all" && canReadEnrollments && instituteId ? uniqueEnrollmentIds.map((enrollmentId) => ({ queryKey: admissionQueryKeys.detail(instituteId, enrollmentId), queryFn: ({ signal }: { signal: AbortSignal }) => getEnrollment(instituteId, enrollmentId, { signal }), enabled: open, staleTime: 60_000 })) : [] })
  const contextByEnrollment = new Map(uniqueEnrollmentIds.map((id, index) => [id, enrollmentContexts[index]?.data]))
  const contextsLoading = batchFilter !== "all" && enrollmentContexts.some((query) => query.isPending)
  const contextsError = batchFilter !== "all" && enrollmentContexts.find((query) => query.isError)?.error
  const publishedDate = instituteDate(assignment?.published_at, activeInstitute?.timezone ?? "UTC")
  const filteredSubmissions = allSubmissions.filter((submission) => {
    if (submissionStatus !== "all" && submission.status !== submissionStatus) return false
    if (submissionTiming === "late" && !submission.is_late) return false
    if (submissionTiming === "on_time" && submission.is_late) return false
    if (batchFilter !== "all") {
      const batchAssignments = contextByEnrollment.get(submission.enrollment_id)?.batch_assignments ?? []
      if (!batchAssignments.some((item) => item.batch_id === batchFilter && item.start_date <= publishedDate && (!item.end_date || item.end_date >= publishedDate))) return false
    }
    if (studentSearch) {
      const query = studentSearch.toLowerCase()
      const enrollment = enrollments.find((item) => item.id === submission.enrollment_id)
      if (!submission.enrollment_id.toLowerCase().includes(query) && !enrollment?.enrollment_code.toLowerCase().includes(query)) return false
    }
    return true
  })
  const visibleSubmissions = filteredSubmissions.slice(offset, offset + 20)
  const timezone = activeInstitute?.timezone ?? "UTC"
  const gradedSubmissions = allSubmissions.filter((submission) => submission.status === "evaluated" && submission.marks_obtained !== null)
  const performance = submissions.data && !submissions.isError && allSubmissions.length === submissions.data.pagination.total && gradedSubmissions.length ? (() => {
    const marks = gradedSubmissions.map((submission) => submission.marks_obtained as number)
    const average = marks.reduce((sum, mark) => sum + mark, 0) / marks.length
    return { average, highest: Math.max(...marks), lowest: Math.min(...marks), percentage: assignment?.max_marks ? average / assignment.max_marks * 100 : null, count: marks.length }
  })() : null
  const targetNames = (assignment?.targets ?? []).map((target) => {
    if (target.batch_id) { const item = batches.find((batch) => batch.id === target.batch_id); return item ? `${item.name} · ${item.course.name} · ${item.branch.name}` : `Batch ${target.batch_id.slice(0, 8)}` }
    const enrollment = enrollments.find((item) => item.id === target.enrollment_id)
    return enrollment ? `Enrollment ${enrollment.enrollment_code}` : `Enrollment ${target.enrollment_id?.slice(0, 8)}`
  }).join(", ")
  const actions = assignment?.status === "draft" ? [{ action: "publish" as const, label: "Publish" }] : assignment?.status === "published" ? [{ action: "close" as const, label: "Close submissions" }, { action: "cancel" as const, label: "Cancel assignment" }] : assignment?.status === "closed" || assignment?.status === "cancelled" ? [{ action: "archive" as const, label: "Archive" }] : []
  return <Sheet open={open} onOpenChange={onOpenChange}><SheetContent side="right" className="w-full overflow-y-auto sm:max-w-3xl"><SheetHeader><SheetTitle>{assignment?.title ?? "Assignment details"}</SheetTitle><SheetDescription>{assignment ? `${readable(assignment.status)} · Created ${dateTime(assignment.created_at, activeInstitute?.timezone)}` : "Assignment and submission activity"}</SheetDescription></SheetHeader>
    {detail.isPending ? <div className="space-y-3 p-4"><Skeleton className="h-12 w-full" /><Skeleton className="h-24 w-full" /><Skeleton className="h-48 w-full" /></div> : detail.isError ? <Alert variant="destructive" className="m-4"><AlertDescription>{getAssignmentErrorMessage(detail.error, "Unable to load this assignment.")}</AlertDescription><Button size="sm" variant="outline" onClick={() => void detail.refetch()}>Retry</Button></Alert> : assignment ? <div className="space-y-5 p-4">
      <div className="flex flex-wrap items-center gap-2"><Badge variant={assignment.status === "published" ? "default" : "outline"}>{readable(assignment.status)}</Badge><Badge variant="secondary">{readable(assignment.submission_mode)}</Badge>{assignment.max_marks !== null ? <Badge variant="outline">{assignment.max_marks} marks</Badge> : null}</div>
      <p className="whitespace-pre-wrap text-sm text-muted-foreground">{assignment.description || "No assignment instructions provided."}</p>
      <div className="grid gap-3 rounded-lg border p-3 text-sm sm:grid-cols-2"><div><span className="text-xs text-muted-foreground">Subject</span><p className="font-medium">{subjects.find((item) => item.id === assignment.subject_id)?.name ?? (assignment.subject_id ? `Subject ${assignment.subject_id.slice(0, 8)}` : "No subject")}</p></div><div><span className="text-xs text-muted-foreground">Audience</span><p className="font-medium">{targetNames || "No targets"}</p></div><div><span className="text-xs text-muted-foreground">Created by</span><p className="font-medium">{creatorName(assignment.created_by)}</p></div><div><span className="text-xs text-muted-foreground">Published</span><p className="font-medium">{dateTime(assignment.published_at, timezone)}</p></div><div><span className="text-xs text-muted-foreground">Deadline</span><p className="font-medium">{dateTime(assignment.due_at, timezone)}</p></div></div>
      {assignment.attachments.length ? <Alert><FileTextIcon /><AlertTitle>Assignment files</AlertTitle><AlertDescription><ul className="mt-1 space-y-1">{assignment.attachments.map((file) => <li key={file.file_id}>{file.name} <span className="break-all text-xs">· {file.file_id}</span></li>)}</ul><p className="mt-2 text-xs">Private file references only. The current API has no file preview or download route.</p></AlertDescription></Alert> : null}
      <section className="space-y-3"><div className="flex items-center justify-between"><div><h3 className="text-sm font-semibold">Submission summary</h3><p className="text-xs text-muted-foreground">Backend counts; eligible and pending totals are not exposed by BE-10.</p></div><Button size="sm" variant="ghost" onClick={() => { void summary.refetch(); void submissions.refetch() }} disabled={summary.isFetching || submissions.isFetching}><RefreshCwIcon className={summary.isFetching || submissions.isFetching ? "animate-spin" : ""} />Refresh</Button></div>
        {summary.isError ? <Alert variant="destructive"><AlertDescription>{getAssignmentErrorMessage(summary.error, "Unable to load the submission summary.")}</AlertDescription><Button size="sm" variant="outline" onClick={() => void summary.refetch()}>Retry</Button></Alert> : summary.isPending ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">{Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-16" />)}</div> : <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">{[["Submitted", counts?.total_submitted ?? 0], ["Pending evaluation", counts?.submitted ?? 0], ["Evaluated", counts?.evaluated ?? 0], ["Returned", counts?.returned ?? 0], ["Late", counts?.late ?? 0], ["Maximum marks", assignment.max_marks ?? "Ungraded"]].map(([label, value]) => <div key={label} className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-xl font-semibold tabular-nums">{value}</p></div>)}</div>}
        {performance ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-4"><div className="rounded-lg border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">Average marks</p><p className="mt-1 font-semibold tabular-nums">{performance.average.toFixed(2)} / {assignment.max_marks}</p></div><div className="rounded-lg border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">Highest</p><p className="mt-1 font-semibold tabular-nums">{performance.highest}</p></div><div className="rounded-lg border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">Lowest</p><p className="mt-1 font-semibold tabular-nums">{performance.lowest}</p></div><div className="rounded-lg border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">Average performance</p><p className="mt-1 font-semibold tabular-nums">{performance.percentage === null ? "—" : `${performance.percentage.toFixed(1)}%`}</p></div><p className="col-span-full text-xs text-muted-foreground">Calculated from all {performance.count} evaluated submissions with marks; unevaluated and returned work is excluded.</p></div> : !submissions.isPending && !submissions.isError && gradedSubmissions.length === 0 ? <p className="text-xs text-muted-foreground">No evaluated marks are available for performance statistics.</p> : null}
      </section>
      <Alert><UsersIcon /><AlertTitle>Eligible roster unavailable</AlertTitle><AlertDescription>BE-10 does not provide the authoritative eligible-student roster or pending count. Only actual submissions are listed below.</AlertDescription></Alert>
      <section className="space-y-3"><div className="flex items-center justify-between"><div><h3 className="text-sm font-semibold">Student submissions</h3><p className="text-xs text-muted-foreground">Actual records from the backend. Select a row to review it.</p></div><Badge variant="outline">{filteredSubmissions.length} matching</Badge></div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4"><Input aria-label="Search submissions by student or enrollment" placeholder="Search enrollment code or ID" value={studentSearch} onChange={(event) => { setStudentSearch(event.target.value); setOffset(0) }} />{canReadEnrollments ? <Select value={batchFilter} onValueChange={(value) => { setBatchFilter(value ?? "all"); setOffset(0) }}><SelectTrigger aria-label="Batch filter"><SelectValue placeholder="All batches" /></SelectTrigger><SelectContent><SelectItem value="all">All batches</SelectItem>{[...new Set((assignment.targets ?? []).map((target) => target.batch_id).filter((id): id is string => Boolean(id)))].flatMap((id) => batches.filter((item) => item.id === id).map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>))}</SelectContent></Select> : null}<Select value={submissionStatus} onValueChange={(value) => { setSubmissionStatus(value ?? "all"); setOffset(0) }}><SelectTrigger aria-label="Submission and evaluation status filter"><SelectValue placeholder="All review statuses" /></SelectTrigger><SelectContent><SelectItem value="all">All review statuses</SelectItem><SelectItem value="submitted">Pending evaluation</SelectItem><SelectItem value="evaluated">Evaluated</SelectItem><SelectItem value="returned">Returned to student</SelectItem></SelectContent></Select><Select value={submissionTiming} onValueChange={(value) => { setSubmissionTiming(value ?? "all"); setOffset(0) }}><SelectTrigger aria-label="Submission timing filter"><SelectValue placeholder="On time and late" /></SelectTrigger><SelectContent><SelectItem value="all">On time and late</SelectItem><SelectItem value="on_time">On time</SelectItem><SelectItem value="late">Late</SelectItem></SelectContent></Select></div>
        {batchFilter !== "all" && contextsLoading ? <p className="text-xs text-muted-foreground">Resolving historical batch membership for this assignment…</p> : null}{contextsError ? <Alert variant="destructive"><AlertDescription>{getAssignmentErrorMessage(contextsError, "Batch membership could not be loaded.")}</AlertDescription></Alert> : null}
        {submissions.isError ? <Alert variant="destructive"><CircleAlertIcon /><AlertDescription>{getAssignmentErrorMessage(submissions.error, "Unable to load submissions.")}</AlertDescription><Button size="sm" variant="outline" onClick={() => void submissions.refetch()}>Retry</Button></Alert> : submissions.isPending ? <div className="space-y-2"><Skeleton className="h-14 w-full" /><Skeleton className="h-14 w-full" /></div> : null}
        {!submissions.isPending && !submissions.isError && filteredSubmissions.length === 0 ? <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">{allSubmissions.length ? "No submissions match these filters." : "No submissions have been recorded for this assignment."}</p> : null}
        {filteredSubmissions.length ? <div className="divide-y rounded-lg border">{visibleSubmissions.map((submission) => <button key={submission.id} type="button" onClick={() => onSelectSubmission(submission.id, filteredSubmissions)} className="flex w-full flex-wrap items-center justify-between gap-3 p-3 text-left hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><SubmissionIdentity submission={submission} batches={batches} publishedAt={assignment.published_at} timezone={timezone} /><div className="flex items-center gap-2"><Badge variant={submission.status === "submitted" ? "outline" : "secondary"}>{submission.status === "submitted" ? "Pending evaluation" : readable(submission.status)}</Badge>{submission.is_late ? <Badge variant="destructive">Late</Badge> : null}<span className="text-xs text-muted-foreground">{dateTime(submission.submitted_at, timezone)}</span><ExternalLinkIcon className="size-3 text-muted-foreground" /></div></button>)}</div> : null}
        {filteredSubmissions.length ? <div className="flex items-center justify-between text-sm"><span className="text-xs text-muted-foreground">{offset + 1}–{Math.min(offset + 20, filteredSubmissions.length)} of {filteredSubmissions.length}</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={offset === 0 || submissions.isFetching} onClick={() => setOffset(Math.max(0, offset - 20))}>Previous</Button><Button size="sm" variant="outline" disabled={offset + 20 >= filteredSubmissions.length || submissions.isFetching} onClick={() => setOffset(offset + 20)}>Next</Button></div></div> : null}
      </section>
      {transitionError ? <Alert variant="destructive"><AlertDescription>{getAssignmentErrorMessage(transitionError)}</AlertDescription></Alert> : null}
      {canManage || (canSendAssignmentReminder && (assignment.status === "published" || assignment.status === "closed")) ? <div className="flex flex-wrap gap-2 border-t pt-4">{canSendAssignmentReminder && (assignment.status === "published" || assignment.status === "closed") ? <Button size="sm" variant="outline" onClick={() => setCommContext({ sourceReference: { resource_type: "assignment", resource_id: assignment.id }, resourceTitle: assignment.title, resourceSubtitle: `${readable(assignment.status)} assignment`, details: [{ label: "Deadline", value: dateTime(assignment.due_at, timezone) }, { label: "Targets", value: targetNames || "Configured audience" }] })}><MessageSquareTextIcon />Send reminder</Button> : null}{canManage ? <><Button size="sm" variant="outline" onClick={() => onManageTargets(assignment)} disabled={assignment.status === "archived"}>{assignment.status === "draft" ? "Manage audience" : "Add individual recipients"}</Button>{actions.map(({ action, label }) => <Button key={action} size="sm" variant={action === "cancel" || action === "archive" ? "destructive" : "default"} disabled={transitionPending || (action === "publish" && !(assignment.targets?.length))} onClick={() => onTransition(assignment, action)}>{action === "archive" ? <ArchiveIcon /> : null}{label}</Button>)}{assignment.status === "draft" && !assignment.targets?.length ? <p className="basis-full text-xs text-muted-foreground">Add at least one audience before publishing.</p> : null}</> : null}</div> : null}
    </div> : null}
  </SheetContent><ContextualCommunicationSheet open={Boolean(commContext)} onOpenChange={(next) => { if (!next) setCommContext(null) }} context={commContext} /></Sheet>
}

export function AssignmentManagementView() {
  const { activeInstitute, instituteId } = useInstitute()
  const { isReady, canAccess } = useAuthorization()
  const { businessOperationsEnabled, getEntitlement, isLoading: entitlementsLoading } = useInstituteEntitlements()
  const canRead = isReady && canAccess({ anyPermissions: ["academic.assignments.read", "academic.assignments.manage"] })
  const managePermission = isReady && canAccess({ anyPermissions: ["academic.assignments.manage"] })
  const canManage = managePermission && activeInstitute?.status === "active" && businessOperationsEnabled && !entitlementsLoading && getEntitlement("academic.enabled")?.is_enabled === true
  const canReadBatches = canAccess({ anyPermissions: ["academic.batches.read", "academic.batches.manage"] })
  const canReadEnrollments = canAccess({ anyPermissions: ["student.enrollments.read", "student.enrollments.manage"] })
  const canReadSubjects = canAccess({ anyPermissions: ["academic.subjects.read", "academic.subjects.manage"] })
  const canReadMembers = canAccess({ anyPermissions: ["members.read", "members.manage"] })
  const canReadBranches = canAccess({ anyPermissions: ["branches.read", "branches.manage"] })
  const canReadCourses = canAccess({ anyPermissions: ["academic.courses.read", "academic.courses.manage"] })
  const catalogQuery = useAudienceCatalog(canRead && (canReadBatches || canReadEnrollments), canReadBatches, canReadEnrollments)
  const subjectsQuery = useSubjectsList({ include_archived: true, limit: 100, offset: 0 }, { enabled: canRead && canReadSubjects })
  const membersQuery = useMembersList({ status: "active", limit: 100, offset: 0 }, { enabled: canRead && canReadMembers })
  const branchesQuery = useBranchesList({ status: "active", limit: 100, offset: 0 }, { enabled: canRead && canReadBranches })
  const coursesQuery = useCoursesList({ status: "active", limit: 100, offset: 0 }, { enabled: canRead && canReadCourses })
  const [search, setSearch] = useState("")
  const [appliedSearch, setAppliedSearch] = useState("")
  const [status, setStatus] = useState("all")
  const [subject, setSubject] = useState("all")
  const [branch, setBranch] = useState("all")
  const [course, setCourse] = useState("all")
  const [batch, setBatch] = useState("all")
  const [creator, setCreator] = useState("all")
  const [deadline, setDeadline] = useState("all")
  const [deadlineFrom, setDeadlineFrom] = useState("")
  const [deadlineTo, setDeadlineTo] = useState("")
  const [page, setPage] = useState(0)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Assignment | null>(null)
  const [detailsId, setDetailsId] = useState<string | null>(null)
  const [targetAssignment, setTargetAssignment] = useState<Assignment | null>(null)
  const [submissionId, setSubmissionId] = useState<string | null>(null)
  const [submissionQueue, setSubmissionQueue] = useState<AssignmentSubmission[]>([])
  const [pendingTransition, setPendingTransition] = useState<{ assignment: Assignment; action: "publish" | "close" | "cancel" | "archive" } | null>(null)
  const [transitionError, setTransitionError] = useState<unknown>(null)
  const mutations = useAssignmentMutations()
  const client = useQueryClient()
  const query = useAssignments({ search: appliedSearch || undefined, status: status === "all" ? undefined : status as typeof ASSIGNMENT_STATUSES[number] }, { enabled: canRead })
  const batches = catalogQuery.data?.batches ?? EMPTY_BATCHES
  const enrollments = catalogQuery.data?.enrollments ?? EMPTY_ENROLLMENTS
  const subjects = subjectsQuery.data?.data.subjects ?? []
  const members = membersQuery.data?.data.members ?? []
  const branches = branchesQuery.data?.data.branches ?? []
  const courses = coursesQuery.data?.data.courses ?? []
  const subjectName = (id: string | null) => subjects.find((item) => item.id === id)?.name ?? (id ? `Subject ${id.slice(0, 8)}` : "No subject")
  const batchForTarget = (assignment: Assignment) => batches.find((item) => assignment.targets?.some((target) => target.batch_id === item.id))
  const filtered = (query.data ?? []).filter((assignment) => {
    if (subject !== "all" && assignment.subject_id !== subject) return false
    const targetBatches = batches.filter((item) => assignment.targets?.some((target) => target.batch_id === item.id))
    const targetEnrollments = enrollments.filter((item) => assignment.targets?.some((target) => target.enrollment_id === item.id))
    if (branch !== "all" && !targetBatches.some((item) => item.branch_id === branch) && !targetEnrollments.some((item) => item.branch_id === branch)) return false
    if (course !== "all" && !targetBatches.some((item) => item.course_id === course) && !targetEnrollments.some((item) => item.course_id === course)) return false
    if (batch !== "all" && !targetBatches.some((item) => item.id === batch)) return false
    if (creator !== "all" && assignment.created_by !== creator) return false
    if (deadline === "none" && assignment.due_at) return false
    if (deadline === "dated" && !assignment.due_at) return false
    if (deadlineFrom || deadlineTo) {
      if (!assignment.due_at) return false
      const dueDate = new Intl.DateTimeFormat("en-CA", { timeZone: activeInstitute?.timezone ?? "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(assignment.due_at))
      if (deadlineFrom && dueDate < deadlineFrom) return false
      if (deadlineTo && dueDate > deadlineTo) return false
    }
    return true
  })
  const visible = filtered.slice(page * ASSIGNMENT_PAGE_SIZE, (page + 1) * ASSIGNMENT_PAGE_SIZE)
  const branchOptions = branches.length ? branches : [...new Map(batches.map((item) => [item.branch_id, item.branch])).values()]
  const courseOptions = courses.length ? courses : [...new Map(batches.map((item) => [item.course_id, item.course])).values()]
  const visibleCourses = courseOptions.filter((item) => branch === "all" || batches.some((b) => b.course_id === item.id && b.branch_id === branch) || enrollments.some((e) => e.course_id === item.id && e.branch_id === branch))
  const batchOptions = batches.filter((item) => branch === "all" || item.branch_id === branch).filter((item) => course === "all" || item.course_id === course)
  const creatorName = (id: string) => { const member = members.find((item) => item.id === id || item.auth_id === id); return member ? `${member.first_name} ${member.last_name ?? ""}`.trim() : id.slice(0, 8) }
  async function saveForm(input: AssignmentPayload, targets: AssignmentTargetInput[]) {
    try {
      if (editing) {
        await mutations.update.mutateAsync({ id: editing.id, input })
        toast.success("Draft updated")
        setFormOpen(false); setDetailsId(editing.id); setEditing(null)
      } else {
        const created = await mutations.create.mutateAsync(input)
        if (targets.length) {
          try { await mutations.targets.mutateAsync({ id: created.id, targets }) }
          catch (error) { toast.error(`Draft created, but audience setup failed: ${getAssignmentErrorMessage(error)}`); setFormOpen(false); setDetailsId(created.id); return }
        }
        toast.success(targets.length ? "Assignment draft created" : "Draft created. Add an audience before publishing.")
        setFormOpen(false); setDetailsId(created.id)
      }
    } catch (error) { toast.error(getAssignmentErrorMessage(error)) }
  }
  async function saveTargets(targets: AssignmentTargetInput[]) {
    if (!targetAssignment) return
    try { await mutations.targets.mutateAsync({ id: targetAssignment.id, targets }); toast.success("Assignment audience updated"); setTargetAssignment(null); await client.invalidateQueries({ queryKey: academicAssignmentKeys.root(instituteId) }) }
    catch (error) { toast.error(getAssignmentErrorMessage(error)) }
  }
  async function performTransition() {
    if (!pendingTransition) return
    try { await mutations.lifecycle.mutateAsync({ id: pendingTransition.assignment.id, action: pendingTransition.action }); toast.success(`${readable(pendingTransition.action)} complete`); setDetailsId(pendingTransition.action === "archive" ? null : pendingTransition.assignment.id); setPendingTransition(null); setTransitionError(null) }
    catch (error) { setTransitionError(error); setPendingTransition(null) }
  }
  const resetFilters = () => { setSearch(""); setAppliedSearch(""); setStatus("all"); setSubject("all"); setBranch("all"); setCourse("all"); setBatch("all"); setCreator("all"); setDeadline("all"); setDeadlineFrom(""); setDeadlineTo(""); setPage(0) }
  const timezone = activeInstitute?.timezone ?? "UTC"
  const anyDerivedFilter = [subject, branch, course, batch, creator, deadline].some((value) => value !== "all") || Boolean(deadlineFrom || deadlineTo)
  return <div className="space-y-5 p-4 sm:p-6">
    <PageHeader title="Assignments" description="Create assignments and review the student work recorded for them." actions={<div className="flex flex-wrap items-center gap-2"><ResourceQuotaBadge featureKey="assignments.limit" label="Assignments" />{canManage ? <Button onClick={() => { setEditing(null); mutations.create.reset(); setFormOpen(true) }}><PlusIcon />New assignment</Button> : null}</div>} />
    {!canRead ? <Alert variant="destructive"><CircleAlertIcon /><AlertTitle>Access denied</AlertTitle><AlertDescription>You do not have permission to view academic assignments.</AlertDescription></Alert> : <>
      {!canManage && managePermission && !entitlementsLoading ? <Alert><CircleAlertIcon /><AlertTitle>Changes unavailable</AlertTitle><AlertDescription>Assignment changes require an active institute, subscription, and academic entitlement.</AlertDescription></Alert> : null}
      <Alert><BookOpenCheckIcon /><AlertTitle>Current API limits</AlertTitle><AlertDescription>BE-10 has no eligible-student roster or pending count, and no file upload, preview, or download. Counts below come only from real submission records.</AlertDescription></Alert>
      <section className="overflow-hidden rounded-xl border bg-card"><div className="grid gap-3 border-b p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex gap-2 sm:col-span-2"><div className="relative min-w-0 flex-1"><SearchIcon className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input aria-label="Search assignments" className="pl-8" placeholder="Search assignment titles" value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { setAppliedSearch(search.trim()); setPage(0) } }} /></div><Button variant="outline" onClick={() => { setAppliedSearch(search.trim()); setPage(0) }}>Search</Button></div>
        <Select value={status} onValueChange={(value) => { setStatus(value ?? "all"); setPage(0) }}><SelectTrigger aria-label="Status filter"><SelectValue placeholder="All statuses" /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem>{ASSIGNMENT_STATUSES.map((value) => <SelectItem key={value} value={value}>{readable(value)}</SelectItem>)}</SelectContent></Select>
        <Select value={branch} onValueChange={(value) => { setBranch(value ?? "all"); setCourse("all"); setBatch("all"); setPage(0) }}><SelectTrigger aria-label="Branch filter"><SelectValue placeholder="All branches" /></SelectTrigger><SelectContent><SelectItem value="all">All branches</SelectItem>{branchOptions.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select>
        <Select value={course} onValueChange={(value) => { setCourse(value ?? "all"); setBatch("all"); setPage(0) }}><SelectTrigger aria-label="Course filter"><SelectValue placeholder="All courses" /></SelectTrigger><SelectContent><SelectItem value="all">All courses</SelectItem>{visibleCourses.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select>
        <Select value={batch} onValueChange={(value) => { setBatch(value ?? "all"); setPage(0) }}><SelectTrigger aria-label="Batch filter"><SelectValue placeholder="All batches" /></SelectTrigger><SelectContent><SelectItem value="all">All batches</SelectItem>{batchOptions.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select>
        <Select value={subject} onValueChange={(value) => { setSubject(value ?? "all"); setPage(0) }}><SelectTrigger aria-label="Subject filter"><SelectValue placeholder="All subjects" /></SelectTrigger><SelectContent><SelectItem value="all">All subjects</SelectItem>{subjects.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select>
        <Select value={creator} onValueChange={(value) => { setCreator(value ?? "all"); setPage(0) }}><SelectTrigger aria-label="Creator filter"><SelectValue placeholder="All creators" /></SelectTrigger><SelectContent><SelectItem value="all">All creators</SelectItem>{members.map((item) => <SelectItem key={item.id} value={item.auth_id ?? item.id}>{`${item.first_name} ${item.last_name ?? ""}`.trim()}</SelectItem>)}</SelectContent></Select>
        <Select value={deadline} onValueChange={(value) => { setDeadline(value ?? "all"); setPage(0) }}><SelectTrigger aria-label="Deadline filter"><SelectValue placeholder="All deadlines" /></SelectTrigger><SelectContent><SelectItem value="all">All deadlines</SelectItem><SelectItem value="dated">Has deadline</SelectItem><SelectItem value="none">No deadline</SelectItem></SelectContent></Select>
        <Input aria-label="Deadline from" type="date" value={deadlineFrom} onChange={(event) => { setDeadlineFrom(event.target.value); setPage(0) }} />
        <Input aria-label="Deadline through" type="date" value={deadlineTo} onChange={(event) => { setDeadlineTo(event.target.value); setPage(0) }} />
      </div>
      <div className="flex items-center justify-between gap-2 px-4 py-3"><p className="text-sm text-muted-foreground"><span className="font-medium text-foreground">{filtered.length}</span> assignments</p><div className="flex gap-1"><Button variant="ghost" size="sm" onClick={resetFilters}>Reset</Button><Button variant="ghost" size="sm" onClick={() => void query.refetch()} disabled={query.isFetching}><RefreshCwIcon className={query.isFetching ? "animate-spin" : ""} />Refresh</Button></div></div>
      {query.isError ? <Alert variant="destructive" className="m-4"><CircleAlertIcon /><AlertTitle>Assignments could not be loaded</AlertTitle><AlertDescription>{getAssignmentErrorMessage(query.error)}</AlertDescription><Button size="sm" variant="outline" onClick={() => void query.refetch()}>Retry</Button></Alert> : query.isPending || ((canReadBatches || canReadEnrollments) && catalogQuery.isPending) ? <div className="space-y-2 p-4">{Array.from({ length: 5 }, (_, index) => <div key={index} className="flex items-center gap-3 rounded-lg border p-4"><Skeleton className="size-9" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-1/3" /><Skeleton className="h-3 w-2/3" /></div><Skeleton className="h-6 w-20" /></div>)}</div> : visible.length ? <div className="divide-y">
        {visible.map((assignment) => { const targetBatch = batchForTarget(assignment); return <button key={assignment.id} type="button" onClick={() => { setDetailsId(assignment.id); setTransitionError(null) }} className="flex w-full flex-wrap items-center justify-between gap-4 px-4 py-4 text-left hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="flex min-w-0 flex-1 items-start gap-3"><span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted"><FileTextIcon className="size-4 text-muted-foreground" /></span><span className="min-w-0"><span className="block truncate font-medium">{assignment.title}</span><span className="mt-1 block truncate text-xs text-muted-foreground">{subjectName(assignment.subject_id)}{targetBatch ? ` · ${targetBatch.course.name} · ${targetBatch.name}` : assignment.targets?.length ? ` · ${assignment.targets.length} target${assignment.targets.length === 1 ? "" : "s"}` : " · No audience"}</span><span className="mt-1 block text-xs text-muted-foreground">By {creatorName(assignment.created_by)} · {assignment.published_at ? `Published ${dateTime(assignment.published_at, timezone)}` : "Not published"}</span></span></span><span className="flex items-center gap-3"><span className="hidden text-right sm:block"><span className="block text-sm">{assignment.due_at ? dateTime(assignment.due_at, timezone) : "No deadline"}</span><span className="text-xs text-muted-foreground">{assignment.max_marks !== null ? `${assignment.max_marks} marks` : "Ungraded"}</span></span><Badge variant={assignment.status === "published" ? "default" : "outline"}>{readable(assignment.status)}</Badge></span></button> })}
      </div> : <div className="p-12 text-center"><BookOpenCheckIcon className="mx-auto size-8 text-muted-foreground" /><p className="mt-3 font-medium">No assignments found</p><p className="mt-1 text-sm text-muted-foreground">{anyDerivedFilter || appliedSearch ? "Adjust the filters or search again." : "Create a draft assignment to get started."}</p>{canManage && !anyDerivedFilter && !appliedSearch ? <Button variant="outline" className="mt-4" onClick={() => { setEditing(null); setFormOpen(true) }}><PlusIcon />New assignment</Button> : null}</div>}
      <div className="flex items-center justify-between border-t px-4 py-3 text-sm"><span className="text-xs text-muted-foreground">{filtered.length ? `${page * ASSIGNMENT_PAGE_SIZE + 1}–${Math.min((page + 1) * ASSIGNMENT_PAGE_SIZE, filtered.length)} of ${filtered.length}` : "0 assignments"}</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((current) => current - 1)}>Previous</Button><Button variant="outline" size="sm" disabled={(page + 1) * ASSIGNMENT_PAGE_SIZE >= filtered.length} onClick={() => setPage((current) => current + 1)}>Next</Button></div></div>
      </section>
      {catalogQuery.isError ? <p className="text-xs text-muted-foreground">Some target names or picker options could not be loaded with your current permissions. Assignment records remain available.</p> : null}
    </>}
    <AssignmentFormDialog key={`${editing?.id ?? "new"}-${formOpen ? "open" : "closed"}`} open={formOpen} onOpenChange={setFormOpen} assignment={editing} subjects={subjects} batches={batches} enrollments={enrollments} courses={courses} branches={branches} timezone={timezone} onSave={saveForm} pending={mutations.create.isPending || mutations.update.isPending || mutations.targets.isPending} error={mutations.create.error ?? mutations.update.error} />
    {targetAssignment ? <TargetDialog key={targetAssignment.id} assignment={targetAssignment} batches={batches} enrollments={enrollments} open onOpenChange={(open) => { if (!open) setTargetAssignment(null) }} pending={mutations.targets.isPending} error={mutations.targets.error} onSave={saveTargets} /> : null}
    <AssignmentDetails key={detailsId ?? "closed"} assignmentId={detailsId} open={Boolean(detailsId)} onOpenChange={(open) => { if (!open) setDetailsId(null) }} batches={batches} enrollments={enrollments} subjects={subjects} creatorName={creatorName} canManage={canManage} canReadEnrollments={canReadEnrollments} onTransition={(assignment, action) => setPendingTransition({ assignment, action })} transitionPending={mutations.lifecycle.isPending} transitionError={transitionError} onManageTargets={(assignment) => setTargetAssignment(assignment)} onSelectSubmission={(id, queue) => { setSubmissionId(id); if (queue) setSubmissionQueue(queue) }} />
    {detailsId && submissionId ? <SubmissionDetail key={`${detailsId}-${submissionId}`} assignmentId={detailsId} submissionId={submissionId} open batches={batches} canManage={canManage} submissions={submissionQueue} creatorName={creatorName} onSelectSubmission={(id) => setSubmissionId(id)} onOpenChange={(open) => { if (!open) { setSubmissionId(null); setSubmissionQueue([]) } }} /> : null}
    <Dialog open={Boolean(pendingTransition)} onOpenChange={(open) => { if (!open) setPendingTransition(null) }}><DialogContent><DialogHeader><DialogTitle>Confirm {pendingTransition ? readable(pendingTransition.action) : "assignment"}</DialogTitle><DialogDescription>{pendingTransition?.action === "publish" ? "Publishing records the current date and locks the assignment instructions and batch audience." : pendingTransition?.action === "close" ? "Closing stops further submissions. This cannot be reopened." : pendingTransition?.action === "cancel" ? "Cancelling stops assignment work for the selected audience." : "Archiving is terminal. The assignment will remain in history."}</DialogDescription></DialogHeader><DialogFooter><Button variant="outline" onClick={() => setPendingTransition(null)}>Keep assignment</Button><Button variant={pendingTransition?.action === "cancel" || pendingTransition?.action === "archive" ? "destructive" : "default"} disabled={mutations.lifecycle.isPending} onClick={() => void performTransition()}>{mutations.lifecycle.isPending ? "Updating…" : readable(pendingTransition?.action ?? "Confirm")}</Button></DialogFooter></DialogContent></Dialog>
  </div>
}
