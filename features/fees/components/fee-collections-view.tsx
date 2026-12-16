"use client"

import { useState } from "react"
import Link from "next/link"
import { AlertTriangleIcon, CircleAlertIcon, FileTextIcon, RefreshCwIcon, SearchIcon, WalletCardsIcon } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { SectionCard } from "@/components/shared/section-card"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuthorization, useInstituteEntitlements } from "@/features/institutes"
import { useBranchesList } from "@/features/branches"
import { useEnrollmentsList } from "@/features/admissions"
import { useStudentsList } from "@/features/students/hooks/use-students"
import { useCollectionReport, usePaymentDetails, usePaymentsList } from "../hooks/use-collections"
import { useFeeAgreementsList } from "../hooks/use-fee-agreements"
import type { FeeAgreement } from "../types"
import { CollectPaymentDialog } from "./collect-payment-dialog"
import { FeeAgreementSheet, FeeManagementView } from "./fee-management-view"

const paymentStatuses = ["pending", "recorded", "failed", "voided"] as const
const label = (value: string) => value.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())
const money = (value: number, currency = "INR") => new Intl.NumberFormat(undefined, { style: "currency", currency, minimumFractionDigits: 2 }).format(value)
const today = () => new Date().toISOString().slice(0, 10)
const dateLabel = (value: string) => new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
const daysAgo = (days: number) => { const value = new Date(); value.setDate(value.getDate() - days); return value.toISOString().slice(0, 10) }

function Metric({ label: metricLabel, value, tone = "default" }: { label: string; value: string; tone?: "default" | "danger" | "success" }) {
  const toneClass = tone === "danger" ? "border-destructive/30 bg-destructive/5" : tone === "success" ? "border-emerald-500/30 bg-emerald-500/5" : "bg-muted/20"
  return <div className={`rounded-lg border p-3 ${toneClass}`}><p className="text-xs text-muted-foreground">{metricLabel}</p><p className="mt-1 text-lg font-semibold tabular-nums">{value}</p></div>
}

function paymentStatusVariant(status: string) {
  return status === "recorded" ? "default" : status === "pending" ? "outline" : "destructive"
}

function OverdueQueue({ enabled, canManage, branchId }: { enabled: boolean; canManage: boolean; branchId: string }) {
  const [agreementDetailId, setAgreementDetailId] = useState<string | null>(null)
  const [collectAgreement, setCollectAgreement] = useState<FeeAgreement | null>(null)
  const query = useFeeAgreementsList({ due_status: "overdue", branch_id: branchId === "all" ? undefined : branchId, limit: 8, offset: 0 }, { enabled })
  const enrollments = useEnrollmentsList({ limit: 100, offset: 0 }, { enabled })
  const students = useStudentsList({ limit: 100, offset: 0 }, { enabled })
  const enrollmentById = new Map((enrollments.data?.data.enrollments ?? []).map((item) => [item.id, item]))
  const studentById = new Map((students.data?.data.students ?? []).map((item) => [item.id, item]))
  const agreements = (query.data?.data.agreements ?? []).filter((agreement) => agreement.installments.some((item) => item.due_status === "overdue" && item.outstanding_amount > 0 && !item.superseded_at)).slice(0, 6)
  const overdueAmount = (agreement: FeeAgreement) => agreement.installments.filter((item) => item.due_status === "overdue" && !item.superseded_at).reduce((sum, item) => sum + item.outstanding_amount, 0)

  return <>
    <SectionCard title="Monthly follow-ups" description="A short call list. Start with the oldest unpaid installment." action={<Badge variant="destructive">{agreements.length} students</Badge>}>
      {query.isPending ? <div className="space-y-2"><Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-full" /></div> : query.isError ? <Alert variant="destructive"><CircleAlertIcon /><AlertTitle>Couldn&apos;t load follow-ups</AlertTitle><AlertDescription className="flex items-center justify-between gap-3"><span>{query.error instanceof Error ? query.error.message : "Request failed"}</span><Button size="xs" variant="outline" onClick={() => void query.refetch()}><RefreshCwIcon />Retry</Button></AlertDescription></Alert> : !agreements.length ? <div className="rounded-lg border border-dashed p-8 text-center"><AlertTriangleIcon className="mx-auto size-8 text-emerald-600" /><p className="mt-3 font-medium">You&apos;re all caught up</p><p className="mt-1 text-sm text-muted-foreground">No unpaid overdue installments need a follow-up.</p></div> : <div className="space-y-2">{agreements.map((agreement) => { const enrollment = enrollmentById.get(agreement.enrollment_id); const student = enrollment ? studentById.get(enrollment.student_id) : undefined; const studentName = student ? `${student.first_name} ${student.last_name ?? ""}`.trim() : "Student record"; const overdueItems = agreement.installments.filter((item) => item.due_status === "overdue" && item.outstanding_amount > 0 && !item.superseded_at); const overdue = overdueAmount(agreement); const oldestDue = overdueItems.map((item) => item.due_date).sort()[0]; return <div key={agreement.id} className="grid gap-3 rounded-lg border p-3 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center"><div className="min-w-0"><p className="truncate font-semibold">{studentName}</p><p className="text-sm text-muted-foreground">{student?.phone ?? "Phone number not added"}</p><p className="text-xs text-muted-foreground">{enrollment?.enrollment_code ?? "Enrollment"} · {overdueItems.length} unpaid installment{overdueItems.length === 1 ? "" : "s"}</p></div><div className="flex items-center justify-between gap-3 sm:block sm:text-right"><p className="font-semibold tabular-nums text-destructive">{money(overdue, agreement.currency)}</p><p className="text-xs text-muted-foreground">Due since {oldestDue ? dateLabel(oldestDue) : "—"}</p></div><div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => setAgreementDetailId(agreement.id)}>Details</Button>{canManage ? <Button size="sm" onClick={() => setCollectAgreement(agreement)}>Collect</Button> : null}</div></div> })}{(query.data?.pagination.total ?? 0) > agreements.length ? <p className="pt-2 text-xs text-muted-foreground">Showing up to six students. Narrow by branch to focus this call list.</p> : null}</div>}
    </SectionCard>
    <FeeAgreementSheet agreementId={agreementDetailId} open={Boolean(agreementDetailId)} onOpenChange={(open) => { if (!open) setAgreementDetailId(null) }} onCollect={(agreement) => setCollectAgreement(agreement)} canManage={canManage} />
    <CollectPaymentDialog agreement={collectAgreement} open={Boolean(collectAgreement)} onOpenChange={(open) => { if (!open) setCollectAgreement(null) }} canManage={canManage} />
  </>
}

export function FeeCollectionsView() {
  const { isReady, canAccess } = useAuthorization()
  const { hasResolved, isFeatureEnabled } = useInstituteEntitlements()
  const canRead = isReady && canAccess({ anyPermissions: ["student.fees.read", "student.fees.manage"] })
  const allowed = !hasResolved || isFeatureEnabled("fees.enabled")
  const canManage = isReady && canAccess({ anyPermissions: ["student.fees.manage"] })
  const enabled = canRead && allowed
  const [status, setStatus] = useState<(typeof paymentStatuses)[number] | "all">("all")
  const [branchId, setBranchId] = useState("all")
  const [fromDate, setFromDate] = useState(() => `${today().slice(0, 7)}-01`)
  const [toDate, setToDate] = useState(today)
  const [offset, setOffset] = useState(0)
  const [detailId, setDetailId] = useState<string | null>(null)
  const branches = useBranchesList({ status: "active", limit: 100, offset: 0 }, { enabled })
  const report = useCollectionReport({ branch_id: branchId === "all" ? undefined : branchId, from: fromDate || undefined, to: toDate || undefined }, { enabled })
  const payments = usePaymentsList({ branch_id: branchId === "all" ? undefined : branchId, status: status === "all" ? undefined : status, from: fromDate || undefined, to: toDate || undefined, limit: 20, offset }, { enabled })
  const agreements = useFeeAgreementsList({ limit: 100, offset: 0 }, { enabled })
  const enrollments = useEnrollmentsList({ limit: 100, offset: 0 }, { enabled })
  const students = useStudentsList({ limit: 100, offset: 0 }, { enabled })
  const detail = usePaymentDetails(detailId, { enabled: Boolean(detailId) })
  const rows = payments.data?.data.payments ?? []
  const total = payments.data?.pagination.total ?? 0
  const enrollmentById = new Map((enrollments.data?.data.enrollments ?? []).map((item) => [item.id, item]))
  const studentById = new Map((students.data?.data.students ?? []).map((item) => [item.id, item]))
  const agreementById = new Map((agreements.data?.data.agreements ?? []).map((item) => [item.id, item]))

  if (!canRead || !allowed) return <SectionCard title="Collections unavailable"><div className="py-12 text-center"><WalletCardsIcon className="mx-auto size-10 text-muted-foreground" /><h2 className="mt-4 font-semibold">Fee collections are unavailable</h2><p className="mt-1 text-sm text-muted-foreground">You need fee read access and the active Fees entitlement.</p></div></SectionCard>

  const setPreset = (preset: "today" | "week") => { const current = today(); setToDate(current); setFromDate(preset === "today" ? current : daysAgo(6)); setOffset(0) }
  const rangeLabel = fromDate && toDate ? (fromDate === toDate ? dateLabel(fromDate) : `${dateLabel(fromDate)} – ${dateLabel(toDate)}`) : "all available dates"

  return <div className="space-y-6">
    <PageHeader title="Finance operations" description="Collect today&apos;s fees, follow up overdue balances, and keep receipts ready." />
    {canRead ? <div className="flex justify-end"><Link href="/fees/collect" className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/80"><SearchIcon className="size-4" />Find a student to collect</Link></div> : null}
    <SectionCard title="This month&apos;s collections" description={`Confirmed totals for ${rangeLabel}.`}>
      <div className="flex flex-col gap-3 border-b pb-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-wrap items-end gap-2"><div className="space-y-1"><p className="text-xs font-medium text-muted-foreground">From</p><Input className="w-36" type="date" value={fromDate} onChange={(event) => { setFromDate(event.target.value); setOffset(0) }} /></div><div className="space-y-1"><p className="text-xs font-medium text-muted-foreground">To</p><Input className="w-36" type="date" value={toDate} onChange={(event) => { setToDate(event.target.value); setOffset(0) }} /></div><Button size="sm" variant="outline" onClick={() => setPreset("today")}>Today</Button><Button size="sm" variant="outline" onClick={() => setPreset("week")}>Last 7 days</Button></div>
        <Select value={branchId} onValueChange={(value) => { setBranchId(value ?? "all"); setOffset(0) }}><SelectTrigger className="w-48"><SelectValue placeholder="All branches" /></SelectTrigger><SelectContent><SelectItem value="all">All branches</SelectItem>{(branches.data?.data.branches ?? []).map((branch) => <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>)}</SelectContent></Select>
      </div>
      {report.isPending ? <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Skeleton className="h-20" /><Skeleton className="h-20" /><Skeleton className="h-20" /><Skeleton className="h-20" /></div> : report.isError ? <Alert variant="destructive" className="mt-4"><CircleAlertIcon /><AlertTitle>Couldn&apos;t load collection totals</AlertTitle><AlertDescription className="flex items-center justify-between gap-3"><span>{report.error instanceof Error ? report.error.message : "Request failed"}</span><Button size="xs" variant="outline" onClick={() => void report.refetch()}><RefreshCwIcon />Retry</Button></AlertDescription></Alert> : <><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Metric label="Collected" value={money(report.data?.gross_collections ?? 0)} tone="success" /><Metric label="Allocated to installments" value={money(report.data?.allocated_amount ?? 0)} /><Metric label="Unallocated credit" value={money(report.data?.unallocated_credit ?? 0)} /><Metric label="Payments recorded" value={String(report.data?.confirmed_payment_count ?? 0)} /></div><div className="mt-4 flex flex-wrap gap-2 text-xs">{Object.entries(report.data?.by_payment_method ?? {}).map(([method, value]) => <Badge key={method} variant="outline">{label(method)}: {money(value)}</Badge>)}</div></>}
    </SectionCard>
    <OverdueQueue enabled={enabled} canManage={canManage} branchId={branchId} />
    <SectionCard title="Payment history" description={`${total} payment${total === 1 ? "" : "s"} in the selected date range.`}>
      <div className="space-y-4"><div className="flex flex-wrap gap-2"><Select value={status} onValueChange={(value) => { setStatus((value ?? "all") as typeof status); setOffset(0) }}><SelectTrigger className="w-40"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem>{paymentStatuses.map((item) => <SelectItem key={item} value={item}>{label(item)}</SelectItem>)}</SelectContent></Select></div>{payments.isPending ? <div className="space-y-2"><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /></div> : payments.isError ? <Alert variant="destructive"><CircleAlertIcon /><AlertTitle>Couldn&apos;t load payments</AlertTitle><AlertDescription className="flex items-center justify-between gap-3"><span>{payments.error instanceof Error ? payments.error.message : "Request failed"}</span><Button size="xs" variant="outline" onClick={() => void payments.refetch()}><RefreshCwIcon />Retry</Button></AlertDescription></Alert> : !rows.length ? <div className="rounded-xl border border-dashed p-10 text-center"><FileTextIcon className="mx-auto size-8 text-muted-foreground" /><p className="mt-3 font-medium">No payments in this range</p><p className="mt-1 text-sm text-muted-foreground">Recorded payments will appear here after collection.</p></div> : <div className="overflow-x-auto rounded-xl border"><table className="w-full text-sm"><thead className="bg-muted/50"><tr><th className="p-3 text-left">Payment</th><th className="p-3 text-left">Student</th><th className="p-3 text-left">Amount</th><th className="p-3 text-left">Method</th><th className="p-3 text-left">Status</th><th className="p-3 text-right">Action</th></tr></thead><tbody>{rows.map((payment) => { const agreement = agreementById.get(payment.fee_agreement_id); const enrollment = agreement ? enrollmentById.get(agreement.enrollment_id) : undefined; const student = enrollment ? studentById.get(enrollment.student_id) : undefined; return <tr key={payment.id} className="border-t"><td className="p-3"><p className="font-mono text-xs">{payment.payment_code}</p><p className="text-xs text-muted-foreground">{dateLabel(payment.payment_date)}</p></td><td className="p-3"><p>{student ? `${student.first_name} ${student.last_name ?? ""}`.trim() : "Student details unavailable"}</p><p className="text-xs text-muted-foreground">{enrollment?.enrollment_code ?? "Agreement record"}</p></td><td className="p-3 font-medium tabular-nums">{money(payment.amount)}</td><td className="p-3">{label(payment.payment_method)}</td><td className="p-3"><Badge variant={paymentStatusVariant(payment.status)}>{label(payment.status)}</Badge></td><td className="p-3 text-right"><Button size="xs" variant="outline" onClick={() => setDetailId(payment.id)}>View</Button></td></tr> })}</tbody></table></div>}<div className="flex justify-end gap-2 border-t pt-4"><Button size="sm" variant="outline" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 20))}>Previous</Button><Button size="sm" variant="outline" disabled={offset + 20 >= total} onClick={() => setOffset(offset + 20)}>Next</Button></div></div>
    </SectionCard>
    <PaymentDetailPanel payment={detail.data} open={Boolean(detailId)} onClose={() => setDetailId(null)} canManage={canManage} />
    <FeeManagementView />
  </div>
}

function PaymentDetailPanel({ payment, open, onClose, canManage }: { payment: ReturnType<typeof usePaymentDetails>["data"]; open: boolean; onClose: () => void; canManage: boolean }) {
  const receipt = payment?.receipt
  return open ? <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4" onClick={onClose}><div className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-xl bg-background p-6 shadow-xl" onClick={(event) => event.stopPropagation()}><div className="flex items-start justify-between"><div><h2 className="text-lg font-semibold">Payment details</h2><p className="font-mono text-xs text-muted-foreground">{payment?.payment_code ?? "Loading…"}</p></div><Button variant="ghost" onClick={onClose}>Close</Button></div>{payment ? <div className="mt-5 space-y-4"><div className="grid gap-3 sm:grid-cols-2"><Metric label="Amount" value={money(payment.amount)} /><Metric label="Status" value={label(payment.status)} /><Metric label="Method" value={label(payment.payment_method)} /><Metric label="Allocated entries" value={String(payment.allocations.length)} /></div>{receipt ? <div className="rounded-lg border bg-muted/20 p-4"><p className="font-semibold">Receipt {receipt.receipt_number}</p><p className="text-sm text-muted-foreground">Issued {new Date(receipt.issued_at).toLocaleString()}</p><Button className="mt-3" size="sm" variant="outline" onClick={() => window.print()}>Print / Save PDF</Button></div> : payment.status === "pending" && canManage ? <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">This payment is pending confirmation. No receipt has been issued.</p> : null}<section><h3 className="font-medium">Allocation history</h3>{payment.allocations.length ? payment.allocations.map((item) => <div key={item.id} className="mt-2 flex justify-between rounded border p-2 text-sm"><span>Installment {item.installment_id}</span><span>{money(item.amount)}</span></div>) : <p className="mt-2 text-sm text-muted-foreground">No allocations recorded.</p>}</section></div> : <p className="mt-5 text-sm text-muted-foreground">Loading payment details…</p>}</div></div> : null
}
