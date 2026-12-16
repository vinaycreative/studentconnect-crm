"use client"

import { useEffect, useState } from "react"
import { CircleAlertIcon, Loader2Icon } from "lucide-react"
import { toast } from "sonner"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useBranchesList } from "@/features/branches"
import { useInstitute } from "@/features/institutes"
import { useRecordPayment } from "../hooks/use-collection-mutations"
import { createPaymentSchema, PAYMENT_METHODS } from "../collections-schema"
import type { FeeAgreement } from "../types"

const today = () => new Date().toISOString().slice(0, 10)
const methodLabel = (value: string) => value.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())
const statusOptions = [{ value: "recorded", title: "Collected now", note: "Confirm payment and issue receipt" }, { value: "pending", title: "Pending", note: "Save without issuing a receipt" }] as const

export function CollectPaymentDialog({ agreement, open, onOpenChange, canManage }: { agreement: FeeAgreement | null; open: boolean; onOpenChange: (open: boolean) => void; canManage: boolean }) {
  const { selectedBranchId } = useInstitute()
  const branches = useBranchesList({ status: "active", limit: 100, offset: 0 }, { enabled: open && canManage })
  const availableBranches = branches.data?.data.branches ?? []
  const [branchId, setBranchId] = useState("")
  const [amount, setAmount] = useState("")
  const [method, setMethod] = useState<(typeof PAYMENT_METHODS)[number]>("cash")
  const [status, setStatus] = useState<"recorded" | "pending">("recorded")
  const [paymentDate, setPaymentDate] = useState(today)
  const [reference, setReference] = useState("")
  const [notes, setNotes] = useState("")
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID())
  const [error, setError] = useState<string | null>(null)
  const mutation = useRecordPayment()

  useEffect(() => {
    if (!open || !availableBranches.length) return
    const initial = selectedBranchId && availableBranches.some((branch) => branch.id === selectedBranchId)
      ? selectedBranchId
      : availableBranches[0].id
    setBranchId(initial)
  }, [open, selectedBranchId, branches.data])

  const collectionBranch = availableBranches.find((branch) => branch.id === branchId)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    const result = createPaymentSchema.safeParse({ branch_id: branchId, amount: Number(amount), payment_method: method, payment_date: paymentDate, transaction_reference: reference || null, notes: notes || null, idempotency_key: idempotencyKey, status })
    if (!result.success) { setError(result.error.issues[0]?.message ?? "Check the payment details."); return }
    try {
      const response = await mutation.mutateAsync({ agreementId: agreement!.id, input: result.data })
      toast.success(response.replayed ? "Payment retry returned the existing payment." : status === "pending" ? "Pending payment recorded." : "Payment recorded and receipt issued.")
      onOpenChange(false)
      setAmount("")
      setIdempotencyKey(crypto.randomUUID())
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to record payment.") }
  }

  return <Sheet open={open} onOpenChange={onOpenChange}>
    <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
      <SheetHeader><SheetTitle>Collect payment</SheetTitle><SheetDescription>{agreement ? `Student balance for this course. The system applies confirmed payment to the oldest due installment.` : "Choose a fee agreement first."}</SheetDescription></SheetHeader>
      {agreement ? <form onSubmit={submit} className="space-y-5 px-6 pb-6">
        <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/20 p-3 text-sm"><div><p className="text-xs text-muted-foreground">Agreed fee</p><p className="font-semibold">{agreement.currency} {agreement.agreed_amount.toFixed(2)}</p></div><div><p className="text-xs text-muted-foreground">Outstanding</p><p className="font-semibold">{agreement.currency} {agreement.financial_summary.outstanding_balance.toFixed(2)}</p></div></div>
        <p className="rounded-md bg-muted/50 px-3 py-2 text-sm">Collecting at <span className="font-medium">{collectionBranch?.name ?? (branches.isPending ? "your active branch…" : "your active branch")}</span></p>
        <Field label="Amount" required><Input type="number" min="0.01" step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" autoFocus /></Field>
        <fieldset className="space-y-2"><legend className="text-sm font-medium">Payment method</legend><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{PAYMENT_METHODS.map((option) => <Choice key={option} selected={method === option} onClick={() => setMethod(option)}>{methodLabel(option)}</Choice>)}</div></fieldset>
        <fieldset className="space-y-2"><legend className="text-sm font-medium">Payment status</legend><div className="grid gap-2 sm:grid-cols-2">{statusOptions.map((option) => <Choice key={option.value} selected={status === option.value} onClick={() => setStatus(option.value)}><span className="block">{option.title}</span><span className="mt-1 block text-xs font-normal text-muted-foreground">{option.note}</span></Choice>)}</div></fieldset>
        <Field label="Payment date"><Input type="date" value={paymentDate} onChange={(event) => setPaymentDate(event.target.value)} /></Field>
        <Field label="Reference (optional)"><Input maxLength={200} value={reference} onChange={(event) => setReference(event.target.value)} placeholder="Transaction reference" /></Field>
        <Field label="Notes (optional)"><Input maxLength={2000} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Add a note" /></Field>
        {error ? <Alert variant="destructive"><CircleAlertIcon /><AlertTitle>Couldn&apos;t record payment</AlertTitle><AlertDescription>{error}</AlertDescription></Alert> : null}
        <SheetFooter className="sticky bottom-0 border-t bg-background py-3"><Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={mutation.isPending}>Cancel</Button><Button type="submit" disabled={mutation.isPending || !branchId || !amount}>{mutation.isPending ? <Loader2Icon className="animate-spin" /> : null}{status === "pending" ? "Save pending payment" : "Collect payment"}</Button></SheetFooter>
      </form> : null}
    </SheetContent>
  </Sheet>
}

function Choice({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" aria-pressed={selected} onClick={onClick} className={`min-h-11 rounded-lg border px-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${selected ? "border-primary bg-primary/10 font-medium" : "hover:bg-muted"}`}>{children}</button>
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) { return <label className="block space-y-1 text-sm"><span>{label}{required ? " *" : ""}</span>{children}</label> }
