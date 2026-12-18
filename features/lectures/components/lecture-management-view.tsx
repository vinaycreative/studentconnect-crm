"use client"

import { useMemo, useState } from "react"
import { CalendarDaysIcon, ChevronLeftIcon, ChevronRightIcon, ListIcon, PlusIcon, RefreshCwIcon, ScanBarcodeIcon } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { PageHeader } from "@/components/shared/page-header"
import { useBatchesList, type AcademicBatch } from "@/features/batches"
import { useBranchesList } from "@/features/branches"
import { useClassroomsList, type InstituteClassroom } from "@/features/classrooms"
import { useCoursesList } from "@/features/courses"
import { useAuthorization, useInstitute, useInstituteEntitlements } from "@/features/institutes"
import { hasBranchAccess } from "@/features/institutes/authorization"
import { useProfessorAssignmentsList } from "@/features/assignments"
import { useProfessorsList } from "@/features/professors"
import { useSubjectsList } from "@/features/subjects"
import { useTimetableHolidays } from "@/features/timetables/hooks/use-timetables"
import { HolidayDetailsDialog } from "@/features/holidays"
import { getDateInTimezone } from "@/features/timetables/date-utils"
import { getLectureErrorMessage } from "../errors"
import { dateRangeForView, formatClock, formatLectureDate, shiftLocalDate, startOfDayIso, startOfNextDayIso, type CalendarView } from "../date-utils"
import { useLecturesList } from "../hooks/use-lectures"
import { useLectureMutations } from "../hooks/use-lecture-mutations"
import type { Lecture } from "../schema"
import { LectureCalendar, type LectureCalendarEntry } from "./lecture-calendar"
import { LectureDetailsSheet } from "./lecture-details-sheet"
import { LectureFormSheet } from "./lecture-form-sheet"
import { LectureStatusBadge } from "./lecture-status-badge"

const ACADEMIC_ENABLED = "academic.enabled"
const EMPTY_LIST: never[] = []
type QuickScope = "today" | "upcoming" | "historical" | "all"

function Filter({ label, value, display, onChange, children, disabled = false }: { label: string; value: string; display: string; onChange: (value: string) => void; children: React.ReactNode; disabled?: boolean }) {
  return <Select value={value} onValueChange={(next) => next && onChange(next)} disabled={disabled}><SelectTrigger aria-label={label} className="w-full sm:w-44"><SelectValue placeholder={label}>{display}</SelectValue></SelectTrigger><SelectContent>{children}</SelectContent></Select>
}

function formatDateInput(value: string) { return value }

export function LectureManagementView() {
  const { activeInstitute, selectedBranchId } = useInstitute()
  const { authorization, authorizedBranches, isReady, canAccess } = useAuthorization()
  const { businessOperationsEnabled, getEntitlement, isLoading: entitlementsLoading, isError: entitlementsError } = useInstituteEntitlements()
  const mutations = useLectureMutations()
  const timezone = activeInstitute?.timezone || "UTC"
  const today = getDateInTimezone(timezone)
  const canRead = canAccess({ anyPermissions: ["academic.lectures.read", "academic.lectures.manage"] })
  const canManagePermission = canAccess({ anyPermissions: ["academic.lectures.manage"] })
  const canManageTimetablePermission = canAccess({ anyPermissions: ["academic.timetables.manage"] })
  const canReadBranches = canAccess({ anyPermissions: ["branches.read", "branches.manage"] })
  const canReadCourses = canAccess({ anyPermissions: ["academic.courses.read", "academic.courses.manage"] })
  const canReadBatches = canAccess({ anyPermissions: ["academic.batches.read", "academic.batches.manage"] })
  const canReadSubjects = canAccess({ anyPermissions: ["academic.subjects.read", "academic.subjects.manage"] })
  const canReadAssignments = canAccess({ anyPermissions: ["academic.professor_assignments.read", "academic.professor_assignments.manage"] })
  const canReadProfessors = canAccess({ anyPermissions: ["professors.read", "professors.manage"] })
  const canReadClassrooms = canAccess({ anyPermissions: ["academic.classrooms.read", "academic.classrooms.manage"] })
  const canReadAttendance = canAccess({ anyPermissions: ["academic.attendance.read", "academic.attendance.manage", "academic.attendance.correct"] })
  const canManageAttendance = canAccess({ anyPermissions: ["academic.attendance.manage"] })
  const canUseScanner = canAccess({ anyPermissions: ["institute.attendance.read", "institute.attendance.manage", "institute.attendance.correct"] })
  const hasResolvedEntitlements = !entitlementsLoading && !entitlementsError
  const academicEnabled = getEntitlement(ACADEMIC_ENABLED)
  const academicMutationsEnabled = activeInstitute?.status === "active" && businessOperationsEnabled && (!hasResolvedEntitlements || academicEnabled?.is_enabled === true)
  const canMutate = canManagePermission && academicMutationsEnabled
  const [view, setView] = useState<CalendarView>("week")
  const [selectedDate, setSelectedDate] = useState(today)
  const [quickScope, setQuickScope] = useState<QuickScope>("all")
  const [fromDate, setFromDate] = useState(today)
  const [toDate, setToDate] = useState(today)
  const [branchFilter, setBranchFilter] = useState(selectedBranchId ?? "all")
  const [courseFilter, setCourseFilter] = useState("all")
  const [batchFilter, setBatchFilter] = useState("all")
  const [subjectFilter, setSubjectFilter] = useState("all")
  const [teacherFilter, setTeacherFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")
  const [formOpen, setFormOpen] = useState(false)
  const [selectedEntry, setSelectedEntry] = useState<LectureCalendarEntry | null>(null)
  const [selectedHolidayId, setSelectedHolidayId] = useState<string | null>(null)

  const branchesQuery = useBranchesList({ include_archived: true, limit: 100, offset: 0 }, { enabled: isReady && canReadBranches })
  const branches = useMemo(() => (branchesQuery.data?.data.branches ?? authorizedBranches).filter((branch) => hasBranchAccess(authorization, branch.id)), [branchesQuery.data, authorizedBranches, authorization])
  const branchId = branchFilter === "all" ? undefined : branchFilter
  const coursesQuery = useCoursesList({ branch_id: branchId, status: "active", limit: 100, offset: 0 }, { enabled: isReady && canReadCourses })
  const batchesQuery = useBatchesList({ branch_id: branchId, course_id: courseFilter === "all" ? undefined : courseFilter, include_archived: true, limit: 100, offset: 0 }, { enabled: isReady && canReadBatches })
  const subjectsQuery = useSubjectsList({ course_id: courseFilter === "all" ? undefined : courseFilter, status: "active", limit: 100, offset: 0 }, { enabled: isReady && canReadSubjects })
  const professorsQuery = useProfessorsList({ branch_id: branchId, status: "active", limit: 100, offset: 0 }, { enabled: isReady && canReadProfessors })
  const assignmentsQuery = useProfessorAssignmentsList({ branch_id: branchId, status: "active", limit: 100, offset: 0 }, { enabled: isReady && canReadAssignments })
  const classroomsQuery = useClassroomsList({ branch_id: branchId, include_archived: true, limit: 100, offset: 0 }, { enabled: isReady && canReadClassrooms })
  const batches = batchesQuery.data?.data.batches ?? EMPTY_LIST
  const courses = coursesQuery.data?.data.courses ?? EMPTY_LIST
  const subjects = subjectsQuery.data?.data.subjects ?? EMPTY_LIST
  const professors = professorsQuery.data?.data.professors ?? EMPTY_LIST
  const classrooms = classroomsQuery.data?.data.classrooms ?? EMPTY_LIST
  const coursesById = useMemo(() => new Map(courses.map((item) => [item.id, item])), [courses])
  const batchesById = useMemo(() => new Map(batches.map((item: AcademicBatch) => [item.id, item])), [batches])
  const subjectsById = useMemo(() => new Map(subjects.map((item) => [item.id, item])), [subjects])
  const professorsById = useMemo(() => new Map(professors.map((item) => [item.id, item])), [professors])
  const classroomsById = useMemo(() => new Map(classrooms.map((item: InstituteClassroom) => [item.id, item])), [classrooms])
  const teacherOptions = useMemo(() => {
    const result = new Map(professors.map((professor) => [professor.id, `${professor.member.first_name} ${professor.member.last_name ?? ""}`.trim()]))
    for (const assignment of assignmentsQuery.data?.data.assignments ?? []) if (assignment.professor) result.set(assignment.professor_id, `${assignment.professor.first_name} ${assignment.professor.last_name ?? ""}`.trim())
    return [...result].map(([id, name]) => ({ id, name }))
  }, [professors, assignmentsQuery.data])

  const viewRange = view === "list" ? { from: fromDate, to: toDate } : dateRangeForView(view, selectedDate)
  const requestRange = useMemo(() => {
    if (quickScope === "today") return { starts_after: startOfDayIso(today, timezone), starts_before: startOfNextDayIso(today, timezone) }
    if (quickScope === "upcoming") return { starts_after: new Date().toISOString() }
    if (quickScope === "historical") return { starts_before: startOfDayIso(today, timezone) }
    return { starts_after: startOfDayIso(viewRange.from, timezone), starts_before: startOfNextDayIso(viewRange.to, timezone) }
  }, [quickScope, today, timezone, viewRange.from, viewRange.to])
  const invalidRange = quickScope === "all" && view === "list" && Boolean(fromDate && toDate && fromDate > toDate)
  const serverStatus = statusFilter === "all" ? undefined : statusFilter as Lecture["status"]
  const lecturesQuery = useLecturesList({ batch_id: batchFilter === "all" ? undefined : batchFilter, professor_id: teacherFilter === "all" ? undefined : teacherFilter, status: serverStatus, ...requestRange }, canRead && !invalidRange)
  const holidayRange = quickScope === "all" ? viewRange : { from: today, to: today }
  const holidaysQuery = useTimetableHolidays({ branch_id: branchId, from_date: holidayRange.from, to_date: holidayRange.to })
  const lectures = lecturesQuery.data ?? EMPTY_LIST
  const entries = useMemo<LectureCalendarEntry[]>(() => lectures.flatMap((lecture) => {
    const batch = batchesById.get(lecture.batch_id)
    if (!batch || !hasBranchAccess(authorization, batch.branch_id)) return []
    if (branchId && batch.branch_id !== branchId) return []
    if (courseFilter !== "all" && batch.course_id !== courseFilter) return []
    if (batchFilter !== "all" && lecture.batch_id !== batchFilter) return []
    if (subjectFilter !== "all" && lecture.subject_id !== subjectFilter) return []
    if (teacherFilter !== "all" && lecture.professor_id !== teacherFilter) return []
    if (statusFilter !== "all" && lecture.status !== statusFilter) return []
    return [{
      lecture,
      branchId: batch.branch_id,
      branchName: batch.branch.name,
      courseName: batch.course.name ?? coursesById.get(batch.course_id)?.name ?? "Course details unavailable",
      batchName: batch.name,
      subjectName: lecture.subject_id ? subjectsById.get(lecture.subject_id)?.name ?? `Subject ${lecture.subject_id.slice(0, 8)}` : "No subject",
      teacherName: professorsById.get(lecture.professor_id) ? `${professorsById.get(lecture.professor_id)!.member.first_name} ${professorsById.get(lecture.professor_id)!.member.last_name ?? ""}`.trim() : teacherOptions.find((teacher) => teacher.id === lecture.professor_id)?.name ?? `Teacher ${lecture.professor_id.slice(0, 8)}`,
      roomName: lecture.classroom_id ? classroomsById.get(lecture.classroom_id)?.name ?? `Room ${lecture.classroom_id.slice(0, 8)}` : "No room assigned",
    }]
  }), [lectures, batchesById, authorization, branchId, courseFilter, batchFilter, subjectFilter, teacherFilter, statusFilter, coursesById, subjectsById, professorsById, teacherOptions, classroomsById])
  const holidays = holidaysQuery.data ?? []
  const listEntries = entries.slice().sort((a, b) => a.lecture.starts_at.localeCompare(b.lecture.starts_at))
  const dataLoading = (canRead && lecturesQuery.isPending) || (canReadBatches && batchesQuery.isPending) || (canReadBranches && branchesQuery.isPending)
  const canCreate = canMutate && canReadCourses && canReadBatches && canReadAssignments && canReadSubjects && branches.some((branch) => branch.status === "active")
  const canCreateRecurring = canManageTimetablePermission && academicMutationsEnabled && canReadCourses && canReadBatches && canReadAssignments && canReadSubjects && branches.some((branch) => branch.status === "active")
  const canOpenCreate = canCreate || canCreateRecurring
  const createBlockedReason = !canManagePermission ? "You have read-only lecture access." : !canMutate ? "Lecture changes require an active institute, subscription and academic entitlement." : !canReadBatches || !canReadCourses ? "Course and batch read access is needed to choose a lecture scope." : !canReadAssignments ? "Professor assignment read access is needed to choose an eligible teacher." : !branches.some((branch) => branch.status === "active") ? "No accessible active branch is available." : null
  const mutationBusy = mutations.create.isPending

  const selectBranch = (value: string) => { setBranchFilter(value); setCourseFilter("all"); setBatchFilter("all"); setSubjectFilter("all") }
  const stepDate = (direction: number) => {
    const date = new Date(`${selectedDate}T12:00:00.000Z`)
    if (view === "day") return setSelectedDate(shiftLocalDate(selectedDate, direction))
    if (view === "week") return setSelectedDate(shiftLocalDate(selectedDate, direction * 7))
    date.setUTCMonth(date.getUTCMonth() + direction)
    setSelectedDate(date.toISOString().slice(0, 10))
  }
  const navigateToToday = () => { setSelectedDate(today); setFromDate(today); setToDate(today); setQuickScope("all") }
  const runQuickScope = (scope: QuickScope) => {
    setQuickScope(scope)
    if (scope === "today") { setSelectedDate(today); setView("day") }
    else if (scope === "upcoming" || scope === "historical") setView("list")
    else { setView("week"); setFromDate(today); setToDate(today) }
  }

  const create = async (input: Parameters<typeof mutations.create.mutateAsync>[0]) => {
    if (!canMutate) throw new Error(createBlockedReason ?? "Lecture changes are unavailable.")
    try { await mutations.create.mutateAsync(input) }
    catch (error) { throw new Error(getLectureErrorMessage(error)) }
  }
  const goToTodayLectures = () => { setQuickScope("today"); setSelectedDate(today); setView("day") }

  if (!isReady) return <div className="space-y-4"><PageHeader title="Lectures" description="Academic calendar and lecture management"/><div className="h-24 animate-pulse rounded-xl border bg-muted/30"/></div>
  if (!canRead) return <div className="space-y-4"><PageHeader title="Lectures"/><Alert variant="destructive"><AlertTitle>Lecture access required</AlertTitle><AlertDescription>Your account needs `academic.lectures.read` or `academic.lectures.manage` to view lecture occurrences.</AlertDescription></Alert></div>

  return <div className="space-y-4">
    <PageHeader title="Lectures" description={`Academic calendar · ${timezone.replaceAll("_", " ")}`} actions={<div className="flex gap-2"><Button variant="outline" onClick={goToTodayLectures}><CalendarDaysIcon/>Today</Button><Button onClick={() => setFormOpen(true)} disabled={!canOpenCreate}><PlusIcon/>Create lecture</Button></div>}/>
    {createBlockedReason && canManagePermission ? <Alert><AlertDescription>{createBlockedReason}</AlertDescription></Alert> : null}
    {invalidRange ? <Alert variant="destructive"><AlertTitle>Invalid date range</AlertTitle><AlertDescription>Choose an end date that is on or after the start date.</AlertDescription></Alert> : null}
    <section aria-label="Lecture calendar and filters" className="overflow-hidden rounded-xl border bg-card text-card-foreground">
      <div className="flex flex-wrap items-center gap-2 border-b p-3 sm:p-4">
        <Filter label="Branch" value={branchFilter} display={branchFilter === "all" ? "All branches" : branches.find((item) => item.id === branchFilter)?.name ?? "Selected branch"} onChange={selectBranch} disabled={!canReadBatches}><SelectItem value="all">All accessible branches</SelectItem>{branches.map((branch) => <SelectItem key={branch.id} value={branch.id}>{branch.name}</SelectItem>)}</Filter>
        <Filter label="Course" value={courseFilter} display={courseFilter === "all" ? "All courses" : courses.find((item) => item.id === courseFilter)?.name ?? "Selected course"} onChange={(value) => { setCourseFilter(value); setBatchFilter("all"); setSubjectFilter("all") }} disabled={!canReadCourses}><SelectItem value="all">All courses</SelectItem>{courses.map((course) => <SelectItem key={course.id} value={course.id}>{course.name}</SelectItem>)}</Filter>
        <Filter label="Batch" value={batchFilter} display={batchFilter === "all" ? "All batches" : batches.find((item: AcademicBatch) => item.id === batchFilter)?.name ?? "Selected batch"} onChange={setBatchFilter} disabled={!canReadBatches}><SelectItem value="all">All batches</SelectItem>{batches.filter((item: AcademicBatch) => item.status !== "archived").map((batch: AcademicBatch) => <SelectItem key={batch.id} value={batch.id}>{batch.name}</SelectItem>)}</Filter>
        <Filter label="Subject" value={subjectFilter} display={subjectFilter === "all" ? "All subjects" : subjects.find((item) => item.id === subjectFilter)?.name ?? "Selected subject"} onChange={setSubjectFilter} disabled={!canReadSubjects}><SelectItem value="all">All subjects</SelectItem>{subjects.map((subject) => <SelectItem key={subject.id} value={subject.id}>{subject.name}</SelectItem>)}</Filter>
        <Filter label="Teacher" value={teacherFilter} display={teacherFilter === "all" ? "All teachers" : teacherOptions.find((item) => item.id === teacherFilter)?.name ?? "Selected teacher"} onChange={setTeacherFilter} disabled={!canReadProfessors && !canReadAssignments}><SelectItem value="all">All teachers</SelectItem>{teacherOptions.map((teacher) => <SelectItem key={teacher.id} value={teacher.id}>{teacher.name}</SelectItem>)}</Filter>
        <Filter label="Status" value={statusFilter} display={statusFilter === "all" ? "All statuses" : statusFilter.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())} onChange={setStatusFilter}><SelectItem value="all">All statuses</SelectItem>{["scheduled", "in_progress", "completed", "cancelled"].map((status) => <SelectItem key={status} value={status}>{status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())}</SelectItem>)}</Filter>
        <div className="ml-auto flex rounded-lg border p-0.5" aria-label="Calendar view">{([ ["day", "Day"], ["week", "Week"], ["month", "Month"], ["list", "List"] ] as const).map(([value, label]) => <Button key={value} size="sm" variant={view === value ? "secondary" : "ghost"} onClick={() => { setView(value); setQuickScope("all") }} aria-pressed={view === value}>{value === "list" ? <ListIcon/> : null}{label}</Button>)}</div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2.5 sm:px-4">
        <div className="flex gap-1">{([ ["all", "Calendar"], ["today", "Today"], ["upcoming", "Upcoming"], ["historical", "History"] ] as const).map(([scope, label]) => <Button key={scope} variant={quickScope === scope ? "secondary" : "ghost"} size="sm" onClick={() => runQuickScope(scope)}>{label}</Button>)}</div>
        {quickScope === "all" ? <><div className="ml-auto flex items-center gap-1"><Button variant="ghost" size="icon-sm" aria-label="Previous period" onClick={() => stepDate(-1)}><ChevronLeftIcon/></Button><Button variant="ghost" size="icon-sm" aria-label="Next period" onClick={() => stepDate(1)}><ChevronRightIcon/></Button><Button variant="outline" size="sm" onClick={navigateToToday}>Today</Button><span className="ml-2 min-w-40 text-center text-sm font-medium">{view === "list" ? `${formatDateInput(fromDate)} – ${formatDateInput(toDate)}` : view === "day" ? formatLectureDate(`${selectedDate}T12:00:00Z`, timezone, { dateStyle: "full" }) : view === "month" ? formatLectureDate(`${selectedDate}T12:00:00Z`, timezone, { month: "long", year: "numeric" }) : `${formatDateInput(viewRange.from)} – ${formatDateInput(viewRange.to)}`}</span></div>{view === "list" ? <div className="flex w-full flex-wrap justify-end gap-2"><label className="flex items-center gap-2 text-xs text-muted-foreground">From<Input aria-label="From date" type="date" value={fromDate} onChange={(event) => setFromDate(event.target.value)} className="w-40"/></label><label className="flex items-center gap-2 text-xs text-muted-foreground">To<Input aria-label="To date" type="date" value={toDate} onChange={(event) => setToDate(event.target.value)} className="w-40"/></label></div> : null}</> : <div className="ml-auto text-xs text-muted-foreground">{quickScope === "today" ? `Lectures on ${today}` : quickScope === "upcoming" ? "Upcoming lecture occurrences" : "Historical lecture occurrences"}</div>}
      </div>

      {lecturesQuery.isError ? <Alert variant="destructive" className="m-4"><RefreshCwIcon/><AlertTitle>Lectures could not be loaded</AlertTitle><AlertDescription>{getLectureErrorMessage(lecturesQuery.error, "The selected lecture range could not be loaded.")}</AlertDescription><Button size="sm" variant="outline" onClick={() => void lecturesQuery.refetch()}><RefreshCwIcon/>Retry</Button></Alert> : null}
      {holidaysQuery.isError ? <Alert variant="destructive" className="m-4"><AlertTitle>Academic holidays could not be loaded</AlertTitle><AlertDescription>Lecture entries remain available. Reload to see applicable holidays.</AlertDescription></Alert> : null}

      {quickScope === "all" && view !== "list" ? <LectureCalendar view={view} selectedDate={selectedDate} timezone={timezone} entries={entries} holidays={holidays} loading={dataLoading} onDateChange={(date) => setSelectedDate(date)} onSelect={(lecture) => setSelectedEntry(entries.find((item) => item.lecture.id === lecture.id) ?? null)} onHolidaySelect={(holiday) => setSelectedHolidayId(holiday.id)}/> : <div className="overflow-x-auto">
        <table className="w-full text-sm"><thead className="bg-muted/40 text-xs text-muted-foreground"><tr><th className="p-3 text-left font-medium">Lecture</th><th className="p-3 text-left font-medium">Date & time</th><th className="p-3 text-left font-medium">Batch</th><th className="p-3 text-left font-medium">Teacher</th><th className="p-3 text-left font-medium">Room</th><th className="p-3 text-left font-medium">Status</th><th className="p-3 text-right font-medium">Source</th></tr></thead><tbody>
          {dataLoading ? <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">Loading lectures…</td></tr> : listEntries.length ? listEntries.map((entry) => <tr key={entry.lecture.id} className="border-t hover:bg-muted/30"><td className="p-3"><button type="button" onClick={() => setSelectedEntry(entry)} className="text-left font-medium hover:underline">{entry.lecture.title || entry.subjectName}</button><p className="mt-0.5 text-xs text-muted-foreground">{entry.courseName} · {entry.branchName}</p></td><td className="whitespace-nowrap p-3">{formatLectureDate(entry.lecture.starts_at, timezone, { dateStyle: "medium" })}<p className="text-xs text-muted-foreground">{formatClock(entry.lecture.starts_at, timezone)} – {formatClock(entry.lecture.ends_at, timezone)}</p></td><td className="p-3">{entry.batchName}</td><td className="p-3">{entry.teacherName}</td><td className="p-3">{entry.roomName}</td><td className="p-3"><LectureStatusBadge status={entry.lecture.status}/></td><td className="p-3 text-right"><Badge variant="outline">{entry.lecture.timetable_id ? "Timetable" : "Individual"}</Badge></td></tr>) : !lecturesQuery.isError ? <tr><td colSpan={7} className="p-10 text-center"><div className="mx-auto max-w-sm"><CalendarDaysIcon className="mx-auto size-7 text-muted-foreground"/><p className="mt-2 font-medium">No lectures in this range</p><p className="mt-1 text-sm text-muted-foreground">Try another date range or clear filters. Generated and individual lectures appear here.</p></div></td></tr> : null}
        </tbody></table>
      </div>}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5 text-xs text-muted-foreground"><span>{entries.length} {entries.length === 1 ? "lecture" : "lectures"}{view !== "list" && quickScope === "all" ? ` · ${view} view` : ""}</span><span className="flex items-center gap-1.5"><Badge variant="outline" className="font-normal">{timezone}</Badge>{canUseScanner ? <span className="flex items-center gap-1"><ScanBarcodeIcon className="size-3.5"/>Scanner context available</span> : null}</span></div>
    </section>
    <LectureFormSheet open={formOpen} onOpenChange={setFormOpen} branches={branches} selectedBranchId={branchId ?? null} timezone={timezone} canReadCourses={canReadCourses} canReadBatches={canReadBatches} canReadSubjects={canReadSubjects} canReadAssignments={canReadAssignments} canReadClassrooms={canReadClassrooms} canCreateSingle={canCreate} canCreateRecurring={canCreateRecurring} pending={mutationBusy} onSave={create}/>
    <LectureDetailsSheet open={Boolean(selectedEntry)} onOpenChange={(open) => { if (!open) setSelectedEntry(null) }} entry={selectedEntry} timezone={timezone} canManage={canMutate} canReadAssignments={canReadAssignments} canReadAttendance={canReadAttendance} canManageAttendance={canManageAttendance} canUseScanner={canUseScanner}/>
    <HolidayDetailsDialog holidayId={selectedHolidayId} onOpenChange={(open) => { if (!open) setSelectedHolidayId(null) }} branchName={selectedHolidayId ? branches.find((branch) => branch.id === holidays.find((holiday) => holiday.id === selectedHolidayId)?.branch_id)?.name : undefined}/>
  </div>
}
