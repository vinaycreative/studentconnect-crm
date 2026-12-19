"use client"

import { useQuery } from "@tanstack/react-query"
import { AlertCircleIcon } from "lucide-react"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { SectionCard } from "@/components/shared/section-card"
import { useInstitute } from "@/features/institutes"
import { getStudentPublishedExamResults } from "../api"

const label = (value: string) => value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
export function StudentExamResults({ studentId }: { studentId: string }) {
  const { instituteId, isReady } = useInstitute()
  const query = useQuery({ queryKey: ["student-published-exam-results", instituteId, studentId], queryFn: ({ signal }) => getStudentPublishedExamResults(instituteId!, studentId, signal), enabled: Boolean(instituteId && isReady && studentId) })
  const rows = query.data?.data.results ?? []
  return <SectionCard title="Examination results" description="Published official results are grouped by the course enrollment used for that examination.">{query.isPending ? <p className="p-6 text-sm text-muted-foreground">Loading published results…</p> : query.isError ? <Alert variant="destructive"><AlertCircleIcon/><AlertTitle>Examination results could not be loaded</AlertTitle><AlertDescription className="flex items-center justify-between gap-2"><span>{query.error instanceof Error ? query.error.message : "Request failed."}</span><Button size="sm" variant="outline" onClick={() => void query.refetch()}>Retry</Button></AlertDescription></Alert> : rows.length ? <div className="overflow-x-auto rounded-lg border"><table className="w-full text-sm"><thead className="bg-muted/50"><tr><th className="p-3 text-left">Examination</th><th className="p-3 text-left">Course · Batch</th><th className="p-3 text-left">Date</th><th className="p-3 text-right">Score</th><th className="p-3 text-right">Percentage</th><th className="p-3 text-left">Result</th></tr></thead><tbody>{rows.map(({ exam, enrollment_result: result }) => <tr key={`${exam.id}-${result.enrollment_id}`} className="border-t"><td className="p-3"><p className="font-medium">{exam.name}</p><p className="text-xs text-muted-foreground">{label(exam.exam_type)}</p></td><td className="p-3">{result.course_name ?? result.course_code ?? "—"}<span className="block text-xs text-muted-foreground">{result.batch_name ?? result.batch_code ?? "—"} · {result.enrollment_code}</span></td><td className="p-3">{new Date(exam.start_date).toLocaleDateString()}</td><td className="p-3 text-right tabular-nums">{result.total_obtained_marks ?? "—"} / {result.total_max_marks ?? "—"}</td><td className="p-3 text-right tabular-nums">{result.percentage === null ? "—" : `${result.percentage}%`}</td><td className="p-3"><Badge variant={result.result_status === "passed" ? "default" : result.result_status === "failed" ? "destructive" : "secondary"}>{label(result.result_status)}</Badge></td></tr>)}</tbody></table></div> : <p className="p-8 text-center text-sm text-muted-foreground">No published official examination results for this student.</p>}</SectionCard>
}
