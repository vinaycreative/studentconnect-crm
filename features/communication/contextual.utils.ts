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
  CommunicationRecipientCategory,
} from "./communication.types"

export const MAX_CONTEXTUAL_TARGETS = 50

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

  const returnTo = sanitizeReturnToPath(searchParams.get("returnTo"))
  const rawSource = searchParams.get("source")?.trim() ?? ""
  const sourceLabel = rawSource.length > 0 ? rawSource.slice(0, 60) : null

  return {
    initialAudience: {
      targets: Array.from(targetMap.values()),
      recipient_categories: recipients.length > 0 ? recipients : ["student"],
      channels: ["in_app"],
    },
    initialCategory: parsedCategory?.success ? parsedCategory.data : undefined,
    returnTo,
    sourceLabel,
  }
}
