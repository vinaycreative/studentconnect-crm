"use client"

import { useMemo, useState } from "react"
import { LoaderCircleIcon, Repeat2Icon } from "lucide-react"
import { toast } from "sonner"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import { useBatchesList, type AcademicBatch } from "@/features/batches"
import { useClassroomsList, type InstituteClassroom } from "@/features/classrooms"
import { useCoursesList, type AcademicCourse } from "@/features/courses"
import type { BranchSummary } from "@/features/institutes"
import { useProfessorAssignmentsForBatch } from "@/features/assignments"
import type { ProfessorAssignment } from "@/features/assignments"
import { useSubjectsList, type AcademicSubject } from "@/features/subjects"
import { getDateInTimezone } from "@/features/timetables/date-utils"
import { getTimetableErrorMessage } from "@/features/timetables/errors"
import { useTimetableMutations } from "@/features/timetables/hooks/use-timetable-mutations"
import { WEEKDAY_LABELS } from "@/features/timetables/types"
import { instituteDateTimeToIso } from "../date-utils"
import { lectureCreateSchema } from "../schema"
import type { CreateLectureInput } from "../schema"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  branches: readonly BranchSummary[]
  selectedBranchId: string | null
  timezone: string
  canReadCourses: boolean
  canReadBatches: boolean
  canReadSubjects: boolean
  canReadAssignments: boolean
  canReadClassrooms: boolean
  canCreateSingle: boolean
  canCreateRecurring: boolean
  pending: boolean
  onSave: (input: CreateLectureInput) => Promise<void>
}

function Resource({ label, value, display, onChange, disabled, placeholder, children }: { label: string; value: string; display: string; onChange: (value: string) => void; disabled?: boolean; placeholder: string; children: React.ReactNode }) {
  return <div className="space-y-1.5"><Label>{label}</Label><Select value={value} onValueChange={(next) => next && onChange(next)} disabled={disabled}><SelectTrigger aria-label={label} className="w-full"><SelectValue placeholder={placeholder}>{display}</SelectValue></SelectTrigger><SelectContent>{children}</SelectContent></Select></div>
}

type DayPattern = { subjectId: string; professorId: string; classroomId: string; startTime: string; endTime: string }
type CreateMode = "single" | "weekly"

export function LectureFormSheet(props: Props) {
  const { open, onOpenChange, branches, selectedBranchId, timezone, canReadCourses, canReadBatches, canReadSubjects, canReadAssignments, canReadClassrooms, canCreateSingle, canCreateRecurring, pending, onSave } = props
  const timetableMutations = useTimetableMutations()
  const [mode, setMode] = useState<CreateMode>(canCreateSingle ? "single" : "weekly")
  const [branchId, setBranchId] = useState(selectedBranchId ?? "")
  const [courseId, setCourseId] = useState("")
  const [batchId, setBatchId] = useState("")
  const [subjectId, setSubjectId] = useState("")
  const [professorId, setProfessorId] = useState("")
  const [classroomId, setClassroomId] = useState("")
  const [date, setDate] = useState(getDateInTimezone(timezone))
  const [startTime, setStartTime] = useState("09:00")
  const [endTime, setEndTime] = useState("10:00")
  const [title, setTitle] = useState("")
  const [topic, setTopic] = useState("")
  const [notes, setNotes] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [selectedDays, setSelectedDays] = useState<number[]>([1, 2, 3, 4, 5])
  const [customizeDays, setCustomizeDays] = useState(false)
  const [dayPatterns, setDayPatterns] = useState<Record<number, DayPattern>>({})
  const [effectiveUntil, setEffectiveUntil] = useState("")

  const activeBranches = branches.filter((branch) => branch.status === "active")
  const activeBranchId = branchId || activeBranches.find((branch) => branch.id === selectedBranchId)?.id || activeBranches[0]?.id || ""
  const resetForm = () => {
    setBranchId(selectedBranchId ?? activeBranches[0]?.id ?? "")
    setCourseId(""); setBatchId(""); setSubjectId(""); setProfessorId(""); setClassroomId("")
    setDate(getDateInTimezone(timezone)); setStartTime("09:00"); setEndTime("10:00"); setTitle(""); setTopic(""); setNotes(""); setError(null)
    setMode(canCreateSingle ? "single" : "weekly"); setSelectedDays([1, 2, 3, 4, 5]); setCustomizeDays(false); setDayPatterns({}); setEffectiveUntil("")
  }

  const coursesQuery = useCoursesList({ branch_id: activeBranchId || undefined, status: "active", limit: 100, offset: 0 }, { enabled: open && canReadCourses && Boolean(activeBranchId) })
  const batchesQuery = useBatchesList({ branch_id: activeBranchId || undefined, course_id: courseId || undefined, include_archived: false, limit: 100, offset: 0 }, { enabled: open && canReadBatches && Boolean(activeBranchId && courseId) })
  const subjectsQuery = useSubjectsList({ course_id: courseId || undefined, status: "active", limit: 100, offset: 0 }, { enabled: open && canReadSubjects && Boolean(courseId) })
  const roomsQuery = useClassroomsList({ branch_id: activeBranchId || undefined, status: "active", limit: 100, offset: 0 }, { enabled: open && canReadClassrooms && Boolean(activeBranchId) })
  const assignmentsQuery = useProfessorAssignmentsForBatch(batchId || undefined, { status: "active", effective_on: date || undefined, limit: 100, offset: 0 }, { enabled: open && canReadAssignments && Boolean(batchId && date) })
  const courses = useMemo(() => (coursesQuery.data?.data.courses ?? []).filter((course: AcademicCourse) => course.status === "active"), [coursesQuery.data])
  const batches = useMemo(() => (batchesQuery.data?.data.batches ?? []).filter((batch: AcademicBatch) => ["active", "upcoming"].includes(batch.status)), [batchesQuery.data])
  const subjects = useMemo(() => (subjectsQuery.data?.data.subjects ?? []).filter((subject: AcademicSubject) => subject.status === "active"), [subjectsQuery.data])
  const rooms = useMemo(() => (roomsQuery.data?.data.classrooms ?? []).filter((room: InstituteClassroom) => room.status === "active"), [roomsQuery.data])
  const assignments = useMemo(() => {
    const rows = assignmentsQuery.data?.data.assignments ?? []
    const compatible = rows.filter((row: ProfessorAssignment) => row.subject_id === null || row.subject_id === subjectId)
    return [...new Map(compatible.map((row) => [row.professor_id, row])).values()]
  }, [assignmentsQuery.data, subjectId])
  const clearDayTeachers = () => setDayPatterns((current) => Object.fromEntries(Object.entries(current).map(([day, pattern]) => [day, { ...pattern, professorId: "" }])))
  const changeBranch = (value: string) => { setBranchId(value); setCourseId(""); setBatchId(""); setSubjectId(""); setProfessorId(""); setClassroomId(""); setDayPatterns({}) }
  const changeCourse = (value: string) => { setCourseId(value); setBatchId(""); setSubjectId(""); setProfessorId(""); setClassroomId(""); setDayPatterns({}) }
  const changeBatch = (value: string) => { setBatchId(value); setProfessorId(""); clearDayTeachers() }
  const changeSubject = (value: string) => { setSubjectId(value === "none" ? "" : value); setProfessorId("") }
  const seedPattern = (): DayPattern => ({ subjectId, professorId, classroomId, startTime, endTime })
  const setPresetDays = (days: number[]) => {
    setSelectedDays(days)
    setDayPatterns((current) => Object.fromEntries(days.map((day) => [day, current[day] ?? seedPattern()])))
  }
  const toggleDay = (day: number) => {
    const nextDays = selectedDays.includes(day) ? selectedDays.filter((item) => item !== day) : [...selectedDays, day].sort((a, b) => a - b)
    setSelectedDays(nextDays)
    setDayPatterns((current) => nextDays.includes(day) && !current[day] ? { ...current, [day]: seedPattern() } : current)
  }
  const updatePattern = (day: number, patch: Partial<DayPattern>) => setDayPatterns((current) => ({ ...current, [day]: { ...(current[day] ?? seedPattern()), ...patch } }))
  const assignmentsForSubject = (id: string) => [...new Map((assignmentsQuery.data?.data.assignments ?? []).filter((row) => row.subject_id === null || row.subject_id === id).map((row) => [row.professor_id, row])).values()]

  const saveRecurring = async () => {
    if (!canCreateRecurring) throw new Error("Your account cannot create recurring schedules.")
    if (!selectedDays.length) throw new Error("Choose at least one day for this schedule.")
    if (effectiveUntil && effectiveUntil < date) throw new Error("End date must be on or after the start date.")
    const patterns = selectedDays.map((day) => ({ day, ...(customizeDays ? dayPatterns[day] ?? seedPattern() : seedPattern()) }))
    const invalidPattern = patterns.find(({ startTime: start, endTime: end, professorId: teacher }) => !teacher || !start || !end || end <= start)
    if (invalidPattern) throw new Error(`Choose an assigned teacher and a valid time range for ${WEEKDAY_LABELS.find((item) => item.value === invalidPattern.day)?.full ?? "each selected day"}.`)

    let saved = 0
    let generated = 0
    for (const pattern of patterns) {
      const weekday = WEEKDAY_LABELS.find((item) => item.value === pattern.day)?.full ?? "selected day"
      try {
        const timetable = await timetableMutations.create.mutateAsync({
          batch_id: batchId,
          professor_id: pattern.professorId,
          subject_id: pattern.subjectId || null,
          classroom_id: pattern.classroomId || null,
          day_of_week: pattern.day,
          start_time: pattern.startTime,
          end_time: pattern.endTime,
          effective_from: date,
          effective_until: effectiveUntil || null,
        })
        saved += 1
        const result = await timetableMutations.generate.mutateAsync(timetable.id)
        generated += result.generated_count
      } catch (cause) {
        const reason = getTimetableErrorMessage(cause)
        if (saved) throw new Error(`${saved} day${saved === 1 ? "" : "s"} of the weekly schedule were saved. ${weekday} could not be saved or generated: ${reason} Open Timetables to review the partial schedule.`)
        throw new Error(`${weekday}: ${reason}`)
      }
    }
    toast.success(generated ? `Weekly schedule saved · ${generated} lecture${generated === 1 ? "" : "s"} generated for the next 30 days` : "Weekly schedule saved · no occurrences fall in the next 30 days")
    resetForm()
    onOpenChange(false)
  }

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(null)
    try {
      if (mode === "weekly") {
        await saveRecurring()
        return
      }
      const values = lectureCreateSchema.parse({
        batch_id: batchId,
        professor_id: professorId,
        subject_id: subjectId || null,
        classroom_id: classroomId || null,
        title: title.trim() || null,
        topic: topic.trim() || null,
        notes: notes.trim() || null,
        starts_at: instituteDateTimeToIso(`${date}T${startTime}`, timezone),
        ends_at: instituteDateTimeToIso(`${date}T${endTime}`, timezone),
      })
      await onSave(values)
      toast.success("Lecture created")
      resetForm()
      onOpenChange(false)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn’t create the lecture.")
    }
  }

  const recurringPending = timetableMutations.create.isPending || timetableMutations.generate.isPending
  const canSubmit = mode === "weekly" ? canCreateRecurring && batchId && selectedDays.length > 0 && (customizeDays ? selectedDays.every((day) => dayPatterns[day]?.professorId) : Boolean(professorId)) : canCreateSingle && Boolean(batchId && professorId)

  return <Sheet open={open} onOpenChange={(next) => { if (!next) resetForm(); onOpenChange(next) }}>
    <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-2xl">
      <SheetHeader className="border-b pb-4"><SheetTitle>{mode === "weekly" ? "Create weekly schedule" : "Create one-time lecture"}</SheetTitle><SheetDescription>{mode === "weekly" ? "Choose the days this class repeats. Individual lectures are generated automatically for the next 30 days." : "Schedule one lecture occurrence without changing the recurring timetable."}</SheetDescription></SheetHeader>
      <form onSubmit={(event) => void save(event)} className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
          {error ? <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert> : null}
          <div className="flex gap-2 rounded-lg border p-1" aria-label="Schedule type">
            {canCreateSingle ? <Button type="button" size="sm" variant={mode === "single" ? "secondary" : "ghost"} onClick={() => { setError(null); setMode("single") }} aria-pressed={mode === "single"}>One-time</Button> : null}
            {canCreateRecurring ? <Button type="button" size="sm" variant={mode === "weekly" ? "secondary" : "ghost"} onClick={() => { setError(null); setMode("weekly") }} aria-pressed={mode === "weekly"}><Repeat2Icon/>Weekly schedule</Button> : null}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Resource label="Branch" value={activeBranchId} display={activeBranches.find((branch) => branch.id === activeBranchId)?.name ?? ""} onChange={changeBranch} placeholder="Select branch" disabled={!activeBranches.length}>{activeBranches.map((branch) => <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>)}</Resource>
            <Resource label="Course" value={courseId} display={courses.find((course) => course.id === courseId)?.name ?? ""} onChange={changeCourse} placeholder="Select course" disabled={!activeBranchId || !canReadCourses}>{courses.map((course) => <SelectItem key={course.id} value={course.id}>{course.name} · {course.code}</SelectItem>)}</Resource>
            <Resource label="Batch" value={batchId} display={batches.find((batch) => batch.id === batchId)?.name ?? ""} onChange={changeBatch} placeholder="Select batch" disabled={!courseId || !canReadBatches}>{batches.map((batch) => <SelectItem key={batch.id} value={batch.id}>{batch.name} · {batch.code}</SelectItem>)}</Resource>
            {(!customizeDays || mode === "single") ? <>
              <Resource label="Subject" value={subjectId || "none"} display={subjectId ? subjects.find((subject) => subject.id === subjectId)?.name ?? "" : "No subject"} onChange={changeSubject} placeholder="No subject" disabled={!courseId || !canReadSubjects}><SelectItem value="none">No subject</SelectItem>{subjects.map((subject) => <SelectItem key={subject.id} value={subject.id}>{subject.name} · {subject.code}</SelectItem>)}</Resource>
              <Resource label="Assigned teacher" value={professorId} display={assignments.find((assignment) => assignment.professor_id === professorId)?.professor ? `${assignments.find((assignment) => assignment.professor_id === professorId)?.professor?.first_name} ${assignments.find((assignment) => assignment.professor_id === professorId)?.professor?.last_name ?? ""}`.trim() : ""} onChange={setProfessorId} placeholder={!canReadAssignments ? "Assignment access required" : "Select teacher"} disabled={!batchId || !canReadAssignments}>{assignments.map((assignment) => <SelectItem key={assignment.professor_id} value={assignment.professor_id}>{assignment.professor ? `${assignment.professor.first_name} ${assignment.professor.last_name ?? ""}`.trim() : "Assigned teacher"}</SelectItem>)}</Resource>
              <Resource label="Room (optional)" value={classroomId || "none"} display={classroomId ? rooms.find((room) => room.id === classroomId)?.name ?? "" : "No room"} onChange={(value) => setClassroomId(value === "none" ? "" : value)} placeholder="No room" disabled={!activeBranchId || !canReadClassrooms}><SelectItem value="none">No room</SelectItem>{rooms.map((room) => <SelectItem key={room.id} value={room.id}>{room.name} · {room.code}</SelectItem>)}</Resource>
            </> : null}
            {mode === "single" ? <div className="space-y-1.5"><Label htmlFor="lecture-date">Date</Label><Input id="lecture-date" type="date" value={date} onChange={(event) => { setDate(event.target.value); setProfessorId("") }} required/></div> : <>
              <div className="space-y-1.5"><Label htmlFor="lecture-effective-from">Effective from</Label><Input id="lecture-effective-from" type="date" value={date} onChange={(event) => { setDate(event.target.value); setProfessorId(""); clearDayTeachers() }} required/></div>
              <div className="space-y-1.5"><Label htmlFor="lecture-effective-until">Effective until (optional)</Label><Input id="lecture-effective-until" type="date" value={effectiveUntil} onChange={(event) => setEffectiveUntil(event.target.value)}/></div>
            </>}
            {(!customizeDays || mode === "single") ? <div className="grid grid-cols-2 gap-3"><div className="space-y-1.5"><Label htmlFor="lecture-start-time">Starts</Label><Input id="lecture-start-time" type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} required/></div><div className="space-y-1.5"><Label htmlFor="lecture-end-time">Ends</Label><Input id="lecture-end-time" type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} required/></div></div> : null}
            {mode === "single" ? <>
              <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="lecture-title">Title (optional)</Label><Input id="lecture-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={200} placeholder="Lecture title"/></div>
              <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="lecture-topic">Topic (optional)</Label><Input id="lecture-topic" value={topic} onChange={(event) => setTopic(event.target.value)} maxLength={500} placeholder="Topic to cover"/></div>
              <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="lecture-notes">Notes (optional)</Label><Textarea id="lecture-notes" value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={4000} placeholder="Notes for staff"/></div>
            </> : null}
          </div>
          {mode === "weekly" ? <section className="space-y-3 rounded-lg border p-4">
            <div><h3 className="text-sm font-semibold">Repeat every week</h3><p className="text-xs text-muted-foreground">Pick the days this class meets. Sunday is optional.</p></div>
            <div className="flex flex-wrap gap-2">{[[1,2,3,4,5], [1,2,3,4,5,6], [1,2,3,4,5,6,7]].map((preset, index) => <Button key={index} type="button" size="sm" variant="outline" onClick={() => setPresetDays(preset)}>{["Weekdays", "Mon–Sat", "Every day"][index]}</Button>)}</div>
            <div className="flex flex-wrap gap-2">{WEEKDAY_LABELS.map((day) => <Button key={day.value} type="button" size="sm" variant={selectedDays.includes(day.value) ? "secondary" : "outline"} aria-pressed={selectedDays.includes(day.value)} onClick={() => toggleDay(day.value)}>{day.full}</Button>)}</div>
            <p className="text-xs text-muted-foreground">{selectedDays.length} weekly day pattern{selectedDays.length === 1 ? "" : "s"} will be created.</p>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={customizeDays} onChange={(event) => { setCustomizeDays(event.target.checked); if (event.target.checked) setDayPatterns((current) => Object.fromEntries(selectedDays.map((day) => [day, current[day] ?? seedPattern()]))) }}/> Different subject, teacher, room, or time by day</label>
            {customizeDays ? <div className="space-y-3">{selectedDays.map((day) => {
              const pattern = dayPatterns[day] ?? seedPattern()
              const availableTeachers = assignmentsForSubject(pattern.subjectId)
              return <section key={day} className="space-y-3 rounded-md bg-muted/30 p-3"><h4 className="text-sm font-medium">{WEEKDAY_LABELS.find((item) => item.value === day)?.full}</h4><div className="grid gap-3 sm:grid-cols-2">
                <Resource label={`Subject · ${WEEKDAY_LABELS[day - 1].short}`} value={pattern.subjectId || "none"} display={pattern.subjectId ? subjects.find((subject) => subject.id === pattern.subjectId)?.name ?? "" : "No subject"} onChange={(value) => updatePattern(day, { subjectId: value === "none" ? "" : value, professorId: "" })} placeholder="No subject" disabled={!courseId || !canReadSubjects}><SelectItem value="none">No subject</SelectItem>{subjects.map((subject) => <SelectItem key={subject.id} value={subject.id}>{subject.name}</SelectItem>)}</Resource>
                <Resource label={`Assigned teacher · ${WEEKDAY_LABELS[day - 1].short}`} value={pattern.professorId} display={availableTeachers.find((assignment) => assignment.professor_id === pattern.professorId)?.professor ? `${availableTeachers.find((assignment) => assignment.professor_id === pattern.professorId)?.professor?.first_name} ${availableTeachers.find((assignment) => assignment.professor_id === pattern.professorId)?.professor?.last_name ?? ""}`.trim() : ""} onChange={(value) => updatePattern(day, { professorId: value })} placeholder="Select assigned teacher" disabled={!batchId || !canReadAssignments}>{availableTeachers.map((assignment) => <SelectItem key={assignment.professor_id} value={assignment.professor_id}>{assignment.professor ? `${assignment.professor.first_name} ${assignment.professor.last_name ?? ""}`.trim() : "Assigned teacher"}</SelectItem>)}</Resource>
                <Resource label={`Room · ${WEEKDAY_LABELS[day - 1].short}`} value={pattern.classroomId || "none"} display={rooms.find((room) => room.id === pattern.classroomId)?.name ?? "No room"} onChange={(value) => updatePattern(day, { classroomId: value === "none" ? "" : value })} placeholder="No room" disabled={!canReadClassrooms}><SelectItem value="none">No room</SelectItem>{rooms.map((room) => <SelectItem key={room.id} value={room.id}>{room.name} · {room.code}</SelectItem>)}</Resource>
                <div className="grid grid-cols-2 gap-2"><label className="space-y-1.5 text-xs"><span>Starts</span><Input type="time" value={pattern.startTime} onChange={(event) => updatePattern(day, { startTime: event.target.value })}/></label><label className="space-y-1.5 text-xs"><span>Ends</span><Input type="time" value={pattern.endTime} onChange={(event) => updatePattern(day, { endTime: event.target.value })}/></label></div>
              </div></section>
            })}</div> : null}
          </section> : null}
          {batchId && canReadAssignments && !assignmentsQuery.isPending && !assignmentsQuery.isError && assignments.length === 0 ? <p className="text-xs text-muted-foreground">No active teacher assignment matches this batch, date, and subject.</p> : null}
          {!canReadAssignments ? <p className="text-xs text-muted-foreground">Teacher choices require professor assignment read access.</p> : null}
          {assignmentsQuery.isError ? <p className="text-xs text-destructive">Eligible teachers could not be loaded.</p> : null}
        </div>
        <SheetFooter className="border-t"><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" disabled={pending || recurringPending || !canSubmit}>{pending || recurringPending ? <><LoaderCircleIcon className="animate-spin"/>Creating</> : mode === "weekly" ? "Create weekly schedule" : "Create lecture"}</Button></SheetFooter>
      </form>
    </SheetContent>
  </Sheet>
}
