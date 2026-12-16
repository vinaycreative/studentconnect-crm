"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, CircleAlertIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useBranchesList } from "@/features/branches"
import { useCoursesList } from "@/features/courses"
import { useAcademicSessionsList } from "@/features/sessions"
import { useBatchesList } from "@/features/batches"
import { useStudentsList } from "@/features/students/hooks/use-students"
import type { Enquiry } from "@/features/enquiries"
import { useCreateAdmission } from "../hooks/use-admission-mutations"
import { createAdmissionPayloadSchema } from "../schema"

type Props = { open: boolean; onOpenChange: (open: boolean) => void; mode?: "direct" | "existing" | "enquiry"; studentId?: string | null; enquiry?: Enquiry | null }
type Charge = { name: string; amount: string }
type Installment = { name: string; amount: string; due_date: string }
const today = new Date().toISOString().slice(0, 10)
const message = (error: unknown) => error instanceof Error ? error.message : "Admission could not be completed."
const steps = ["Student", "Course", "Fees", "Review"]

export function AdmissionFormSheet({ open, onOpenChange, mode = "direct", studentId = null, enquiry = null }: Props) {
  const router = useRouter()
  useEffect(() => {
    if (!open) return
    const query = new URLSearchParams({ mode })
    if (studentId) query.set("studentId", studentId)
    if (enquiry?.id) query.set("enquiryId", enquiry.id)
    onOpenChange(false)
    router.push(`/admissions/new?${query.toString()}`)
  }, [enquiry?.id, mode, onOpenChange, open, router, studentId])
  const [step, setStep] = useState(1)
  const [selectedStudentId, setSelectedStudentId] = useState(studentId ?? enquiry?.student_id ?? "")
  const [courseId, setCourseId] = useState(enquiry?.course_ids[0] ?? "")
  const [branchId, setBranchId] = useState(enquiry?.branch_id ?? "")
  const [sessionId, setSessionId] = useState("")
  const [batchId, setBatchId] = useState("")
  const [rollNumber, setRollNumber] = useState("")
  const [firstName, setFirstName] = useState(enquiry?.student_name ?? "")
  const [lastName, setLastName] = useState("")
  const [email, setEmail] = useState(enquiry?.email ?? "")
  const [phone, setPhone] = useState(enquiry?.phone ?? "")
  const [guardianName, setGuardianName] = useState(enquiry?.guardian_name ?? "")
  const [guardianPhone, setGuardianPhone] = useState(enquiry?.guardian_phone ?? "")
  const [admissionDate, setAdmissionDate] = useState(today)
  const [startDate, setStartDate] = useState(today)
  const [endDate, setEndDate] = useState("")
  const [discountType, setDiscountType] = useState<"fixed" | "percentage" | "">("")
  const [discountValue, setDiscountValue] = useState("0")
  const [scholarship, setScholarship] = useState("0")
  const [charges, setCharges] = useState<Charge[]>([])
  const [installments, setInstallments] = useState<Installment[]>([])
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID())
  const [error, setError] = useState<string | null>(null)
  const create = useCreateAdmission()
  const students = useStudentsList({ limit: 100, offset: 0 }, { enabled: open && mode === "existing" })
  const branches = useBranchesList({ status: "active", limit: 100, offset: 0 }, { enabled: open })
  const courses = useCoursesList({ status: "active", branch_id: branchId || undefined, limit: 100, offset: 0 }, { enabled: open })
  const sessions = useAcademicSessionsList({ status: "active", limit: 100, offset: 0 }, { enabled: open })
  const batches = useBatchesList({ branch_id: branchId || undefined, course_id: courseId || undefined, session_id: sessionId || undefined, include_archived: false, limit: 100, offset: 0 }, { enabled: open && Boolean(branchId && courseId) })
  const course = courses.data?.data.courses.find((item) => item.id === courseId)
  const availableCourses = (courses.data?.data.courses ?? []).filter((item) => mode !== "enquiry" || !enquiry?.course_ids.length || enquiry.course_ids.includes(item.id))
  const baseFee = Number(course?.branch_pricing?.effective_fee ?? course?.base_fee ?? 0)
  const discount = Number(discountValue || 0)
  const discountAmount = discountType === "percentage" ? baseFee * discount / 100 : discount
  const agreedAmount = Math.max(0, baseFee - discountAmount - Number(scholarship || 0) + charges.reduce((sum, charge) => sum + Number(charge.amount || 0), 0))
  const installmentTotal = installments.reduce((sum, item) => sum + Number(item.amount || 0), 0)
  const addCharge = () => setCharges((items) => [...items, { name: "", amount: "" }])
  const addInstallment = () => setInstallments((items) => [...items, { name: "", amount: agreedAmount.toFixed(2), due_date: admissionDate }])
  const submit = async () => {
    setError(null)
    const usingExistingStudent = mode === "existing" || (mode === "enquiry" && Boolean(selectedStudentId))
    const payload = { course_id: courseId, branch_id: branchId, session_id: sessionId || null, enquiry_id: mode === "enquiry" ? enquiry?.id ?? null : null, student_id: usingExistingStudent ? selectedStudentId || null : null, student: usingExistingStudent ? undefined : { first_name: firstName, last_name: lastName || null, email: email || null, phone: phone || null, guardian_details: guardianName ? [{ name: guardianName, relationship: "Guardian", phone: guardianPhone || null, is_primary: true }] : [], education_details: {}, notification_preferences: {}, notes: null }, admission_date: admissionDate, start_date: startDate || null, expected_end_date: endDate || null, idempotency_key: idempotencyKey, discount_type: discountType || null, discount_value: discount, scholarship_amount: Number(scholarship || 0), additional_charges: charges.filter((charge) => charge.name.trim()).map((charge) => ({ name: charge.name, amount: Number(charge.amount) })), installments: installments.length ? installments.map((item) => ({ name: item.name || undefined, amount: Number(item.amount), due_date: item.due_date })) : undefined, batch_id: batchId || null, roll_number: rollNumber || null }
    const result = createAdmissionPayloadSchema.safeParse(payload)
    if (!result.success) { setError(result.error.issues[0]?.message ?? "Review the admission details."); return }
    try { await create.mutateAsync(result.data); toast.success("Admission completed."); setStep(1); setIdempotencyKey(crypto.randomUUID()); onOpenChange(false) } catch (err) { setError(message(err)) }
  }
  const next = () => { setError(null); if (step < 4) setStep(step + 1); else void submit() }
  return <Sheet open={open} onOpenChange={onOpenChange}><SheetContent className="w-full overflow-y-auto p-0 sm:max-w-3xl"><SheetHeader className="border-b bg-muted/20 px-6 py-5"><SheetTitle>New admission</SheetTitle><SheetDescription>Enroll one student into one course. The backend creates the enrollment and fee agreement atomically.</SheetDescription><div className="grid grid-cols-4 gap-2 pt-4">{steps.map((name, index) => <div key={name} className="space-y-2"><div className={`h-1.5 rounded-full ${index + 1 <= step ? "bg-brand" : "bg-muted"}`} /><p className={`text-xs ${index + 1 === step ? "font-medium text-foreground" : "text-muted-foreground"}`}>{index + 1}. {name}</p></div>)}</div></SheetHeader><div className="space-y-6 px-6 py-6 pb-28">
    {error ? <Alert variant="destructive"><CircleAlertIcon /><AlertTitle>Review this admission</AlertTitle><AlertDescription>{error}</AlertDescription></Alert> : null}
    {step === 1 ? <section className="space-y-4"><div><h2 className="text-lg font-semibold">Who is joining?</h2><p className="text-sm text-muted-foreground">Reuse an existing profile whenever possible.</p></div>{mode === "direct" || (mode === "enquiry" && !enquiry?.student_id) ? <div className="grid gap-3 sm:grid-cols-2"><Field label="First name" required value={firstName} onChange={setFirstName} /><Field label="Last name" value={lastName} onChange={setLastName} /><Field label="Email" type="email" value={email} onChange={setEmail} /><Field label="Phone" value={phone} onChange={setPhone} /><Field label="Guardian name" value={guardianName} onChange={setGuardianName} /><Field label="Guardian phone" value={guardianPhone} onChange={setGuardianPhone} /></div> : <label className="space-y-1 text-sm"><span>Student profile</span><Select value={selectedStudentId} onValueChange={(value) => setSelectedStudentId(value ?? "")}><SelectTrigger><SelectValue placeholder={students.isPending ? "Loading students…" : "Choose a student"} /></SelectTrigger><SelectContent>{(students.data?.data.students ?? []).map((student) => <SelectItem key={student.id} value={student.id}>{student.first_name} {student.last_name ?? ""} · {student.student_code}</SelectItem>)}</SelectContent></Select></label>}{mode === "enquiry" ? <p className="rounded-lg border bg-muted/20 p-3 text-sm">Prefilled from <strong>{enquiry?.enquiry_code}</strong>. The selected course must be one of this enquiry&apos;s interests.</p> : null}</section> : null}
    {step === 2 ? <section className="space-y-4"><div><h2 className="text-lg font-semibold">Choose the enrollment</h2><p className="text-sm text-muted-foreground">Course, branch, session, and optional batch determine the enrollment context.</p></div><div className="grid gap-3 sm:grid-cols-2"><SelectField label="Course" value={courseId} onChange={setCourseId} placeholder="Choose course" options={availableCourses.map((item) => ({ value: item.id, label: `${item.name} · ${item.code}` }))} /><SelectField label="Branch" value={branchId} onChange={setBranchId} placeholder="Choose branch" options={(branches.data?.data.branches ?? []).map((item) => ({ value: item.id, label: item.name }))} /><SelectField label="Academic session" value={sessionId} onChange={setSessionId} placeholder="Optional session" options={(sessions.data?.data.sessions ?? []).map((item) => ({ value: item.id, label: item.name }))} /><SelectField label="Initial batch" value={batchId} onChange={setBatchId} placeholder="Optional batch" options={(batches.data?.data.batches ?? []).filter((item) => item.status === "active" || item.status === "upcoming").map((item) => ({ value: item.id, label: `${item.name} · ${item.code}` }))} /><Field label="Roll number" value={rollNumber} onChange={setRollNumber} /></div><div className="grid gap-3 sm:grid-cols-3"><Field label="Admission date" type="date" value={admissionDate} onChange={setAdmissionDate} /><Field label="Start date" type="date" value={startDate} onChange={setStartDate} /><Field label="Expected end" type="date" value={endDate} onChange={setEndDate} /></div></section> : null}
    {step === 3 ? <section className="space-y-4"><div><h2 className="text-lg font-semibold">Set the fee agreement</h2><p className="text-sm text-muted-foreground">The backend recalculates and snapshots the authoritative amounts.</p></div><div className="rounded-xl border bg-muted/20 p-4"><div className="flex items-center justify-between"><span className="text-sm text-muted-foreground">Applicable course fee</span><strong>₹{baseFee.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</strong></div><div className="mt-2 flex items-center justify-between text-sm"><span className="text-muted-foreground">Agreed amount</span><strong className="text-lg">₹{agreedAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</strong></div></div><div className="grid gap-3 sm:grid-cols-3"><SelectField label="Discount" value={discountType} onChange={(value) => setDiscountType(value as "fixed" | "percentage" | "")} placeholder="No discount" options={[{ value: "fixed", label: "Fixed amount" }, { value: "percentage", label: "Percentage" }]} /><Field label="Discount value" type="number" value={discountValue} onChange={setDiscountValue} /><Field label="Scholarship amount" type="number" value={scholarship} onChange={setScholarship} /></div><div className="space-y-2"><div className="flex items-center justify-between"><div><h3 className="font-medium">Additional charges</h3><p className="text-xs text-muted-foreground">Optional positive charges such as materials or exams.</p></div><Button type="button" size="sm" variant="outline" onClick={addCharge}><PlusIcon />Add charge</Button></div>{charges.map((charge, index) => <div key={index} className="grid gap-2 sm:grid-cols-[1fr_160px_auto]"><Field label="Name" value={charge.name} onChange={(value) => setCharges((items) => items.map((item, i) => i === index ? { ...item, name: value } : item))} /><Field label="Amount" type="number" value={charge.amount} onChange={(value) => setCharges((items) => items.map((item, i) => i === index ? { ...item, amount: value } : item))} /><Button type="button" size="icon" variant="ghost" className="mt-6" onClick={() => setCharges((items) => items.filter((_, i) => i !== index))}><Trash2Icon /></Button></div>)}</div><div className="space-y-2"><div className="flex items-center justify-between"><div><h3 className="font-medium">Installments</h3><p className="text-xs text-muted-foreground">Leave empty for one full payment due on the admission date.</p></div><Button type="button" size="sm" variant="outline" onClick={addInstallment}><PlusIcon />Custom schedule</Button></div>{installments.map((item, index) => <div key={index} className="grid gap-2 sm:grid-cols-[1fr_140px_150px_auto]"><Field label="Name" value={item.name} onChange={(value) => setInstallments((items) => items.map((row, i) => i === index ? { ...row, name: value } : row))} /><Field label="Amount" type="number" value={item.amount} onChange={(value) => setInstallments((items) => items.map((row, i) => i === index ? { ...row, amount: value } : row))} /><Field label="Due date" type="date" value={item.due_date} onChange={(value) => setInstallments((items) => items.map((row, i) => i === index ? { ...row, due_date: value } : row))} /><Button type="button" size="icon" variant="ghost" className="mt-6" onClick={() => setInstallments((items) => items.filter((_, i) => i !== index))}><Trash2Icon /></Button></div>)}{installments.length ? <p className={`text-xs ${Math.abs(installmentTotal - agreedAmount) < 0.01 ? "text-muted-foreground" : "text-destructive"}`}>Schedule total: ₹{installmentTotal.toFixed(2)} of ₹{agreedAmount.toFixed(2)}</p> : null}</div></section> : null}
    {step === 4 ? <section className="space-y-4"><div><h2 className="text-lg font-semibold">Review and confirm</h2><p className="text-sm text-muted-foreground">One submission creates the enrollment, fee agreement, installments, optional batch assignment, and enquiry conversion atomically.</p></div><div className="grid gap-3 sm:grid-cols-2"><Summary label="Student" value={mode === "direct" ? `${firstName} ${lastName}`.trim() : selectedStudentId || "Existing student"} /><Summary label="Course" value={course?.name ?? "Not selected"} /><Summary label="Branch" value={branches.data?.data.branches.find((item) => item.id === branchId)?.name ?? "Not selected"} /><Summary label="Session" value={sessions.data?.data.sessions.find((item) => item.id === sessionId)?.name ?? "None"} /><Summary label="Admission date" value={admissionDate} /><Summary label="Agreed amount" value={`₹${agreedAmount.toFixed(2)}`} /></div><div className="rounded-lg border border-brand/20 bg-brand/5 p-4 text-sm">No payment is collected here. Portal activation and future batch transfers remain separate workflows.</div></section> : null}
  </div><SheetFooter className="sticky bottom-0 z-10 border-t bg-background/95 px-6 py-4 backdrop-blur"><Button type="button" variant="outline" onClick={() => step > 1 ? setStep(step - 1) : onOpenChange(false)} disabled={create.isPending}>{step > 1 ? <><ArrowLeftIcon />Back</> : "Cancel"}</Button><Button type="button" onClick={next} disabled={create.isPending}>{create.isPending ? "Completing…" : step === 4 ? <><CheckIcon />Complete admission</> : <>Continue<ArrowRightIcon /></>}</Button></SheetFooter></SheetContent></Sheet>
}

function Field({ label, value, onChange, type = "text", required = false }: { label: string; value: string; onChange: (value: string) => void; type?: string; required?: boolean }) { return <label className="space-y-1 text-sm"><span>{label}{required ? " *" : ""}</span><Input required={required} type={type} value={value} onChange={(event) => onChange(event.target.value)} /></label> }
function SelectField({ label, value, onChange, placeholder, options }: { label: string; value: string; onChange: (value: string) => void; placeholder: string; options: Array<{ value: string; label: string }> }) { return <label className="space-y-1 text-sm"><span>{label}</span><Select value={value} onValueChange={(selected) => onChange(selected ?? "")}><SelectTrigger><SelectValue placeholder={placeholder} /></SelectTrigger><SelectContent>{options.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent></Select></label> }
function Summary({ label, value }: { label: string; value: string }) { return <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-medium">{value || "—"}</p></div> }
