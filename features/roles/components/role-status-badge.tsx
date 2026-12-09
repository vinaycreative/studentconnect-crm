import { LockIcon, ShieldCheckIcon } from "lucide-react"

import { StatusBadge } from "@/components/shared/status-badge"
import { Badge } from "@/components/ui/badge"

import type { RoleStatus } from "../types"

const STATUS_LABELS: Record<RoleStatus, string> = {
  active: "Active",
  inactive: "Inactive",
  archived: "Archived",
}

export function RoleStatusBadge({ status }: { status: RoleStatus }) {
  return <StatusBadge status={STATUS_LABELS[status]} />
}

export function RoleTypeBadge({ systemKey }: { systemKey: string | null }) {
  if (systemKey === "administrator") {
    return (
      <Badge variant="secondary" className="gap-1 font-medium">
        <LockIcon className="size-3" />
        System · Protected
      </Badge>
    )
  }

  if (systemKey !== null) {
    return (
      <Badge variant="secondary" className="gap-1 font-medium">
        <ShieldCheckIcon className="size-3" />
        System
      </Badge>
    )
  }

  return (
    <Badge variant="outline" className="font-medium">
      Custom
    </Badge>
  )
}

export function formatRoleTimestamp(iso: string | null | undefined): string {
  if (!iso) {
    return "—"
  }
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return "—"
  }
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  })
}

export function formatModuleLabel(moduleKey: string): string {
  return moduleKey
    .split(/[._-]+/)
    .filter(Boolean)
    .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
    .join(" ")
}
