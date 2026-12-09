import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

import type {
  BranchAccessType,
  InstituteMemberDetail,
  InvitationStatus,
  MemberStatus,
} from "../types"

const memberStatusConfig: Record<
  MemberStatus,
  { label: string; className: string }
> = {
  active: {
    label: "Active",
    className:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  },
  inactive: {
    label: "Inactive",
    className: "bg-muted text-muted-foreground",
  },
  archived: {
    label: "Archived",
    className: "bg-muted text-muted-foreground",
  },
}

const invitationStatusConfig: Record<
  InvitationStatus,
  { label: string; className: string }
> = {
  pending: {
    label: "Pending",
    className:
      "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  },
  accepted: {
    label: "Accepted",
    className:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  },
  revoked: {
    label: "Revoked",
    className: "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300",
  },
  expired: {
    label: "Expired",
    className: "bg-muted text-muted-foreground",
  },
}

export function MemberStatusBadge({ status }: { status: MemberStatus }) {
  const config = memberStatusConfig[status]
  return <Badge className={cn("font-medium", config.className)}>{config.label}</Badge>
}

export function OwnerBadge() {
  return (
    <Badge className="bg-sky-50 font-medium text-sky-700 dark:bg-sky-950 dark:text-sky-300">
      Owner
    </Badge>
  )
}

export function CrmAccessBadge({
  hasCrmAccess,
  authId,
}: {
  hasCrmAccess: boolean
  authId: string | null
}) {
  if (hasCrmAccess) {
    return (
      <Badge className="bg-emerald-50 font-medium text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
        CRM active
      </Badge>
    )
  }
  if (authId) {
    return (
      <Badge className="bg-amber-50 font-medium text-amber-700 dark:bg-amber-950 dark:text-amber-300">
        Linked (inactive)
      </Badge>
    )
  }
  return (
    <Badge variant="outline" className="font-medium text-muted-foreground">
      No CRM login
    </Badge>
  )
}

export function InvitationStatusBadge({
  status,
}: {
  status: InvitationStatus | null | undefined
}) {
  if (!status) {
    return (
      <Badge variant="outline" className="font-medium text-muted-foreground">
        Not invited
      </Badge>
    )
  }
  const config = invitationStatusConfig[status]
  return <Badge className={cn("font-medium", config.className)}>{config.label}</Badge>
}

export function BranchAccessBadge({
  branchAccessType,
  assignedCount,
}: {
  branchAccessType: BranchAccessType
  assignedCount?: number
}) {
  if (branchAccessType === "all") {
    return (
      <Badge variant="secondary" className="font-medium">
        All branches
      </Badge>
    )
  }
  return (
    <Badge variant="outline" className="font-medium tabular-nums">
      {assignedCount !== undefined
        ? `${assignedCount} ${assignedCount === 1 ? "branch" : "branches"}`
        : "Selected branches"}
    </Badge>
  )
}

export function formatMemberFullName(
  member: Pick<InstituteMemberDetail, "first_name" | "last_name">,
): string {
  return [member.first_name, member.last_name]
    .filter((part): part is string => Boolean(part && part.trim().length > 0))
    .join(" ")
}

export function formatMemberTimestamp(value: string | null | undefined): string {
  if (!value) {
    return "—"
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }
  return date.toLocaleString()
}
