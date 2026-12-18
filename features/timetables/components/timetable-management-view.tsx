"use client"

import { useMemo, useState } from "react"
import { toast } from "sonner"
import { CircleAlertIcon, ListIcon, PlusIcon, RefreshCwIcon, Rows3Icon } from "lucide-react"

import { PageHeader } from "@/components/shared/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useBatchesList, type AcademicBatch } from "@/features/batches"
import { useBranchesList } from "@/features/branches"
import { useClassroomsList, type InstituteClassroom } from "@/features/classrooms"
import { useCoursesList } from "@/features/courses"
import { useAuthorization, useInstitute, useInstituteEntitlements } from "@/features/institutes"
import { hasBranchAccess } from "@/features/institutes/authorization"
import { useProfessorAssignmentsList } from "@/features/assignments"
import { useProfessorsList } from "@/features/professors"
import { useSubjectsList } from "@/features/subjects"
import { HolidayDetailsDialog } from "@/features/holidays"

import { getTimetableErrorMessage } from "../errors"
import { getDateInTimezone, getWeekDates, getWeekStart, overlapsWeek, shiftDate } from "../date-utils"
import { useTimetableMutations } from "../hooks/use-timetable-mutations"
import { useTimetableHolidays, useTimetablesList } from "../hooks/use-timetables"
import type { AcademicTimetable, CreateTimetableInput, TimetableFormValues, TimetableLifecycleAction, TimetableListStatus, UpdateTimetableInput } from "../types"
import { TimetableDetailsSheet } from "./timetable-details-sheet"
import { TimetableFormSheet } from "./timetable-form-sheet"
import { TimetableGenerationDialog, TimetableLifecycleDialog } from "./timetable-confirmation-dialog"
import { TimetableList } from "./timetable-list"
import { TimetableCalendarView } from "./timetable-calendar-view"
import type { TimetableDisplayEntry } from "./timetable-week-view"

const PAGE_SIZE = 25
const ACADEMIC_ENABLED = "academic.enabled"

function FilterSelect({ label, value, displayValue, onChange, children, className, disabled }: {
  label: string
  value: string
  displayValue: string
  onChange: (value: string) => void
  children: React.ReactNode
  className?: string
  disabled?: boolean
}) {
  return <Select value={value} onValueChange={(next) => next && onChange(next)} disabled={disabled}><SelectTrigger aria-label={label} className={className ?? "w-full sm:w-48"}><SelectValue placeholder={label}>{displayValue}</SelectValue></SelectTrigger><SelectContent>{children}</SelectContent></Select>
}

export function TimetableManagementView() {
  const { activeInstitute, selectedBranchId } = useInstitute()
  const { authorization, authorizedBranches, isReady: authReady, canAccess } = useAuthorization()
  const { businessOperationsEnabled, getEntitlement, isLoading: entitlementsLoading, isError: entitlementsError } = useInstituteEntitlements()
  const mutations = useTimetableMutations()

  const canRead = canAccess({ anyPermissions: ["academic.timetables.read", "academic.timetables.manage"] })
  const canManagePermission = canAccess({ anyPermissions: ["academic.timetables.manage"] })
  const canReadBranches = canAccess({ anyPermissions: ["branches.read", "branches.manage"] })
  const canReadCourses = canAccess({ anyPermissions: ["academic.courses.read", "academic.courses.manage"] })
  const canReadBatches = canAccess({ anyPermissions: ["academic.batches.read", "academic.batches.manage"] })
  const canReadSubjects = canAccess({ anyPermissions: ["academic.subjects.read", "academic.subjects.manage"] })
  const canReadAssignments = canAccess({ anyPermissions: ["academic.professor_assignments.read", "academic.professor_assignments.manage"] })
  const canReadProfessors = canAccess({ anyPermissions: ["professors.read", "professors.manage"] })
  const canReadClassrooms = canAccess({ anyPermissions: ["academic.classrooms.read", "academic.classrooms.manage"] })
  const hasResolvedEntitlements = !entitlementsLoading && !entitlementsError
  const academicEnabled = getEntitlement(ACADEMIC_ENABLED)
  const canMutate = canManagePermission && activeInstitute?.status === "active" && businessOperationsEnabled && (!hasResolvedEntitlements || academicEnabled?.is_enabled === true)

  const [branchFilter, setBranchFilter] = useState(selectedBranchId ?? "all")
  const [courseFilter, setCourseFilter] = useState("all")
  const [batchFilter, setBatchFilter] = useState("all")
  const [teacherFilter, setTeacherFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState<TimetableListStatus>("active")
  const [view, setView] = useState<"week" | "list">("week")
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const [detailsId, setDetailsId] = useState<string | null>(null)
  const [formState, setFormState] = useState<{ open: boolean; timetable: AcademicTimetable | null }>({ open: false, timetable: null })
  const [lifecycleState, setLifecycleState] = useState<{ timetable: AcademicTimetable | null; action: TimetableLifecycleAction | null }>({ timetable: null, action: null })
  const [generationSchedule, setGenerationSchedule] = useState<AcademicTimetable | null>(null)
  const [generationResult, setGenerationResult] = useState<Awaited<ReturnType<typeof mutations.generate.mutateAsync>> | null>(null)
  const [selectedHolidayId, setSelectedHolidayId] = useState<string | null>(null)

  const canFilterTeachers = canReadProfessors || canReadAssignments
  const branchesQuery = useBranchesList({ include_archived: true, limit: 100, offset: 0 }, { enabled: authReady && canReadBranches })
  const accessibleBranches = branchesQuery.data?.data.branches ?? authorizedBranches
  const branches = useMemo(() => accessibleBranches.filter((branch) => hasBranchAccess(authorization, branch.id)), [accessibleBranches, authorization])

  const branchId = branchFilter === "all" ? undefined : branchFilter
  const coursesQuery = useCoursesList({ branch_id: branchId, status: "active", limit: 100, offset: 0 }, { enabled: authReady && canReadCourses })
  const batchesQuery = useBatchesList({ branch_id: branchId, include_archived: true, limit: 100, offset: 0 }, { enabled: authReady && canReadBatches })
  const subjectsQuery = useSubjectsList({ include_archived: true, limit: 100, offset: 0 }, { enabled: authReady && canReadSubjects })
  const professorsQuery = useProfessorsList({ branch_id: branchId, include_archived: true, limit: 100, offset: 0 }, { enabled: authReady && canReadProfessors })
  const classroomsQuery = useClassroomsList({ branch_id: branchId, include_archived: true, limit: 100, offset: 0 }, { enabled: authReady && canReadClassrooms })
  const assignmentsQuery = useProfessorAssignmentsList({ branch_id: branchId, limit: 100, offset: 0 }, { enabled: authReady && canReadAssignments })

  const timetableFilters = useMemo(() => ({
    status: statusFilter,
    batch_id: batchFilter === "all" ? undefined : batchFilter,
    professor_id: teacherFilter === "all" ? undefined : teacherFilter,
  }), [batchFilter, statusFilter, teacherFilter])
  const timetablesQuery = useTimetablesList(timetableFilters, { enabled: canRead })
  const timezone = activeInstitute?.timezone || "UTC"
  const today = getDateInTimezone(timezone)
  const activeDate = selectedDate ?? today
  const weekStart = getWeekStart(activeDate)
  const weekDates = getWeekDates(weekStart)
  const weekStartDate = weekDates[0]
  const weekEndDate = weekDates[6]
  const holidayParams = useMemo(() => ({
    branch_id: branchId,
    from_date: weekStartDate,
    to_date: weekEndDate,
  }), [branchId, weekStartDate, weekEndDate])
  const holidaysQuery = useTimetableHolidays(holidayParams)

  const batches = useMemo(() => batchesQuery.data?.data.batches ?? [], [batchesQuery.data])
  const courses = useMemo(() => coursesQuery.data?.data.courses ?? [], [coursesQuery.data])
  const subjects = useMemo(() => subjectsQuery.data?.data.subjects ?? [], [subjectsQuery.data])
  const professors = useMemo(() => professorsQuery.data?.data.professors ?? [], [professorsQuery.data])
  const classrooms = useMemo(() => classroomsQuery.data?.data.classrooms ?? [], [classroomsQuery.data])
  const batchById = useMemo(() => new Map(batches.map((batch: AcademicBatch) => [batch.id, batch])), [batches])
  const courseById = useMemo(() => new Map(courses.map((course) => [course.id, course])), [courses])
  const subjectById = useMemo(() => new Map(subjects.map((subject) => [subject.id, subject])), [subjects])
  const professorById = useMemo(() => new Map(professors.map((professor) => [professor.id, professor])), [professors])
  const classroomById = useMemo(() => new Map(classrooms.map((classroom: InstituteClassroom) => [classroom.id, classroom])), [classrooms])
  const teacherOptions = useMemo(() => {
    const options = new Map(professors.map((professor) => [professor.id, {
      id: professor.id,
      label: `${professor.member.first_name} ${professor.member.last_name ?? ""}`.trim(),
    }]))
    for (const assignment of assignmentsQuery.data?.data.assignments ?? []) {
      if (assignment.professor) options.set(assignment.professor_id, {
        id: assignment.professor_id,
        label: `${assignment.professor.first_name} ${assignment.professor.last_name ?? ""}`.trim(),
      })
    }
    return [...options.values()]
  }, [professors, assignmentsQuery.data])

  const entries = useMemo<TimetableDisplayEntry[]>(() => (timetablesQuery.data?.data.timetables ?? []).flatMap((schedule) => {
    const batch = batchById.get(schedule.batch_id)
    if (branchId && batch?.branch_id !== branchId) return []
    if (courseFilter !== "all" && batch?.course_id !== courseFilter) return []
    const course = batch ? courseById.get(batch.course_id) : undefined
    const subject = schedule.subject_id ? subjectById.get(schedule.subject_id) : null
    const professor = professorById.get(schedule.professor_id)
    const classroom = schedule.classroom_id ? classroomById.get(schedule.classroom_id) : null
    return [{
      schedule,
      branchId: batch?.branch_id ?? null,
      branchName: batch?.branch.name ?? "Branch details unavailable",
      courseName: batch?.course.name ?? course?.name ?? "Course details unavailable",
      batchName: batch?.name ?? `Batch ${schedule.batch_id.slice(0, 8)}`,
      batchCode: batch?.code ?? schedule.batch_id.slice(0, 8),
      teacherName: professor ? `${professor.member.first_name} ${professor.member.last_name ?? ""}`.trim() : `Teacher ${schedule.professor_id.slice(0, 8)}`,
      subjectName: subject?.name ?? (schedule.subject_id ? `Subject ${schedule.subject_id.slice(0, 8)}` : "No subject"),
      roomName: classroom?.name ?? (schedule.classroom_id ? `Room ${schedule.classroom_id.slice(0, 8)}` : "No room assigned"),
    }]
  }), [timetablesQuery.data, batchById, branchId, courseFilter, courseById, subjectById, professorById, classroomById])
  const weekEntries = useMemo(() => entries.filter(({ schedule }) => overlapsWeek(schedule.effective_from, schedule.effective_until, weekStart)), [entries, weekStart])
  const holidays = holidaysQuery.data ?? []
  const pagedEntries = entries.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
  const totalPages = Math.max(1, Math.ceil(entries.length / PAGE_SIZE))
  const canCreate = canMutate && canReadCourses && canReadBatches && canReadAssignments && branches.some((branch) => branch.status === "active")
  const createBlockedReason = !canManagePermission ? "You have read-only timetable access." : !canMutate ? "Timetable changes require an active institute, subscription and academic entitlement." : !canReadBatches || !canReadCourses ? "Course and batch read access is needed to choose a valid timetable scope." : !canReadAssignments ? "Professor assignment read access is needed to choose an eligible teacher." : !branches.some((branch) => branch.status === "active") ? "No accessible active branch is available." : null

  function canManageSchedule(schedule: AcademicTimetable) {
    const batch = batchById.get(schedule.batch_id)
    return Boolean(canMutate && batch && hasBranchAccess(authorization, batch.branch_id))
  }

  function selectBranch(value: string) {
    setBranchFilter(value)
    setCourseFilter("all")
    setBatchFilter("all")
    setPage(0)
  }

  function handleFormOpen(timetable: AcademicTimetable | null) {
    if (timetable && !canManageSchedule(timetable)) return
    setDetailsId(null)
    setFormState({ open: true, timetable })
  }

  async function saveTimetable(values: TimetableFormValues) {
    if (!canMutate) throw new Error(createBlockedReason ?? "Timetable changes are unavailable.")
    if (formState.timetable) {
      const current = formState.timetable
      const input: UpdateTimetableInput = {}
      if (values.professor_id !== current.professor_id) input.professor_id = values.professor_id
      const subjectId = values.subject_id || null
      if (subjectId !== current.subject_id) input.subject_id = subjectId
      const classroomId = values.classroom_id || null
      if (classroomId !== current.classroom_id) input.classroom_id = classroomId
      if (values.day_of_week !== current.day_of_week) input.day_of_week = values.day_of_week
      if (values.start_time !== current.start_time.slice(0, 5)) input.start_time = values.start_time
      if (values.end_time !== current.end_time.slice(0, 5)) input.end_time = values.end_time
      if (values.effective_from !== current.effective_from) input.effective_from = values.effective_from
      const effectiveUntil = values.effective_until || null
      if (effectiveUntil !== current.effective_until) input.effective_until = effectiveUntil
      if (Object.keys(input).length === 0) throw new Error("Make a schedule change before saving.")
      try {
        await mutations.update.mutateAsync({ id: current.id, input })
        toast.success("Timetable updated")
      } catch (error) {
        throw new Error(getTimetableErrorMessage(error))
      }
    } else {
      const input: CreateTimetableInput = {
        batch_id: values.batch_id,
        professor_id: values.professor_id,
        subject_id: values.subject_id || null,
        classroom_id: values.classroom_id || null,
        day_of_week: values.day_of_week,
        start_time: values.start_time,
        end_time: values.end_time,
        effective_from: values.effective_from,
        effective_until: values.effective_until || null,
      }
      try {
        await mutations.create.mutateAsync(input)
        toast.success("Timetable created")
      } catch (error) {
        throw new Error(getTimetableErrorMessage(error))
      }
    }
    setFormState({ open: false, timetable: null })
  }

  async function confirmLifecycle() {
    const { timetable, action } = lifecycleState
    if (!timetable || !action) return
    await mutations.transition.mutateAsync({ id: timetable.id, action })
    toast.success(action === "archive" ? "Timetable archived" : action === "deactivate" ? "Timetable deactivated" : "Timetable reactivated")
    setLifecycleState({ timetable: null, action: null })
  }

  async function confirmGeneration() {
    if (!generationSchedule) return
    const result = await mutations.generate.mutateAsync(generationSchedule.id)
    setGenerationResult(result)
    toast.success(`Generated ${result.generated_count} lecture${result.generated_count === 1 ? "" : "s"}`)
  }

  const dataLoading = (canRead && timetablesQuery.isPending) || (canReadBatches && batchesQuery.isPending) || (canReadBranches && branchesQuery.isPending)
  const listError = timetablesQuery.error ?? (canReadBatches ? batchesQuery.error : null)
  const timezoneLabel = timezone.replaceAll("_", " ")
  const weekListLabel = statusFilter === "all" ? "All statuses" : statusFilter === "active" ? "Active schedules" : statusFilter === "inactive" ? "Inactive schedules" : "Archived schedules"

  return (
    <div className="space-y-5">
      <PageHeader title="Timetables" description={`Weekly class schedule · ${timezoneLabel}`} actions={<Button onClick={() => handleFormOpen(null)} disabled={!canCreate}><PlusIcon />Create timetable</Button>} />
      {createBlockedReason && canManagePermission ? <Alert><CircleAlertIcon /><AlertDescription>{createBlockedReason}</AlertDescription></Alert> : null}
      {!canRead ? <Alert variant="destructive"><CircleAlertIcon /><AlertTitle>Timetable access required</AlertTitle><AlertDescription>You need `academic.timetables.read` or `academic.timetables.manage` to view recurring schedules.</AlertDescription></Alert> : null}
      <section aria-label="Timetable calendar" className="overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm">
        {listError ? <Alert variant="destructive" className="m-4"><CircleAlertIcon /><AlertDescription>{getTimetableErrorMessage(listError, "Timetables could not be loaded.")}</AlertDescription><Button size="sm" variant="outline" onClick={() => void timetablesQuery.refetch()}><RefreshCwIcon />Retry</Button></Alert> : null}
        {holidaysQuery.isError ? <Alert variant="destructive" className="m-4"><CircleAlertIcon /><AlertDescription>Applicable academic holidays could not be loaded. Timetable entries remain available; generation is still governed by the backend.</AlertDescription></Alert> : null}

        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3 sm:p-4">
          <FilterSelect label="Branch" value={branchFilter} displayValue={branchFilter === "all" ? "All branches" : branches.find((branch) => branch.id === branchFilter)?.name ?? "Selected branch"} onChange={selectBranch} disabled={!canReadBatches || branches.length === 0}><SelectItem value="all">All accessible branches</SelectItem>{branches.map((branch) => <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>)}</FilterSelect>
          <FilterSelect label="Course" value={courseFilter} displayValue={courseFilter === "all" ? "All courses" : courses.find((course) => course.id === courseFilter)?.name ?? "Selected course"} onChange={(value) => { setCourseFilter(value); setBatchFilter("all"); setPage(0) }} disabled={!canReadCourses}><SelectItem value="all">All courses</SelectItem>{courses.map((course) => <SelectItem key={course.id} value={course.id}>{course.name}</SelectItem>)}</FilterSelect>
          <FilterSelect label="Batch" value={batchFilter} displayValue={batchFilter === "all" ? "All batches" : batches.find((batch: AcademicBatch) => batch.id === batchFilter)?.name ?? "Selected batch"} onChange={(value) => { setBatchFilter(value); setPage(0) }} disabled={!canReadBatches}><SelectItem value="all">All batches</SelectItem>{batches.filter((batch: AcademicBatch) => courseFilter === "all" || batch.course_id === courseFilter).map((batch: AcademicBatch) => <SelectItem key={batch.id} value={batch.id}>{batch.name}</SelectItem>)}</FilterSelect>
          <FilterSelect label="Teacher" value={teacherFilter} displayValue={teacherFilter === "all" ? "All teachers" : teacherOptions.find((teacher) => teacher.id === teacherFilter)?.label ?? "Selected teacher"} onChange={(value) => { setTeacherFilter(value); setPage(0) }} disabled={!canFilterTeachers}><SelectItem value="all">All teachers</SelectItem>{teacherOptions.map((teacher) => <SelectItem key={teacher.id} value={teacher.id}>{teacher.label}</SelectItem>)}</FilterSelect>
          <FilterSelect label="Status" value={statusFilter} displayValue={{ active: "Active", inactive: "Inactive", archived: "Archived", all: "All statuses" }[statusFilter]} onChange={(value) => { setStatusFilter(value as TimetableListStatus); setPage(0) }} className="w-full sm:w-40"><SelectItem value="active">Active</SelectItem><SelectItem value="inactive">Inactive</SelectItem><SelectItem value="archived">Archived</SelectItem><SelectItem value="all">All statuses</SelectItem></FilterSelect>
          <div className="ml-auto flex items-center gap-1 rounded-lg border border-border p-1">
            <Button size="sm" variant={view === "week" ? "secondary" : "ghost"} onClick={() => setView("week")} aria-pressed={view === "week"}><Rows3Icon />Week</Button>
            <Button size="sm" variant={view === "list" ? "secondary" : "ghost"} onClick={() => setView("list")} aria-pressed={view === "list"}><ListIcon />List</Button>
          </div>
        </div>

        {view === "week" ? <>
          {holidays.length ? <p className="border-b border-border px-5 py-2 text-xs text-muted-foreground">Holidays suppress new occurrences for the institute or matching branch. Existing lectures and attendance stay unchanged.</p> : null}
          <TimetableCalendarView weekStart={weekStart} selectedDate={activeDate} today={today} entries={weekEntries} holidays={holidays} isLoading={dataLoading} branchId={branchId} onDateChange={setSelectedDate} onWeekChange={(weeks) => setSelectedDate(shiftDate(activeDate, weeks * 7))} onToday={() => setSelectedDate(today)} onSelect={(schedule) => setDetailsId(schedule.id)} onHolidaySelect={(holiday) => setSelectedHolidayId(holiday.id)} />
        </> : <div className="space-y-3 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3"><div><h2 className="text-sm font-semibold text-foreground">{weekListLabel}</h2><p className="text-xs text-muted-foreground">{entries.length} schedules</p></div><span className="text-xs text-muted-foreground">Page {page + 1} of {totalPages}</span></div>
          {dataLoading ? <TimetableList entries={[]} isLoading /> : <TimetableList entries={pagedEntries} onSelect={(entry) => setDetailsId(entry.schedule.id)} />}
          <div className="flex justify-end gap-2"><Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((current) => Math.max(0, current - 1))}>Previous</Button><Button variant="outline" size="sm" disabled={page + 1 >= totalPages} onClick={() => setPage((current) => Math.min(totalPages - 1, current + 1))}>Next</Button></div>
        </div>}
      </section>

      <TimetableFormSheet
        key={`${formState.timetable?.id ?? "new"}-${formState.open ? "open" : "closed"}`}
        open={formState.open}
        onOpenChange={(open) => setFormState((state) => ({ ...state, open }))}
        timetable={formState.timetable}
        branches={branches}
        batches={batches}
        selectedBranchId={branchId ?? selectedBranchId}
        instituteTimezone={timezone}
        canReadCourses={canReadCourses}
        canReadBatches={canReadBatches}
        canReadSubjects={canReadSubjects}
        canReadAssignments={canReadAssignments}
        canReadClassrooms={canReadClassrooms}
        canManage={canCreate || Boolean(formState.timetable && canManageSchedule(formState.timetable))}
        isPending={mutations.create.isPending || mutations.update.isPending}
        onSave={saveTimetable}
      />
      <TimetableDetailsSheet
        timetableId={detailsId}
        open={Boolean(detailsId)}
        onOpenChange={(open) => { if (!open) setDetailsId(null) }}
        batch={detailsId ? batchById.get(timetablesQuery.data?.data.timetables.find((schedule) => schedule.id === detailsId)?.batch_id ?? "") : undefined}
        subjectName={(id) => id ? subjectById.get(id)?.name ?? `Subject ${id.slice(0, 8)}` : "No subject"}
        teacherName={(id) => {
          const professor = professorById.get(id)
          return professor ? `${professor.member.first_name} ${professor.member.last_name ?? ""}`.trim() : `Teacher ${id.slice(0, 8)}`
        }}
        classroomName={(id) => id ? classroomById.get(id)?.name ?? `Room ${id.slice(0, 8)}` : "No room assigned"}
        canEdit={canManageSchedule}
        canGenerate={(schedule) => canManageSchedule(schedule) && schedule.status === "active"}
        onEdit={(schedule) => handleFormOpen(schedule)}
        onLifecycleAction={(schedule, action) => { mutations.transition.reset(); setLifecycleState({ timetable: schedule, action }) }}
        onGenerate={(schedule) => { mutations.generate.reset(); setGenerationResult(null); setGenerationSchedule(schedule) }}
        instituteTimezone={timezone}
      />
      <TimetableLifecycleDialog
        schedule={lifecycleState.timetable}
        action={lifecycleState.action}
        open={Boolean(lifecycleState.timetable && lifecycleState.action)}
        onOpenChange={(open) => { if (!open) setLifecycleState({ timetable: null, action: null }) }}
        isPending={mutations.transition.isPending}
        error={mutations.transition.error}
        onConfirm={confirmLifecycle}
      />
      <TimetableGenerationDialog
        schedule={generationSchedule}
        open={Boolean(generationSchedule)}
        onOpenChange={(open) => { if (!open) { setGenerationSchedule(null); setGenerationResult(null); mutations.generate.reset() } }}
        result={generationResult}
        error={mutations.generate.error}
        isPending={mutations.generate.isPending}
        onConfirm={confirmGeneration}
      />
      <HolidayDetailsDialog holidayId={selectedHolidayId} onOpenChange={(open) => { if (!open) setSelectedHolidayId(null) }} branchName={selectedHolidayId ? branches.find((branch) => branch.id === holidays.find((holiday) => holiday.id === selectedHolidayId)?.branch_id)?.name : undefined}/>
    </div>
  )
}
