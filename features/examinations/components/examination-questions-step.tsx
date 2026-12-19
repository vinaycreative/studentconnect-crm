"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowDownIcon, ArrowUpIcon, BookOpenIcon, CircleAlertIcon, PlusIcon, SearchIcon, Trash2Icon } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { useInstitute } from "@/features/institutes"
import type { AcademicSubject } from "@/features/subjects/types"
import { listAcademicQuestions } from "../api"
import { questionText, type AcademicQuestion } from "../questions"
import { QuestionEditorDialog } from "./question-editor-dialog"
import { ChoiceCards, RequiredMark } from "./choice-cards"

export type ExamQuestionDraft = { question: AcademicQuestion; marks: string; negativeMarks: string }
export type ExamQuestionMap = Record<string, ExamQuestionDraft[]>
const questionKeys = { list: (instituteId: string | null, subjectId: string) => ["academic-questions", instituteId, subjectId] as const }

export function ExaminationQuestionsStep({ subjects, selectedSubjectIds, value, onChange, fieldErrors = {} }: {
  subjects: AcademicSubject[]
  selectedSubjectIds: string[]
  value: ExamQuestionMap
  onChange: (value: ExamQuestionMap) => void
  fieldErrors?: Record<string, string>
}) {
  const { instituteId, isReady } = useInstitute()
  const subjectRows = subjects.filter((subject) => selectedSubjectIds.includes(subject.id))
  const [subjectId, setSubjectId] = useState(subjectRows[0]?.id ?? "")
  const [pickerOpen, setPickerOpen] = useState(false)
  const [editorOpen, setEditorOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const currentSubjectId = subjectRows.some((subject) => subject.id === subjectId) ? subjectId : subjectRows[0]?.id ?? ""
  const current = value[currentSubjectId] ?? []
  const bankQuery = useQuery({
    queryKey: questionKeys.list(instituteId, currentSubjectId),
    queryFn: ({ signal }) => listAcademicQuestions(instituteId!, currentSubjectId, signal),
    enabled: Boolean(instituteId && isReady && currentSubjectId),
    staleTime: 20_000,
  })
  const available = (bankQuery.data ?? []).filter((question) => {
    const selected = (value[currentSubjectId] ?? []).some((item) => item.question.id === question.id)
    const questionSearch = questionText(question.content).toLocaleLowerCase()
    return !selected && (!search.trim() || questionSearch.includes(search.trim().toLocaleLowerCase()))
  })
  const allQuestions = Object.values(value).flat()
  const totalMarks = allQuestions.reduce((sum, item) => sum + (Number(item.marks) || 0), 0)

  function appendQuestions(questions: AcademicQuestion[]) {
    const additions = questions.filter((question) => !current.some((item) => item.question.id === question.id)).map((question) => ({ question, marks: String(question.default_marks), negativeMarks: String(question.default_negative_marks) }))
    if (additions.length) onChange({ ...value, [currentSubjectId]: [...current, ...additions] })
  }

  function updateQuestion(index: number, patch: Partial<Pick<ExamQuestionDraft, "marks" | "negativeMarks">>) {
    onChange({ ...value, [currentSubjectId]: current.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item) })
  }

  function moveQuestion(index: number, direction: -1 | 1) {
    const target = index + direction
    if (target < 0 || target >= current.length) return
    const reordered = [...current]
    const [item] = reordered.splice(index, 1)
    reordered.splice(target, 0, item)
    onChange({ ...value, [currentSubjectId]: reordered })
  }

  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h2 className="font-semibold">Questions</h2><p className="text-sm text-muted-foreground">Choose questions for each subject paper. Your changes stay in this creation flow until you save.</p></div>
      {subjectRows.length < 6 ? <ChoiceCards legend="Subject paper" value={currentSubjectId} required options={subjectRows.map((subject) => ({ value: subject.id, label: subject.name, description: fieldErrors[`questions-${subject.id}`] ? "Question required before publishing" : `${(value[subject.id] ?? []).length} questions` }))} onChange={(next) => { setSubjectId(next); setSearch(""); setSelectedIds([]) }} error={fieldErrors[`questions-${currentSubjectId}`]}/> : <label className="grid min-w-48 gap-1 text-xs text-muted-foreground"><span>Subject paper<RequiredMark/></span><Select value={currentSubjectId} onValueChange={(next) => { setSubjectId(next ?? ""); setSearch(""); setSelectedIds([]) }}><SelectTrigger><SelectValue placeholder="Choose a subject">{subjectRows.find((subject) => subject.id === currentSubjectId)?.name ?? "Choose a subject"}</SelectValue></SelectTrigger><SelectContent>{subjectRows.map((subject) => <SelectItem key={subject.id} value={subject.id}>{subject.name}</SelectItem>)}</SelectContent></Select></label>}
    </div>
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
      <section className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">{subjects.find((subject) => subject.id === currentSubjectId)?.name ?? "Subject"} · {current.length} {current.length === 1 ? "question" : "questions"}</h3><div className="flex gap-2"><Button variant="outline" size="sm" onClick={() => setPickerOpen(true)}><BookOpenIcon/>Add from question bank</Button><Button size="sm" onClick={() => setEditorOpen(true)}><PlusIcon/>Create question</Button></div></div>
        {!current.length ? <div className={`rounded-lg border border-dashed p-8 text-center ${fieldErrors[`questions-${currentSubjectId}`] ? "border-destructive/60 bg-destructive/5" : ""}`}><BookOpenIcon className="mx-auto size-7 text-muted-foreground"/><p className="mt-2 text-sm font-medium">No questions added to this paper</p><p className="mt-1 text-xs text-muted-foreground">Choose existing questions or create a new one.</p>{fieldErrors[`questions-${currentSubjectId}`] ? <p role="alert" className="mt-2 text-sm text-destructive">{fieldErrors[`questions-${currentSubjectId}`]}</p> : null}</div> : <ol className="divide-y rounded-lg border">{current.map((item, index) => <li key={item.question.id} className="flex items-start gap-3 p-3">
          <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-md bg-muted text-xs font-semibold">{index + 1}</span>
          <div className="min-w-0 flex-1"><p className="line-clamp-2 text-sm font-medium">{questionText(item.question.content)}</p><div className="mt-1 flex flex-wrap gap-1.5"><Badge variant="secondary">{item.question.question_type === "single_choice" ? "Single correct" : "Multiple correct"}</Badge><span className="text-xs text-muted-foreground">{item.question.options.length} options</span></div><details className="mt-2"><summary className="cursor-pointer text-xs text-muted-foreground">Show options</summary><ul className="mt-2 space-y-1">{item.question.options.map((option, optionIndex) => <li key={option.id} className="text-xs"><span className="mr-1 text-muted-foreground">{String.fromCharCode(65 + optionIndex)}.</span>{questionText(option.content)}</li>)}</ul></details></div>
          <div className="grid w-28 shrink-0 gap-2"><label className="grid gap-1 text-[11px] text-muted-foreground"><span>Marks<RequiredMark/></span><Input aria-label={`Question ${index + 1} marks`} aria-invalid={!Number.isFinite(Number(item.marks)) || !(Number(item.marks) > 0)} className="h-7 px-2 text-xs" type="number" min="0.01" step="0.01" value={item.marks} onChange={(event) => updateQuestion(index, { marks: event.target.value })}/>{!Number.isFinite(Number(item.marks)) || !(Number(item.marks) > 0) ? <span className="text-destructive">Enter a positive value.</span> : null}</label><label className="grid gap-1 text-[11px] text-muted-foreground"><span>Negative marks<RequiredMark/></span><Input aria-label={`Question ${index + 1} negative marks`} aria-invalid={item.negativeMarks.trim() === "" || !Number.isFinite(Number(item.negativeMarks)) || Number(item.negativeMarks) < 0} className="h-7 px-2 text-xs" type="number" min="0" step="0.01" value={item.negativeMarks} onChange={(event) => updateQuestion(index, { negativeMarks: event.target.value })}/>{item.negativeMarks.trim() === "" || !Number.isFinite(Number(item.negativeMarks)) || Number(item.negativeMarks) < 0 ? <span className="text-destructive">Enter zero or more.</span> : null}</label></div>
          <div className="flex shrink-0 flex-col"><Button variant="ghost" size="icon-sm" aria-label={`Move question ${index + 1} up`} disabled={index === 0} onClick={() => moveQuestion(index, -1)}><ArrowUpIcon/></Button><Button variant="ghost" size="icon-sm" aria-label={`Move question ${index + 1} down`} disabled={index === current.length - 1} onClick={() => moveQuestion(index, 1)}><ArrowDownIcon/></Button><Button variant="ghost" size="icon-sm" aria-label={`Remove question ${index + 1}`} onClick={() => onChange({ ...value, [currentSubjectId]: current.filter((_, itemIndex) => itemIndex !== index) })}><Trash2Icon className="text-destructive"/></Button></div>
        </li>)}</ol>}
      </section>
      <aside className="h-fit rounded-lg border p-3"><h3 className="font-semibold">Question summary</h3><dl className="mt-3 divide-y text-sm"><div className="flex justify-between py-2"><dt className="text-muted-foreground">Total questions</dt><dd className="font-medium tabular-nums">{allQuestions.length}</dd></div><div className="flex justify-between py-2"><dt className="text-muted-foreground">Single correct</dt><dd className="font-medium tabular-nums">{allQuestions.filter((item) => item.question.question_type === "single_choice").length}</dd></div><div className="flex justify-between py-2"><dt className="text-muted-foreground">Multiple correct</dt><dd className="font-medium tabular-nums">{allQuestions.filter((item) => item.question.question_type === "multiple_choice").length}</dd></div><div className="flex justify-between py-2"><dt className="text-muted-foreground">Maximum marks</dt><dd className="font-medium tabular-nums">{totalMarks.toFixed(2)}</dd></div><div className="flex justify-between py-2"><dt className="text-muted-foreground">Negative marks</dt><dd className="font-medium tabular-nums">{allQuestions.reduce((sum, item) => sum + (Number(item.negativeMarks) || 0), 0).toFixed(2)}</dd></div></dl><div className="mt-3 border-t pt-2"><h4 className="text-xs font-medium">By subject</h4>{subjectRows.map((subject) => { const rows = value[subject.id] ?? []; return <div key={subject.id} className="flex justify-between gap-2 py-1.5 text-xs"><span className="truncate text-muted-foreground">{subject.name}</span><span className="shrink-0 tabular-nums">{rows.length} · {rows.reduce((sum, item) => sum + (Number(item.marks) || 0), 0).toFixed(2)} marks</span></div> })}</div><p className="mt-2 text-[11px] text-muted-foreground">Score totals use the marks entered above; the backend validates publication.</p></aside>
    </div>
    <Dialog open={pickerOpen} onOpenChange={(open) => { setPickerOpen(open); if (!open) { setSearch(""); setSelectedIds([]) } }}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl"><DialogHeader><DialogTitle>Choose from question bank</DialogTitle><DialogDescription>Questions already on this paper are hidden from the list.</DialogDescription></DialogHeader>
        <div className="relative"><SearchIcon className="absolute left-3 top-2.5 size-4 text-muted-foreground"/><Input className="pl-9" aria-label="Search bank questions" placeholder="Search questions" value={search} onChange={(event) => setSearch(event.target.value)}/></div>
        {bankQuery.isPending ? <div className="space-y-2">{Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-14 w-full"/>)}</div> : bankQuery.isError ? <Alert variant="destructive"><CircleAlertIcon/><AlertTitle>Question bank could not be loaded</AlertTitle><AlertDescription className="flex items-center justify-between gap-2"><span>{bankQuery.error instanceof Error ? bankQuery.error.message : "Request failed."}</span><Button size="sm" variant="outline" onClick={() => void bankQuery.refetch()}>Retry</Button></AlertDescription></Alert> : !available.length ? <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">No matching questions for this subject.</p> : <div className="max-h-[46vh] overflow-y-auto rounded-lg border">{available.map((question) => <label key={question.id} className="flex cursor-pointer items-start gap-3 border-b p-3 last:border-0 hover:bg-muted/30"><input type="checkbox" className="mt-1 size-4 accent-primary" checked={selectedIds.includes(question.id)} onChange={(event) => setSelectedIds((current) => event.target.checked ? [...current, question.id] : current.filter((id) => id !== question.id))}/><span className="min-w-0 flex-1"><span className="block line-clamp-2 text-sm font-medium">{questionText(question.content)}</span><span className="mt-1 block text-xs text-muted-foreground">{question.question_type === "single_choice" ? "Single correct" : "Multiple correct"} · {question.default_marks} marks</span></span></label>)}</div>}
        <DialogFooter><span className="mr-auto self-center text-xs text-muted-foreground">{selectedIds.length} selected</span><Button variant="outline" onClick={() => setPickerOpen(false)}>Cancel</Button><Button disabled={!selectedIds.length} onClick={() => { appendQuestions((bankQuery.data ?? []).filter((question) => selectedIds.includes(question.id))); setPickerOpen(false); setSearch(""); setSelectedIds([]) }}>Add selected</Button></DialogFooter>
      </DialogContent>
    </Dialog>
    <QuestionEditorDialog key={currentSubjectId} open={editorOpen} onOpenChange={setEditorOpen} subjects={subjects} initialSubjectId={currentSubjectId} onCreated={(question) => { appendQuestions([question]); void bankQuery.refetch() }}/>
  </div>
}
