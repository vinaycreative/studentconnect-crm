"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { CircleAlertIcon, ExternalLinkIcon, RefreshCwIcon } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { useBatchParticipants } from "../hooks/use-batch-participants"
import { formatBatchDate } from "./batch-status-badge"

const today = () => new Date().toISOString().slice(0, 10)

export function BatchParticipantsSection({ batchId }: { batchId: string }) {
  const [asOf, setAsOf] = useState(today)
  const [offset, setOffset] = useState(0)
  const limit = 20
  const query = useBatchParticipants(batchId, { as_of: asOf, limit, offset })
  const participants = useMemo(() => query.data?.data.students ?? [], [query.data?.data.students])
  const total = query.data?.pagination.total ?? 0

  return <section className="space-y-3"><div className="flex flex-wrap items-end justify-between gap-3"><div><h3 className="text-sm font-semibold">Student roster</h3><p className="text-xs text-muted-foreground">Effective participation on the selected date. Historical assignments stay attached to their enrollment.</p></div><div className="flex items-center gap-2"><label htmlFor="batch-roster-date" className="text-xs text-muted-foreground">As of</label><Input id="batch-roster-date" type="date" value={asOf} onChange={(event) => { setAsOf(event.target.value); setOffset(0) }} className="h-8 w-36" /></div></div>{query.isPending ? <div className="space-y-2"><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /></div> : query.isError ? <Alert variant="destructive"><CircleAlertIcon /><AlertDescription className="flex items-center justify-between gap-3"><span>{query.error instanceof Error ? query.error.message : "Unable to load participants."}</span><Button size="xs" variant="outline" onClick={() => void query.refetch()}><RefreshCwIcon />Retry</Button></AlertDescription></Alert> : participants.length === 0 ? <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">No effective students in this batch on {formatBatchDate(asOf)}.</div> : <div className="overflow-x-auto rounded-lg border"><table className="w-full text-sm"><thead className="bg-muted/50"><tr><th className="p-3 text-left">Student</th><th className="p-3 text-left">Enrollment</th><th className="p-3 text-left">Roll</th><th className="p-3 text-left">Since</th></tr></thead><tbody>{participants.map((item) => <tr key={item.assignment.id} className="border-t"><td className="p-3"><Link className="group inline-flex items-center gap-1 font-medium hover:underline" href={`/students?student_id=${item.student?.id ?? ""}`}>{item.student ? `${item.student.first_name} ${item.student.last_name ?? ""}`.trim() : "Unknown student"}<ExternalLinkIcon className="size-3 opacity-0 transition-opacity group-hover:opacity-100" /></Link><p className="font-mono text-xs text-muted-foreground">{item.student?.student_code ?? "—"}</p></td><td className="p-3"><Link className="font-mono text-xs hover:underline" href={`/admissions?enrollment_id=${item.enrollment?.id ?? item.assignment.enrollment_id}`}>{item.enrollment?.enrollment_code ?? item.assignment.enrollment_id}</Link></td><td className="p-3"><Badge variant="outline">{item.assignment.roll_number ?? "—"}</Badge></td><td className="p-3 text-muted-foreground">{formatBatchDate(item.assignment.start_date)}</td></tr>)}</tbody></table></div>}<div className="flex items-center justify-between border-t pt-3"><span className="text-xs text-muted-foreground">{total ? `${offset + 1}–${Math.min(offset + participants.length, total)} of ${total}` : "0 students"}</span><div className="flex gap-2"><Button size="xs" variant="outline" disabled={offset === 0 || query.isFetching} onClick={() => setOffset(Math.max(0, offset - limit))}>Previous</Button><Button size="xs" variant="outline" disabled={offset + limit >= total || query.isFetching} onClick={() => setOffset(offset + limit)}>Next</Button></div></div></section>
}
