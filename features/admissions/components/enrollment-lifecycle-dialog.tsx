"use client"

import { useState } from "react"
import { Loader2Icon } from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useUpdateEnrollmentStatus } from "../hooks/use-admission-mutations"
import type { EnrollmentDetail, EnrollmentStatus } from "../types"

const statuses: EnrollmentStatus[] = ["active", "on_hold", "completed", "cancelled"]
const label = (value: string) => value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())

export function EnrollmentLifecycleDialog({ enrollment, open, onOpenChange }: { enrollment: EnrollmentDetail | null; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [status, setStatus] = useState<EnrollmentStatus>(() => enrollment?.status ?? "active")
  const [effectiveDate, setEffectiveDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [reason, setReason] = useState("")
  const mutation = useUpdateEnrollmentStatus()

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!enrollment || (status === "cancelled" && !reason.trim())) return
    try {
      await mutation.mutateAsync({ enrollmentId: enrollment.id, input: { status, effective_date: effectiveDate, cancellation_reason: status === "cancelled" ? reason.trim() : null } })
      toast.success(`Enrollment marked ${label(status).toLowerCase()}`)
      onOpenChange(false)
    } catch {
      // Keep the backend error rendered in the dialog.
    }
  }

  const terminal = enrollment?.status === "completed" || enrollment?.status === "cancelled"
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent><DialogHeader><DialogTitle>Update enrollment status</DialogTitle><DialogDescription>Lifecycle changes are authoritative. On hold, completed, and cancelled enrollments stop effective batch participation.</DialogDescription></DialogHeader><form onSubmit={submit} className="space-y-4">{mutation.error ? <Alert variant="destructive"><AlertDescription>{mutation.error instanceof Error ? mutation.error.message : "Unable to update enrollment status."}</AlertDescription></Alert> : null}<div className="space-y-2"><Label htmlFor="lifecycle-status">Status</Label><Select value={status} onValueChange={(value) => value && setStatus(value as EnrollmentStatus)} disabled={terminal}><SelectTrigger id="lifecycle-status"><SelectValue /></SelectTrigger><SelectContent>{statuses.map((value) => <SelectItem key={value} value={value} disabled={terminal && value !== enrollment?.status}>{label(value)}</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label htmlFor="lifecycle-date">Effective date</Label><Input id="lifecycle-date" type="date" value={effectiveDate} onChange={(event) => setEffectiveDate(event.target.value)} required /></div>{status === "cancelled" ? <div className="space-y-2"><Label htmlFor="cancellation-reason">Cancellation reason</Label><Input id="cancellation-reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} required placeholder="Why is this enrollment being cancelled?" /><p className="text-xs text-muted-foreground">Required by the backend and preserved with the enrollment history.</p></div> : null}<DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" disabled={mutation.isPending || terminal || (status === "cancelled" && !reason.trim())}>{mutation.isPending ? <Loader2Icon className="animate-spin" /> : null}Save status</Button></DialogFooter></form></DialogContent></Dialog>
}
