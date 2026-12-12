"use client"

import { useMemo, useState } from "react"
import { Loader2Icon } from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useBranchesList } from "@/features/branches"
import { useBatchesList } from "@/features/batches"
import { useAssignEnrollmentToBatch, useTransferEnrollmentToBatch } from "../hooks/use-admission-mutations"
import type { EnrollmentDetail } from "../types"

const today = () => new Date().toISOString().slice(0, 10)

export function BatchAssignmentSheet({ enrollment, open, onOpenChange }: { enrollment: EnrollmentDetail | null; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [branchId, setBranchId] = useState(() => enrollment?.branch_id ?? "")
  const [batchId, setBatchId] = useState("")
  const [startDate, setStartDate] = useState(today)
  const [rollNumber, setRollNumber] = useState("")
  const [reason, setReason] = useState("")
  const assign = useAssignEnrollmentToBatch()
  const transfer = useTransferEnrollmentToBatch()
  const pending = assign.isPending || transfer.isPending
  const isTransfer = Boolean(enrollment?.batch_assignments.some((item) => !item.end_date || item.end_date >= today()))
  const selectedBranchId = branchId || enrollment?.branch_id || ""

  const branches = useBranchesList({ status: "active", limit: 100, offset: 0 }, { enabled: open })
  const batches = useBatchesList({ course_id: enrollment?.course_id, branch_id: selectedBranchId || undefined, session_id: enrollment?.session_id ?? undefined, include_archived: false, limit: 100, offset: 0 }, { enabled: open && Boolean(enrollment?.course_id && selectedBranchId) })
  const options = useMemo(() => (batches.data?.data.batches ?? []).filter((item) => item.status === "active" || item.status === "upcoming"), [batches.data?.data.batches])
  const error = assign.error ?? transfer.error ?? batches.error ?? branches.error

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!enrollment || !batchId || !startDate) return
    try {
      const input = { batch_id: batchId, start_date: startDate, roll_number: rollNumber.trim() || null, change_reason: reason.trim() || null, branch_id: selectedBranchId }
      if (isTransfer) await transfer.mutateAsync({ enrollmentId: enrollment.id, input })
      else await assign.mutateAsync({ enrollmentId: enrollment.id, input })
      toast.success(isTransfer ? "Batch transfer completed" : "Student assigned to batch")
      onOpenChange(false)
    } catch {
      // The visible error below keeps the backend message in context.
    }
  }

  return <Sheet open={open} onOpenChange={onOpenChange}><SheetContent side="right" className="w-full sm:max-w-lg"><SheetHeader className="border-b pb-4"><SheetTitle>{isTransfer ? "Transfer enrollment" : "Assign to a batch"}</SheetTitle><SheetDescription>{isTransfer ? "Move this enrollment atomically. Its student identity and fee agreement stay unchanged." : "Choose a compatible batch. Leave roll number empty to let the backend allocate the next available number."}</SheetDescription></SheetHeader><form onSubmit={submit} className="flex min-h-0 flex-1 flex-col"><div className="flex-1 space-y-5 overflow-y-auto px-4 py-5">{error ? <Alert variant="destructive"><AlertDescription>{error instanceof Error ? error.message : "Unable to load compatible batches."}</AlertDescription></Alert> : null}<div className="rounded-lg border bg-muted/20 p-3 text-sm"><p className="font-medium">{enrollment ? enrollment.enrollment_code : "Enrollment"}</p><p className="mt-1 text-muted-foreground">Only active and upcoming batches for the same course and session are shown.</p></div><div className="space-y-2"><Label htmlFor="assignment-branch">Destination branch</Label><Select value={selectedBranchId} onValueChange={(value) => { setBranchId(value ?? ""); setBatchId("") }}><SelectTrigger id="assignment-branch"><SelectValue placeholder="Choose a branch" /></SelectTrigger><SelectContent>{(branches.data?.data.branches ?? []).filter((item) => item.status === "active").map((item) => <SelectItem key={item.id} value={item.id}>{item.name} ({item.code})</SelectItem>)}</SelectContent></Select>{branches.isPending ? <p className="text-xs text-muted-foreground">Loading accessible branches…</p> : null}</div><div className="space-y-2"><Label htmlFor="assignment-batch">Destination batch</Label><Select value={batchId} onValueChange={(value) => setBatchId(value ?? "")}><SelectTrigger id="assignment-batch"><SelectValue placeholder={batches.isPending ? "Loading batches…" : "Choose a compatible batch"} /></SelectTrigger><SelectContent>{options.map((item) => <SelectItem key={item.id} value={item.id}><span>{item.name} · {item.code}{item.capacity !== null ? ` · ${item.capacity} seats` : " · unlimited"}</span></SelectItem>)}</SelectContent></Select>{!batches.isPending && selectedBranchId && options.length === 0 ? <p className="text-xs text-muted-foreground">No active or upcoming compatible batches were found for this course, branch, and session.</p> : null}</div><div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="assignment-date">Effective date</Label><Input id="assignment-date" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} required /></div><div className="space-y-2"><Label htmlFor="assignment-roll">Roll number <span className="font-normal text-muted-foreground">(optional)</span></Label><Input id="assignment-roll" value={rollNumber} onChange={(event) => setRollNumber(event.target.value)} maxLength={80} placeholder="Auto-assign" /></div></div><div className="space-y-2"><Label htmlFor="assignment-reason">Reason <span className="font-normal text-muted-foreground">(optional)</span></Label><Input id="assignment-reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} placeholder={isTransfer ? "e.g. Moved to evening batch" : "Add context for the history"} /></div></div><SheetFooter className="border-t pt-4"><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" disabled={pending || !batchId || !startDate}>{pending ? <Loader2Icon className="animate-spin" /> : null}{isTransfer ? "Transfer enrollment" : "Assign batch"}</Button></SheetFooter></form></SheetContent></Sheet>
}
