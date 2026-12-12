"use client"

import { useEffect, useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlertIcon, Loader2Icon } from "lucide-react"
import { useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import { useCoursesList } from "@/features/courses"
import { useAuthorization, useInstitute, type BranchSummary } from "@/features/institutes"
import { MemberSelector } from "@/features/members"
import { getEnquiryErrorMessage } from "../errors"
import { useCreateEnquiry, useUpdateEnquiry } from "../hooks/use-enquiry-mutations"
import { createEnquiryPayloadSchema, ENQUIRY_SOURCES, ENQUIRY_STATUSES, updateEnquiryPayloadSchema } from "../schema"
import type { Enquiry, EnquiryFormValues } from "../types"

type Props = { open: boolean; onOpenChange: (open: boolean) => void; mode: "create" | "edit"; enquiry?: Enquiry | null; branches: readonly BranchSummary[] }
const labels = (value: string) => value.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())
function defaults(enquiry?: Enquiry | null): EnquiryFormValues { return { student_name: enquiry?.student_name ?? "", email: enquiry?.email ?? "", phone: enquiry?.phone ?? "", guardian_name: enquiry?.guardian_name ?? "", guardian_phone: enquiry?.guardian_phone ?? "", source: enquiry?.source ?? "other", branch_id: enquiry?.branch_id ?? "", assigned_member_id: enquiry?.assigned_member_id ?? "", message: enquiry?.message ?? "", status: enquiry?.status ?? "new", lost_reason: enquiry?.lost_reason ?? "", course_ids: enquiry?.course_ids ?? [] } }

export function EnquiryFormSheet({ open, onOpenChange, mode, enquiry, branches }: Props) {
  const { selectedBranchId } = useInstitute(); const { canAccess } = useAuthorization(); const canManage = canAccess({ anyPermissions: ["student.enquiries.manage"] }); const create = useCreateEnquiry(); const update = useUpdateEnquiry(); const [submitError, setSubmitError] = useState<string | null>(null)
  const form = useForm<EnquiryFormValues>({ resolver: zodResolver(mode === "create" ? createEnquiryPayloadSchema : updateEnquiryPayloadSchema) as never, defaultValues: defaults(enquiry) })
  const branchId = useWatch({ control: form.control, name: "branch_id" })
  const source = useWatch({ control: form.control, name: "source" })
  const status = useWatch({ control: form.control, name: "status" })
  const assignedMemberId = useWatch({ control: form.control, name: "assigned_member_id" })
  const courseIdsValue = useWatch({ control: form.control, name: "course_ids" })
  const coursesQuery = useCoursesList({ status: "active", branch_id: branchId || undefined, limit: 100, offset: 0 }, { enabled: open })
  const courses = coursesQuery.data?.data.courses ?? []
  const activeBranches = useMemo(() => branches.filter((b) => b.status === "active"), [branches])
  // The sheet can stay mounted while switching between create and edit targets.
  // Resetting the uncontrolled form is required when that target changes.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (open) { form.reset(defaults(enquiry)); setSubmitError(null) } }, [open, enquiry, form])
  useEffect(() => { if (mode === "create" && !form.getValues("branch_id") && selectedBranchId && activeBranches.some((b) => b.id === selectedBranchId)) form.setValue("branch_id", selectedBranchId) }, [activeBranches, form, mode, selectedBranchId])
  const pending = create.isPending || update.isPending
  async function submit(values: EnquiryFormValues) {
    setSubmitError(null)
    try {
      if (!values.email.trim() && !values.phone.trim() && !values.guardian_phone.trim()) { form.setError("phone", { message: "At least one contact method is required" }); return }
      if (mode === "edit" && values.status === "lost" && !values.lost_reason.trim()) { form.setError("lost_reason", { message: "A loss reason is required." }); return }
      const base = { student_name: values.student_name, email: values.email || null, phone: values.phone || null, guardian_name: values.guardian_name || null, guardian_phone: values.guardian_phone || null, source: values.source, source_details: {}, message: values.message || null, course_ids: values.course_ids, ...(values.branch_id ? { branch_id: values.branch_id } : {}), ...(values.assigned_member_id ? { assigned_member_id: values.assigned_member_id } : {}) }
      if (mode === "create") { const result = await create.mutateAsync(base); toast.success(`Created enquiry ${result.enquiry_code}`) }
      else if (enquiry) { const statusPatch = values.status !== enquiry.status && values.status !== "converted" ? { status: values.status } : {}; const result = await update.mutateAsync({ enquiryId: enquiry.id, input: updateEnquiryPayloadSchema.parse({ ...base, ...statusPatch, lost_reason: values.lost_reason || null }) }); toast.success(`Updated ${result.enquiry_code}`) }
      onOpenChange(false)
    } catch (error) { const message = getEnquiryErrorMessage(error, mode === "create" ? "Couldn't create enquiry." : "Couldn't update enquiry."); setSubmitError(message); toast.error(message) }
  }
  return <Sheet open={open} onOpenChange={onOpenChange}><SheetContent className="w-full overflow-y-auto sm:max-w-2xl"><SheetHeader><SheetTitle>{mode === "create" ? "New enquiry" : "Edit enquiry"}</SheetTitle><SheetDescription>{mode === "create" ? "Capture a prospective student and their interests." : "Update contact, assignment, status, or course interests."}</SheetDescription></SheetHeader><form onSubmit={form.handleSubmit(submit)} className="space-y-5 px-4 pb-4">
    {submitError ? <Alert variant="destructive"><CircleAlertIcon /><AlertDescription>{submitError}</AlertDescription></Alert> : null}
    <div className="grid gap-4 sm:grid-cols-2"><Field><FieldLabel htmlFor="enquiry-student-name">Student name</FieldLabel><Input id="enquiry-student-name" {...form.register("student_name")} aria-invalid={Boolean(form.formState.errors.student_name)} />{form.formState.errors.student_name ? <FieldError>{form.formState.errors.student_name.message}</FieldError> : null}</Field><Field><FieldLabel htmlFor="enquiry-source">Source</FieldLabel><Select value={source} onValueChange={(v) => v && form.setValue("source", v as EnquiryFormValues["source"])}><SelectTrigger id="enquiry-source" className="w-full"><SelectValue>{labels(source)}</SelectValue></SelectTrigger><SelectContent>{ENQUIRY_SOURCES.map((sourceOption) => <SelectItem key={sourceOption} value={sourceOption}>{labels(sourceOption)}</SelectItem>)}</SelectContent></Select></Field></div>
    <div className="grid gap-4 sm:grid-cols-2"><Field><FieldLabel htmlFor="enquiry-email">Email</FieldLabel><Input id="enquiry-email" type="email" {...form.register("email")} /></Field><Field><FieldLabel htmlFor="enquiry-phone">Phone</FieldLabel><Input id="enquiry-phone" {...form.register("phone")} />{form.formState.errors.phone ? <FieldError>{form.formState.errors.phone.message}</FieldError> : null}</Field></div>
    <div className="grid gap-4 sm:grid-cols-2"><Field><FieldLabel htmlFor="enquiry-guardian-name">Guardian name</FieldLabel><Input id="enquiry-guardian-name" {...form.register("guardian_name")} /></Field><Field><FieldLabel htmlFor="enquiry-guardian-phone">Guardian phone</FieldLabel><Input id="enquiry-guardian-phone" {...form.register("guardian_phone")} /></Field></div>
    <div className="grid gap-4 sm:grid-cols-2"><Field><FieldLabel>Branch</FieldLabel><Select value={branchId || "none"} onValueChange={(v) => form.setValue("branch_id", !v || v === "none" ? "" : v)}><SelectTrigger className="w-full"><SelectValue>{activeBranches.find((b) => b.id === branchId)?.name ?? "Institute-wide"}</SelectValue></SelectTrigger><SelectContent><SelectItem value="none">Institute-wide</SelectItem>{activeBranches.map((branch) => <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>)}</SelectContent></Select></Field><Field><FieldLabel>Counselor / assignee</FieldLabel><MemberSelector value={assignedMemberId} branchId={branchId || null} onSelect={(member) => form.setValue("assigned_member_id", member.id)} disabled={!canManage || pending} emptyHint="No active members available." /></Field></div>
    <Field><FieldLabel>Course interests</FieldLabel><div className="grid gap-2 rounded-lg border p-3 sm:grid-cols-2">{coursesQuery.isPending ? <p className="text-sm text-muted-foreground">Loading active courses…</p> : courses.length === 0 ? <p className="text-sm text-muted-foreground">No active courses available for this branch.</p> : courses.map((course) => { const checked = courseIdsValue.includes(course.id); return <label key={course.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={checked} onChange={(event) => form.setValue("course_ids", event.target.checked ? [...courseIdsValue, course.id] : courseIdsValue.filter((courseId) => courseId !== course.id))} />{course.name}</label> })}</div></Field>
    <Field><FieldLabel htmlFor="enquiry-message">Message</FieldLabel><Textarea id="enquiry-message" {...form.register("message")} /></Field>
    {mode === "edit" ? <div className="grid gap-4 sm:grid-cols-2"><Field><FieldLabel>Status</FieldLabel><Select value={status} onValueChange={(v) => v && v !== "converted" && form.setValue("status", v as EnquiryFormValues["status"])}><SelectTrigger className="w-full"><SelectValue>{labels(status)}</SelectValue></SelectTrigger><SelectContent>{ENQUIRY_STATUSES.map((statusOption) => <SelectItem key={statusOption} value={statusOption} disabled={statusOption === "converted" && status !== "converted"}>{labels(statusOption)}{statusOption === "converted" ? " (admissions)" : ""}</SelectItem>)}</SelectContent></Select></Field><Field><FieldLabel htmlFor="enquiry-lost-reason">Loss reason</FieldLabel><Input id="enquiry-lost-reason" {...form.register("lost_reason")} disabled={status !== "lost"} />{status === "lost" ? <p className="text-xs text-muted-foreground">Required when marking an enquiry lost.</p> : null}</Field></div> : null}
    <SheetFooter className="px-0"><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" disabled={pending || !canManage}>{pending ? <Loader2Icon className="animate-spin" /> : null}{mode === "create" ? "Create enquiry" : "Save changes"}</Button></SheetFooter>
  </form></SheetContent></Sheet>
}
