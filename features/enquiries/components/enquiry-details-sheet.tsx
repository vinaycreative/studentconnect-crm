"use client"

import { useMemo, useState } from "react"
import { CalendarClockIcon, CircleAlertIcon, MessageSquareTextIcon, PencilIcon, PlusIcon, RefreshCwIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { COMMUNICATION_PERMISSIONS } from "@/features/communication/constants"
import { ContextualCommunicationSheet } from "@/features/communication/components/contextual-communication-sheet"
import type { ContextualComposerContext } from "@/features/communication/contextual.utils"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Field, FieldLabel } from "@/components/ui/field"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { useCoursesList } from "@/features/courses"
import { useMembersList } from "@/features/members"
import { useAuthorization, type BranchSummary } from "@/features/institutes"
import { AdmissionFormSheet } from "@/features/admissions"
import { useEnquiryDetails, useEnquiryFollowups } from "../hooks/use-enquiries"
import { getEnquiryErrorMessage } from "../errors"
import type { EnquiryFollowup } from "../types"
import { FollowupFormSheet } from "./followup-form-sheet"
import { EnquiryFormSheet } from "./enquiry-form-sheet"
import { EnquiryStatusControl } from "./enquiry-status-control"

type Props = { enquiryId: string | null; open: boolean; onOpenChange: (open: boolean) => void; branches: readonly BranchSummary[] }
const label = (value: string) => value.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())
const dateTime = (value: string | null) => value ? new Date(value).toLocaleString() : "—"

export function EnquiryDetailsSheet({ enquiryId, open, onOpenChange, branches }: Props) {
  const details = useEnquiryDetails(enquiryId, { enabled: open })
  const followups = useEnquiryFollowups(enquiryId, { enabled: open })
  const { canAccess } = useAuthorization()
  const canManage = canAccess({ anyPermissions: ["student.enquiries.manage"] })
  const canSendCommunication = canAccess({ anyPermissions: [COMMUNICATION_PERMISSIONS.requestsSend] })
  const courses = useCoursesList({ status: "active", limit: 100, offset: 0 }, { enabled: open })
  const members = useMembersList({ status: "active", limit: 100, offset: 0 }, { enabled: open })
  const [editOpen, setEditOpen] = useState(false)
  const [followupOpen, setFollowupOpen] = useState(false)
  const [admissionOpen, setAdmissionOpen] = useState(false)
  const [commContext, setCommContext] = useState<ContextualComposerContext | null>(null)
  const [editingFollowup, setEditingFollowup] = useState<EnquiryFollowup | null>(null)
  const enquiry = details.data
  const courseNames = useMemo(() => new Map((courses.data?.data.courses ?? []).map((course) => [course.id, course.name])), [courses.data])
  const memberNames = useMemo(() => new Map((members.data?.data.members ?? []).map((member) => [member.id, `${member.first_name} ${member.last_name ?? ""}`.trim()])), [members.data])
  const canSendFollowup = canSendCommunication && Boolean(enquiry) && enquiry?.status !== "converted" && enquiry?.status !== "lost"
  const openEnquiryComposer = () => {
    if (!enquiry) return
    setCommContext({
      sourceReference: { resource_type: "enquiry", resource_id: enquiry.id },
      resourceTitle: enquiry.student_name,
      resourceSubtitle: `${enquiry.enquiry_code} · ${label(enquiry.status)}`,
      details: [
        { label: "Source", value: label(enquiry.source) },
        { label: "Branch", value: branches.find((b) => b.id === enquiry.branch_id)?.name ?? "Institute-wide" },
        { label: "Contact", value: enquiry.email ?? enquiry.phone ?? "No contact recorded" },
        { label: "Counselor", value: enquiry.assigned_member_id ? memberNames.get(enquiry.assigned_member_id) ?? "Assigned member" : "Unassigned" },
      ],
      note: enquiry.source === "website"
        ? "Website enquiry submission does not grant blanket external consent. Sending does not mark follow-ups as completed."
        : "External delivery requires valid recipient consent. Sending does not mark follow-ups as completed.",
    })
  }

  return <>
    <Sheet open={open} onOpenChange={onOpenChange}><SheetContent className="w-full overflow-y-auto sm:max-w-2xl"><SheetHeader><SheetTitle>{enquiry ? enquiry.student_name : "Enquiry details"}</SheetTitle><SheetDescription>{enquiry ? `${enquiry.enquiry_code} · ${label(enquiry.status)}` : "Loading enquiry details…"}</SheetDescription></SheetHeader><div className="space-y-6 px-4 pb-6">
      {details.isPending ? <div className="space-y-3"><Skeleton className="h-20 w-full" /><Skeleton className="h-32 w-full" /><Skeleton className="h-40 w-full" /></div> : details.isError ? <Alert variant="destructive"><CircleAlertIcon /><AlertDescription className="flex items-center justify-between gap-3">{getEnquiryErrorMessage(details.error, "Couldn't load this enquiry.")}<Button size="xs" variant="outline" onClick={() => void details.refetch()}><RefreshCwIcon />Retry</Button></AlertDescription></Alert> : enquiry ? <>
        <div className="flex flex-wrap items-center justify-between gap-2"><Badge>{label(enquiry.status)}</Badge><div className="flex flex-wrap gap-2">{canSendFollowup ? <Button size="sm" variant="outline" onClick={openEnquiryComposer}><MessageSquareTextIcon />Send follow-up</Button> : null}{canManage ? <><Button size="sm" variant="outline" onClick={() => setEditOpen(true)}><PencilIcon />Edit</Button><Button size="sm" onClick={() => setAdmissionOpen(true)}><PlusIcon />Convert to admission</Button></> : null}</div></div>
        {canManage ? <div className="rounded-lg border bg-muted/20 p-3"><p className="mb-2 text-xs font-medium text-muted-foreground">Change status</p><EnquiryStatusControl key={`${enquiry.id}:${enquiry.status}:${enquiry.lost_reason ?? ""}`} enquiry={enquiry} /></div> : null}
        <div className="grid gap-4 rounded-lg border p-4 sm:grid-cols-2"><Detail label="Email" value={enquiry.email ?? "—"} /><Detail label="Phone" value={enquiry.phone ?? "—"} /><Detail label="Guardian" value={enquiry.guardian_name ?? "—"} /><Detail label="Guardian phone" value={enquiry.guardian_phone ?? "—"} /><Detail label="Source" value={label(enquiry.source)} /><Detail label="Branch" value={branches.find((b) => b.id === enquiry.branch_id)?.name ?? "Institute-wide"} /><Detail label="Assigned counselor" value={enquiry.assigned_member_id ? memberNames.get(enquiry.assigned_member_id) ?? "Assigned member" : "Unassigned"} /><Detail label="Loss reason" value={enquiry.lost_reason ?? "—"} /><Detail label="Created" value={dateTime(enquiry.created_at)} /></div>
        {enquiry.website_attribution && <section className="space-y-3 rounded-lg border p-4" aria-labelledby="website-enquiry-attribution"><div><h3 id="website-enquiry-attribution" className="text-sm font-semibold">Website attribution</h3><p className="mt-1 text-xs text-muted-foreground">Persisted source context; attribution does not verify visitor identity.</p></div><div className="grid gap-3 sm:grid-cols-2">{([ ["Website hostname", enquiry.website_attribution.hostname], ["Landing page", enquiry.website_attribution.landing_path], ["Referrer", enquiry.website_attribution.referrer], ["UTM source", enquiry.website_attribution.utm_source], ["UTM medium", enquiry.website_attribution.utm_medium], ["UTM campaign", enquiry.website_attribution.utm_campaign], ["UTM content", enquiry.website_attribution.utm_content], ["UTM term", enquiry.website_attribution.utm_term] ] as const).filter(([, value]) => Boolean(value)).map(([name, value]) => <Detail key={name} label={name} value={value!} />)}</div><p className="text-xs text-muted-foreground">Contact consent timestamps and the privacy-policy reference are not included in the current CRM enquiry response.</p></section>}
        <Field><FieldLabel>Course interests</FieldLabel><div className="flex flex-wrap gap-2">{enquiry.course_ids.length ? enquiry.course_ids.map((id) => <Badge key={id} variant="outline">{courseNames.get(id) ?? id}</Badge>) : <span className="text-sm text-muted-foreground">No course interests recorded.</span>}</div></Field>
        <Field><FieldLabel>Message</FieldLabel><p className="whitespace-pre-wrap rounded-lg border p-3 text-sm">{enquiry.message || "—"}</p></Field>
        <div className="space-y-3"><div className="flex items-center justify-between"><div><h3 className="text-sm font-semibold">Interactions & follow-ups</h3><p className="text-xs text-muted-foreground">Historical records are preserved.</p></div>{canManage ? <Button size="sm" onClick={() => { setEditingFollowup(null); setFollowupOpen(true) }}><PlusIcon />Record</Button> : null}</div>{followups.isPending ? <Skeleton className="h-28 w-full" /> : followups.isError ? <Alert variant="destructive"><CircleAlertIcon /><AlertDescription>{getEnquiryErrorMessage(followups.error, "Couldn't load follow-ups.")}</AlertDescription></Alert> : followups.data?.length ? <div className="space-y-2">{followups.data.map((item) => <button type="button" key={item.id} className="w-full rounded-lg border p-3 text-left hover:bg-muted/50" onClick={() => { if (canManage) { setEditingFollowup(item); setFollowupOpen(true) } }}><div className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium">{label(item.interaction_type)}</span><Badge variant="outline">{followupLabel(item)}</Badge></div><p className="mt-1 text-sm text-muted-foreground">{item.notes || item.outcome || "No notes"}</p><p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground"><CalendarClockIcon className="size-3" />{item.followup_at ? dateTime(item.followup_at) : `Recorded ${dateTime(item.created_at)}`}</p></button>)}</div> : <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">No interactions or follow-ups recorded.</div>}</div>
      </> : null}
    </div></SheetContent></Sheet>
    {enquiry ? <EnquiryFormSheet open={editOpen} onOpenChange={setEditOpen} mode="edit" enquiry={enquiry} branches={branches} /> : null}
    {enquiry ? <AdmissionFormSheet open={admissionOpen} onOpenChange={setAdmissionOpen} mode="enquiry" studentId={enquiry.student_id} enquiry={enquiry} /> : null}
    {enquiryId ? <FollowupFormSheet open={followupOpen} onOpenChange={setFollowupOpen} enquiryId={enquiryId} followup={editingFollowup} /> : null}
    <ContextualCommunicationSheet open={Boolean(commContext)} onOpenChange={(next) => { if (!next) setCommContext(null) }} context={commContext} />
  </>
}

function Detail({ label, value }: { label: string; value: string }) { return <div><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 text-sm font-medium">{value}</p></div> }
function followupLabel(item: EnquiryFollowup) { if (item.status === "completed") return "Completed"; if (item.status === "cancelled") return "Cancelled"; return item.followup_at && new Date(item.followup_at).getTime() < Date.now() ? "Overdue" : "Upcoming" }
