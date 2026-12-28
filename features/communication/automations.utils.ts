import type {
  AutomationRecipientType,
  AutomationTargetPolicy,
  ConfigurableEventType,
  ReminderPolicyKey,
} from "./automations.types"
import type { CommunicationCategory } from "./communication.types"

const RECIPIENT_ALLOWLIST: Record<
  CommunicationCategory,
  readonly AutomationRecipientType[]
> = {
  enquiry: ["member"],
  website: ["member"],
  communication: ["member"],
  subscription: ["member"],
  announcement: ["student", "member"],
  academic: ["student", "member"],
  exam: ["student", "member"],
  student: ["student", "member", "guardian"],
  fees: ["student", "member", "guardian"],
  attendance: ["student", "member", "guardian"],
}

export function getAllowedRecipientsForCategory(
  category: CommunicationCategory
): readonly AutomationRecipientType[] {
  return RECIPIENT_ALLOWLIST[category]
}

export type EventDefinition = {
  key: ConfigurableEventType
  category: CommunicationCategory
  label: string
  description: string
}

export const CONFIGURABLE_EVENTS_CATALOG: readonly EventDefinition[] = [
  {
    key: "enquiry.created",
    category: "enquiry",
    label: "Enquiry created",
    description: "Notifies staff when a new enquiry is submitted.",
  },
  {
    key: "enquiry.follow_up_due",
    category: "enquiry",
    label: "Enquiry follow-up due",
    description: "Triggers when a scheduled enquiry follow-up becomes due.",
  },
  {
    key: "student.admission_confirmed",
    category: "student",
    label: "Admission confirmed",
    description: "Sends confirmation when an admission is completed.",
  },
  {
    key: "student.enrollment_created",
    category: "student",
    label: "Enrollment created",
    description: "Notifies when a student is enrolled in a course.",
  },
  {
    key: "student.batch_assignment_changed",
    category: "student",
    label: "Batch assignment changed",
    description: "Notifies when a student's batch assignment changes.",
  },
  {
    key: "fees.installment_reminder_due",
    category: "fees",
    label: "Installment reminder due",
    description: "Triggered when a fee installment reminder rule fires.",
  },
  {
    key: "fees.payment_confirmed",
    category: "fees",
    label: "Payment confirmed",
    description: "Confirms a recorded fee payment.",
  },
  {
    key: "fees.receipt_available",
    category: "fees",
    label: "Receipt available",
    description: "Notifies when a payment receipt is issued.",
  },
  {
    key: "fees.adjustment_applied",
    category: "fees",
    label: "Fee adjustment applied",
    description: "Notifies when a discount, scholarship, or adjustment applies.",
  },
  {
    key: "fees.refund_processed",
    category: "fees",
    label: "Refund processed",
    description: "Notifies when a fee refund is processed.",
  },
  {
    key: "attendance.absence_finalized",
    category: "attendance",
    label: "Absence finalized",
    description: "Notifies when a student absence record is finalized.",
  },
  {
    key: "attendance.corrected",
    category: "attendance",
    label: "Attendance corrected",
    description: "Notifies when an attendance entry is updated.",
  },
  {
    key: "academic.lecture_published",
    category: "academic",
    label: "Lecture published",
    description: "Notifies when a lecture is published to the schedule.",
  },
  {
    key: "academic.lecture_rescheduled",
    category: "academic",
    label: "Lecture rescheduled",
    description: "Notifies when a lecture time or date changes.",
  },
  {
    key: "academic.lecture_cancelled",
    category: "academic",
    label: "Lecture cancelled",
    description: "Notifies when a lecture is cancelled.",
  },
  {
    key: "academic.holiday_changed",
    category: "academic",
    label: "Holiday updated",
    description: "Notifies when an academic holiday changes.",
  },
  {
    key: "academic.material_published",
    category: "academic",
    label: "Study material published",
    description: "Notifies when new academic material is published.",
  },
  {
    key: "academic.assignment_published",
    category: "academic",
    label: "Assignment published",
    description: "Notifies when a new assignment is published.",
  },
  {
    key: "academic.assignment_deadline_changed",
    category: "academic",
    label: "Assignment deadline changed",
    description: "Notifies when an assignment due date changes.",
  },
  {
    key: "academic.assignment_evaluated",
    category: "academic",
    label: "Assignment evaluated",
    description: "Notifies when evaluation feedback is published.",
  },
  {
    key: "exam.scheduled",
    category: "exam",
    label: "Exam scheduled",
    description: "Notifies when an examination is scheduled.",
  },
  {
    key: "exam.approaching",
    category: "exam",
    label: "Exam approaching",
    description: "Triggered as an examination date approaches.",
  },
  {
    key: "exam.schedule_changed",
    category: "exam",
    label: "Exam schedule changed",
    description: "Notifies when exam timing or details change.",
  },
  {
    key: "exam.cancelled",
    category: "exam",
    label: "Exam cancelled",
    description: "Notifies when an exam is cancelled.",
  },
  {
    key: "exam.results_published",
    category: "exam",
    label: "Exam results published",
    description: "Notifies when exam results are published.",
  },
  {
    key: "exam.results_corrected",
    category: "exam",
    label: "Exam results corrected",
    description: "Notifies when published exam results are revised.",
  },
  {
    key: "ranking.published",
    category: "exam",
    label: "Rankings published",
    description: "Notifies when rankings are published.",
  },
  {
    key: "reward.status_changed",
    category: "exam",
    label: "Reward status changed",
    description: "Notifies when student reward status changes.",
  },
  {
    key: "announcement.published",
    category: "announcement",
    label: "Announcement published",
    description: "Triggers when an institute announcement is published.",
  },
  {
    key: "website.publication_changed",
    category: "website",
    label: "Website publication changed",
    description: "Notifies staff when website publication state changes.",
  },
  {
    key: "communication.request_submitted",
    category: "communication",
    label: "Communication request submitted",
    description: "Internal event for submitted manual requests.",
  },
  {
    key: "communication.delivery_terminal_failure",
    category: "communication",
    label: "Delivery terminal failure",
    description: "Alerts staff when a delivery permanently fails.",
  },
  {
    key: "communication.credits_low",
    category: "communication",
    label: "Credits low",
    description: "Alerts staff when prepaid credits fall low.",
  },
  {
    key: "communication.credits_depleted",
    category: "communication",
    label: "Credits depleted",
    description: "Alerts staff when prepaid credits are exhausted.",
  },
  {
    key: "communication.purchase_confirmed",
    category: "communication",
    label: "Credit purchase confirmed",
    description: "Confirms a completed credit purchase.",
  },
  {
    key: "communication.manual_credit_adjusted",
    category: "communication",
    label: "Manual credit adjustment",
    description: "Notifies staff of manual credit ledger adjustments.",
  },
  {
    key: "communication.provider_config_status_changed",
    category: "communication",
    label: "Provider status changed",
    description: "Alerts staff when a provider configuration status changes.",
  },
] as const

export type ReminderDefinition = {
  key: ReminderPolicyKey
  category: CommunicationCategory
  label: string
  description: string
  timingKind: "at_due" | "days_before" | "days_after" | "hours_before_list" | "hours_before_single"
  min?: number
  max?: number
  unitLabel: string
}

export const REMINDER_DEFINITIONS: readonly ReminderDefinition[] = [
  {
    key: "enquiry_follow_up",
    category: "enquiry",
    label: "Enquiry follow-up reminder",
    description: "Triggers at the scheduled follow-up due time.",
    timingKind: "at_due",
    unitLabel: "At due time",
  },
  {
    key: "fee_upcoming",
    category: "fees",
    label: "Upcoming fee installment reminder",
    description:
      "Reminds before an installment due date (0 = on due date, up to 90 days before, max 10 offsets).",
    timingKind: "days_before",
    min: 0,
    max: 90,
    unitLabel: "Days before due date",
  },
  {
    key: "fee_overdue",
    category: "fees",
    label: "Overdue fee reminder",
    description:
      "Reminds after an installment becomes overdue (1 to 90 days after, max 10 offsets).",
    timingKind: "days_after",
    min: 1,
    max: 90,
    unitLabel: "Days after due date",
  },
  {
    key: "assignment_deadline",
    category: "academic",
    label: "Assignment deadline reminder",
    description:
      "Reminds before an assignment deadline (1 to 168 hours before, max 10 offsets).",
    timingKind: "hours_before_list",
    min: 1,
    max: 168,
    unitLabel: "Hours before deadline",
  },
  {
    key: "exam_schedule",
    category: "exam",
    label: "Exam schedule reminder",
    description:
      "Single reminder offset before an examination starts (1 to 168 hours before).",
    timingKind: "hours_before_single",
    min: 1,
    max: 168,
    unitLabel: "Hours before exam",
  },
  {
    key: "subscription_expiry",
    category: "subscription",
    label: "Subscription expiry reminder",
    description:
      "Reminds institute staff before trial or subscription expiry (1 to 90 days before, max 10 offsets).",
    timingKind: "days_before",
    min: 1,
    max: 90,
    unitLabel: "Days before expiry",
  },
] as const

/**
 * Approved built-in reminder defaults synchronized from
 * `docs/api/communication-settings-consent.md`.
 */
export const DEFAULT_REMINDER_POLICIES = {
  enquiry_follow_up: {
    enabled: true,
    recipients: ["member"] as AutomationRecipientType[],
    channels: ["in_app"] as ("in_app" | "email" | "sms" | "whatsapp")[],
    at_due: true as const,
  },
  fee_upcoming: {
    enabled: true,
    recipients: ["student"] as AutomationRecipientType[],
    channels: ["in_app"] as ("in_app" | "email" | "sms" | "whatsapp")[],
    days_before: [3, 0],
  },
  fee_overdue: {
    enabled: true,
    recipients: ["student"] as AutomationRecipientType[],
    channels: ["in_app"] as ("in_app" | "email" | "sms" | "whatsapp")[],
    days_after: [3, 6, 9, 12, 15],
  },
  assignment_deadline: {
    enabled: true,
    recipients: ["student"] as AutomationRecipientType[],
    channels: ["in_app"] as ("in_app" | "email" | "sms" | "whatsapp")[],
    hours_before: [24],
  },
  exam_schedule: {
    enabled: true,
    recipients: ["student"] as AutomationRecipientType[],
    channels: ["in_app"] as ("in_app" | "email" | "sms" | "whatsapp")[],
    hours_before: 24,
  },
  subscription_expiry: {
    enabled: true,
    recipients: ["member"] as AutomationRecipientType[],
    channels: ["in_app"] as ("in_app" | "email" | "sms" | "whatsapp")[],
    days_before: [7, 1],
  },
} as const

export function formatOffsetSummary(
  values: readonly number[],
  unit: "day" | "hour",
  direction: "before" | "after"
): string {
  const sorted = [...values].sort((a, b) =>
    direction === "before" ? b - a : a - b
  )
  const parts = sorted.map((val) => {
    if (val === 0 && unit === "day" && direction === "before") {
      return "on due date"
    }
    const label = val === 1 ? unit : `${unit}s`
    return `${val} ${label}`
  })
  if (parts.length === 1) {
    if (sorted[0] === 0 && unit === "day") {
      return "On the due date"
    }
    return `${parts[0]} ${direction}`
  }
  const hasDueDate = direction === "before" && sorted.includes(0)
  const nonZero = parts.filter((p) => p !== "on due date")
  const joined =
    nonZero.length <= 2
      ? nonZero.join(" and ")
      : `${nonZero.slice(0, -1).join(", ")} and ${nonZero[nonZero.length - 1]}`
  return hasDueDate ? `${joined} ${direction}, and on due date` : `${joined} ${direction}`
}

export function validateAutomationTargetPolicy(
  category: CommunicationCategory,
  policy: AutomationTargetPolicy
): string | null {
  if (policy.recipients.length === 0) {
    return "Select at least one recipient type."
  }
  if (policy.channels.length === 0) {
    return "Select at least one communication channel."
  }
  const allowed = getAllowedRecipientsForCategory(category)
  const disallowed = policy.recipients.filter((r) => !allowed.includes(r))
  if (disallowed.length > 0) {
    return `Recipient type ${disallowed.join(", ")} is not allowed for category ${category}.`
  }
  if (
    policy.recipients.includes("guardian") &&
    !policy.channels.some((ch) => ch !== "in_app")
  ) {
    return "Policies targeting guardians must include at least one external channel (email, SMS, or WhatsApp)."
  }
  return null
}

/**
 * Parses a comma-separated integer offset list (e.g. "0, 3, 7") and enforces
 * uniqueness, range `[min, max]`, and max 10 items per backend contract.
 */
export function parseIntegerOffsetList(
  raw: string,
  min: number,
  max: number
): { values: number[]; error: string | null } {
  const parts = raw
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean)
  if (parts.length === 0) {
    return { values: [], error: `Enter at least one value between ${min} and ${max}.` }
  }
  if (parts.length > 10) {
    return { values: [], error: "Maximum 10 timing offsets allowed." }
  }
  const parsed: number[] = []
  const seen = new Set<number>()
  for (const part of parts) {
    if (!/^\d+$/.test(part)) {
      return { values: [], error: `"${part}" is not a valid whole number.` }
    }
    const num = Number(part)
    if (num < min || num > max) {
      return { values: [], error: `Values must be between ${min} and ${max}.` }
    }
    if (seen.has(num)) {
      return { values: [], error: `Duplicate value ${num} is not allowed.` }
    }
    seen.add(num)
    parsed.push(num)
  }
  return { values: parsed, error: null }
}
