import type { SelectedAudienceTarget } from "./audience.types"
import { canonicalAudienceTargetKey } from "./audience.utils"
import type { AnnouncementTarget } from "./announcements.types"
import type { AnnouncementStatus } from "./communication.types"

export function getAnnouncementStatusBadge(status: AnnouncementStatus): {
  label: string
  variant: "default" | "secondary" | "outline" | "destructive"
} {
  switch (status) {
    case "draft":
      return { label: "Draft", variant: "outline" }
    case "scheduled":
      return { label: "Scheduled", variant: "secondary" }
    case "published":
      return { label: "Published", variant: "default" }
    case "withdrawn":
      return { label: "Withdrawn", variant: "destructive" }
    case "archived":
      return { label: "Archived", variant: "outline" }
  }
}

export function getAnnouncementPriorityBadge(priority: "normal" | "important"): {
  label: string
  variant: "secondary" | "destructive"
} {
  return priority === "important"
    ? { label: "Important", variant: "destructive" }
    : { label: "Normal", variant: "secondary" }
}

export function canEditAnnouncement(status: AnnouncementStatus): boolean {
  return status === "draft" || status === "scheduled"
}

export function canDeleteAnnouncement(status: AnnouncementStatus): boolean {
  return status === "draft"
}

export function canScheduleAnnouncement(status: AnnouncementStatus): boolean {
  return status === "draft" || status === "scheduled"
}

export function canCancelAnnouncementSchedule(
  status: AnnouncementStatus
): boolean {
  return status === "scheduled"
}

export function canPublishAnnouncement(status: AnnouncementStatus): boolean {
  return status === "draft" || status === "scheduled"
}

export function canWithdrawAnnouncement(status: AnnouncementStatus): boolean {
  return status === "published"
}

export function canCorrectAnnouncement(status: AnnouncementStatus): boolean {
  return status === "published" || status === "withdrawn"
}

export function canArchiveAnnouncement(status: AnnouncementStatus): boolean {
  return status !== "archived"
}

export function isAnnouncementExpired(
  expiresAt: string | null | undefined,
  nowMs: number
): boolean {
  if (!expiresAt) return false
  const parsed = new Date(expiresAt).getTime()
  return Number.isFinite(parsed) && parsed <= nowMs
}

const AUDIENCE_TYPE_LABELS: Record<string, string> = {
  all_students: "All students",
  all_staff: "All staff",
  all_members: "All members",
  branch_students: "Branch students",
  branch_staff: "Branch staff",
  course: "Course",
  batch: "Batch",
  student: "Student",
  member: "Member",
}

export function formatAnnouncementAudienceType(type: string): string {
  return AUDIENCE_TYPE_LABELS[type] ?? type.replaceAll("_", " ")
}

export function announcementTargetsToSelected(
  rawTargets: readonly Record<string, unknown>[]
): SelectedAudienceTarget[] {
  const out: SelectedAudienceTarget[] = []
  for (const row of rawTargets) {
    const audienceType = row.audience_type
    if (typeof audienceType !== "string" || !(audienceType in AUDIENCE_TYPE_LABELS)) {
      continue
    }
    const target: AnnouncementTarget = {
      audience_type: audienceType as AnnouncementTarget["audience_type"],
      ...(typeof row.branch_id === "string" ? { branch_id: row.branch_id } : {}),
      ...(typeof row.course_id === "string" ? { course_id: row.course_id } : {}),
      ...(typeof row.batch_id === "string" ? { batch_id: row.batch_id } : {}),
      ...(typeof row.student_id === "string" ? { student_id: row.student_id } : {}),
      ...(typeof row.member_id === "string" ? { member_id: row.member_id } : {}),
    }
    const refId =
      target.branch_id ??
      target.course_id ??
      target.batch_id ??
      target.student_id ??
      target.member_id
    out.push({
      key: canonicalAudienceTargetKey(target),
      label: formatAnnouncementAudienceType(audienceType),
      subtitle: refId ? refId.slice(0, 8) : undefined,
      target,
    })
  }
  return out
}
