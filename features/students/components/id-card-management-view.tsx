"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useSearchParams } from "next/navigation"
import { CheckCircle2Icon, CreditCardIcon, PrinterIcon, SearchIcon } from "lucide-react"
import { toast } from "sonner"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { PageHeader } from "@/components/shared/page-header"
import { SectionCard } from "@/components/shared/section-card"
import { useAuthorization, useInstituteEntitlements } from "@/features/institutes"
import { useStudentsList } from "../hooks/use-students"
import { useIssueStudentIdCards, useReplaceStudentIdCard, useRevokeStudentIdCard, useStudentIdCards } from "../hooks/use-id-cards"
import { chunkStudentIdCardIds } from "../id-card-batching"
import { StudentIdCard, type IdCardCodeFormat } from "./student-id-card"
import type { Student } from "../types"
import type { StudentIdCardReady } from "../id-cards"

const PAGE_SIZE = 20
const fullName = (student: Student) => `${student.first_name} ${student.last_name ?? ""}`.trim()
const errorText = (error: unknown) => error instanceof Error ? error.message : "Could not complete the card request."

export function IdCardManagementView() {
  const searchParams = useSearchParams()
  const { isReady, canAccess } = useAuthorization()
  const { businessOperationsEnabled } = useInstituteEntitlements()
  const canRead = isReady && canAccess({ anyPermissions: ["student.profiles.read", "student.profiles.manage"] })
  const canManage = isReady && canAccess({ anyPermissions: ["student.profiles.manage"] }) && businessOperationsEnabled
  const [search, setSearch] = useState(searchParams.get("search") ?? "")
  const [status, setStatus] = useState<"all" | Student["status"]>("active")
  const [cardFilter, setCardFilter] = useState<"all" | "active" | "none">("all")
  const [offset, setOffset] = useState(0)
  const [selected, setSelected] = useState<string[]>([])
  const [cardByStudent, setCardByStudent] = useState<Record<string, StudentIdCardReady | null>>({})
  const [printCards, setPrintCards] = useState<StudentIdCardReady[]>([])
  const [activeStudent, setActiveStudent] = useState<Student | null>(null)
  const [format, setFormat] = useState<IdCardCodeFormat>("code128")
  const query = useStudentsList({ search: search || undefined, status: status === "all" ? undefined : status, limit: PAGE_SIZE, offset })
  const issue = useIssueStudentIdCards()
  const students = useMemo(() => query.data?.data.students ?? [], [query.data])
  const pageStudents = useMemo(() => students.filter((student) => {
    const hasActive = cardByStudent[student.id]?.card.status === "active"
    return cardFilter === "all" || (cardFilter === "active" ? hasActive : cardByStudent[student.id] === null)
  }), [students, cardByStudent, cardFilter])
  const selectablePageStudents = useMemo(() => pageStudents.filter((student) => Object.hasOwn(cardByStudent, student.id) && (student.status === "active" || cardByStudent[student.id]?.card.status === "active")), [pageStudents, cardByStudent])
  const setCardStatus = useCallback((studentId: string, card: StudentIdCardReady | null) => setCardByStudent((current) => current[studentId] === card ? current : { ...current, [studentId]: card }), [])

  useEffect(() => {
    if (!printCards.length) return
    const clear = () => setPrintCards([])
    window.addEventListener("afterprint", clear)
    const timer = window.setTimeout(() => window.print(), 100)
    return () => { window.clearTimeout(timer); window.removeEventListener("afterprint", clear) }
  }, [printCards])

  const toggle = (id: string) => setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])
  const togglePage = () => {
    const ids = selectablePageStudents.map((student) => student.id)
    const allChecked = ids.length > 0 && ids.every((id) => selected.includes(id))
    setSelected((current) => allChecked ? current.filter((id) => !ids.includes(id)) : Array.from(new Set([...current, ...ids])))
  }
  const issueSelected = async () => {
    const unchecked = selected.filter((id) => !Object.hasOwn(cardByStudent, id))
    if (unchecked.length) {
      toast.error(`Card status has not loaded for ${unchecked.length} selected student${unchecked.length === 1 ? "" : "s"}. Visit their page first.`)
      return
    }
    const eligible = selected.filter((id) => cardByStudent[id] === null)
    const alreadyIssued = selected.length - eligible.length
    if (!eligible.length) { toast.info("This student already has an active card. Use View card to print it again, or Replace to issue a new card."); return }
    let succeeded = 0
    let failure: unknown = null
    for (const batch of chunkStudentIdCardIds(eligible)) {
      try {
        const issued = await issue.mutateAsync(batch)
        succeeded += issued.length
        setCardByStudent((current) => ({ ...current, ...Object.fromEntries(issued.map((item) => [item.student.id, item])) }))
      } catch (error) { failure = error; break }
    }
    if (succeeded) setSelected((current) => current.filter((id) => !eligible.slice(0, succeeded).includes(id)))
    if (failure) toast.error(`Issued ${succeeded} of ${eligible.length} eligible cards in batches of up to 100. The next batch failed: ${errorText(failure)} Selected remaining students can be retried.`)
    else toast.success(`Issued ${succeeded} card${succeeded === 1 ? "" : "s"}${alreadyIssued ? `; skipped ${alreadyIssued} student${alreadyIssued === 1 ? "" : "s"} who already have an active card` : ""}.`)
  }
  const printSelected = () => {
    const cards = selected.map((id) => cardByStudent[id]).filter((card): card is StudentIdCardReady => Boolean(card?.card.status === "active" && card.card.card_token))
    if (!cards.length) { toast.info("Select students with active cards to print."); return }
    setPrintCards(cards)
  }
  const print = (card: StudentIdCardReady) => setPrintCards([card])
  const total = query.data?.pagination.total ?? 0
  const selectedEligibleCount = selected.filter((id) => cardByStudent[id] === null).length
  const selectedIssuedCount = selected.filter((id) => cardByStudent[id]?.card.status === "active").length
  const page = Math.floor(offset / PAGE_SIZE) + 1
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return <div className="space-y-5">
    <style jsx global>{`.student-id-card{width:85.60mm;height:53.98mm;box-sizing:border-box;border:.25mm solid #999;padding:3.5mm;display:flex;gap:3mm;align-items:center;overflow:hidden;font:9pt Arial,sans-serif;color:#111;background:#fff;break-inside:avoid}.student-id-card-photo{position:relative;width:20mm;height:26mm;flex:none;background:#eee}.student-id-card-photo img{width:20mm;height:26mm;object-fit:cover}.student-id-card-photo-fallback{width:20mm;height:26mm;display:flex;align-items:center;justify-content:center;color:#333;font-size:16pt}.student-id-card-photo-fallback.hidden{display:none}.student-id-card-content{min-width:0;flex:1}.student-id-card-brand{display:flex;align-items:center;gap:2mm;font-size:8pt;font-weight:600}.student-id-card-brand img{max-width:10mm;max-height:8mm;object-fit:contain}.student-id-card-name{font-size:12pt;font-weight:700;margin-top:1mm}.student-id-card-code{font:8pt monospace;margin-top:.5mm}.student-id-card-symbols{display:flex;align-items:center;justify-content:space-between;gap:1mm;height:10mm;margin-top:.5mm}.student-id-card-barcode{max-width:40mm;max-height:10mm}.student-id-card-barcode-wrap{min-width:0;flex:1}.student-id-card-barcode-error{display:none;font-size:6pt}.student-id-card-barcode[data-error=true]{display:none}.student-id-card-barcode[data-error=true]+.student-id-card-barcode-error{display:block}.student-id-card-token{font:5.5pt monospace;overflow-wrap:anywhere;margin-top:.5mm}.student-id-card.preview{width:min(100%,85.60mm);height:53.98mm}`}</style>
    <PageHeader title="Student ID cards" description="Issue, preview and print cards for authorized institute students." />
    {!canRead ? <Alert variant="destructive"><AlertTitle>Access denied</AlertTitle><AlertDescription>You don’t have permission to view student cards.</AlertDescription></Alert> : <SectionCard title="Student cards" description="Selections stay checked while you move through pages. Each backend issuance request is atomic and limited to 100 students.">
      <div className="space-y-4">
        <div className="flex flex-wrap items-end gap-2">
          <div className="relative min-w-56 flex-1"><SearchIcon className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"/><Input className="pl-8" placeholder="Search name, phone or student code" value={search} onChange={(event) => { setSearch(event.target.value); setOffset(0) }} aria-label="Search students" /></div>
          <label className="grid gap-1 text-xs text-muted-foreground">Student status<select className="h-9 rounded-md border bg-background px-2 text-sm text-foreground" value={status} onChange={(event) => { setStatus(event.target.value as typeof status); setOffset(0) }}><option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="archived">Archived</option></select></label>
          <label className="grid gap-1 text-xs text-muted-foreground">Card status on this page<select className="h-9 rounded-md border bg-background px-2 text-sm text-foreground" value={cardFilter} onChange={(event) => setCardFilter(event.target.value as typeof cardFilter)}><option value="all">All card statuses</option><option value="active">Active card</option><option value="none">No active card</option></select></label>
          <label className="grid gap-1 text-xs text-muted-foreground">Print format<select className="h-9 rounded-md border bg-background px-2 text-sm text-foreground" value={format} onChange={(event) => setFormat(event.target.value as IdCardCodeFormat)}><option value="code128">Code 128</option><option value="qr">QR</option><option value="both">Code 128 + QR</option></select></label>
          <Button disabled={!canManage || !selectedEligibleCount || issue.isPending} onClick={() => void issueSelected()}><CreditCardIcon/>{issue.isPending ? "Issuing…" : selectedEligibleCount ? `Issue ${selectedEligibleCount} ${selectedEligibleCount === 1 ? "card" : "cards"}` : "No cards to issue"}</Button>
          <Button variant="outline" disabled={!selected.some((id) => cardByStudent[id]?.card.status === "active")} onClick={printSelected}><PrinterIcon/>Print selected</Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-muted/40 px-3 py-2 text-xs text-muted-foreground"><span>Search by name, phone or student code. Card status is checked as you browse.</span><span>Print code: {format === "code128" ? "Code 128" : format === "qr" ? "QR" : "Code 128 + QR"} · this session</span></div>
        {selectedIssuedCount > 0 && selectedEligibleCount === 0 ? <Alert className="border-brand/30 bg-brand/5"><CheckCircle2Icon className="text-brand"/><AlertTitle>Card already issued</AlertTitle><AlertDescription>{selectedIssuedCount === 1 ? "This student already has an active card." : `These ${selectedIssuedCount} students already have active cards.`} Use <span className="font-medium">View card</span> to print the current card, or choose <span className="font-medium">Replace</span> only when a new card is needed.</AlertDescription></Alert> : selectedIssuedCount > 0 ? <p className="text-xs text-muted-foreground">{selectedIssuedCount} selected {selectedIssuedCount === 1 ? "student already has" : "students already have"} a card and will be skipped. Only students without an active card will receive one.</p> : null}
        {!businessOperationsEnabled ? <Alert><AlertDescription>Issuing, replacing or revoking cards requires an active subscription. Viewing and printing existing active cards remain available.</AlertDescription></Alert> : null}
        {query.isPending ? <p className="p-8 text-center text-sm text-muted-foreground">Loading students…</p> : query.isError ? <Alert variant="destructive"><AlertTitle>Couldn’t load students</AlertTitle><AlertDescription>{errorText(query.error)}</AlertDescription></Alert> : !pageStudents.length ? <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">No students match these filters.</p> : <div className="overflow-x-auto rounded-lg border"><table className="w-full text-sm"><thead className="bg-muted/50"><tr><th className="p-3"><Checkbox checked={selectablePageStudents.length > 0 && selectablePageStudents.every((student) => selected.includes(student.id))} disabled={!canManage || !selectablePageStudents.length} onCheckedChange={togglePage} aria-label="Select eligible visible students"/></th><th className="p-3 text-left">Student</th><th className="p-3 text-left">Status</th><th className="p-3 text-left">Card</th></tr></thead><tbody>{pageStudents.map((student) => <StudentCardRow key={student.id} student={student} checked={selected.includes(student.id)} canManage={canManage} onToggle={() => toggle(student.id)} onSelect={() => setActiveStudent(student)} onCardStatus={setCardStatus}/>)}</tbody></table></div>}
        <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted-foreground">{total ? `${offset + 1}–${Math.min(offset + PAGE_SIZE, total)} of ${total} students` : "0 students"} · {selected.length} selected across pages</p><div className="flex items-center gap-2"><Button size="sm" variant="outline" disabled={offset === 0 || query.isFetching} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>Previous</Button><span className="text-sm text-muted-foreground">Page {page} of {pageCount}</span><Button size="sm" variant="outline" disabled={offset + PAGE_SIZE >= total || query.isFetching} onClick={() => setOffset(offset + PAGE_SIZE)}>Next</Button></div></div>
      </div>
    </SectionCard>}
    {activeStudent ? <CardDetails student={activeStudent} canManage={canManage} format={format} onClose={() => setActiveStudent(null)} onPrint={print}/> : null}
    <PrintableCards cards={printCards} format={format}/>
  </div>
}

function StudentCardRow({ student, checked, canManage, onToggle, onSelect, onCardStatus }: { student: Student; checked: boolean; canManage: boolean; onToggle: () => void; onSelect: () => void; onCardStatus: (studentId: string, card: StudentIdCardReady | null) => void }) {
  const cards = useStudentIdCards(student.id)
  const current = cards.data?.find((item) => item.card.status === "active") ?? null
  useEffect(() => { if (cards.data) onCardStatus(student.id, current) }, [cards.data, current, onCardStatus, student.id])
  return <tr className="border-t transition-colors hover:bg-muted/25">
    <td className="w-10 p-3"><Checkbox checked={checked} disabled={!canManage || cards.isPending || cards.isError || (student.status !== "active" && !current)} onCheckedChange={onToggle} aria-label={`Select ${fullName(student)}`}/></td>
    <td className="p-3"><div className="font-medium">{fullName(student)}</div><div className="mt-0.5 text-xs text-muted-foreground"><span className="font-mono">{student.student_code}</span>{student.phone ? <span> · {student.phone}</span> : null}</div></td>
    <td className="p-3"><Badge variant="outline" className="capitalize">{student.status}</Badge></td>
    <td className="p-3">{cards.isPending ? <span className="text-xs text-muted-foreground">Checking…</span> : cards.isError ? <span className="text-xs text-destructive" title={errorText(cards.error)}>Couldn’t check card</span> : current ? <div className="flex flex-wrap items-center gap-2"><Badge className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">Issued</Badge><Button size="sm" variant="outline" onClick={onSelect}>View card</Button></div> : <Badge variant="secondary">Not issued</Badge>}</td>
  </tr>
}

function CardDetails({ student, canManage, format, onClose, onPrint }: { student: Student; canManage: boolean; format: IdCardCodeFormat; onClose: () => void; onPrint: (card: StudentIdCardReady) => void }) {
  const cards = useStudentIdCards(student.id)
  const replace = useReplaceStudentIdCard(student.id)
  const revoke = useRevokeStudentIdCard(student.id)
  const active = cards.data?.find((item) => item.card.status === "active")
  const old = cards.data?.filter((item) => item.card.status !== "active") ?? []
  const replaceCard = async () => { if (!active || !window.confirm(`Replace ${fullName(student)}’s card? The current scanner identifier will stop working immediately.`)) return; try { await replace.mutateAsync(active.card.id); toast.success("Card replaced. The previous identifier is invalid.") } catch (error) { toast.error(errorText(error)) } }
  const revokeCard = async () => { if (!active || !window.confirm(`Revoke ${fullName(student)}’s card? Its scanner identifier will stop working immediately.`)) return; const reason = window.prompt("Reason for revoking this card"); if (!reason?.trim()) return; try { await revoke.mutateAsync({ cardId: active.card.id, reason: reason.trim() }); toast.success("Card revoked.") } catch (error) { toast.error(errorText(error)) } }
  return <Dialog open onOpenChange={(open) => { if (!open) onClose() }}>
    <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-xl">
      <DialogHeader className="pr-7">
        <DialogTitle className="text-lg">{fullName(student)}’s ID card</DialogTitle>
        <DialogDescription>View the issued card or print it again. Reprinting keeps the same scanner number.</DialogDescription>
      </DialogHeader>
      {cards.isPending ? <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Loading card details…</div> : cards.isError ? <Alert variant="destructive"><AlertTitle>Couldn’t load this card</AlertTitle><AlertDescription>{errorText(cards.error)}</AlertDescription></Alert> : active ? <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2"><div><p className="text-xs text-muted-foreground">Permanent student code</p><p className="font-mono text-sm font-medium">{active.student.student_code}</p></div><Badge className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">Active card</Badge></div>
        <div className="flex justify-center overflow-x-auto rounded-lg border bg-muted/20 p-4"><StudentIdCard item={active} format={format} className="preview shrink-0"/></div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"><span>Card size: CR80 · 85.60 × 53.98 mm</span><span>Print format: {format === "code128" ? "Code 128" : format === "qr" ? "QR" : "Code 128 + QR"}</span></div>
      </div> : <div className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">There is no active card for this student. Select the student in the list and choose <span className="font-medium text-foreground">Issue card</span>.</div>}
      {!cards.isPending && !cards.isError && old.length ? <section className="space-y-2"><h3 className="text-sm font-medium">Previous cards</h3>{old.map((item) => <div key={item.card.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm"><span>Issued {new Date(item.card.issued_at).toLocaleDateString()}{item.card.revocation_reason ? ` · ${item.card.revocation_reason}` : ""}</span><Badge variant="secondary">Revoked</Badge></div>)}</section> : null}
      <DialogFooter className="flex-wrap border-t pt-3">
        <Button variant="outline" onClick={onClose}>Close</Button>
        {active ? <><Button variant="destructive" disabled={!canManage || revoke.isPending} onClick={() => void revokeCard()}>Revoke</Button><Button variant="outline" disabled={!canManage || replace.isPending} onClick={() => void replaceCard()}>Replace</Button><Button onClick={() => onPrint(active)}><PrinterIcon/>Print / reprint</Button></> : null}
      </DialogFooter>
    </DialogContent>
  </Dialog>
}

function PrintableCards({ cards, format }: { cards: StudentIdCardReady[]; format: IdCardCodeFormat }) {
  if (!cards.length) return null
  return <><style jsx global>{`@page{size:A4 portrait;margin:10mm}@page card{size:85.60mm 53.98mm;margin:0}.id-card-print-root{display:none}.student-id-card{width:85.60mm;height:53.98mm;box-sizing:border-box;border:.25mm solid #999;padding:3.5mm;display:flex;gap:3mm;align-items:center;overflow:hidden;font:9pt Arial,sans-serif;color:#111;background:#fff;break-inside:avoid}.student-id-card-photo{position:relative;width:20mm;height:26mm;flex:none;background:#eee}.student-id-card-photo img{width:20mm;height:26mm;object-fit:cover}.student-id-card-photo-fallback{width:20mm;height:26mm;display:flex;align-items:center;justify-content:center;color:#333;font-size:16pt}.student-id-card-photo-fallback.hidden{display:none}.student-id-card-content{min-width:0;flex:1}.student-id-card-brand{display:flex;align-items:center;gap:2mm;font-size:8pt;font-weight:600}.student-id-card-brand img{max-width:10mm;max-height:8mm;object-fit:contain}.student-id-card-name{font-size:12pt;font-weight:700;margin-top:1mm}.student-id-card-code{font:8pt monospace;margin-top:.5mm}.student-id-card-symbols{display:flex;align-items:center;justify-content:space-between;gap:1mm;height:10mm;margin-top:.5mm}.student-id-card-barcode{max-width:40mm;max-height:10mm}.student-id-card-barcode-wrap{min-width:0;flex:1}.student-id-card-barcode-error{display:none;font-size:6pt}.student-id-card-barcode[data-error=true]{display:none}.student-id-card-barcode[data-error=true]+.student-id-card-barcode-error{display:block}.student-id-card-token{font:5.5pt monospace;overflow-wrap:anywhere;margin-top:.5mm}.student-id-card.preview{width:min(100%,85.60mm);height:53.98mm}.id-card-print-root.multi{display:none}@media print{body *{visibility:hidden!important}.id-card-print-root,.id-card-print-root *{visibility:visible!important}.id-card-print-root{display:block!important;position:fixed!important;inset:0 auto auto 0!important;width:100%!important;background:white!important;color:#111!important}.id-card-print-root.single{page:card}.id-card-print-root.multi{padding:0}.id-card-print-grid{display:grid;grid-template-columns:repeat(2,85.60mm);gap:5mm;align-content:start}.id-card-print-root.single .id-card-print-grid{display:block}.id-card-print-root.single .student-id-card{height:53.98mm;width:85.60mm}}`}</style><div className={`id-card-print-root ${cards.length === 1 ? "single" : "multi"}`}><div className="id-card-print-grid">{cards.filter((item) => item.card.status === "active" && item.card.card_token).map((item) => <StudentIdCard key={item.card.id} item={item} format={format}/>)}</div></div></>
}
