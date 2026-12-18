"use client"

import { useMemo, useState } from "react"
import { BookOpenCheckIcon, CalendarDaysIcon, SearchIcon } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { SectionCard } from "@/components/shared/section-card"
import { getAssignmentErrorMessage } from "../errors"
import { useStudentAcademicAssignments } from "../hooks/use-assignments"
import type { StudentAcademicAssignment } from "../schema"

function date(value: string | null) { return value ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value)) : "No deadline" }
const EMPTY_ASSIGNMENTS: StudentAcademicAssignment[] = []

export function StudentAssignmentHistory({ studentId, subjects, enabled }: { studentId: string; subjects: { id: string; name: string }[]; enabled: boolean }) {
  const [status, setStatus] = useState("all")
  const [subjectId, setSubjectId] = useState("all")
  const [search, setSearch] = useState("")
  const [from, setFrom] = useState("")
  const [through, setThrough] = useState("")
  const query = useStudentAcademicAssignments(studentId, status === "all" ? undefined : status as "published" | "closed", { enabled })
  const assignments = query.data?.data.assignments ?? EMPTY_ASSIGNMENTS
  const filtered = useMemo(() => assignments.filter(({ assignment }) => {
    if (subjectId !== "all" && assignment.subject_id !== subjectId) return false
    if (search && !`${assignment.title} ${assignment.description ?? ""}`.toLowerCase().includes(search.toLowerCase())) return false
    if ((from || through) && !assignment.published_at) return false
    const published = assignment.published_at ? assignment.published_at.slice(0, 10) : ""
    if (from && published < from) return false
    if (through && published > through) return false
    return true
  }), [assignments, from, search, subjectId, through])
  const clear = () => { setStatus("all"); setSubjectId("all"); setSearch(""); setFrom(""); setThrough("") }
  return <SectionCard title="Assignments" description="Assignments available to this student through the authorized enrollment audience.">
    <div className="space-y-4">
      <Alert><AlertDescription>The staff lookup returns assignment details and audience targets only. This API does not include the student’s submission status, marks, feedback, or the enrollment that matched the audience.</AlertDescription></Alert>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5"><div className="relative"><SearchIcon className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input aria-label="Search student assignments" className="pl-8" placeholder="Search assignments" value={search} onChange={(event) => setSearch(event.target.value)} /></div><Select value={status} onValueChange={(value) => setStatus(value ?? "all")}><SelectTrigger aria-label="Assignment status"><SelectValue placeholder="All assignment statuses" /></SelectTrigger><SelectContent><SelectItem value="all">Published and closed</SelectItem><SelectItem value="published">Published</SelectItem><SelectItem value="closed">Closed</SelectItem></SelectContent></Select><Select value={subjectId} onValueChange={(value) => setSubjectId(value ?? "all")}><SelectTrigger aria-label="Subject filter"><SelectValue placeholder="All subjects" /></SelectTrigger><SelectContent><SelectItem value="all">All subjects</SelectItem>{subjects.map((subject) => <SelectItem key={subject.id} value={subject.id}>{subject.name}</SelectItem>)}</SelectContent></Select><Input aria-label="Published from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} /><Input aria-label="Published through" type="date" value={through} onChange={(event) => setThrough(event.target.value)} /></div>
      <div className="flex items-center justify-between"><p className="text-xs text-muted-foreground">{filtered.length} assignments</p><Button size="sm" variant="ghost" onClick={clear}>Reset filters</Button></div>
      {query.isPending ? <div className="space-y-2">{Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-20 w-full" />)}</div> : query.isError ? <Alert variant="destructive"><AlertDescription className="flex flex-wrap items-center justify-between gap-2"><span>{getAssignmentErrorMessage(query.error, "Unable to load assignment history.")}</span><Button size="sm" variant="outline" onClick={() => void query.refetch()}>Retry</Button></AlertDescription></Alert> : filtered.length ? <div className="divide-y rounded-lg border">{filtered.map(({ assignment }) => <article key={assignment.id} className="flex flex-wrap items-start justify-between gap-3 p-4"><div className="flex min-w-0 items-start gap-3"><span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted"><BookOpenCheckIcon className="size-4 text-muted-foreground" /></span><div className="min-w-0"><p className="font-medium">{assignment.title}</p><p className="mt-1 line-clamp-2 whitespace-pre-wrap text-sm text-muted-foreground">{assignment.description || "No instructions provided."}</p><p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground"><CalendarDaysIcon className="size-3" />Published {date(assignment.published_at)} · Due {date(assignment.due_at)}</p></div></div><div className="flex shrink-0 flex-wrap items-center gap-2"><Badge variant={assignment.status === "published" ? "default" : "outline"}>{assignment.status === "published" ? "Published" : "Closed"}</Badge><Badge variant="secondary">{assignment.max_marks === null ? "Ungraded" : `${assignment.max_marks} marks`}</Badge>{assignment.subject_id ? <Badge variant="outline">{subjects.find((subject) => subject.id === assignment.subject_id)?.name ?? "Subject"}</Badge> : null}</div></article>)}</div> : <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">{assignments.length ? "No assignments match these filters." : "No published or closed assignments are available to this student."}</p>}
    </div>
  </SectionCard>
}
