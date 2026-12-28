import { MANUAL_AUDIENCE_TYPES, audienceTargetSchema } from "./audience.schema"
import type {
  AudienceSelectionValue,
  AudienceTarget,
  ManualAudienceType,
  SelectedAudienceTarget,
} from "./audience.types"
import { canonicalAudienceTargetKey } from "./audience.utils"
import {
  communicationCategorySchema,
  communicationRecipientCategorySchema,
  communicationUuidSchema,
} from "./communication.schema"
import type {
  CommunicationCategory,
  CommunicationChannel,
  CommunicationRecipientCategory,
} from "./communication.types"
import type {
  CommunicationRequestType,
  CommunicationSourceReference,
  ContextualResourceType,
} from "./requests.types"
import { sourceReferenceSchema } from "./requests.schema"

export const MAX_CONTEXTUAL_TARGETS = 50

export type ContextualResourceMetadata = {
  /** Authoritative category enforced by `contextual-context.service.ts`. */
  category: CommunicationCategory
  /** Mapped backend system template key, or `null` when custom/explicit template is required. */
  defaultTemplateKey: string | null
  defaultRequestType: CommunicationRequestType
  defaultRecipientCategories: readonly CommunicationRecipientCategory[]
  defaultChannels: readonly CommunicationChannel[]
  allowsInApp: boolean
  allowsGuardian: boolean
  domainPermissions: readonly string[]
  title: string
  description: string
}

/**
 * Exact 1:1 mirror of `studentconnect-backend/src/modules/communication/requests/contextual-context.service.ts`.
 * NOTE: `batch` enforces category `"student"` (not `"academic"`).
 */
export const CONTEXTUAL_RESOURCE_METADATA: Readonly<
  Record<ContextualResourceType, ContextualResourceMetadata>
> = {
  enquiry: {
    category: "enquiry",
    defaultTemplateKey: "enquiry.follow_up_due",
    defaultRequestType: "individual",
    defaultRecipientCategories: ["enquiry"],
    defaultChannels: ["email"],
    allowsInApp: false,
    allowsGuardian: false,
    domainPermissions: ["student.enquiries.read", "student.enquiries.manage"],
    title: "Send enquiry follow-up",
    description:
      "Enquiry contacts require valid external consent. In-app notifications are not supported for enquiries.",
  },
  student: {
    category: "student",
    defaultTemplateKey: null,
    defaultRequestType: "individual",
    defaultRecipientCategories: ["student"],
    defaultChannels: ["in_app"],
    allowsInApp: true,
    allowsGuardian: true,
    domainPermissions: ["student.profiles.read", "student.profiles.manage"],
    title: "Send message",
    description:
      "Send a message to this active student and optionally eligible guardians on external channels.",
  },
  fee_installment: {
    category: "fees",
    defaultTemplateKey: "fees.installment_reminder_due",
    defaultRequestType: "individual",
    defaultRecipientCategories: ["student"],
    defaultChannels: ["in_app"],
    allowsInApp: true,
    allowsGuardian: true,
    domainPermissions: ["student.fees.read", "student.fees.manage"],
    title: "Send fee reminder",
    description:
      "Remind the student about this outstanding installment. Amounts and due dates are resolved by the backend.",
  },
  batch: {
    category: "student",
    defaultTemplateKey: null,
    defaultRequestType: "bulk",
    defaultRecipientCategories: ["student"],
    defaultChannels: ["in_app"],
    allowsInApp: true,
    allowsGuardian: true,
    domainPermissions: ["academic.batches.read", "academic.batches.manage"],
    title: "Message students",
    description:
      "Reach eligible students currently enrolled in this batch. The backend enforces branch and batch membership.",
  },
  attendance_absence: {
    category: "attendance",
    defaultTemplateKey: "attendance.absence_finalized",
    defaultRequestType: "individual",
    defaultRecipientCategories: ["student"],
    defaultChannels: ["in_app"],
    allowsInApp: true,
    allowsGuardian: true,
    domainPermissions: ["academic.attendance.read", "academic.attendance.manage"],
    title: "Send absence notice",
    description:
      "Send a manual notice for this finalized absence record. Existing automatic attendance notices remain independent.",
  },
  lecture: {
    category: "academic",
    defaultTemplateKey: "academic.lecture_rescheduled",
    defaultRequestType: "bulk",
    defaultRecipientCategories: ["student"],
    defaultChannels: ["in_app"],
    allowsInApp: true,
    allowsGuardian: false,
    domainPermissions: ["academic.lectures.read", "academic.lectures.manage"],
    title: "Send schedule update",
    description:
      "Notify eligible batch students about this lecture. Existing automatic reschedule/cancellation notices remain independent.",
  },
  holiday: {
    category: "academic",
    defaultTemplateKey: "academic.holiday_changed",
    defaultRequestType: "bulk",
    defaultRecipientCategories: ["student"],
    defaultChannels: ["in_app"],
    allowsInApp: true,
    allowsGuardian: false,
    domainPermissions: ["academic.timetables.read", "academic.timetables.manage"],
    title: "Notify recipients",
    description:
      "Notify affected students for this holiday's exact scope (institute-wide or branch-specific).",
  },
  assignment: {
    category: "academic",
    defaultTemplateKey: "academic.assignment_deadline_changed",
    defaultRequestType: "bulk",
    defaultRecipientCategories: ["student"],
    defaultChannels: ["in_app"],
    allowsInApp: true,
    allowsGuardian: false,
    domainPermissions: ["academic.assignments.read", "academic.assignments.manage"],
    title: "Send assignment reminder",
    description:
      "Send a manual reminder to the assignment's eligible audience resolved by the backend.",
  },
  examination: {
    category: "exam",
    defaultTemplateKey: "exam.approaching",
    defaultRequestType: "bulk",
    defaultRecipientCategories: ["student"],
    defaultChannels: ["in_app"],
    allowsInApp: true,
    allowsGuardian: true,
    domainPermissions: ["academic.exams.read", "academic.exams.manage"],
    title: "Send exam reminder",
    description:
      "Notify eligible participants in this scheduled examination. Existing automatic exam reminders remain independent.",
  },
  published_result: {
    category: "exam",
    defaultTemplateKey: "exam.results_published",
    defaultRequestType: "individual",
    defaultRecipientCategories: ["student"],
    defaultChannels: ["in_app"],
    allowsInApp: true,
    allowsGuardian: true,
    domainPermissions: ["academic.exams.read", "academic.exams.manage"],
    title: "Notify student",
    description:
      "Send a notification for this published result. Marks and publication status are enforced by the backend.",
  },
}

export type ContextualBusinessDetail = {
  label: string
  value: string
}

export type ContextualComposerContext = {
  sourceReference: CommunicationSourceReference
  resourceTitle: string
  resourceSubtitle?: string | null
  details?: readonly ContextualBusinessDetail[]
  /** Optional initial recipient categories (e.g. `["guardian"]` when launched from Contact guardian). */
  initialRecipientCategories?: readonly CommunicationRecipientCategory[]
  /** Optional warning note shown directly in the contextual summary card. */
  note?: string | null
}

const CONTEXT_VARIABLE_LABELS: Readonly<Record<string, string>> = {
  enquiry_name: "Enquiry name",
  enquiry_source: "Source",
  followup_at: "Next follow-up",
  student_name: "Student",
  outstanding_amount: "Outstanding amount",
  due_date: "Due date",
  installment_name: "Installment",
  batch_name: "Batch",
  lecture_date: "Date",
  lecture_time: "Time",
  holiday_name: "Holiday",
  holiday_start_date: "Start date",
  holiday_end_date: "End date",
  assignment_title: "Assignment",
  due_at: "Deadline",
  exam_name: "Examination",
  exam_date: "Exam date",
}

export function formatContextualVariableLabel(key: string): string {
  return (
    CONTEXT_VARIABLE_LABELS[key] ??
    key.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())
  )
}

export function formatContextualVariableValue(
  key: string,
  value: string | number
): string {
  if (key === "outstanding_amount" && typeof value === "number") {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
    }).format(value)
  }
  return String(value)
}

const REF_FIELD_BY_AUDIENCE: Record<
  ManualAudienceType,
  "branch_id" | "course_id" | "batch_id" | "student_id" | "member_id" | "enquiry_id" | null
> = {
  all_students: null,
  all_staff: null,
  all_members: null,
  all_enquiries: null,
  branch_students: "branch_id",
  branch_staff: "branch_id",
  branch_enquiries: "branch_id",
  course: "course_id",
  batch: "batch_id",
  student: "student_id",
  member: "member_id",
  enquiry: "enquiry_id",
}

export type ContextualComposerTargetSpec = {
  type: ManualAudienceType
  id?: string
}

export type ContextualComposerInit = {
  initialAudience: AudienceSelectionValue
  initialCategory?: CommunicationCategory
  initialSourceReference?: CommunicationSourceReference | null
  returnTo: string | null
  sourceLabel: string | null
}

/**
 * Validates that `returnTo` is a safe same-origin relative path (never external URL
 * or protocol-relative `//evil.com`).
 */
export function sanitizeReturnToPath(raw: string | null | undefined): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return null
  }
  return trimmed
}

/**
 * Builds a privacy-safe URL opening the single unified communication composer
 * (`/communication/messages?compose=1&...`). Contains ONLY safe UUIDs, backend
 * enum values, and a validated relative `returnTo` path — never phone numbers,
 * emails, names, or financial amounts.
 */
export function buildContextualComposerHref(input: {
  targets: readonly ContextualComposerTargetSpec[]
  recipientCategories: readonly CommunicationRecipientCategory[]
  category?: CommunicationCategory
  sourceReference?: CommunicationSourceReference | null
  returnTo?: string | null
  sourceLabel?: string | null
}): string {
  const params = new URLSearchParams()
  params.set("compose", "1")

  const serializedTargets = input.targets
    .slice(0, MAX_CONTEXTUAL_TARGETS)
    .map((item) => (item.id ? `${item.type}:${item.id}` : item.type))
    .filter(Boolean)

  if (serializedTargets.length > 0) {
    params.set("audience", serializedTargets.join(","))
  }
  if (input.recipientCategories.length > 0) {
    params.set("recipient", Array.from(new Set(input.recipientCategories)).join(","))
  }
  if (input.category) {
    params.set("category", input.category)
  }
  if (input.sourceReference) {
    params.set("context_type", input.sourceReference.resource_type)
    params.set("context_id", input.sourceReference.resource_id)
  }

  const safeReturn = sanitizeReturnToPath(input.returnTo)
  if (safeReturn) {
    params.set("returnTo", safeReturn)
  }
  if (input.sourceLabel?.trim()) {
    params.set("source", input.sourceLabel.trim().slice(0, 60))
  }

  return `/communication/messages?${params.toString()}`
}

function buildTargetFromToken(token: string): SelectedAudienceTarget | null {
  const trimmed = token.trim()
  if (!trimmed) return null

  const [rawType, rawId] = trimmed.split(":")
  if (!MANUAL_AUDIENCE_TYPES.includes(rawType as ManualAudienceType)) {
    return null
  }
  const audienceType = rawType as ManualAudienceType
  const refField = REF_FIELD_BY_AUDIENCE[audienceType]

  let candidate: Record<string, string>
  if (refField === null) {
    if (rawId) return null
    candidate = { audience_type: audienceType }
  } else {
    if (!rawId || !communicationUuidSchema.safeParse(rawId).success) {
      return null
    }
    candidate = {
      audience_type: audienceType,
      [refField]: rawId,
    }
  }

  const parsed = audienceTargetSchema.safeParse(candidate)
  if (!parsed.success) return null

  const target: AudienceTarget = parsed.data
  return {
    key: canonicalAudienceTargetKey(target),
    label: formatDefaultTargetLabel(audienceType, rawId),
    target,
  }
}

function formatDefaultTargetLabel(type: ManualAudienceType, id?: string): string {
  const prefix: Record<ManualAudienceType, string> = {
    all_students: "All students",
    all_staff: "All staff",
    all_members: "All members",
    all_enquiries: "All enquiries",
    branch_students: "Branch students",
    branch_staff: "Branch staff",
    branch_enquiries: "Branch enquiries",
    course: "Course",
    batch: "Batch",
    student: "Student",
    member: "Member",
    enquiry: "Enquiry",
  }
  return id ? `${prefix[type]} (${id.slice(0, 8)})` : prefix[type]
}

/**
 * Strictly parses URL query params for initializing the unified composer.
 * Invalid UUIDs, unsupported enums, or unsafe `returnTo` values are discarded.
 */
export function parseContextualComposerParams(
  searchParams: Pick<URLSearchParams, "get">
): ContextualComposerInit | null {
  if (searchParams.get("compose") !== "1") {
    return null
  }

  const rawAudience = searchParams.get("audience") ?? ""
  const targetMap = new Map<string, SelectedAudienceTarget>()
  for (const token of rawAudience.split(",")) {
    if (targetMap.size >= MAX_CONTEXTUAL_TARGETS) break
    const parsed = buildTargetFromToken(token)
    if (parsed && !targetMap.has(parsed.key)) {
      targetMap.set(parsed.key, parsed)
    }
  }

  const rawRecipients = searchParams.get("recipient") ?? ""
  const recipients: CommunicationRecipientCategory[] = []
  for (const token of rawRecipients.split(",")) {
    const parsed = communicationRecipientCategorySchema.safeParse(token.trim())
    if (parsed.success && !recipients.includes(parsed.data)) {
      recipients.push(parsed.data)
    }
  }

  const rawCategory = searchParams.get("category")
  const parsedCategory = rawCategory
    ? communicationCategorySchema.safeParse(rawCategory.trim())
    : null

  const rawContextType = searchParams.get("context_type")?.trim()
  const rawContextId = searchParams.get("context_id")?.trim()
  const parsedSourceReference =
    rawContextType && rawContextId
      ? sourceReferenceSchema.safeParse({
          resource_type: rawContextType,
          resource_id: rawContextId,
        })
      : null
  const initialSourceReference = parsedSourceReference?.success
    ? parsedSourceReference.data
    : null
  const contextMeta = initialSourceReference
    ? CONTEXTUAL_RESOURCE_METADATA[initialSourceReference.resource_type]
    : null

  const returnTo = sanitizeReturnToPath(searchParams.get("returnTo"))
  const rawSource = searchParams.get("source")?.trim() ?? ""
  const sourceLabel = rawSource.length > 0 ? rawSource.slice(0, 60) : null

  return {
    initialAudience: {
      targets: Array.from(targetMap.values()),
      recipient_categories:
        recipients.length > 0
          ? recipients
          : contextMeta
            ? [...contextMeta.defaultRecipientCategories]
            : ["student"],
      channels: contextMeta ? [...contextMeta.defaultChannels] : ["in_app"],
    },
    initialCategory: contextMeta
      ? contextMeta.category
      : parsedCategory?.success
        ? parsedCategory.data
        : undefined,
    initialSourceReference,
    returnTo,
    sourceLabel,
  }
}
