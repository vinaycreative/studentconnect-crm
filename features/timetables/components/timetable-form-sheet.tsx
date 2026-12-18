"use client"

import { useEffect, useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2Icon } from "lucide-react"
import { Controller, useForm, useWatch } from "react-hook-form"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useClassroomsList } from "@/features/classrooms"
import type { InstituteClassroom } from "@/features/classrooms"
import { useCoursesList } from "@/features/courses"
import type { AcademicCourse } from "@/features/courses"
import { useBatchesList } from "@/features/batches"
import type { AcademicBatch } from "@/features/batches"
import type { BranchSummary } from "@/features/institutes"
import { useProfessorAssignmentsForBatch } from "@/features/assignments"
import type { ProfessorAssignment } from "@/features/assignments"
import { useSubjectsList } from "@/features/subjects"
import type { AcademicSubject } from "@/features/subjects"
import { formatTime, getDateInTimezone, getWeekdayName } from "../date-utils"
import { timetableFormSchema } from "../schema"
import type { AcademicTimetable, TimetableFormValues } from "../types"

type TimetableFormSheetProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  timetable: AcademicTimetable | null
  branches: readonly BranchSummary[]
  batches: readonly AcademicBatch[]
  selectedBranchId: string | null
  instituteTimezone: string
  canReadCourses: boolean
  canReadBatches: boolean
  canReadSubjects: boolean
  canReadAssignments: boolean
  canReadClassrooms: boolean
  canManage: boolean
  isPending: boolean
  onSave: (values: TimetableFormValues) => Promise<void>
}

function makeDefaults({ timetable, branches, batches, selectedBranchId, instituteTimezone }: Pick<TimetableFormSheetProps, "timetable" | "branches" | "batches" | "selectedBranchId" | "instituteTimezone">): TimetableFormValues {
  const batch = timetable ? batches.find((item) => item.id === timetable.batch_id) : undefined
  const defaultBranch = branches.find((branch) => branch.id === selectedBranchId) ?? branches.find((branch) => branch.is_default) ?? branches[0]
  return {
    branch_id: batch?.branch_id ?? defaultBranch?.id ?? "",
    course_id: batch?.course_id ?? "",
    batch_id: timetable?.batch_id ?? "",
    professor_id: timetable?.professor_id ?? "",
    subject_id: timetable?.subject_id ?? "",
    classroom_id: timetable?.classroom_id ?? "",
    day_of_week: timetable?.day_of_week ?? 1,
    start_time: timetable?.start_time.slice(0, 5) ?? "09:00",
    end_time: timetable?.end_time.slice(0, 5) ?? "10:00",
    effective_from: timetable?.effective_from ?? getDateInTimezone(instituteTimezone),
    effective_until: timetable?.effective_until ?? "",
  }
}

function ResourceSelect({
  label,
  value,
  displayValue,
  onChange,
  disabled,
  placeholder,
  children,
  error,
}: {
  label: string
  value: string
  displayValue: string
  onChange: (value: string) => void
  disabled?: boolean
  placeholder: string
  children: React.ReactNode
  error?: string
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <Select value={value} onValueChange={(next) => next && onChange(next)} disabled={disabled}>
        <SelectTrigger aria-label={label} className="w-full"><SelectValue placeholder={placeholder}>{displayValue}</SelectValue></SelectTrigger>
        <SelectContent>{children}</SelectContent>
      </Select>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  )
}

export function TimetableFormSheet(props: TimetableFormSheetProps) {
  const { open, onOpenChange, timetable, branches, batches, selectedBranchId, instituteTimezone, canReadCourses, canReadBatches, canReadSubjects, canReadAssignments, canReadClassrooms, canManage, isPending, onSave } = props
  const [submitError, setSubmitError] = useState<string | null>(null)
  const form = useForm<TimetableFormValues>({
    resolver: zodResolver(timetableFormSchema),
    defaultValues: makeDefaults(props),
  })
  const branchId = useWatch({ control: form.control, name: "branch_id" })
  const courseId = useWatch({ control: form.control, name: "course_id" })
  const batchId = useWatch({ control: form.control, name: "batch_id" })
  const subjectId = useWatch({ control: form.control, name: "subject_id" })
  const dayOfWeek = useWatch({ control: form.control, name: "day_of_week" })
  const effectiveFrom = useWatch({ control: form.control, name: "effective_from" })
  const professorId = useWatch({ control: form.control, name: "professor_id" })
  const classroomId = useWatch({ control: form.control, name: "classroom_id" })
  const { reset } = form

  useEffect(() => {
    if (open) {
      reset(makeDefaults({ timetable, branches, batches, selectedBranchId, instituteTimezone }))
    }
  }, [open, timetable, branches, batches, selectedBranchId, instituteTimezone, reset])

  const coursesQuery = useCoursesList({ branch_id: branchId || undefined, include_archived: true, limit: 100, offset: 0 }, { enabled: open && canReadCourses && Boolean(branchId) })
  const batchesQuery = useBatchesList({ branch_id: branchId || undefined, course_id: courseId || undefined, include_archived: true, limit: 100, offset: 0 }, { enabled: open && canReadBatches && Boolean(branchId && courseId) })
  const subjectsQuery = useSubjectsList({ course_id: courseId || undefined, include_archived: true, limit: 100, offset: 0 }, { enabled: open && canReadSubjects && Boolean(courseId) })
  const classroomsQuery = useClassroomsList({ branch_id: branchId || undefined, include_archived: true, limit: 100, offset: 0 }, { enabled: open && canReadClassrooms && Boolean(branchId) })
  const assignmentsQuery = useProfessorAssignmentsForBatch(batchId || undefined, { status: "active", effective_on: effectiveFrom || undefined, limit: 100, offset: 0 }, { enabled: open && canReadAssignments && Boolean(batchId && effectiveFrom) })

  const courses = useMemo(() => (coursesQuery.data?.data.courses ?? []).filter((course: AcademicCourse) => course.status === "active"), [coursesQuery.data])
  const availableBatches = useMemo(() => (batchesQuery.data?.data.batches ?? []).filter((batch: AcademicBatch) => batch.status === "active" || batch.status === "upcoming" || batch.id === timetable?.batch_id), [batchesQuery.data, timetable?.batch_id])
  const subjects = useMemo(() => (subjectsQuery.data?.data.subjects ?? []).filter((subject: AcademicSubject) => subject.status === "active" || subject.id === timetable?.subject_id), [subjectsQuery.data, timetable?.subject_id])
  const classrooms = useMemo(() => (classroomsQuery.data?.data.classrooms ?? []).filter((room: InstituteClassroom) => room.status === "active" || room.id === timetable?.classroom_id), [classroomsQuery.data, timetable?.classroom_id])
  const teacherAssignments = useMemo(() => {
    const assignments = assignmentsQuery.data?.data.assignments ?? []
    const subjectCompatible = assignments.filter((assignment: ProfessorAssignment) => assignment.subject_id === null || assignment.subject_id === subjectId)
    const seen = new Set<string>()
    return subjectCompatible.filter((assignment: ProfessorAssignment) => {
      if (seen.has(assignment.professor_id)) return false
      seen.add(assignment.professor_id)
      return true
    })
  }, [assignmentsQuery.data, subjectId])
  const activeBranches = branches.filter((branch) => branch.status === "active")
  const isEdit = Boolean(timetable)

  const save = form.handleSubmit(async (values) => {
    setSubmitError(null)
    try {
      await onSave(values)
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Couldn't save this timetable.")
    }
  })

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-2xl">
        <SheetHeader className="border-b pb-4">
          <SheetTitle>{isEdit ? "Edit timetable" : "Create timetable"}</SheetTitle>
          <SheetDescription>
            Set one recurring weekday schedule. Lecture occurrences are created separately using the backend&apos;s rolling 30-day generation.
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={(event) => void save(event)} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
            {isEdit ? (
              <Alert><AlertDescription>
                Editing affects the recurring schedule. The backend may reconcile eligible untouched future generated lectures; completed, in-progress, cancelled, manual, rescheduled lectures and attendance history are preserved.
              </AlertDescription></Alert>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <ResourceSelect label="Branch" value={branchId} displayValue={activeBranches.find((branch) => branch.id === branchId)?.name ?? "Select a branch"} disabled={isEdit || !canReadBatches} placeholder="Select a branch" error={form.formState.errors.branch_id?.message} onChange={(value) => {
      form.setValue("branch_id", value, { shouldValidate: true, shouldDirty: true })
                if (!isEdit) {
                  form.setValue("course_id", "", { shouldDirty: true })
                  form.setValue("batch_id", "", { shouldDirty: true })
                  form.setValue("subject_id", "", { shouldDirty: true })
                  form.setValue("professor_id", "", { shouldDirty: true })
                  form.setValue("classroom_id", "", { shouldDirty: true })
                }
              }}>
                {activeBranches.map((branch) => <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>)}
              </ResourceSelect>

              <ResourceSelect label="Course" value={courseId} displayValue={courses.find((course) => course.id === courseId)?.name ?? "Select a course"} disabled={isEdit || !branchId || !canReadCourses} placeholder="Select a course" error={form.formState.errors.course_id?.message} onChange={(value) => {
                form.setValue("course_id", value, { shouldValidate: true, shouldDirty: true })
                if (!isEdit) {
                  form.setValue("batch_id", "", { shouldDirty: true })
                  form.setValue("subject_id", "", { shouldDirty: true })
                  form.setValue("professor_id", "", { shouldDirty: true })
                }
              }}>
                {courses.map((course) => <SelectItem key={course.id} value={course.id}>{course.name} · {course.code}</SelectItem>)}
              </ResourceSelect>

              <ResourceSelect label="Batch" value={batchId} displayValue={availableBatches.find((batch) => batch.id === batchId)?.name ?? "Select a batch"} disabled={isEdit || !courseId || !canReadBatches} placeholder="Select a batch" error={form.formState.errors.batch_id?.message} onChange={(value) => {
                form.setValue("batch_id", value, { shouldValidate: true, shouldDirty: true })
                form.setValue("professor_id", "", { shouldDirty: true })
                form.setValue("subject_id", "", { shouldDirty: true })
                form.setValue("classroom_id", "", { shouldDirty: true })
              }}>
                {availableBatches.map((batch) => <SelectItem key={batch.id} value={batch.id}>{batch.name} · {batch.code}</SelectItem>)}
              </ResourceSelect>

              <Controller control={form.control} name="day_of_week" render={({ field }) => (
                <ResourceSelect label="Recurring day" value={String(field.value)} displayValue={getWeekdayName(dayOfWeek)} placeholder="Select a day" onChange={(value) => field.onChange(Number(value))} error={form.formState.errors.day_of_week?.message}>
                  {[{ value: 1, label: "Monday" }, { value: 2, label: "Tuesday" }, { value: 3, label: "Wednesday" }, { value: 4, label: "Thursday" }, { value: 5, label: "Friday" }, { value: 6, label: "Saturday" }, { value: 7, label: "Sunday" }].map((day) => <SelectItem key={day.value} value={String(day.value)}>{day.label}</SelectItem>)}
                </ResourceSelect>
              )} />

                <ResourceSelect label="Subject (optional)" value={subjectId || "none"} displayValue={subjects.find((subject) => subject.id === subjectId)?.name ?? "No subject"} disabled={!courseId || !canReadSubjects} placeholder="No subject" onChange={(value) => {
                const next = value === "none" ? "" : value
                form.setValue("subject_id", next, { shouldValidate: true, shouldDirty: true })
                form.setValue("professor_id", "", { shouldDirty: true })
              }}>
                <SelectItem value="none">No subject</SelectItem>
                {subjects.map((subject) => <SelectItem key={subject.id} value={subject.id}>{subject.name} · {subject.code}</SelectItem>)}
              </ResourceSelect>

                <ResourceSelect label="Assigned teacher" value={professorId} displayValue={teacherAssignments.find((assignment) => assignment.professor_id === professorId)?.professor ? `${teacherAssignments.find((assignment) => assignment.professor_id === professorId)?.professor?.first_name} ${teacherAssignments.find((assignment) => assignment.professor_id === professorId)?.professor?.last_name ?? ""}`.trim() : professorId ? "Current assigned teacher" : "Select an assigned teacher"} disabled={!batchId || !canReadAssignments} placeholder={canReadAssignments ? "Select an assigned teacher" : "Assignment access required"} error={form.formState.errors.professor_id?.message} onChange={(value) => form.setValue("professor_id", value, { shouldValidate: true, shouldDirty: true })}>
                {professorId && !teacherAssignments.some((assignment) => assignment.professor_id === professorId) ? <SelectItem value={professorId}>{isEdit && timetable?.professor_id === professorId ? "Current assigned teacher" : "Selected teacher"}</SelectItem> : null}
                {teacherAssignments.map((assignment) => <SelectItem key={assignment.professor_id} value={assignment.professor_id}>{assignment.professor ? `${assignment.professor.first_name} ${assignment.professor.last_name ?? ""}`.trim() : "Assigned teacher"}</SelectItem>)}
              </ResourceSelect>

              <ResourceSelect label="Room (optional)" value={classroomId || "none"} displayValue={classrooms.find((room) => room.id === classroomId)?.name ?? "No room"} disabled={!branchId || !canReadClassrooms} placeholder="No room" onChange={(value) => form.setValue("classroom_id", value === "none" ? "" : value, { shouldValidate: true, shouldDirty: true })}>
                <SelectItem value="none">No room</SelectItem>
                {classrooms.map((room) => <SelectItem key={room.id} value={room.id}>{room.name} · {room.code}</SelectItem>)}
              </ResourceSelect>
            </div>

            {!canReadAssignments && <p className="text-xs text-muted-foreground">Teacher choices require professor assignment read access. Ask an administrator to grant `academic.professor_assignments.read`.</p>}
            {batchId && canReadAssignments && !assignmentsQuery.isPending && !assignmentsQuery.isError && teacherAssignments.length === 0 ? <p className="text-xs text-muted-foreground">No active teacher assignment matches this batch, date, and subject. Select a subject or assign a teacher to the batch before scheduling.</p> : null}
            {assignmentsQuery.isError ? <p className="text-xs text-destructive">Could not load assigned teachers. Retry after checking your assignment access.</p> : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="timetable-start-time">Start time</Label>
                <Input id="timetable-start-time" type="time" step="60" aria-invalid={Boolean(form.formState.errors.start_time)} {...form.register("start_time")} />
                {form.formState.errors.start_time ? <p className="text-xs text-destructive">{form.formState.errors.start_time.message}</p> : null}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="timetable-end-time">End time</Label>
                <Input id="timetable-end-time" type="time" step="60" aria-invalid={Boolean(form.formState.errors.end_time)} {...form.register("end_time")} />
                {form.formState.errors.end_time ? <p className="text-xs text-destructive">{form.formState.errors.end_time.message}</p> : null}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="timetable-effective-from">Effective from</Label>
                <Input id="timetable-effective-from" type="date" aria-invalid={Boolean(form.formState.errors.effective_from)} {...form.register("effective_from")} />
                {form.formState.errors.effective_from ? <p className="text-xs text-destructive">{form.formState.errors.effective_from.message}</p> : null}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="timetable-effective-until">Effective until (optional)</Label>
                <Input id="timetable-effective-until" type="date" aria-invalid={Boolean(form.formState.errors.effective_until)} {...form.register("effective_until")} />
                {form.formState.errors.effective_until ? <p className="text-xs text-destructive">{form.formState.errors.effective_until.message}</p> : null}
              </div>
            </div>

            {submitError ? <Alert variant="destructive"><AlertDescription>{submitError}</AlertDescription></Alert> : null}
            {coursesQuery.isError || batchesQuery.isError || subjectsQuery.isError || classroomsQuery.isError ? <Alert variant="destructive"><AlertDescription>Some schedule options could not be loaded. Retry the affected list before saving.</AlertDescription></Alert> : null}
            {isEdit && timetable ? <p className="text-xs text-muted-foreground">Editing {getWeekdayName(timetable.day_of_week)} · {formatTime(timetable.start_time)}–{formatTime(timetable.end_time)}. Batch, branch and course are fixed by the backend.</p> : null}
          </div>

          <SheetFooter className="border-t px-4 py-3">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={isPending || !canManage || (isEdit && !form.formState.isDirty)}>
              {isPending ? <Loader2Icon className="animate-spin" /> : null}
              {isEdit ? "Save changes" : "Create timetable"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  )
}
