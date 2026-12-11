"use client"
import { Skeleton } from "@/components/ui/skeleton"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useProfessorAssignmentsForBatch, useProfessorAssignmentsForProfessor } from "../hooks/use-professor-assignments"
import { getProfessorAssignmentErrorMessage } from "../errors"
import { ProfessorAssignmentStatusBadge } from "./professor-assignment-status-badge"
import { useAuthorization } from "@/features/institutes"
function AssignmentRows({ professorId, batchId }: { professorId?: string; batchId?: string }) {
  const { authorization, isReady } = useAuthorization()
  const canRead = isReady && Boolean(authorization?.is_owner || authorization?.effective_permissions.some((p) => p === "academic.professor_assignments.read" || p === "academic.professor_assignments.manage"))
  const professorQuery = useProfessorAssignmentsForProfessor(professorId, { limit: 100 }, { enabled: canRead && Boolean(professorId) })
  const batchQuery = useProfessorAssignmentsForBatch(batchId, { limit: 100 }, { enabled: canRead && Boolean(batchId) })
  const query = professorId ? professorQuery : batchQuery
  if (!canRead) return null
  if (query.isPending) return <Skeleton className="h-16 w-full" />
  if (query.isError) return <Alert variant="destructive"><AlertDescription>{getProfessorAssignmentErrorMessage(query.error, "Unable to load professor assignments.")}</AlertDescription></Alert>
  const rows = query.data?.data.assignments ?? []
  if (!rows.length) return <p className="text-sm text-muted-foreground">No professor batch assignments.</p>
  return <div className="space-y-2">{rows.map((a) => <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/20 p-3"><div><p className="text-sm font-medium">{batchId ? (a.professor ? `${a.professor.first_name} ${a.professor.last_name ?? ""}` : a.professor_id) : (a.batch?.name ?? a.batch_id)}</p><p className="text-xs text-muted-foreground">{a.subject?.name ?? "General batch assignment"} · {a.start_date} – {a.end_date ?? "No end date"}</p></div><ProfessorAssignmentStatusBadge status={a.status} /></div>)}</div>
}
export function ProfessorAssignmentsSection({ professorId }: { professorId: string }) { return <section className="space-y-3"><h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Batch teaching assignments</h3><AssignmentRows professorId={professorId} /></section> }
export function BatchAssignedProfessorsSection({ batchId }: { batchId: string }) { return <section className="space-y-3"><h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Assigned professors</h3><AssignmentRows batchId={batchId} /></section> }
