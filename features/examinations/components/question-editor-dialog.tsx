"use client"

import { useState } from "react"
import { CheckIcon, CircleAlertIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { ChoiceCards, OptionalMark, RequiredMark } from "./choice-cards"
import type { AcademicSubject } from "@/features/subjects/types"
import { createAcademicQuestion } from "../api"
import { questionCreatePayloadSchema, type AcademicQuestion, type QuestionType } from "../questions"
import { useInstitute } from "@/features/institutes"

type OptionDraft = { id: string; text: string }

export function QuestionEditorDialog({ open, onOpenChange, subjects, initialSubjectId, onCreated }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  subjects: AcademicSubject[]
  initialSubjectId?: string
  onCreated?: (question: AcademicQuestion) => void
}) {
  const { instituteId } = useInstitute()
  const [type, setType] = useState<QuestionType>("single_choice")
  const [subjectId, setSubjectId] = useState(initialSubjectId ?? "")
  const [prompt, setPrompt] = useState("")
  const [options, setOptions] = useState<OptionDraft[]>(() => Array.from({ length: 4 }, () => ({ id: crypto.randomUUID(), text: "" })))
  const [correctIds, setCorrectIds] = useState<string[]>([])
  const [explanation, setExplanation] = useState("")
  const [marks, setMarks] = useState("1")
  const [negativeMarks, setNegativeMarks] = useState("0")
  const [error, setError] = useState("")
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [markingOpen, setMarkingOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  function changeType(value: QuestionType) {
    setType(value)
    setCorrectIds((current) => value === "single_choice" ? current.slice(0, 1) : current)
  }

  function markCorrect(id: string, checked: boolean) {
    setCorrectIds((current) => type === "single_choice" ? [id] : checked ? [...current, id] : current.filter((item) => item !== id))
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")
    if (!instituteId) return
    const input = {
      subject_id: subjectId,
      question_type: type,
      content: { text: prompt.trim() },
      options: options.map((option) => ({ id: option.id, content: { text: option.text.trim() } })),
      correct_option_ids: correctIds,
      ...(explanation.trim() ? { explanation: { text: explanation.trim() } } : {}),
      default_marks: Number(marks),
      default_negative_marks: Number(negativeMarks),
    }
    const parsed = questionCreatePayloadSchema.safeParse(input)
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {}
      if (!subjectId) nextErrors.subject = "Choose a subject."
      if (!prompt.trim()) nextErrors.prompt = "Enter the question."
      if (options.some((option) => !option.text.trim())) nextErrors.options = "Fill in every option or remove any unused option."
      if (!correctIds.length) nextErrors.correct = "Choose the correct answer."
      if (!(Number(marks) > 0) || Number(marks) > 999999.99) nextErrors.marks = "Enter a value from 0.01 to 999,999.99."
      if (!(Number(negativeMarks) >= 0) || Number(negativeMarks) > 999999.99) nextErrors.negativeMarks = "Enter a value from zero to 999,999.99."
      setFieldErrors(nextErrors)
      if (!Object.keys(nextErrors).length) setError(parsed.error.issues[0]?.message ?? "Check the question details.")
      return
    }
    setFieldErrors({})
    setSaving(true)
    try {
      const question = await createAcademicQuestion(instituteId, parsed.data)
      onCreated?.(question)
      setPrompt("")
      setOptions(Array.from({ length: 4 }, () => ({ id: crypto.randomUUID(), text: "" })))
      setCorrectIds([])
      setExplanation("")
      setMarks("1")
      setNegativeMarks("0")
      onOpenChange(false)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The question could not be saved.")
    } finally {
      setSaving(false)
    }
  }

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>Create question</DialogTitle>
        <DialogDescription>Fields marked * are required. The explanation can be left blank.</DialogDescription>
      </DialogHeader>
      <form onSubmit={(event) => void submit(event)} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          {subjects.length < 6 ? <div className="sm:col-span-2"><ChoiceCards legend="Subject" value={subjectId} required options={subjects.map((subject) => ({ value: subject.id, label: subject.name }))} onChange={(value) => { setSubjectId(value); setFieldErrors((current) => ({ ...current, subject: "" })) }} error={fieldErrors.subject}/></div> : <label className="grid gap-1.5 text-sm font-medium"><span>Subject<RequiredMark/></span>
            <Select value={subjectId} onValueChange={(value) => { setSubjectId(value ?? ""); setFieldErrors((current) => ({ ...current, subject: "" })) }}>
              <SelectTrigger><SelectValue placeholder="Choose a subject">{subjects.find((subject) => subject.id === subjectId)?.name ?? "Choose a subject"}</SelectValue></SelectTrigger>
              <SelectContent>{subjects.map((subject) => <SelectItem key={subject.id} value={subject.id}>{subject.name}</SelectItem>)}</SelectContent>
            </Select>
            {fieldErrors.subject ? <span className="text-xs font-normal text-destructive">{fieldErrors.subject}</span> : null}
          </label>}
          <div className="sm:col-span-2"><ChoiceCards legend="Answer type" value={type} required options={[{ value: "single_choice", label: "Single correct", description: "Students choose one answer." }, { value: "multiple_choice", label: "Multiple correct", description: "Students choose every correct answer." }]} onChange={(value) => changeType(value as QuestionType)}/></div>
        </div>
        <label className="grid gap-1.5 text-sm font-medium"><span>Question<RequiredMark/></span>
          <Textarea aria-invalid={Boolean(fieldErrors.prompt)} rows={3} value={prompt} onChange={(event) => { setPrompt(event.target.value); setFieldErrors((current) => ({ ...current, prompt: "" })) }} placeholder="Write the question" maxLength={10000}/>
          {fieldErrors.prompt ? <span className="text-xs font-normal text-destructive">{fieldErrors.prompt}</span> : null}
        </label>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Answer options<RequiredMark/><span className="ml-2 text-xs font-normal text-muted-foreground">{type === "single_choice" ? "Choose one correct answer." : "Choose all correct answers."} Remove any unused option.</span></legend>
          {options.map((option, index) => <div key={option.id} className="flex items-center gap-2">
            <input aria-label={`Option ${index + 1} is correct`} aria-invalid={Boolean(fieldErrors.correct)} type={type === "single_choice" ? "radio" : "checkbox"} checked={correctIds.includes(option.id)} onChange={(event) => { markCorrect(option.id, event.target.checked); setFieldErrors((current) => ({ ...current, correct: "" })) }} className="size-4 accent-primary"/>
            <span className="w-6 text-xs text-muted-foreground">{String.fromCharCode(65 + index)}.</span>
            <Input aria-label={`Option ${index + 1}`} aria-invalid={Boolean(fieldErrors.options && !option.text.trim())} value={option.text} onChange={(event) => { setOptions((current) => current.map((item) => item.id === option.id ? { ...item, text: event.target.value } : item)); setFieldErrors((current) => ({ ...current, options: "" })) }} placeholder={`Option ${String.fromCharCode(65 + index)}`}/>
            {correctIds.includes(option.id) ? <CheckIcon aria-label="Correct answer" className="size-4 shrink-0 text-emerald-600"/> : null}
            <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove option ${index + 1}`} disabled={options.length <= 2} onClick={() => { setOptions((current) => current.filter((item) => item.id !== option.id)); setCorrectIds((current) => current.filter((item) => item !== option.id)) }}><Trash2Icon/></Button>
          </div>)}
          <Button type="button" variant="outline" size="sm" disabled={options.length >= 10} onClick={() => setOptions((current) => [...current, { id: crypto.randomUUID(), text: "" }])}><PlusIcon/>Add option</Button>
          {fieldErrors.options ? <p role="alert" className="text-xs text-destructive">{fieldErrors.options}</p> : null}
          {fieldErrors.correct ? <p role="alert" className="text-xs text-destructive">{fieldErrors.correct}</p> : null}
        </fieldset>
        <details open={markingOpen || Boolean(fieldErrors.marks || fieldErrors.negativeMarks)} onToggle={(event) => setMarkingOpen(event.currentTarget.open)} className="rounded-lg border px-3 py-2">
          <summary className="cursor-pointer text-sm font-medium">Marking and explanation · marks required, explanation optional</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-xs text-muted-foreground"><span>Marks<RequiredMark/></span><Input aria-invalid={Boolean(fieldErrors.marks)} type="number" min="0.01" max="999999.99" step="0.01" value={marks} onChange={(event) => { setMarks(event.target.value); setFieldErrors((current) => ({ ...current, marks: "" })) }}/>{fieldErrors.marks ? <span className="text-destructive">{fieldErrors.marks}</span> : null}</label>
            <label className="grid gap-1 text-xs text-muted-foreground"><span>Negative marks<RequiredMark/></span><Input aria-invalid={Boolean(fieldErrors.negativeMarks)} type="number" min="0" max="999999.99" step="0.01" value={negativeMarks} onChange={(event) => { setNegativeMarks(event.target.value); setFieldErrors((current) => ({ ...current, negativeMarks: "" })) }}/>{fieldErrors.negativeMarks ? <span className="text-destructive">{fieldErrors.negativeMarks}</span> : null}</label>
            <label className="grid gap-1 text-xs text-muted-foreground sm:col-span-2"><span>Explanation<OptionalMark/></span><Textarea rows={2} value={explanation} onChange={(event) => setExplanation(event.target.value)} placeholder="Explain the answer"/></label>
          </div>
        </details>
        {error ? <p role="alert" className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-2 text-sm text-destructive"><CircleAlertIcon className="mt-0.5 size-4 shrink-0"/>{error}</p> : null}
        <DialogFooter><Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button><Button type="submit" disabled={saving || subjects.length === 0}>{saving ? "Saving…" : "Create question"}</Button></DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
}
