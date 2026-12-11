import { StatusBadge } from "@/components/shared/status-badge"
import type { ProfessorAssignmentStatus } from "../types"
const labels: Record<ProfessorAssignmentStatus, string> = { active: "Active", inactive: "Inactive", completed: "Completed", cancelled: "Cancelled" }
export function formatProfessorAssignmentStatus(status: ProfessorAssignmentStatus) { return labels[status] }
export function ProfessorAssignmentStatusBadge({ status }: { status: ProfessorAssignmentStatus }) { return <StatusBadge status={labels[status]} /> }
