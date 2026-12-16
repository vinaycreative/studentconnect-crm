"use client"

import { useState } from "react"
import { Loader2Icon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ENQUIRY_STATUSES } from "../schema"
import { useUpdateEnquiry } from "../hooks/use-enquiry-mutations"
import type { Enquiry } from "../types"

const label = (value: string) => value.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())

export function EnquiryStatusControl({ enquiry, disabled }: { enquiry: Enquiry; disabled?: boolean }) {
  const update = useUpdateEnquiry()
  const [status, setStatus] = useState(enquiry.status)
  const [lostReason, setLostReason] = useState(enquiry.lost_reason ?? "")
  const [error, setError] = useState<string | null>(null)
  const changed = status !== enquiry.status || (status === "lost" && lostReason.trim() !== (enquiry.lost_reason ?? ""))
  const save = async () => {
    if (!changed) return
    if (status === "lost" && !lostReason.trim()) return
    try { setError(null); await update.mutateAsync({ enquiryId: enquiry.id, input: { status, ...(status === "lost" ? { lost_reason: lostReason.trim() } : {}) } }); toast.success("Enquiry status updated") } catch (failure) { setError(failure instanceof Error ? failure.message : "Unable to update enquiry status.") }
  }
  return <div className="space-y-2"><div className="flex flex-wrap items-center gap-2"><Select value={status} onValueChange={(value) => { if (value && value !== "converted") setStatus(value as typeof status) }} disabled={disabled || update.isPending}><SelectTrigger className="w-44"><SelectValue>{label(status)}</SelectValue></SelectTrigger><SelectContent>{ENQUIRY_STATUSES.map((value) => <SelectItem key={value} value={value} disabled={value === "converted"}>{label(value)}{value === "converted" ? " (admission)" : ""}</SelectItem>)}</SelectContent></Select>{changed ? <Button size="sm" onClick={() => void save()} disabled={update.isPending || (status === "lost" && !lostReason.trim())}>{update.isPending ? <Loader2Icon className="animate-spin" /> : null}Save status</Button> : null}</div>{status === "lost" ? <Input value={lostReason} onChange={(event) => setLostReason(event.target.value)} placeholder="Required loss reason" maxLength={2000} disabled={disabled || update.isPending} /> : null}{error ? <p className="text-xs text-destructive">{error}</p> : null}</div>
}
