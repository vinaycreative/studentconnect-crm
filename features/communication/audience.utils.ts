import type { CommunicationRecipientCategory } from "./communication.types"
import type { AudienceTarget, SelectedAudienceTarget } from "./audience.types"

const ANNOUNCEMENT_COMPATIBLE_TYPES = new Set([
  "all_students",
  "all_staff",
  "all_members",
  "branch_students",
  "branch_staff",
  "course",
  "batch",
  "student",
  "member",
])

const INSTITUTE_WIDE_TYPES = new Set([
  "all_students",
  "all_staff",
  "all_members",
  "all_enquiries",
])

const EXCLUSION_REASON_LABELS: Readonly<Record<string, string>> = {
  CHANNEL_DISABLED: "Channel disabled in institute settings",
  CATEGORY_DISABLED: "Category disabled in institute settings",
  POLICY_DISABLED: "Disabled by institute communication policy",
  TARGET_DISABLED: "Recipient type disabled by policy",
  PREFERENCE_DISABLED: "Disabled by recipient preferences",
  GUARDIAN_DISABLED: "Guardian communication disabled",
  CONSENT_MISSING: "Required consent not recorded",
  CONSENT_REVOKED: "Consent revoked",
  OPTED_OUT: "Recipient opted out",
  EXTERNAL_POLICY_PENDING: "External delivery policy pending on server",
  QUIET_HOURS: "Deferred due to institute quiet hours",
  RECIPIENT_UNAVAILABLE: "Recipient inactive or unavailable",
  CONTACT_UNAVAILABLE: "Contact destination missing or invalid",
  CONTACT_CHANGED: "Contact changed since consent grant",
  UNSUPPORTED_RECIPIENT_CHANNEL: "Channel unsupported for this recipient type",
}

export function canonicalAudienceTargetKey(target: AudienceTarget): string {
  return [
    target.audience_type,
    target.branch_id ?? "",
    target.course_id ?? "",
    target.batch_id ?? "",
    target.student_id ?? "",
    target.member_id ?? "",
    target.enquiry_id ?? "",
  ].join("|")
}

export function isInstituteWideAudienceTarget(
  audienceType: AudienceTarget["audience_type"]
): boolean {
  return INSTITUTE_WIDE_TYPES.has(audienceType)
}

export function deduplicateSelectedTargets(
  items: readonly SelectedAudienceTarget[]
): SelectedAudienceTarget[] {
  const seen = new Set<string>()
  const out: SelectedAudienceTarget[] = []
  for (const item of items) {
    if (!seen.has(item.key)) {
      seen.add(item.key)
      out.push(item)
    }
  }
  return out
}

export function isAudiencePreviewCompatible(
  targets: readonly AudienceTarget[],
  recipientCategories: readonly CommunicationRecipientCategory[]
): boolean {
  if (targets.length === 0 || recipientCategories.length === 0) {
    return false
  }
  if (recipientCategories.includes("enquiry")) {
    return false
  }
  return targets.every((target) =>
    ANNOUNCEMENT_COMPATIBLE_TYPES.has(target.audience_type)
  )
}

export function formatAudienceExclusionReason(code: string): string {
  return (
    EXCLUSION_REASON_LABELS[code] ?? code.toLowerCase().replaceAll("_", " ")
  )
}
