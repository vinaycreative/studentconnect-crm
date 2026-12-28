"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowLeftIcon, CircleAlertIcon, CreditCardIcon, MessageSquareTextIcon, RefreshCwIcon } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { SectionCard } from "@/components/shared/section-card"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { COMMUNICATION_PERMISSIONS } from "@/features/communication/constants"
import { ContextualCommunicationSheet } from "@/features/communication/components/contextual-communication-sheet"
import type { ContextualComposerContext } from "@/features/communication/contextual.utils"
import { Skeleton } from "@/components/ui/skeleton"
import { useBranchesList } from "@/features/branches"
import { useBatchDetails } from "@/features/batches"
import { useCoursesList } from "@/features/courses"
import { useEnrollmentDetails, useEnrollmentsList } from "@/features/admissions/hooks/use-admissions"
import { useAuthorization, useInstituteEntitlements } from "@/features/institutes"
import { usePaymentDetails, usePaymentsList } from "../hooks/use-collections"
import { useFeeAgreementsList } from "../hooks/use-fee-agreements"
import { useStudentOverview, useStudentDetails } from "@/features/students/hooks/use-students"
import type { FeeAgreement } from "../types"
import { CollectPaymentDialog } from "./collect-payment-dialog"

const label = (value: string) => value.replaceAll("_", " ").replace(/\b\w/g, (char) => char.toUpperCase())
const money = (value: number | null | undefined, currency = "INR") => value == null ? "—" : new Intl.NumberFormat("en-IN", { style: "currency", currency, minimumFractionDigits: 2 }).format(value)
const date = (value: string | null | undefined) => value ? new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—"
const errorText = (error: unknown) => error instanceof Error ? error.message : "Request failed. Try again."

export function StudentFinanceAccountPage({ studentId }: { studentId: string }) {
  const { isReady, canAccess } = useAuthorization()
  const { hasResolved, isFeatureEnabled, businessOperationsEnabled } = useInstituteEntitlements()
  const canReadFees = isReady && canAccess({ anyPermissions: ["student.fees.read", "student.fees.manage"] })
  const canManageFees = isReady && canAccess({ anyPermissions: ["student.fees.manage"] })
  const canReadEnrollments = isReady && canAccess({ anyPermissions: ["student.enrollments.read", "student.enrollments.manage"] })
  const canReadBatches = isReady && canAccess({ anyPermissions: ["academic.batches.read", "academic.batches.manage"] })
  const canSendCommunication = isReady && canAccess({ anyPermissions: [COMMUNICATION_PERMISSIONS.requestsSend] }) && businessOperationsEnabled
  const allowed = !hasResolved || isFeatureEnabled("fees.enabled")
  const enabled = canReadFees && allowed
  const [paymentOffset, setPaymentOffset] = useState(0)
  const [collectAgreement, setCollectAgreement] = useState<FeeAgreement | null>(null)
  const [detailPaymentId, setDetailPaymentId] = useState<string | null>(null)
  const [commContext, setCommContext] = useState<ContextualComposerContext | null>(null)
  const studentQuery = useStudentDetails(studentId, enabled)
  const overviewQuery = useStudentOverview(studentId, enabled)
  const agreementsQuery = useFeeAgreementsList({ student_id: studentId, limit: 100, offset: 0 }, { enabled })
  const enrollmentsQuery = useEnrollmentsList({ student_id: studentId, limit: 100, offset: 0 }, { enabled: enabled && canReadEnrollments })
  const paymentsQuery = usePaymentsList({ student_id: studentId, limit: 20, offset: paymentOffset }, { enabled })
  const coursesQuery = useCoursesList({ limit: 100, offset: 0 }, { enabled: enabled && canReadEnrollments })
  const branchesQuery = useBranchesList({ limit: 100, offset: 0 }, { enabled: enabled && canReadEnrollments })
  const paymentDetailQuery = usePaymentDetails(detailPaymentId, { enabled: Boolean(detailPaymentId) })
  const student = studentQuery.data
  const summary = overviewQuery.data?.financial_summary
  const agreements = agreementsQuery.data?.data.agreements ?? []
  const enrollments = enrollmentsQuery.data?.data.enrollments ?? []
  const payments = paymentsQuery.data?.data.payments ?? []
  const totalPayments = paymentsQuery.data?.pagination.total ?? 0
  const courseById = new Map((coursesQuery.data?.data.courses ?? []).map((course) => [course.id, course]))
  const branchById = new Map((branchesQuery.data?.data.branches ?? []).map((branch) => [branch.id, branch]))
  const enrollmentById = new Map(enrollments.map((enrollment) => [enrollment.id, enrollment]))
  const agreementById = new Map(agreements.map((agreement) => [agreement.id, agreement]))
  const primaryGuardian = student?.guardian_details.find((guardian) => guardian.is_primary) ?? student?.guardian_details[0]

  if (!enabled) return <SectionCard title="Student finance unavailable"><p className="py-10 text-center text-sm text-muted-foreground">You need fee read access and the active Fees entitlement.</p></SectionCard>
  if (studentQuery.isPending) return <div className="space-y-4"><Skeleton className="h-8 w-48" /><Skeleton className="h-32 w-full" /><Skeleton className="h-28 w-full" /></div>
  if (studentQuery.isError || !student) return <Alert variant="destructive"><CircleAlertIcon /><AlertTitle>Couldn&apos;t load this student</AlertTitle><AlertDescription>{errorText(studentQuery.error)}</AlertDescription></Alert>

  const outstandingAgreements = agreements.filter((agreement) => agreement.financial_summary.outstanding_balance > 0)
  const feesLoading = agreementsQuery.isPending || overviewQuery.isPending
  const feesError = agreementsQuery.isError || overviewQuery.isError

  return <div className="mx-auto max-w-6xl space-y-6">
    <Link href="/fees/collect" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeftIcon className="size-4" />Back to student search</Link>
    <PageHeader title="Student fee account" description="Balances, course and batch details, installments and payment history in one place." />

    <section className="rounded-xl border bg-card p-5 shadow-sm">
      <div className="flex flex-col justify-between gap-5 md:flex-row md:items-start">
        <div className="flex min-w-0 items-start gap-4">
          <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-brand/10 text-lg font-semibold text-brand">{`${student.first_name[0] ?? ""}${student.last_name?.[0] ?? ""}`.toUpperCase()}</div>
          <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-semibold tracking-tight">{student.first_name} {student.last_name ?? ""}</h1><Badge variant="outline">{label(student.status)}</Badge></div><p className="mt-1 font-mono text-sm text-muted-foreground">{student.student_code}</p><div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground"><span>{student.phone ?? "No phone number"}</span><span>{student.email ?? "No email"}</span>{primaryGuardian ? <span>Guardian: {primaryGuardian.name}{primaryGuardian.phone ? ` · ${primaryGuardian.phone}` : ""}</span> : null}</div></div>
        </div>
        {canManageFees ? <Badge className="gap-1 self-start"><CreditCardIcon className="size-3.5" />{feesLoading ? "Loading balance" : outstandingAgreements.length ? "Ready to collect" : "All balances settled"}</Badge> : null}
      </div>
    </section>

    {feesError ? <Alert variant="destructive"><CircleAlertIcon /><AlertTitle>Some fee information could not be loaded</AlertTitle><AlertDescription>{errorText(agreementsQuery.error ?? overviewQuery.error)}</AlertDescription></Alert> : null}
    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Student fee summary">
      <SummaryMetric label="Total agreed fees" value={feesLoading ? "Loading…" : money(summary?.total_agreed_fee ?? sum(agreements.map((item) => item.agreed_amount)))} />
      <SummaryMetric label="Paid to date" value={feesLoading ? "Loading…" : money(summary?.total_paid_amount ?? sum(agreements.map((item) => item.financial_summary.net_collections)))} tone="success" />
      <SummaryMetric label="Outstanding balance" value={feesLoading ? "Loading…" : money(summary?.total_outstanding_balance ?? sum(agreements.map((item) => item.financial_summary.outstanding_balance)))} tone="warning" />
      <SummaryMetric label="Overdue" value={feesLoading ? "Loading…" : money(summary?.total_overdue_amount ?? sum(agreements.flatMap((item) => item.installments.filter((installment) => installment.due_status === "overdue" && !installment.superseded_at).map((installment) => installment.outstanding_amount))))} tone="danger" />
    </section>

    <SectionCard title="Courses & batches" description="Each course enrollment and its batch history.">
      {!canReadEnrollments ? <EmptyState text="Your role cannot view course and batch details." /> : enrollmentsQuery.isPending ? <div className="space-y-2"><Skeleton className="h-20 w-full" /><Skeleton className="h-20 w-full" /></div> : enrollmentsQuery.isError ? <Alert variant="destructive"><AlertTitle>Couldn&apos;t load course enrollments</AlertTitle><AlertDescription>{errorText(enrollmentsQuery.error)}</AlertDescription></Alert> : enrollments.length ? <div className="space-y-3">{enrollments.map((enrollment) => <EnrollmentCard key={enrollment.id} enrollment={enrollment} courseName={courseById.get(enrollment.course_id)?.name} branchName={branchById.get(enrollment.branch_id)?.name} canReadBatches={canReadBatches} />)}</div> : <EmptyState text="No course enrollments are available for this student." />}
    </SectionCard>

    <SectionCard title="Outstanding balances & installments" description="Review what is due for each course and collect against the correct agreement.">
      {agreementsQuery.isPending ? <div className="space-y-2"><Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" /></div> : feesError ? null : outstandingAgreements.length ? <div className="space-y-4">{outstandingAgreements.map((agreement) => { const enrollment = enrollmentById.get(agreement.enrollment_id); const courseName = enrollment ? courseById.get(enrollment.course_id)?.name : undefined; const installments = agreement.installments.filter((item) => !item.superseded_at); const eligibleEnrollment = !enrollment || enrollment.status === "active" || enrollment.status === "on_hold"; return <article key={agreement.id} className="rounded-xl border p-4"><div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start"><div><p className="font-semibold">{courseName ?? "Course fee agreement"}</p><p className="mt-1 text-xs text-muted-foreground">{enrollment?.enrollment_code ?? "Enrollment"} · {label(enrollment?.status ?? "active")}</p></div><div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end"><div className="sm:text-right"><p className="text-xs text-muted-foreground">Outstanding</p><p className="font-semibold tabular-nums">{money(agreement.financial_summary.outstanding_balance, agreement.currency)}</p></div>{canManageFees ? <Button size="sm" onClick={() => setCollectAgreement(agreement)}>Collect</Button> : null}</div></div><div className="mt-4 overflow-x-auto rounded-lg border"><table className="w-full min-w-[560px] text-sm"><thead className="bg-muted/50"><tr><th className="p-2.5 text-left font-medium">Installment</th><th className="p-2.5 text-left font-medium">Due date</th><th className="p-2.5 text-left font-medium">Status</th><th className="p-2.5 text-right font-medium">Remaining</th>{canSendCommunication ? <th className="p-2.5 text-right font-medium">Reminder</th> : null}</tr></thead><tbody>{installments.map((installment) => { const canRemind = installment.outstanding_amount > 0 && eligibleEnrollment; return <tr key={installment.id} className="border-t"><td className="p-2.5">{installment.name ?? `Installment ${installment.installment_number}`}</td><td className="p-2.5">{date(installment.due_date)}</td><td className="p-2.5"><Badge variant={installment.outstanding_amount <= 0 ? "secondary" : installment.due_status === "overdue" ? "destructive" : "outline"}>{installment.outstanding_amount <= 0 ? "Paid" : installment.due_status === "overdue" ? "Overdue" : installment.payment_status === "partially_paid" ? "Partially paid" : "Upcoming"}</Badge></td><td className="p-2.5 text-right font-medium tabular-nums">{money(installment.outstanding_amount, agreement.currency)}</td>{canSendCommunication ? <td className="p-2.5 text-right">{canRemind ? <Button size="xs" variant="outline" onClick={() => setCommContext({ sourceReference: { resource_type: "fee_installment", resource_id: installment.id }, resourceTitle: `${student.first_name} ${student.last_name ?? ""}`.trim(), resourceSubtitle: `${installment.name ?? `Installment ${installment.installment_number}`} · ${courseName ?? "Course fee"}`, details: [{ label: "Outstanding (current)", value: money(installment.outstanding_amount, agreement.currency) }, { label: "Due date", value: date(installment.due_date) }, { label: "Enrollment", value: enrollment?.enrollment_code ?? "Active" }], note: "Amounts and due dates are re-resolved authoritatively by the backend before sending." })}><MessageSquareTextIcon />Send reminder</Button> : <span className="text-xs text-muted-foreground">{installment.outstanding_amount <= 0 ? "Settled" : "Unavailable"}</span>}</td> : null}</tr> })}</tbody></table></div></article> })}<p className="text-xs text-muted-foreground">Note: Backend COM-BE-35 supports one fee installment reference per request. Send reminders individually per installment to preserve exact personalized amounts and due dates.</p></div> : <EmptyState text="This student has no outstanding fees." />}
    </SectionCard>

    <SectionCard title="Payment history" description={`${totalPayments} payment${totalPayments === 1 ? "" : "s"} across this student’s enrollments.`}>
      {paymentsQuery.isPending ? <div className="space-y-2"><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /></div> : paymentsQuery.isError ? <Alert variant="destructive"><AlertTitle>Couldn&apos;t load payment history</AlertTitle><AlertDescription className="flex items-center justify-between gap-3"><span>{errorText(paymentsQuery.error)}</span><Button size="xs" variant="outline" onClick={() => void paymentsQuery.refetch()}><RefreshCwIcon />Retry</Button></AlertDescription></Alert> : payments.length ? <><div className="overflow-x-auto rounded-lg border"><table className="w-full min-w-[680px] text-sm"><thead className="bg-muted/50"><tr><th className="p-3 text-left font-medium">Payment</th><th className="p-3 text-left font-medium">Course / enrollment</th><th className="p-3 text-left font-medium">Method</th><th className="p-3 text-left font-medium">Status</th><th className="p-3 text-right font-medium">Amount</th><th className="p-3 text-right font-medium">Details</th></tr></thead><tbody>{payments.map((payment) => { const agreement = agreementById.get(payment.fee_agreement_id); const enrollment = agreement ? enrollmentById.get(agreement.enrollment_id) : undefined; return <tr key={payment.id} className="border-t"><td className="p-3"><p className="font-medium">{payment.payment_code}</p><p className="text-xs text-muted-foreground">{date(payment.payment_date)}</p></td><td className="p-3">{enrollment ? courseById.get(enrollment.course_id)?.name ?? enrollment.enrollment_code : "Enrollment"}<p className="text-xs text-muted-foreground">{enrollment?.enrollment_code ?? "Course record"}</p></td><td className="p-3">{label(payment.payment_method)}</td><td className="p-3"><Badge variant={payment.status === "recorded" ? "default" : payment.status === "pending" ? "outline" : "destructive"}>{label(payment.status)}</Badge></td><td className="p-3 text-right font-medium tabular-nums">{money(payment.amount)}</td><td className="p-3 text-right"><Button size="xs" variant="outline" onClick={() => setDetailPaymentId(payment.id)}>View</Button></td></tr> })}</tbody></table></div><div className="flex items-center justify-between border-t pt-3"><p className="text-xs text-muted-foreground">Showing {paymentOffset + 1}–{Math.min(paymentOffset + payments.length, totalPayments)} of {totalPayments}</p><div className="flex gap-2"><Button size="sm" variant="outline" disabled={paymentOffset === 0 || paymentsQuery.isFetching} onClick={() => setPaymentOffset(Math.max(0, paymentOffset - 20))}>Previous</Button><Button size="sm" variant="outline" disabled={paymentOffset + 20 >= totalPayments || paymentsQuery.isFetching} onClick={() => setPaymentOffset(paymentOffset + 20)}>Next</Button></div></div></> : <EmptyState text="No payments have been recorded for this student yet." />}
    </SectionCard>

    <CollectPaymentDialog agreement={collectAgreement} open={Boolean(collectAgreement)} onOpenChange={(open) => { if (!open) setCollectAgreement(null) }} canManage={canManageFees} />
    <PaymentDetails payment={paymentDetailQuery.data} open={Boolean(detailPaymentId)} error={paymentDetailQuery.error} loading={paymentDetailQuery.isPending} onClose={() => setDetailPaymentId(null)} />
    <ContextualCommunicationSheet open={Boolean(commContext)} onOpenChange={(next) => { if (!next) setCommContext(null) }} context={commContext} />
  </div>
}

function EnrollmentCard({ enrollment, courseName, branchName, canReadBatches }: { enrollment: { id: string; enrollment_code: string; status: string; admission_date: string; start_date: string | null }; courseName?: string; branchName?: string; canReadBatches: boolean }) {
  const details = useEnrollmentDetails(enrollment.id)
  const assignments = details.data?.batch_assignments ?? []
  return <article className="rounded-lg border p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-medium">{courseName ?? "Course enrollment"}</p><p className="mt-1 text-sm text-muted-foreground">{branchName ?? "Branch details unavailable"} · {enrollment.enrollment_code}</p></div><Badge variant="outline">{label(enrollment.status)}</Badge></div><p className="mt-2 text-xs text-muted-foreground">Admitted {date(enrollment.admission_date)}{enrollment.start_date ? ` · Started ${date(enrollment.start_date)}` : ""}</p>{details.isPending ? <p className="mt-3 text-xs text-muted-foreground">Loading batch details…</p> : details.isError ? <p className="mt-3 text-xs text-muted-foreground">Batch history is unavailable.</p> : assignments.length ? <div className="mt-3 flex flex-wrap gap-2">{assignments.map((assignment) => <BatchAssignmentLabel key={assignment.id} batchId={assignment.batch_id} rollNumber={assignment.roll_number} startDate={assignment.start_date} endDate={assignment.end_date} canRead={canReadBatches} />)}</div> : <p className="mt-3 text-xs text-muted-foreground">No batch assigned.</p>}</article>
}

function BatchAssignmentLabel({ batchId, rollNumber, startDate, endDate, canRead }: { batchId: string; rollNumber: string | null; startDate: string; endDate: string | null; canRead: boolean }) {
  const query = useBatchDetails(batchId, { enabled: canRead })
  const current = !endDate || endDate >= new Date().toISOString().slice(0, 10)
  return <div className="rounded-md bg-muted/40 px-3 py-2 text-xs"><p className="font-medium">{query.data?.name ?? (!canRead ? "Batch details restricted" : query.isPending ? "Loading batch…" : "Assigned batch")}{current ? " · Current" : " · Previous"}</p><p className="mt-0.5 text-muted-foreground">Roll {rollNumber ?? "—"} · {date(startDate)} to {endDate ? date(endDate) : "Present"}</p></div>
}

function SummaryMetric({ label: title, value, tone = "default" }: { label: string; value: string; tone?: "default" | "success" | "warning" | "danger" }) {
  const toneClass = tone === "success" ? "border-emerald-500/30 bg-emerald-500/5" : tone === "warning" ? "border-amber-500/30 bg-amber-500/5" : tone === "danger" ? "border-destructive/30 bg-destructive/5" : "bg-card"
  return <div className={`rounded-xl border p-4 ${toneClass}`}><p className="text-xs text-muted-foreground">{title}</p><p className="mt-2 text-lg font-semibold tabular-nums">{value}</p></div>
}

function EmptyState({ text }: { text: string }) { return <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">{text}</div> }
function sum(values: number[]) { return values.reduce((total, value) => total + value, 0) }

function PaymentDetails({ payment, open, error, loading, onClose }: { payment: ReturnType<typeof usePaymentDetails>["data"]; open: boolean; error: unknown; loading: boolean; onClose: () => void }) {
  if (!open) return null
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}><section role="dialog" aria-modal="true" aria-labelledby="payment-details-title" className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-xl border bg-background p-5 shadow-xl" onClick={(event) => event.stopPropagation()}><div className="flex items-start justify-between gap-3"><div><h2 id="payment-details-title" className="text-lg font-semibold">Payment details</h2><p className="text-xs text-muted-foreground">{payment?.payment_code ?? "Payment record"}</p></div><Button variant="outline" size="sm" onClick={onClose}>Close</Button></div>{loading ? <p className="py-8 text-sm text-muted-foreground">Loading payment details…</p> : error ? <Alert className="mt-4" variant="destructive"><AlertTitle>Couldn&apos;t load payment details</AlertTitle><AlertDescription>{errorText(error)}</AlertDescription></Alert> : payment ? <div className="mt-5 space-y-4"><div className="grid grid-cols-2 gap-3"><SummaryMetric label="Amount" value={money(payment.amount)} /><SummaryMetric label="Status" value={label(payment.status)} /></div><div className="rounded-lg border p-3 text-sm"><p>{label(payment.payment_method)} · {date(payment.payment_date)}</p>{payment.receipt ? <p className="mt-1">Receipt {payment.receipt.receipt_number}</p> : null}</div><div><h3 className="font-medium">Installment allocation</h3>{payment.allocations.length ? <div className="mt-2 space-y-2">{payment.allocations.map((allocation) => <div key={allocation.id} className="flex justify-between rounded-md border p-3 text-sm"><span>Installment allocation</span><span className="font-medium tabular-nums">{money(allocation.amount)}</span></div>)}</div> : <p className="mt-2 text-sm text-muted-foreground">No installment allocations.</p>}</div></div> : null}</section></div>
}
