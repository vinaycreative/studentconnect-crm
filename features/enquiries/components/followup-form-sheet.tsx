"use client"

import { useState } from "react"
import { Loader2Icon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import { MemberSelector } from "@/features/members"

import { getEnquiryErrorMessage } from "../errors"
import { useCreateFollowup, useUpdateFollowup } from "../hooks/use-enquiry-mutations"
import { FOLLOWUP_STATUSES, INTERACTION_TYPES } from "../schema"
import type { EnquiryFollowup } from "../types"

type Props = { open: boolean; onOpenChange: (open: boolean) => void; enquiryId: string; followup?: EnquiryFollowup | null }
const label = (value: string) => value.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())
const localToIso = (value: string) => value ? new Date(value).toISOString() : null
const isoToLocal = (value: string | null) => value ? value.slice(0, 16) : ""

export function FollowupFormSheet({ open, onOpenChange, enquiryId, followup }: Props) {
  return <Sheet open={open} onOpenChange={onOpenChange}><SheetContent className="w-full overflow-y-auto sm:max-w-xl">{open ? <FollowupFormContent key={followup?.id ?? "new"} onOpenChange={onOpenChange} enquiryId={enquiryId} followup={followup} /> : null}</SheetContent></Sheet>
}

function FollowupFormContent({ onOpenChange, enquiryId, followup }: Omit<Props, "open">) {
  const create = useCreateFollowup()
  const update = useUpdateFollowup()
  const [memberId, setMemberId] = useState(followup?.member_id ?? "")
  const [interactionType, setInteractionType] = useState<(typeof INTERACTION_TYPES)[number]>(followup?.interaction_type ?? "call")
  const [notes, setNotes] = useState(followup?.notes ?? "")
  const [outcome, setOutcome] = useState(followup?.outcome ?? "")
  const [followupAt, setFollowupAt] = useState(isoToLocal(followup?.followup_at ?? null))
  const [completedAt, setCompletedAt] = useState(isoToLocal(followup?.completed_at ?? null))
  const [status, setStatus] = useState<(typeof FOLLOWUP_STATUSES)[number]>(followup?.status ?? "pending")
  const [error, setError] = useState<string | null>(null)
  const pending = create.isPending || update.isPending

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setError(null)
    try {
      if (!followup && !memberId) return setError("Select an active member.")
      if (status === "pending" && !followupAt) return setError("Pending follow-ups require a scheduled time.")
      if (status === "completed" && !completedAt) return setError("Completed follow-ups require a completion time.")
      const common = { interaction_type: interactionType, notes: notes || null, outcome: outcome || null, followup_at: localToIso(followupAt), completed_at: localToIso(completedAt), status }
      if (followup) await update.mutateAsync({ enquiryId, followupId: followup.id, input: common })
      else await create.mutateAsync({ enquiryId, input: { ...common, member_id: memberId } })
      toast.success(followup ? "Follow-up updated" : "Interaction recorded")
      onOpenChange(false)
    } catch (submissionError) { setError(getEnquiryErrorMessage(submissionError, "Couldn't save follow-up.")) }
  }

  return <><SheetHeader><SheetTitle>{followup ? "Update follow-up" : "Record interaction"}</SheetTitle><SheetDescription>Keep the enquiry history accurate and preserve past interactions.</SheetDescription></SheetHeader><form onSubmit={submit} className="space-y-4 px-4 pb-4">{error ? <p className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p> : null}{!followup ? <Field><FieldLabel>Responsible member</FieldLabel><MemberSelector value={memberId} onSelect={(member) => setMemberId(member.id)} disabled={pending} /></Field> : null}<div className="grid gap-4 sm:grid-cols-2"><Field><FieldLabel>Interaction type</FieldLabel><Select value={interactionType} onValueChange={(v) => v && setInteractionType(v as typeof interactionType)}><SelectTrigger className="w-full"><SelectValue>{label(interactionType)}</SelectValue></SelectTrigger><SelectContent>{INTERACTION_TYPES.map((value) => <SelectItem key={value} value={value}>{label(value)}</SelectItem>)}</SelectContent></Select></Field><Field><FieldLabel>Status</FieldLabel><Select value={status} onValueChange={(v) => v && setStatus(v as typeof status)}><SelectTrigger className="w-full"><SelectValue>{label(status)}</SelectValue></SelectTrigger><SelectContent>{FOLLOWUP_STATUSES.map((value) => <SelectItem key={value} value={value}>{label(value)}</SelectItem>)}</SelectContent></Select></Field></div><Field><FieldLabel htmlFor="followup-notes">Notes</FieldLabel><Textarea id="followup-notes" value={notes} onChange={(event) => setNotes(event.target.value)} /></Field><Field><FieldLabel htmlFor="followup-outcome">Outcome</FieldLabel><Textarea id="followup-outcome" value={outcome} onChange={(event) => setOutcome(event.target.value)} /></Field><div className="grid gap-4 sm:grid-cols-2"><Field><FieldLabel htmlFor="followup-at">Scheduled time</FieldLabel><Input id="followup-at" type="datetime-local" value={followupAt} onChange={(event) => setFollowupAt(event.target.value)} /></Field><Field><FieldLabel htmlFor="completed-at">Completed time</FieldLabel><Input id="completed-at" type="datetime-local" value={completedAt} onChange={(event) => setCompletedAt(event.target.value)} /></Field></div><SheetFooter className="px-0"><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" disabled={pending}>{pending ? <Loader2Icon className="animate-spin" /> : null}Save</Button></SheetFooter></form></>
}
