import { format, isValid, parseISO } from "date-fns"

import { StatusBadge } from "@/components/shared/status-badge"
import { Badge } from "@/components/ui/badge"

import type { BranchStatus, InstituteBranch } from "../types"

const STATUS_LABELS: Record<BranchStatus, string> = {
  active: "Active",
  inactive: "Inactive",
  archived: "Archived",
}

export function BranchStatusBadge({ status }: { status: BranchStatus }) {
  return <StatusBadge status={STATUS_LABELS[status]} />
}

export function DefaultBranchBadge() {
  return (
    <Badge
      variant="outline"
      className="border-brand/40 bg-brand/10 text-brand text-[11px]"
    >
      Default
    </Badge>
  )
}

export function formatBranchLocation(
  branch: Pick<InstituteBranch, "city" | "state">
): string {
  const parts = [branch.city, branch.state].filter(
    (part): part is string => Boolean(part && part.trim())
  )
  return parts.length > 0 ? parts.join(", ") : "—"
}

export function formatBranchTimestamp(value: string): string {
  const parsed = parseISO(value)
  if (!isValid(parsed)) {
    return value
  }
  return format(parsed, "dd MMM yyyy, HH:mm")
}
