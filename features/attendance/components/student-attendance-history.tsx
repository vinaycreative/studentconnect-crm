"use client"

import { useState } from "react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SectionCard } from "@/components/shared/section-card"
import { useAuthorization } from "@/features/institutes"
import { useStudentAcademicHistory } from "../hooks/use-academic-attendance"
import type { AttendanceType } from "../academic-api"

const label = (value: string) => value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())

export function StudentAttendanceHistory({ studentId, enrollments = [], courses = [] }: { studentId: string; enrollments?: Array<{ id: string; enrollment_code: string; course_id: string }>; courses?: Array<{ id: string; name: string }> }) {
  const { isReady, canAccess } = useAuthorization()
  const canRead = isReady && canAccess({ anyPermissions: ["academic.attendance.read", "academic.attendance.manage", "academic.attendance.correct"] })
  const [type, setType] = useState<AttendanceType>("lecture")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [offset, setOffset] = useState(0)
  const query = useStudentAcademicHistory(studentId, { type, from: from || undefined, to: to || undefined, limit: 50, offset }, canRead)
  const data = query.data?.data as { attendance?: Array<{ attendance?: { id?: string; status?: string; remarks?: string | null }; session?: { attendance_date?: string }; batch?: { name?: string }; subject?: { name?: string } | null; batch_assignment?: { enrollment_id?: string } }>; total?: number } | undefined
  const rows = data?.attendance ?? []
  const total = data?.total ?? 0
  if (!canRead) return <Alert><AlertTitle>Attendance history unavailable</AlertTitle><AlertDescription>Your role does not include academic attendance read access.</AlertDescription></Alert>
  return <SectionCard title="Attendance history" description="Daily and lecture records are shown separately. Statistics follow the backend’s finalized-session calculations.">
      <div className="mb-4 flex flex-wrap items-end gap-2"><div className="flex gap-1">{([ ["lecture", "Lecture"], ["daily", "Daily"] ] as const).map(([key, text]) => <Button key={key} size="sm" variant={type === key ? "default" : "outline"} onClick={() => { setType(key); setOffset(0) }}>{text}</Button>)}</div><label className="space-y-1 text-xs text-muted-foreground">From<Input type="date" value={from} onChange={(event) => { setFrom(event.target.value); setOffset(0) }}/></label><label className="space-y-1 text-xs text-muted-foreground">To<Input type="date" value={to} onChange={(event) => { setTo(event.target.value); setOffset(0) }}/></label></div>
    {query.isPending ? <p className="p-8 text-center text-sm text-muted-foreground">Loading attendance history…</p> : query.isError ? <Alert variant="destructive"><AlertTitle>Couldn’t load attendance history</AlertTitle><AlertDescription>{query.error instanceof Error ? query.error.message : "The attendance request failed."}</AlertDescription></Alert> : !rows.length ? <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">No finalized {type} attendance records for this date range.</p> : <><div className="overflow-x-auto rounded-lg border"><table className="w-full text-sm"><thead className="bg-muted/50"><tr><th className="p-3 text-left">Date</th>{type === "lecture" ? <th className="p-3 text-left">Subject</th> : null}<th className="p-3 text-left">Batch</th><th className="p-3 text-left">Enrollment / Course</th><th className="p-3 text-left">Attendance</th><th className="p-3 text-left">Remarks</th></tr></thead><tbody>{rows.map((row, index) => { const attendance = row.attendance; const session = row.session; const batch = row.batch; const subject = row.subject; const assignment = row.batch_assignment; const enrollment = enrollments.find((item) => item.id === assignment?.enrollment_id); const course = courses.find((item) => item.id === enrollment?.course_id); return <tr key={String(attendance?.id ?? index)} className="border-t"><td className="p-3">{String(session?.attendance_date ?? "—")}</td>{type === "lecture" ? <td className="p-3">{String(subject?.name ?? "—")}</td> : null}<td className="p-3">{String(batch?.name ?? "—")}</td><td className="p-3"><span className="block">{course?.name ?? "Course"}</span><span className="font-mono text-xs text-muted-foreground">{enrollment?.enrollment_code ?? String(assignment?.enrollment_id ?? "—").slice(0,8)}</span></td><td className="p-3"><Badge variant={attendance?.status === "absent" ? "destructive" : "outline"}>{label(String(attendance?.status ?? "unknown"))}</Badge></td><td className="max-w-48 truncate p-3 text-muted-foreground">{String(attendance?.remarks ?? "—")}</td></tr> })}</tbody></table></div><div className="mt-3 flex items-center justify-between text-xs text-muted-foreground"><span>{total} finalized records · {type === "lecture" ? "subject-wise records" : "batch-wise records"}</span><div className="flex gap-2"><Button size="sm" variant="outline" disabled={!offset || query.isFetching} onClick={() => setOffset(Math.max(0, offset - 50))}>Previous</Button><Button size="sm" variant="outline" disabled={offset + 50 >= total || query.isFetching} onClick={() => setOffset(offset + 50)}>Next</Button></div></div></>}
  </SectionCard>
}
