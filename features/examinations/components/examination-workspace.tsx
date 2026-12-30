"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { useQueries, useQuery } from "@tanstack/react-query"
import { CalendarDaysIcon, ChevronLeftIcon, ChevronRightIcon, CircleAlertIcon, ClipboardListIcon, FileTextIcon, MonitorPlayIcon, PlusIcon, SearchIcon, UsersIcon } from "lucide-react"
import { ResourceQuotaBadge } from "@/features/subscriptions"
import { PageHeader } from "@/components/shared/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { useAuthorization, useInstitute } from "@/features/institutes"
import { useBatchesList } from "@/features/batches/hooks/use-batches"
import { useCoursesList } from "@/features/courses/hooks/use-courses"
import { getCourseSubjects } from "@/features/courses/api"
import { courseQueryKeys } from "@/features/courses/keys"
import { listExams } from "../api"
import { examinationKeys } from "../keys"
import { examStatuses, examTypes, type Exam, type ExamListParams, type ExamPurpose } from "../schema"
import { instituteDateTimeToIso } from "@/features/lectures/date-utils"
import { ExaminationQuestionsStep, type ExamQuestionMap } from "./examination-questions-step"
import { ChoiceCards, OptionalMark, RequiredMark } from "./choice-cards"

const PAGE_SIZE = 20
const readable = (value: string) => value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
const purposeOf = (exam: Exam): ExamPurpose => exam.configuration?.purpose ?? "offline"
const purposeLabel = (purpose: ExamPurpose) => purpose === "competitive" ? "Online competitive" : purpose === "practice" ? "Practice test" : "Offline"
function stateBadge(status: string) {
  const styles: Record<string, string> = { scheduled: "bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300", in_progress: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300", completed: "bg-muted text-muted-foreground", cancelled: "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300" }
  return <Badge variant="outline" className={styles[status] ?? ""}>{readable(status)}</Badge>
}

export function ExaminationWorkspace({ create = false }: { create?: boolean }) {
  const { instituteId, isReady } = useInstitute()
  const { hasPermission } = useAuthorization()
  const canManage = hasPermission("academic.exams.manage")
  const batchOptions = useBatchesList({ limit: 100, status: "active" })
  const courseOptions = useCoursesList({ limit: 100, status: "active" })
  const [purpose, setPurpose] = useState<"all" | ExamPurpose>("all")
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("all")
  const [examType, setExamType] = useState("all")
  const [courseId, setCourseId] = useState("all")
  const [batchId, setBatchId] = useState("all")
  const [startFrom, setStartFrom] = useState("")
  const [startThrough, setStartThrough] = useState("")
  const [offset, setOffset] = useState(0)
  const params = useMemo<ExamListParams>(() => ({ limit: PAGE_SIZE, offset, ...(search.trim() ? { search: search.trim() } : {}), ...(status !== "all" ? { status: status as ExamListParams["status"] } : {}), ...(examType !== "all" ? { exam_type: examType as ExamListParams["exam_type"] } : {}), ...(courseId !== "all" ? { course_id: courseId } : {}), ...(batchId !== "all" ? { batch_id: batchId } : {}), ...(startFrom ? { start_from: startFrom } : {}), ...(startThrough ? { start_through: startThrough } : {}) }), [offset, search, status, examType, courseId, batchId, startFrom, startThrough])
  const query = useQuery({ queryKey: examinationKeys.list(instituteId, params), queryFn: ({ signal }) => listExams(instituteId!, params, signal), enabled: Boolean(instituteId && isReady), staleTime: 20_000 })
  const router = useRouter()
  const rows = query.data?.data.exams ?? []
  const filtered = rows.filter((exam) => purpose === "all" || purposeOf(exam) === purpose)
  const total = query.data?.pagination.total ?? 0
  if (create) return <ExaminationCreateFlow />

  return <div className="space-y-5">
    <PageHeader title="Examinations" description="Plan offline papers and online learning assessments in one place." actions={<div className="flex flex-wrap items-center gap-2"><ResourceQuotaBadge featureKey="examinations.limit" label="Examinations" />{canManage ? <Button onClick={() => router.push("/examinations/new")}><PlusIcon />Create examination</Button> : null}</div>} />
    <div className="flex flex-wrap gap-1 border-b" role="tablist" aria-label="Examination purpose">
      {(["all", "offline", "competitive", "practice"] as const).map((item) => <Button key={item} role="tab" aria-selected={purpose === item} variant={purpose === item ? "secondary" : "ghost"} onClick={() => { setPurpose(item); setOffset(0) }}>{item === "all" ? "All examinations" : item === "competitive" ? "Online competitive" : item === "practice" ? "Practice tests" : "Offline"}</Button>)}
    </div>
    <section aria-label="Examination filters" className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3">
      <div className="relative min-w-[190px] flex-1 sm:max-w-[260px]"><SearchIcon className="absolute left-3 top-2.5 size-4 text-muted-foreground"/><Input aria-label="Search examinations" className="pl-9" placeholder="Search examinations" value={search} onChange={(e) => { setSearch(e.target.value); setOffset(0) }}/></div>
      <Select value={examType} onValueChange={(value) => { setExamType(value ?? "all"); setOffset(0) }}><SelectTrigger aria-label="Examination category" className="w-[140px]"><SelectValue placeholder="All types"/></SelectTrigger><SelectContent><SelectItem value="all">All types</SelectItem>{examTypes.map((value) => <SelectItem key={value} value={value}>{readable(value)}</SelectItem>)}</SelectContent></Select>
      <Select value={status} onValueChange={(value) => { setStatus(value ?? "all"); setOffset(0) }}><SelectTrigger aria-label="Status" className="w-[130px]"><SelectValue placeholder="All statuses"/></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem>{examStatuses.map((value) => <SelectItem key={value} value={value}>{readable(value)}</SelectItem>)}</SelectContent></Select>
      <Select value={courseId} onValueChange={(value) => { setCourseId(value ?? "all"); setOffset(0) }}><SelectTrigger aria-label="Course" className="w-[140px]"><SelectValue placeholder="All courses"/></SelectTrigger><SelectContent><SelectItem value="all">All courses</SelectItem>{(courseOptions.data?.data.courses ?? []).map((course) => <SelectItem key={course.id} value={course.id}>{course.name}</SelectItem>)}</SelectContent></Select>
      <Select value={batchId} onValueChange={(value) => { setBatchId(value ?? "all"); setOffset(0) }}><SelectTrigger aria-label="Batch" className="w-[140px]"><SelectValue placeholder="All batches"/></SelectTrigger><SelectContent><SelectItem value="all">All batches</SelectItem>{(batchOptions.data?.data.batches ?? []).map((batch) => <SelectItem key={batch.id} value={batch.id}>{batch.name}</SelectItem>)}</SelectContent></Select>
      <label className="sr-only" htmlFor="exam-start-from">Starts from</label><Input id="exam-start-from" aria-label="Starts from" className="w-[145px]" type="date" value={startFrom} onChange={(e) => { setStartFrom(e.target.value); setOffset(0) }}/>
      <label className="sr-only" htmlFor="exam-start-through">Starts through</label><Input id="exam-start-through" aria-label="Starts through" className="w-[145px]" type="date" value={startThrough} onChange={(e) => { setStartThrough(e.target.value); setOffset(0) }}/>
      <Button variant="ghost" className="shrink-0" onClick={() => { setSearch(""); setStatus("all"); setExamType("all"); setCourseId("all"); setBatchId("all"); setStartFrom(""); setStartThrough(""); setOffset(0) }}>Clear filters</Button>
    </section>
    {query.isPending ? <div className="space-y-2">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-20 w-full"/>)}</div> : query.isError ? <Alert variant="destructive"><CircleAlertIcon/><AlertTitle>Examinations could not be loaded</AlertTitle><AlertDescription className="flex flex-wrap items-center justify-between gap-2"><span>{query.error instanceof Error ? query.error.message : "Request failed."}</span><Button size="sm" variant="outline" onClick={() => void query.refetch()}>Retry</Button></AlertDescription></Alert> : !filtered.length ? <div className="rounded-xl border border-dashed px-6 py-12 text-center"><ClipboardListIcon className="mx-auto size-8 text-muted-foreground"/><h2 className="mt-3 font-semibold">{rows.length && purpose === "all" ? "No examinations match these filters" : purpose === "competitive" ? "No online competitive examinations" : purpose === "practice" ? "No practice tests" : purpose === "offline" ? "No offline examinations" : "No examinations yet"}</h2><p className="mt-1 text-sm text-muted-foreground">{rows.length && purpose === "all" ? "Clear a filter or try another search." : "Create an examination to set its audience and schedule."}</p>{canManage && !rows.length ? <Button className="mt-4" onClick={() => router.push("/examinations/new")}><PlusIcon/>Create examination</Button> : null}</div> : <div className="overflow-x-auto rounded-xl border"><table className="w-full min-w-[780px] text-sm"><thead className="bg-muted/50"><tr><th className="p-3 text-left font-medium">Examination</th><th className="p-3 text-left font-medium">Type</th><th className="p-3 text-left font-medium">Batches</th><th className="p-3 text-left font-medium">Schedule / availability</th><th className="p-3 text-left font-medium">Status</th><th className="p-3 text-right font-medium">Action</th></tr></thead><tbody>{filtered.map((exam) => <tr key={exam.id} className="border-t hover:bg-muted/20"><td className="p-3"><button className="flex items-start gap-2 text-left" onClick={() => router.push(`/examinations/${exam.id}`)}><span className="mt-0.5 rounded-md bg-muted p-1.5">{purposeOf(exam) === "offline" ? <FileTextIcon className="size-4"/> : <MonitorPlayIcon className="size-4"/>}</span><span><span className="block font-medium hover:underline">{exam.name}</span><span className="text-xs text-muted-foreground">{readable(exam.exam_type)}</span></span></button></td><td className="p-3">{purposeLabel(purposeOf(exam))}</td><td className="p-3"><span className="flex items-center gap-1"><UsersIcon className="size-3.5 text-muted-foreground"/>{exam.batches.length ? exam.batches.map((b) => b.name).join(", ") : "No batches"}</span></td><td className="p-3"><span className="flex items-center gap-1"><CalendarDaysIcon className="size-3.5 text-muted-foreground"/>{exam.configuration ? `${new Date(exam.configuration.availability_starts_at).toLocaleString()} – ${new Date(exam.configuration.availability_ends_at).toLocaleString()}` : exam.start_date === exam.end_date ? exam.start_date : `${exam.start_date} – ${exam.end_date}`}</span></td><td className="p-3">{stateBadge(exam.status)}</td><td className="p-3 text-right"><Button size="sm" variant="outline" onClick={() => router.push(`/examinations/${exam.id}`)}>View details</Button></td></tr>)}</tbody></table><div className="flex items-center justify-between border-t px-3 py-2 text-xs text-muted-foreground"><span>{total ? purpose === "all" ? `${offset + 1}–${Math.min(offset + PAGE_SIZE, total)} of ${total}` : `${filtered.length} matching on this page · ${total} total` : "0 examinations"}</span><div className="flex gap-1"><Button aria-label="Previous page" size="icon-sm" variant="ghost" disabled={!offset} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}><ChevronLeftIcon/></Button><Button aria-label="Next page" size="icon-sm" variant="ghost" disabled={offset + PAGE_SIZE >= total} onClick={() => setOffset(offset + PAGE_SIZE)}><ChevronRightIcon/></Button></div></div></div>}
  </div>
}

function ExaminationCreateFlow() {
  const { instituteId, isReady, activeInstitute } = useInstitute()
  const { hasPermission } = useAuthorization()
  const canManage = hasPermission("academic.exams.manage")
  const router = useRouter()
  const [step, setStep] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [kind, setKind] = useState<ExamPurpose>("offline")
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [category, setCategory] = useState("unit_test")
  const [batchBranch, setBatchBranch] = useState("all")
  const [batchCourse, setBatchCourse] = useState("all")
  const [selectedBatches, setSelectedBatches] = useState<string[]>([])
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>([])
  const [marks, setMarks] = useState<Record<string, { max: string; pass: string; starts: string; ends: string; instructions: string }>>({})
  const [duration, setDuration] = useState("")
  const [attempts, setAttempts] = useState("1")
  const [shuffleQuestions, setShuffleQuestions] = useState(false)
  const [shuffleOptions, setShuffleOptions] = useState(false)
  const [availabilityStart, setAvailabilityStart] = useState("")
  const [availabilityEnd, setAvailabilityEnd] = useState("")
  const [resultVisibility, setResultVisibility] = useState("immediate_score")
  const [answerVisibility, setAnswerVisibility] = useState("after_submission")
  const [rankingsEnabled, setRankingsEnabled] = useState(false)
  const [rankingScopes, setRankingScopes] = useState<Array<"batch" | "branch" | "institute">>(["batch"])
  const [rankingVisibility, setRankingVisibility] = useState<"private" | "own_rank" | "full_leaderboard">("private")
  const [rewardName, setRewardName] = useState("")
  const [rewardFrom, setRewardFrom] = useState("1")
  const [rewardThrough, setRewardThrough] = useState("1")
  const [rewardScope, setRewardScope] = useState<"batch" | "branch" | "institute">("batch")
  const [rewardScopeId, setRewardScopeId] = useState("")
  const [questionsBySubject, setQuestionsBySubject] = useState<ExamQuestionMap>({})
  const batches = useQuery({ queryKey: ["exam-options", instituteId, "batches"], queryFn: async () => { const { listBatches } = await import("@/features/batches/api"); return listBatches(instituteId!, { limit: 100, status: "active" }) }, enabled: Boolean(instituteId && isReady) })
  const subjects = useQuery({ queryKey: ["exam-options", instituteId, "subjects"], queryFn: async () => { const { listSubjects } = await import("@/features/subjects/api"); return listSubjects(instituteId!, { limit: 100, status: "active" }) }, enabled: Boolean(instituteId && isReady) })
  const isOnline = kind !== "offline"
  const finalStep = isOnline ? 3 : 2
  const batchRows = batches.data?.data.batches ?? []
  const branchRows = [...new Map(batchRows.map((batch) => [batch.branch_id, batch.branch])).values()]
  const courseRows = [...new Map(batchRows.filter((batch) => batchBranch === "all" || batch.branch_id === batchBranch).map((batch) => [batch.course_id, batch.course])).values()]
  const visibleBatchRows = batchRows.filter((batch) => (batchBranch === "all" || batch.branch_id === batchBranch) && (batchCourse === "all" || batch.course_id === batchCourse))
  const allSubjectRows = subjects.data?.data.subjects ?? []
  const selectedCourseIds = [...new Set(batchRows.filter((batch) => selectedBatches.includes(batch.id)).map((batch) => batch.course_id))]
  const courseSubjectQueries = useQueries({ queries: selectedCourseIds.map((courseId) => ({ queryKey: courseQueryKeys.subjects(instituteId, courseId), queryFn: ({ signal }) => getCourseSubjects(instituteId!, courseId, { signal }), enabled: Boolean(instituteId && isReady), staleTime: 30_000 })) })
  const subjectMappingsLoading = selectedCourseIds.length > 0 && courseSubjectQueries.some((query) => query.isPending)
  const compatibleSubjectIds = new Set(selectedCourseIds.length && courseSubjectQueries.every((query) => query.data) ? courseSubjectQueries.map((query) => query.data?.subjects.map((subject) => subject.subject_id) ?? []).reduce((shared, next) => shared.filter((id) => next.includes(id))) : allSubjectRows.map((subject) => subject.id))
  const subjectRows = allSubjectRows.filter((subject) => compatibleSubjectIds.has(subject.id))
  const incompatibleSubjectIds = selectedSubjects.filter((subjectId) => !compatibleSubjectIds.has(subjectId))
  const selectedQuestionRows = Object.values(questionsBySubject).flat()
  const selectedQuestionMarks = selectedQuestionRows.reduce((sum, item) => sum + (Number(item.marks) || 0), 0)
  const selectedQuestionNegativeMarks = selectedQuestionRows.reduce((sum, item) => sum + (Number(item.negativeMarks) || 0), 0)
  const configuredDates = (isOnline ? [availabilityStart, availabilityEnd] : selectedSubjects.flatMap((id) => [marks[id]?.starts ?? "", marks[id]?.ends ?? ""]))
    .filter(Boolean).map((value) => value.slice(0, 10)).sort()
  const examStartDate = configuredDates[0] ?? ""
  const examEndDate = configuredDates.at(-1) ?? ""
  const updateMarks = (subjectId: string, patch: Partial<{ max: string; pass: string; starts: string; ends: string; instructions: string }>) => {
    setMarks((current) => ({ ...current, [subjectId]: { ...(current[subjectId] ?? { max: "100", pass: "", starts: "", ends: "", instructions: "" }), ...patch } }))
    setFieldErrors((current) => {
      const next = { ...current }
      for (const key of Object.keys(patch)) delete next[`paper-${subjectId}-${key}`]
      return next
    })
  }

  function validateStep(stepToValidate: number) {
    const nextErrors: Record<string, string> = {}
    if (stepToValidate === 0) {
      if (!name.trim()) nextErrors.name = "Enter an examination name."
      if (!selectedBatches.length) nextErrors.batches = "Choose at least one participating batch."
      if (!selectedSubjects.length) nextErrors.subjects = "Choose at least one subject."
    }
    if (stepToValidate === 1 && kind === "offline") {
      for (const id of selectedSubjects) {
        const paper = marks[id] ?? { max: "100", pass: "", starts: "", ends: "", instructions: "" }
        const label = subjectRows.find((subject) => subject.id === id)?.name ?? "Subject paper"
        if (!(Number(paper.max) > 0)) nextErrors[`paper-${id}-max`] = `${label}: maximum marks must be greater than zero.`
        if (paper.pass.trim() && (!(Number(paper.pass) >= 0) || Number(paper.pass) > Number(paper.max))) nextErrors[`paper-${id}-pass`] = `${label}: passing marks must be from zero to maximum marks.`
        if (!paper.starts) nextErrors[`paper-${id}-starts`] = `${label}: choose a start time.`
        if (!paper.ends) nextErrors[`paper-${id}-ends`] = `${label}: choose an end time.`
        if (paper.starts && paper.ends && paper.ends <= paper.starts) nextErrors[`paper-${id}-ends`] = `${label}: end time must be after start time.`
      }
    }
    if (stepToValidate === 1 && isOnline) {
      if (!availabilityStart) nextErrors.availabilityStart = "Choose when the exam becomes available."
      if (!availabilityEnd) nextErrors.availabilityEnd = "Choose when availability ends."
      if (availabilityStart && availabilityEnd && availabilityEnd <= availabilityStart) nextErrors.availabilityEnd = "End time must be after start time."
      if (duration.trim() && (!/^\d+$/.test(duration) || Number(duration) < 1)) nextErrors.duration = "Enter a whole number greater than zero, or leave it blank."
      if (kind === "practice" && (!/^\d+$/.test(attempts) || Number(attempts) < 0)) nextErrors.attempts = "Enter zero for unlimited attempts or a whole number above zero."
    }
    setFieldErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  async function save(publish: boolean) {
    setError("")
    if (!canManage) { setError("You need examination management permission to create an examination."); return }
    if (!instituteId) return
    if (!validateStep(0)) { setStep(0); return }
    if (!validateStep(1)) { setStep(1); return }
    if (!examStartDate || !examEndDate || examEndDate < examStartDate) { setStep(1); setError("Set a valid schedule or availability date range."); return }
    try {
      if (isOnline) {
        const start = instituteDateTimeToIso(availabilityStart, activeInstitute?.timezone ?? "UTC")
        const end = instituteDateTimeToIso(availabilityEnd, activeInstitute?.timezone ?? "UTC")
        if (end <= start) throw new Error("Availability must end after it starts.")
      }
      for (const id of selectedSubjects) {
        const paper = marks[id] ?? { max: "100", pass: "", starts: "", ends: "", instructions: "" }
        const max = Number(paper.max)
        const pass = paper.pass.trim() ? Number(paper.pass) : null
        if (!Number.isFinite(max) || max <= 0 || pass !== null && (!Number.isFinite(pass) || pass < 0 || pass > max)) throw new Error("Paper marks must be valid; passing marks cannot exceed the maximum.")
        if (!isOnline) {
          const start = instituteDateTimeToIso(paper.starts, activeInstitute?.timezone ?? "UTC")
          const end = instituteDateTimeToIso(paper.ends, activeInstitute?.timezone ?? "UTC")
          if (end <= start) throw new Error("Each paper must end after it starts.")
        }
      }
      if (rewardName.trim() && (Number(rewardFrom) < 1 || Number(rewardThrough) < Number(rewardFrom) || !rankingScopes.includes(rewardScope))) throw new Error("Reward ranks must be valid and the reward scope must be enabled for rankings.")
    } catch (cause) { setStep(isOnline ? 1 : 1); setError(cause instanceof Error ? cause.message : "Review the configuration and try again."); return }
    if (kind === "competitive" && rankingsEnabled && rewardName.trim()) {
      const rewardErrors: Record<string, string> = {}
      if (!Number.isInteger(Number(rewardFrom)) || Number(rewardFrom) < 1) rewardErrors.rewardFrom = "Enter a whole rank of 1 or higher."
      if (!Number.isInteger(Number(rewardThrough)) || Number(rewardThrough) < Number(rewardFrom)) rewardErrors.rewardThrough = "Enter a whole rank at or above the starting rank."
      if (!rankingScopes.includes(rewardScope)) rewardErrors.rewardScope = "Enable this ranking scope before assigning a reward."
      if (rewardScope !== "institute" && !rewardScopeId) rewardErrors.rewardTarget = `Choose the ${rewardScope} for this reward.`
      if (Object.keys(rewardErrors).length) { setFieldErrors(rewardErrors); setError(Object.values(rewardErrors).join(" ")); setStep(1); return }
    }
    if (isOnline && publish && selectedSubjects.some((subjectId) => !questionsBySubject[subjectId]?.length)) {
      setFieldErrors(Object.fromEntries(selectedSubjects.filter((subjectId) => !questionsBySubject[subjectId]?.length).map((subjectId) => [`questions-${subjectId}`, "Add at least one question to this paper before publishing."])))
      setStep(2)
      return
    }
    if (isOnline && selectedSubjects.some((subjectId) => (questionsBySubject[subjectId] ?? []).some((item) => !Number.isFinite(Number(item.marks)) || Number(item.marks) <= 0 || !Number.isFinite(Number(item.negativeMarks)) || Number(item.negativeMarks) < 0))) { setStep(2); setError("Question marks must be positive, and negative marks cannot be below zero."); return }
    setSaving(true)
    try {
      const { createExam, setExamBatches, setExamPapers, setExamConfiguration, setExamRankings, createExamReward, transitionExam, setPaperQuestions, publishOnlineExam } = await import("../api")
      const exam = await createExam(instituteId, { name: name.trim(), description: description.trim() || null, exam_type: category as typeof examTypes[number], start_date: examStartDate, end_date: examEndDate })
      await setExamBatches(instituteId, exam.id, selectedBatches)
      const papers = selectedSubjects.map((id, index) => {
        const subject = subjectRows.find((entry) => entry.id === id)
        const config = marks[id] ?? { max: "100", pass: "", starts: "", ends: "", instructions: "" }
        const timezone = activeInstitute?.timezone ?? "UTC"
        return { subject_id: id, title: subject?.name ?? "Subject paper", max_marks: Number(config.max), passing_marks: config.pass.trim() ? Number(config.pass) : null, starts_at: config.starts ? instituteDateTimeToIso(config.starts, timezone) : isOnline ? instituteDateTimeToIso(availabilityStart, timezone) : null, ends_at: config.ends ? instituteDateTimeToIso(config.ends, timezone) : isOnline ? instituteDateTimeToIso(availabilityEnd, timezone) : null, instructions: config.instructions.trim() || null, sort_order: index }
      })
      const savedPapers = await setExamPapers(instituteId, exam.id, papers)
      if (isOnline) await setExamConfiguration(instituteId, exam.id, { purpose: kind, availability_starts_at: instituteDateTimeToIso(availabilityStart, activeInstitute?.timezone ?? "UTC"), availability_ends_at: instituteDateTimeToIso(availabilityEnd, activeInstitute?.timezone ?? "UTC"), duration_minutes: duration ? Number(duration) : null, max_attempts: kind === "competitive" ? 1 : Number(attempts), shuffle_questions: shuffleQuestions, shuffle_options: shuffleOptions, result_visibility: resultVisibility as "immediate_score" | "after_closing" | "after_publication", answer_visibility: answerVisibility as "after_submission" | "after_closing" | "after_publication" | "never" })
      if (kind === "competitive" && rankingsEnabled) {
        if (!rankingScopes.length) throw new Error("Select at least one ranking scope.")
        await setExamRankings(instituteId, exam.id, { enabled: true, scopes: rankingScopes, visibility: rankingVisibility })
        if (rewardName.trim()) {
          const scopeId = rewardScope === "batch" ? rewardScopeId : rewardScope === "branch" ? batchRows.find((batch) => selectedBatches.includes(batch.id) && batch.branch_id === rewardScopeId)?.branch_id : undefined
          if (rewardScope !== "institute" && !scopeId) throw new Error("Choose a batch or branch for the reward.")
          const rewardInput = { scope_type: rewardScope, ...(scopeId ? { scope_id: scopeId } : {}), rank_from: Number(rewardFrom), rank_through: Number(rewardThrough), name: rewardName.trim() }
          await createExamReward(instituteId, exam.id, rewardInput)
        }
      }
      if (isOnline) {
        for (const [index, subjectId] of selectedSubjects.entries()) {
          const selected = questionsBySubject[subjectId] ?? []
          if (!selected.length) continue
          const paper = savedPapers.papers.find((entry) => entry.subject_id === subjectId) ?? savedPapers.papers[index]
          if (!paper?.id) throw new Error("A subject paper could not be found to save its questions.")
          await setPaperQuestions(instituteId, exam.id, paper.id, selected.map((item, question_order) => ({ question_id: item.question.id, question_order, marks: Number(item.marks), negative_marks: Number(item.negativeMarks) })))
        }
      }
      if (publish) {
        if (isOnline) await publishOnlineExam(instituteId, exam.id)
        else await transitionExam(instituteId, exam.id, "schedule")
      }
      router.push(`/examinations/${exam.id}`)
    } catch (cause) { setError(cause instanceof Error ? cause.message : "The examination could not be saved.") }
    finally { setSaving(false) }
  }

  if (!canManage) return <Alert variant="destructive"><CircleAlertIcon/><AlertTitle>Access restricted</AlertTitle><AlertDescription>Examination management permission is required to create examinations.</AlertDescription></Alert>
  return <div className="mx-auto w-full max-w-6xl space-y-5">
    <PageHeader title="Create examination" description="Set the audience and assessment details, then review before saving." actions={<Button variant="outline" onClick={() => router.push("/examinations")}>Cancel</Button>} />
    <nav aria-label="Creation steps" className="mx-auto flex w-full max-w-4xl items-center justify-between px-2">
      {(isOnline ? ["Details", "Configuration", "Questions", "Review & Publish"] : ["Details", "Configuration", "Review & Publish"]).map((label, index, labels) => <div key={label} className="flex flex-1 items-center last:flex-none">
        <button type="button" aria-current={step === index ? "step" : undefined} onClick={() => { setError(""); setStep(index) }} className="flex shrink-0 items-center gap-2 text-sm">
          <span className={`grid size-8 place-items-center rounded-full border text-xs font-semibold ${step === index ? "border-primary bg-primary text-primary-foreground" : step > index ? "border-primary bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>{step > index ? "✓" : index + 1}</span>
          <span className={step === index ? "font-semibold text-foreground" : "text-muted-foreground"}>{label}</span>
        </button>
        {index < labels.length - 1 ? <span aria-hidden="true" className={`mx-3 h-px min-w-5 flex-1 ${step > index ? "bg-primary" : "bg-border"}`} /> : null}
      </div>)}
    </nav>
    {error ? <Alert variant="destructive"><CircleAlertIcon/><AlertDescription>{error}</AlertDescription></Alert> : null}
    <section className="space-y-5 rounded-xl border bg-card p-4 sm:p-6">
      <p className="text-xs text-muted-foreground"><RequiredMark/> Required field <span className="ml-3">Fields marked optional can be left blank.</span></p>
      {step === 0 ? <div className="grid gap-6 md:grid-cols-[16rem_minmax(0,1fr)]">
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-semibold">Examination type <span className="text-destructive">*</span></legend>
          {(["offline", "competitive", "practice"] as const).map((option) => <button key={option} type="button" aria-pressed={kind === option} onClick={() => setKind(option)} className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${kind === option ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted/40"}`}>
            <span className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-full ${kind === option ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>{option === "offline" ? <FileTextIcon className="size-4"/> : option === "competitive" ? <MonitorPlayIcon className="size-4"/> : <ClipboardListIcon className="size-4"/>}</span>
            <span><span className="block text-sm font-semibold">{option === "offline" ? "Offline Examination" : option === "competitive" ? "Online Competitive Examination" : "Practice Test"}</span><span className="mt-1 block text-xs leading-5 text-muted-foreground">{option === "offline" ? "Traditional exam with manual marks entry." : option === "competitive" ? "Timed MCQ exam with automatic evaluation and rankings." : "Flexible practice with repeat attempts and immediate feedback."}</span></span>
          </button>)}
        </fieldset>
        <div className="min-w-0 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-sm font-medium"><span>Examination name<RequiredMark/></span><Input aria-invalid={Boolean(fieldErrors.name)} required maxLength={200} value={name} onChange={(e) => { setName(e.target.value); setFieldErrors((current) => ({ ...current, name: "" })) }} placeholder="e.g. Monthly Test - March"/>{fieldErrors.name ? <span className="text-xs font-normal text-destructive">{fieldErrors.name}</span> : null}</label>
            <label className="grid gap-1.5 text-sm font-medium"><span>Category<RequiredMark/></span><Select value={category} onValueChange={(v) => setCategory(v ?? "unit_test")}><SelectTrigger className="w-full"><SelectValue>{readable(category)}</SelectValue></SelectTrigger><SelectContent>{examTypes.map((value) => <SelectItem key={value} value={value}>{readable(value)}</SelectItem>)}</SelectContent></Select></label>
          </div>
          <label className="grid gap-1.5 text-sm font-medium"><span>Description / instructions<OptionalMark/></span><Textarea maxLength={4000} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Share guidance for students"/></label>
          <div className="grid gap-4 sm:grid-cols-2">
            {branchRows.length + 1 < 6 ? <div><ChoiceCards legend="Branch filter" value={batchBranch} options={[{ value: "all", label: "All branches" }, ...branchRows.map((branch) => ({ value: branch.id, label: branch.name }))]} onChange={(value) => { setBatchBranch(value); setBatchCourse("all") }} layout="inline"/><p className="mt-1 text-xs text-muted-foreground">Optional</p></div> : <label className="grid gap-1.5 text-sm font-medium"><span>Branch<OptionalMark/></span><Select value={batchBranch} onValueChange={(value) => { setBatchBranch(value ?? "all"); setBatchCourse("all") }}><SelectTrigger className="w-full"><SelectValue placeholder="All branches"/></SelectTrigger><SelectContent><SelectItem value="all">All branches</SelectItem>{branchRows.map((branch) => <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>)}</SelectContent></Select></label>}
            {courseRows.length + 1 < 6 ? <div><ChoiceCards legend="Course filter" value={batchCourse} options={[{ value: "all", label: "All courses" }, ...courseRows.map((course) => ({ value: course.id, label: course.name }))]} onChange={setBatchCourse} layout="inline"/><p className="mt-1 text-xs text-muted-foreground">Optional</p></div> : <label className="grid gap-1.5 text-sm font-medium"><span>Course<OptionalMark/></span><Select value={batchCourse} onValueChange={(value) => setBatchCourse(value ?? "all")}><SelectTrigger className="w-full"><SelectValue placeholder="All courses"/></SelectTrigger><SelectContent><SelectItem value="all">All courses</SelectItem>{courseRows.map((course) => <SelectItem key={course.id} value={course.id}>{course.name}</SelectItem>)}</SelectContent></Select></label>}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <fieldset aria-describedby={fieldErrors.batches ? "exam-batches-error" : undefined} className="min-w-0 rounded-lg border p-3"><div className="mb-2 flex items-center justify-between gap-2"><legend className="text-sm font-semibold">Participating batches<RequiredMark/></legend><Badge variant="secondary">{selectedBatches.length} selected</Badge></div>{batches.isPending ? <Skeleton className="h-24 w-full"/> : batches.isError ? <p role="alert" className="text-sm text-destructive">Could not load batches: {batches.error.message}</p> : <div className="max-h-44 space-y-1 overflow-y-auto">{visibleBatchRows.map((batch) => <label key={batch.id} className="flex cursor-pointer items-start gap-2 rounded-md p-2 text-sm hover:bg-muted/50"><input type="checkbox" className="mt-1 accent-primary" checked={selectedBatches.includes(batch.id)} onChange={() => { setSelectedBatches((current) => current.includes(batch.id) ? current.filter((id) => id !== batch.id) : [...current, batch.id]); setFieldErrors((current) => ({ ...current, batches: "" })) }}/><span><span className="block font-medium">{batch.name}</span><span className="text-xs text-muted-foreground">{batch.course.name} · {batch.branch.name}</span></span></label>)}</div>}{fieldErrors.batches ? <p id="exam-batches-error" className="mt-2 text-xs text-destructive">{fieldErrors.batches}</p> : null}</fieldset>
            <fieldset aria-describedby={fieldErrors.subjects ? "exam-subjects-error" : undefined} className="min-w-0 rounded-lg border p-3"><div className="mb-2 flex items-center justify-between gap-2"><legend className="text-sm font-semibold">Subjects<RequiredMark/></legend><Badge variant="secondary">{selectedSubjects.length} selected</Badge></div>{subjects.isPending ? <Skeleton className="h-24 w-full"/> : subjects.isError ? <p role="alert" className="text-sm text-destructive">Could not load subjects: {subjects.error.message}</p> : selectedCourseIds.length && subjectMappingsLoading ? <Skeleton className="h-24 w-full"/> : <div className="max-h-44 space-y-1 overflow-y-auto">{subjectRows.map((subject) => <label key={subject.id} className="flex cursor-pointer items-center gap-2 rounded-md p-2 text-sm hover:bg-muted/50"><input type="checkbox" className="accent-primary" checked={selectedSubjects.includes(subject.id)} onChange={() => { setSelectedSubjects((current) => current.includes(subject.id) ? current.filter((id) => id !== subject.id) : [...current, subject.id]); setFieldErrors((current) => ({ ...current, subjects: "" })) }}/>{subject.name}</label>)}</div>}{fieldErrors.subjects ? <p id="exam-subjects-error" className="mt-2 text-xs text-destructive">{fieldErrors.subjects}</p> : null}</fieldset>
          </div>
          {courseSubjectQueries.some((query) => query.isError) ? <Alert variant="destructive"><CircleAlertIcon/><AlertTitle>Course subjects could not be checked</AlertTitle><AlertDescription>Retry the course data before continuing. Subject assignments are required by the examination service.</AlertDescription></Alert> : null}
          {incompatibleSubjectIds.length ? <Alert variant="destructive"><CircleAlertIcon/><AlertTitle>Some selected subjects are not assigned to every selected course</AlertTitle><AlertDescription className="flex flex-wrap items-center justify-between gap-2"><span>Remove incompatible subjects or choose batches from compatible courses.</span><Button size="sm" variant="outline" onClick={() => setSelectedSubjects((current) => current.filter((id) => compatibleSubjectIds.has(id)))}>Remove incompatible subjects</Button></AlertDescription></Alert> : null}
        </div>
      </div> : null}
      {step === 1 ? <div className="grid gap-5 md:grid-cols-[16rem_minmax(0,1fr)]">
        <aside className="h-fit space-y-4 rounded-xl border bg-muted/20 p-4">
          <div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Examination type</p><Badge variant="secondary" className="mt-2">{purposeLabel(kind)}</Badge></div>
          <div><p className="text-xs font-medium text-muted-foreground">Examination</p><p className="mt-1 font-medium">{name || "Untitled examination"}</p></div>
          <div><p className="text-xs font-medium text-muted-foreground">Participating batches</p><p className="mt-1 text-sm">{batchRows.filter((batch) => selectedBatches.includes(batch.id)).map((batch) => batch.name).join(", ") || "None selected"}</p></div>
          <div><p className="text-xs font-medium text-muted-foreground">Subjects</p><p className="mt-1 text-sm">{subjectRows.filter((subject) => selectedSubjects.includes(subject.id)).map((subject) => subject.name).join(", ") || "None selected"}</p></div>
        </aside>
        <div className="min-w-0 space-y-4">
          <div><h2 className="font-semibold">Examination configuration</h2><p className="text-sm text-muted-foreground">{activeInstitute?.timezone ? `Times use ${activeInstitute.timezone}.` : "Times use your institute timezone."}</p></div>
          {kind === "offline" ? <div className="space-y-3"><h3 className="text-sm font-semibold">Subject papers</h3>{selectedSubjects.length ? selectedSubjects.map((subjectId) => {
            const subject = subjectRows.find((entry) => entry.id === subjectId)
            return <section key={subjectId} className="rounded-lg border p-4"><h4 className="mb-3 font-medium">{subject?.name ?? "Subject paper"}</h4><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <label className="grid gap-1 text-xs text-muted-foreground"><span>Maximum marks<RequiredMark/></span><Input aria-invalid={Boolean(fieldErrors[`paper-${subjectId}-max`])} type="number" min="0.01" step="0.01" value={marks[subjectId]?.max ?? "100"} onChange={(e) => updateMarks(subjectId, { max: e.target.value })}/>{fieldErrors[`paper-${subjectId}-max`] ? <span className="text-destructive">{fieldErrors[`paper-${subjectId}-max`]}</span> : null}</label>
              <label className="grid gap-1 text-xs text-muted-foreground"><span>Passing marks<OptionalMark/></span><Input aria-invalid={Boolean(fieldErrors[`paper-${subjectId}-pass`])} type="number" min="0" max={marks[subjectId]?.max ?? 100} step="0.01" value={marks[subjectId]?.pass ?? ""} onChange={(e) => updateMarks(subjectId, { pass: e.target.value })}/>{fieldErrors[`paper-${subjectId}-pass`] ? <span className="text-destructive">{fieldErrors[`paper-${subjectId}-pass`]}</span> : null}</label>
              <label className="grid gap-1 text-xs text-muted-foreground xl:col-span-1"><span>Paper instructions<OptionalMark/></span><Input value={marks[subjectId]?.instructions ?? ""} onChange={(e) => updateMarks(subjectId, { instructions: e.target.value })}/></label>
              <label className="grid gap-1 text-xs text-muted-foreground"><span>Paper starts<RequiredMark/></span><Input aria-invalid={Boolean(fieldErrors[`paper-${subjectId}-starts`])} type="datetime-local" value={marks[subjectId]?.starts ?? ""} onChange={(e) => updateMarks(subjectId, { starts: e.target.value })}/>{fieldErrors[`paper-${subjectId}-starts`] ? <span className="text-destructive">{fieldErrors[`paper-${subjectId}-starts`]}</span> : null}</label>
              <label className="grid gap-1 text-xs text-muted-foreground"><span>Paper ends<RequiredMark/></span><Input aria-invalid={Boolean(fieldErrors[`paper-${subjectId}-ends`])} type="datetime-local" value={marks[subjectId]?.ends ?? ""} onChange={(e) => updateMarks(subjectId, { ends: e.target.value })}/>{fieldErrors[`paper-${subjectId}-ends`] ? <span className="text-destructive">{fieldErrors[`paper-${subjectId}-ends`]}</span> : null}</label>
            </div></section>
          }) : <p className="rounded-lg border border-dashed p-5 text-sm text-muted-foreground">Choose at least one subject in Details to configure its paper.</p>}</div> : <>
            <Alert><MonitorPlayIcon/><AlertTitle>Questions are configured in the next step</AlertTitle><AlertDescription>Add questions to each subject paper before reviewing and publishing.</AlertDescription></Alert>
            <div className="space-y-4 rounded-lg border p-4"><h3 className="font-semibold">Availability and attempts</h3><div className="grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-xs text-muted-foreground"><span>Available from<RequiredMark/></span><Input aria-invalid={Boolean(fieldErrors.availabilityStart)} type="datetime-local" value={availabilityStart} onChange={(e) => { setAvailabilityStart(e.target.value); setFieldErrors((current) => ({ ...current, availabilityStart: "" })) }}/>{fieldErrors.availabilityStart ? <span className="text-destructive">{fieldErrors.availabilityStart}</span> : null}</label>
              <label className="grid gap-1 text-xs text-muted-foreground"><span>Available until<RequiredMark/></span><Input aria-invalid={Boolean(fieldErrors.availabilityEnd)} type="datetime-local" value={availabilityEnd} onChange={(e) => { setAvailabilityEnd(e.target.value); setFieldErrors((current) => ({ ...current, availabilityEnd: "" })) }}/>{fieldErrors.availabilityEnd ? <span className="text-destructive">{fieldErrors.availabilityEnd}</span> : null}</label>
              <label className="grid gap-1 text-xs text-muted-foreground"><span>Duration in minutes<OptionalMark/></span><Input aria-invalid={Boolean(fieldErrors.duration)} type="number" min="1" value={duration} onChange={(e) => { setDuration(e.target.value); setFieldErrors((current) => ({ ...current, duration: "" })) }}/>{fieldErrors.duration ? <span className="text-destructive">{fieldErrors.duration}</span> : null}</label>
              {kind === "practice" ? <label className="grid gap-1 text-xs text-muted-foreground"><span>Maximum attempts (0 = unlimited)<RequiredMark/></span><Input aria-invalid={Boolean(fieldErrors.attempts)} type="number" min="0" value={attempts} onChange={(e) => { setAttempts(e.target.value); setFieldErrors((current) => ({ ...current, attempts: "" })) }}/>{fieldErrors.attempts ? <span className="text-destructive">{fieldErrors.attempts}</span> : null}</label> : <p className="self-end text-xs text-muted-foreground">Competitive examinations allow one attempt.</p>}
            </div>
              <details className="rounded-md border bg-background p-3"><summary className="cursor-pointer text-sm font-medium">Advanced settings (optional changes)</summary><div className="mt-3 space-y-4"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={shuffleQuestions} onChange={(e) => setShuffleQuestions(e.target.checked)}/>Shuffle questions</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={shuffleOptions} onChange={(e) => setShuffleOptions(e.target.checked)}/>Shuffle options</label><ChoiceCards legend="Score visibility" value={resultVisibility} required options={[{ value: "immediate_score", label: "Immediately after submission" }, { value: "after_closing", label: "After availability closes" }, { value: "after_publication", label: "After publication" }]} onChange={setResultVisibility}/><ChoiceCards legend="Answer review" value={answerVisibility} required options={[{ value: "after_submission", label: "After submission" }, { value: "after_closing", label: "After availability closes" }, { value: "after_publication", label: "After publication" }, { value: "never", label: "Never" }]} onChange={setAnswerVisibility}/></div></details>
            </div>
          </>}
        {kind === "competitive" ? <details className="rounded-lg border p-4"><summary className="cursor-pointer text-sm font-medium">Ranking and rewards</summary><div className="mt-3 space-y-3"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={rankingsEnabled} onChange={(e) => setRankingsEnabled(e.target.checked)}/>Enable rankings</label>{rankingsEnabled ? <><div><p className="mb-2 text-xs text-muted-foreground">Ranking scopes</p><div className="flex flex-wrap gap-3">{(["batch", "branch", "institute"] as const).map((scope) => <label key={scope} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={rankingScopes.includes(scope)} onChange={() => setRankingScopes((current) => current.includes(scope) ? current.filter((item) => item !== scope) : [...current, scope])}/>{readable(scope)}</label>)}</div></div><ChoiceCards legend="Ranking visibility" value={rankingVisibility} options={[{ value: "private", label: "Private" }, { value: "own_rank", label: "Students see their own rank" }, { value: "full_leaderboard", label: "Full leaderboard" }]} onChange={(value) => setRankingVisibility(value as typeof rankingVisibility)}/><div className="grid gap-3 rounded-md border p-3 sm:grid-cols-2"><label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={Boolean(rewardName)} onChange={(e) => { if (!e.target.checked) setRewardName(""); else if (!rewardName) setRewardName("Rank reward") }}/>Add an optional rank reward</label>{rewardName ? <><label className="grid gap-1 text-xs text-muted-foreground sm:col-span-2">Reward name<RequiredMark/><Input value={rewardName} onChange={(e) => setRewardName(e.target.value)} maxLength={160}/></label><label className="grid gap-1 text-xs text-muted-foreground">From rank<RequiredMark/><Input type="number" min="1" value={rewardFrom} onChange={(e) => setRewardFrom(e.target.value)}/></label><label className="grid gap-1 text-xs text-muted-foreground">Through rank<RequiredMark/><Input type="number" min={rewardFrom || "1"} value={rewardThrough} onChange={(e) => setRewardThrough(e.target.value)}/></label><ChoiceCards legend="Reward scope" value={rewardScope} options={[{ value: "batch", label: "Batch" }, { value: "branch", label: "Branch" }, { value: "institute", label: "Institute" }]} onChange={(value) => { setRewardScope(value as typeof rewardScope); setRewardScopeId("") }}/>{rewardScope !== "institute" ? <label className="grid gap-1 text-xs text-muted-foreground">{readable(rewardScope)}<RequiredMark/><Select value={rewardScopeId} onValueChange={(v) => setRewardScopeId(v ?? "")}><SelectTrigger><SelectValue placeholder={`Choose ${rewardScope}`}/></SelectTrigger><SelectContent>{rewardScope === "batch" ? batchRows.filter((batch) => selectedBatches.includes(batch.id)).map((batch) => <SelectItem key={batch.id} value={batch.id}>{batch.name}</SelectItem>) : [...new Map(batchRows.filter((batch) => selectedBatches.includes(batch.id)).map((batch) => [batch.branch_id, batch.branch])).values()].map((branch) => <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>)}</SelectContent></Select></label> : null}</> : null}</div><p className="text-xs text-muted-foreground">Final rankings require completed and published results. Rewards are configured now and allocated when rankings are finalized.</p></> : null}</div></details> : null}
        </div>
      </div> : null}
      {step === 2 && isOnline ? <ExaminationQuestionsStep subjects={subjectRows} selectedSubjectIds={selectedSubjects} value={questionsBySubject} onChange={(next) => { setQuestionsBySubject(next); setFieldErrors((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !key.startsWith("questions-") || Boolean(next[key.slice("questions-".length)]?.length)))) }} fieldErrors={fieldErrors}/> : null}
      {step === finalStep ? <>
        <div><h2 className="font-semibold">Review examination</h2><p className="text-sm text-muted-foreground">Check the audience and schedule before you save.</p></div>
        <dl className="grid gap-3 rounded-lg border p-4 sm:grid-cols-2"><div><dt className="text-xs text-muted-foreground">Name</dt><dd className="font-medium">{name || "Not set"}</dd></div><div><dt className="text-xs text-muted-foreground">Type and category</dt><dd>{kind === "competitive" ? "Online competitive" : kind === "practice" ? "Practice test" : "Offline"} · {readable(category)}</dd></div><div><dt className="text-xs text-muted-foreground">Dates</dt><dd>{examStartDate || "Not set"} – {examEndDate || "Not set"}</dd></div><div><dt className="text-xs text-muted-foreground">Batches</dt><dd>{batchRows.filter((b) => selectedBatches.includes(b.id)).map((b) => b.name).join(", ") || "None selected"}</dd></div><div className="sm:col-span-2"><dt className="text-xs text-muted-foreground">Subject papers</dt><dd>{subjectRows.filter((s) => selectedSubjects.includes(s.id)).map((s) => `${s.name}${!isOnline ? ` · ${marks[s.id]?.max || 100} marks` : ""}`).join(", ") || "None selected"}</dd></div>{isOnline ? <><div className="sm:col-span-2"><dt className="text-xs text-muted-foreground">Availability</dt><dd>{availabilityStart || "Not set"} – {availabilityEnd || "Not set"} · {duration ? `${duration} min` : "No time limit"}</dd></div><div><dt className="text-xs text-muted-foreground">Attempts</dt><dd>{kind === "competitive" ? "1 attempt" : Number(attempts) === 0 ? "Unlimited" : `${attempts || 1} attempts`}</dd></div><div><dt className="text-xs text-muted-foreground">Questions and maximum marks</dt><dd>{selectedQuestionRows.length} questions · {selectedQuestionMarks.toFixed(2)} marks</dd></div><div><dt className="text-xs text-muted-foreground">Marking</dt><dd>+{selectedQuestionMarks.toFixed(2)} maximum · −{selectedQuestionNegativeMarks.toFixed(2)} negative total</dd></div><div className="sm:col-span-2"><dt className="text-xs text-muted-foreground">Questions by subject</dt><dd>{selectedSubjects.map((subjectId) => { const subject = subjectRows.find((item) => item.id === subjectId); const selected = questionsBySubject[subjectId] ?? []; return `${subject?.name ?? "Subject"}: ${selected.length} questions · ${selected.reduce((sum, item) => sum + (Number(item.marks) || 0), 0).toFixed(2)} marks` }).join(" · ")}</dd></div>{kind === "competitive" && rankingsEnabled ? <div className="sm:col-span-2"><dt className="text-xs text-muted-foreground">Rankings and rewards</dt><dd>{rankingScopes.map(readable).join(", ")} · {rankingVisibility}{rewardName ? ` · ${rewardName} (ranks ${rewardFrom}–${rewardThrough})` : " · No rewards"}</dd></div> : null}</> : null}</dl>
        {isOnline ? <Alert><FileTextIcon/><AlertTitle>{selectedSubjects.every((subjectId) => questionsBySubject[subjectId]?.length) ? "Questions are ready" : "Questions are still needed"}</AlertTitle><AlertDescription>{selectedSubjects.map((subjectId) => { const subject = subjectRows.find((item) => item.id === subjectId); const count = questionsBySubject[subjectId]?.length ?? 0; return `${subject?.name ?? "Subject"}: ${count} questions` }).join(" · ")}. Saving as draft stores the current question selection; the backend does not return draft question links when reopened.</AlertDescription></Alert> : <Alert><CalendarDaysIcon/><AlertTitle>Publishing schedules the examination</AlertTitle><AlertDescription>Scheduling freezes the eligible student roster and requires at least one batch and a timed paper per subject.</AlertDescription></Alert>}
      </> : null}
      <div className="flex flex-wrap justify-between gap-2 border-t pt-4"><Button variant="outline" disabled={step === 0 || saving} onClick={() => setStep((value) => Math.max(0, value - 1))}><ChevronLeftIcon/>Back</Button><div className="flex gap-2">{step < finalStep ? <Button disabled={saving || step === 0 && (subjectMappingsLoading || incompatibleSubjectIds.length > 0 || courseSubjectQueries.some((query) => query.isError))} onClick={() => { setError(""); if (step < 2 && !validateStep(step)) return; setStep((value) => Math.min(finalStep, value + 1)) }}>Continue<ChevronRightIcon/></Button> : <><Button variant="outline" disabled={saving} onClick={() => void save(false)}>{saving ? "Saving…" : "Save draft"}</Button><Button disabled={saving} onClick={() => void save(true)}>{saving ? "Publishing…" : "Publish examination"}</Button></>}</div></div>
    </section>
  </div>
}
