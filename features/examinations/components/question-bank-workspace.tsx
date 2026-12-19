"use client"

import { useMemo, useState } from "react"
import { BookOpenIcon, ChevronLeftIcon, ChevronRightIcon, CircleAlertIcon, PlusIcon, SearchIcon } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { PageHeader } from "@/components/shared/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuthorization, useInstitute } from "@/features/institutes"
import { useSubjectsList } from "@/features/subjects/hooks/use-subjects"
import type { AcademicSubject } from "@/features/subjects/types"
import { listAcademicQuestions } from "../api"
import { questionText, questionTypes, type AcademicQuestion } from "../questions"
import { QuestionEditorDialog } from "./question-editor-dialog"
import { ChoiceCards } from "./choice-cards"

const PAGE_SIZE = 20
const questionKeys = { list: (instituteId: string | null, subjectId: string) => ["academic-questions", instituteId, subjectId] as const }
const typeLabel = (value: string) => value === "single_choice" ? "Single correct" : "Multiple correct"

export function QuestionBankWorkspace() {
  const { instituteId, isReady } = useInstitute()
  const { hasPermission } = useAuthorization()
  const canManage = hasPermission("academic.exams.manage")
  const [search, setSearch] = useState("")
  const [subjectId, setSubjectId] = useState("all")
  const [type, setType] = useState("all")
  const [page, setPage] = useState(0)
  const [editorOpen, setEditorOpen] = useState(false)
  const [preview, setPreview] = useState<AcademicQuestion | null>(null)
  const subjectsQuery = useSubjectsList({ limit: 100, status: "active" })
  const subjects = subjectsQuery.data?.data.subjects ?? []
  const questionQuery = useQuery({
    queryKey: questionKeys.list(instituteId, subjectId),
    queryFn: ({ signal }) => listAcademicQuestions(instituteId!, subjectId === "all" ? undefined : subjectId, signal),
    enabled: Boolean(instituteId && isReady),
    staleTime: 20_000,
  })
  const filtered = useMemo(() => (questionQuery.data ?? []).filter((question) => {
    const text = `${questionText(question.content)} ${question.options.map((option) => questionText(option.content)).join(" ")}`.toLocaleLowerCase()
    return (!search.trim() || text.includes(search.trim().toLocaleLowerCase())) && (type === "all" || question.question_type === type)
  }), [questionQuery.data, search, type])
  const pageRows = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)

  return <div className="space-y-5">
    <PageHeader title="Question bank" description="Create and reuse multiple-choice questions across online examinations and practice tests." actions={canManage ? <Button onClick={() => setEditorOpen(true)}><PlusIcon/>Create question</Button> : null}/>
    <section aria-label="Question filters" className="flex flex-wrap gap-2 rounded-xl border bg-card p-3">
      <div className="relative min-w-[220px] flex-1 sm:max-w-sm"><SearchIcon className="absolute left-3 top-2.5 size-4 text-muted-foreground"/><Input className="pl-9" aria-label="Search questions" placeholder="Search questions" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0) }}/></div>
      {subjects.length + 1 < 6 ? <ChoiceCards legend="Subject filter" value={subjectId} options={[{ value: "all", label: "All subjects" }, ...subjects.map((subject) => ({ value: subject.id, label: subject.name }))]} onChange={(value) => { setSubjectId(value); setPage(0) }}/> : <Select value={subjectId} onValueChange={(value) => { setSubjectId(value ?? "all"); setPage(0) }}><SelectTrigger aria-label="Filter by subject" className="w-[180px]"><SelectValue>{subjectId === "all" ? "All subjects" : subjects.find((subject) => subject.id === subjectId)?.name ?? "All subjects"}</SelectValue></SelectTrigger><SelectContent><SelectItem value="all">All subjects</SelectItem>{subjects.map((subject) => <SelectItem key={subject.id} value={subject.id}>{subject.name}</SelectItem>)}</SelectContent></Select>}
      <ChoiceCards legend="Question type filter" value={type} options={[{ value: "all", label: "All types" }, ...questionTypes.map((value) => ({ value, label: typeLabel(value) }))]} onChange={(value) => { setType(value as typeof type); setPage(0) }}/>
      {(search || subjectId !== "all" || type !== "all") ? <Button variant="ghost" onClick={() => { setSearch(""); setSubjectId("all"); setType("all"); setPage(0) }}>Clear filters</Button> : null}
    </section>
    {!canManage ? <Alert variant="destructive"><CircleAlertIcon/><AlertTitle>Access restricted</AlertTitle><AlertDescription>Question bank access requires examination management permission.</AlertDescription></Alert> : questionQuery.isPending ? <div className="space-y-2">{Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="h-16 w-full"/>)}</div> : questionQuery.isError ? <Alert variant="destructive"><CircleAlertIcon/><AlertTitle>Questions could not be loaded</AlertTitle><AlertDescription className="flex flex-wrap items-center justify-between gap-2"><span>{questionQuery.error instanceof Error ? questionQuery.error.message : "Request failed."}</span><Button size="sm" variant="outline" onClick={() => void questionQuery.refetch()}>Retry</Button></AlertDescription></Alert> : filtered.length === 0 ? <div className="rounded-xl border border-dashed px-6 py-12 text-center"><BookOpenIcon className="mx-auto size-8 text-muted-foreground"/><h2 className="mt-3 font-semibold">{questionQuery.data?.length ? "No questions match these filters" : "No questions yet"}</h2><p className="mt-1 text-sm text-muted-foreground">{questionQuery.data?.length ? "Try a different search or clear the filters." : "Create a question to start building your reusable bank."}</p>{!questionQuery.data?.length ? <Button className="mt-4" onClick={() => setEditorOpen(true)}><PlusIcon/>Create question</Button> : null}</div> : <div className="overflow-hidden rounded-xl border">
      <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-sm"><thead className="bg-muted/50"><tr><th className="p-3 text-left font-medium">Question</th><th className="p-3 text-left font-medium">Subject</th><th className="p-3 text-left font-medium">Type</th><th className="p-3 text-right font-medium">Marks</th><th className="p-3 text-right font-medium">Action</th></tr></thead><tbody>{pageRows.map((question) => <tr key={question.id} className="border-t"><td className="max-w-[520px] p-3"><p className="line-clamp-2 font-medium">{questionText(question.content) || "Question content unavailable"}</p><p className="mt-1 line-clamp-1 text-xs text-muted-foreground">{question.options.map((option) => questionText(option.content)).filter(Boolean).join(" · ")}</p></td><td className="p-3">{subjects.find((subject) => subject.id === question.subject_id)?.name ?? "Subject"}</td><td className="p-3"><Badge variant="secondary">{typeLabel(question.question_type)}</Badge></td><td className="p-3 text-right tabular-nums">{question.default_marks}{question.default_negative_marks > 0 ? <span className="block text-xs text-muted-foreground">−{question.default_negative_marks} negative</span> : null}</td><td className="p-3 text-right"><Button size="sm" variant="outline" onClick={() => setPreview(question)}>Preview</Button></td></tr>)}</tbody></table></div>
      <div className="flex items-center justify-between border-t px-3 py-2 text-xs text-muted-foreground"><span>{page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, filtered.length)} of {filtered.length} questions{(questionQuery.data?.length ?? 0) >= 100 ? " · latest 100 loaded" : ""}</span><div className="flex gap-1"><Button aria-label="Previous page" size="icon-sm" variant="ghost" disabled={page === 0} onClick={() => setPage((value) => Math.max(0, value - 1))}><ChevronLeftIcon/></Button><Button aria-label="Next page" size="icon-sm" variant="ghost" disabled={(page + 1) * PAGE_SIZE >= filtered.length} onClick={() => setPage((value) => value + 1)}><ChevronRightIcon/></Button></div></div>
    </div>}
    <p className="text-xs text-muted-foreground">The backend returns at most 100 active questions per request. Search and pagination apply to the loaded results.</p>
    <QuestionEditorDialog open={editorOpen} onOpenChange={setEditorOpen} subjects={subjects} onCreated={() => { void questionQuery.refetch() }}/>
    <QuestionPreviewDialog question={preview} subject={subjects.find((subject) => subject.id === preview?.subject_id)} onOpenChange={(open) => { if (!open) setPreview(null) }}/>
  </div>
}

function QuestionPreviewDialog({ question, subject, onOpenChange }: { question: AcademicQuestion | null; subject?: AcademicSubject; onOpenChange: (open: boolean) => void }) {
  return <Dialog open={Boolean(question)} onOpenChange={onOpenChange}><DialogContent className="sm:max-w-xl"><DialogHeader><DialogTitle>Question preview</DialogTitle><DialogDescription>{subject?.name ?? "Subject"} · {question ? typeLabel(question.question_type) : ""}</DialogDescription></DialogHeader>{question ? <div className="space-y-3"><p className="font-medium">{questionText(question.content)}</p><ol className="space-y-2">{question.options.map((option, index) => <li key={option.id} className="rounded-md border px-3 py-2 text-sm"><span className="mr-2 text-muted-foreground">{String.fromCharCode(65 + index)}.</span>{questionText(option.content)}</li>)}</ol><div className="flex gap-4 text-xs text-muted-foreground"><span>{question.default_marks} marks</span><span>{question.default_negative_marks} negative marks</span></div>{question.explanation ? <p className="rounded-md bg-muted/50 p-3 text-sm"><span className="font-medium">Explanation: </span>{questionText(question.explanation)}</p> : null}<p className="text-xs text-muted-foreground">The question bank list does not return answer keys, so correct answers are not shown here.</p></div> : null}</DialogContent></Dialog>
}
