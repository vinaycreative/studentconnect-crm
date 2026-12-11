import { z } from "zod"

import {
  apiDataEnvelopeSchema,
  branchAccessTypeSchema,
  instituteMemberDetailSchema,
  instituteMemberInvitationSchema,
  instituteMemberRoleSummarySchema,
  invitationStatusSchema,
  isE164PhoneNumber,
  isEmailAddress,
  memberStatusSchema,
  normalizeEmail,
  normalizePhoneNumber,
} from "@/features/auth/schema"
import {
  branchSummarySchema,
  institutePermissionSchema,
  instituteRoleWithPermissionsSchema,
} from "@/features/institutes/schema"

import type {
  CreateMemberInput,
  InstituteMemberDetail,
  MemberFormValues,
  MemberNotificationPreferencesInput,
  UpdateMemberInput,
} from "./types"

export const MEMBER_DEFAULT_PAGE_LIMIT = 20
export const INVITATION_DEFAULT_PAGE_LIMIT = 20
export const MEMBER_SEARCH_MAX_LENGTH = 120
export const MEMBER_NAME_MAX_LENGTH = 100
export const MEMBER_EMAIL_MAX_LENGTH = 320
export const MEMBER_AVATAR_URL_MAX_LENGTH = 500
export const MEMBER_GENDER_MAX_LENGTH = 40
export const MEMBER_ADDRESS_MAX_LENGTH = 500
export const MEMBER_MAX_BRANCH_IDS = 200
export const MEMBER_MAX_ROLE_IDS = 50

const DATE_ISO_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const QUIET_HOURS_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/
const HTTP_URL_PATTERN = /^https?:\/\/.+/i

export function isValidPastOrTodayUtcDate(value: string): boolean {
  const trimmed = value.trim()
  if (!DATE_ISO_PATTERN.test(trimmed)) {
    return false
  }
  const [yearStr, monthStr, dayStr] = trimmed.split("-")
  const year = Number(yearStr)
  const month = Number(monthStr)
  const day = Number(dayStr)
  const utc = new Date(Date.UTC(year, month - 1, day))
  if (
    utc.getUTCFullYear() !== year ||
    utc.getUTCMonth() !== month - 1 ||
    utc.getUTCDate() !== day
  ) {
    return false
  }
  const todayUtc = new Date().toISOString().slice(0, 10)
  return trimmed <= todayUtc
}

export function isValidHttpUrl(value: string): boolean {
  const trimmed = value.trim()
  if (!HTTP_URL_PATTERN.test(trimmed) || trimmed.length > MEMBER_AVATAR_URL_MAX_LENGTH) {
    return false
  }
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === "http:" || parsed.protocol === "https:"
  } catch {
    return false
  }
}

export const memberPaginationSchema = z.object({
  total: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
  offset: z.number().int().nonnegative(),
})

export const memberInvitationStatusFilterSchema = z.enum([
  "pending",
  "accepted",
  "revoked",
  "expired",
  "none",
])

export const listMembersParamsSchema = z
  .object({
    search: z
      .string()
      .trim()
      .max(MEMBER_SEARCH_MAX_LENGTH)
      .optional(),
    status: memberStatusSchema.optional(),
    include_archived: z.boolean().optional(),
    branch_access_type: branchAccessTypeSchema.optional(),
    branch_id: z.string().uuid().optional(),
    role_id: z.string().uuid().optional(),
    has_auth: z.boolean().optional(),
    invitation_status: memberInvitationStatusFilterSchema.optional(),
    limit: z.number().int().min(1).max(100).optional(),
    offset: z.number().int().min(0).optional(),
  })
  .strict()

export const listInvitationsParamsSchema = z
  .object({
    member_id: z.string().uuid().optional(),
    status: invitationStatusSchema.optional(),
    search: z
      .string()
      .trim()
      .max(MEMBER_SEARCH_MAX_LENGTH)
      .optional(),
    limit: z.number().int().min(1).max(100).optional(),
    offset: z.number().int().min(0).optional(),
  })
  .strict()

export const notificationPreferencesPayloadSchema = z
  .object({
    email_enabled: z.boolean().optional(),
    sms_enabled: z.boolean().optional(),
    whatsapp_enabled: z.boolean().optional(),
    in_app_enabled: z.boolean().optional(),
    marketing_enabled: z.boolean().optional(),
    quiet_hours_start: z
      .string()
      .regex(QUIET_HOURS_PATTERN, "Use 24-hour HH:MM format")
      .nullable()
      .optional(),
    quiet_hours_end: z
      .string()
      .regex(QUIET_HOURS_PATTERN, "Use 24-hour HH:MM format")
      .nullable()
      .optional(),
  })
  .strict()

const nonEmptyTrimmedText = (max: number) =>
  z.string().trim().min(1).max(max)

export const createMemberPayloadSchema = z
  .object({
    first_name: nonEmptyTrimmedText(MEMBER_NAME_MAX_LENGTH),
    last_name: nonEmptyTrimmedText(MEMBER_NAME_MAX_LENGTH).nullable().optional(),
    email: z
      .string()
      .trim()
      .max(MEMBER_EMAIL_MAX_LENGTH)
      .refine(isEmailAddress, "Enter a valid email address")
      .transform(normalizeEmail)
      .nullable()
      .optional(),
    phone: z
      .string()
      .trim()
      .refine(isE164PhoneNumber, "Enter a valid E.164 phone number (e.g. +919876543210)")
      .transform(normalizePhoneNumber)
      .nullable()
      .optional(),
    avatar_url: z
      .string()
      .trim()
      .min(1)
      .max(MEMBER_AVATAR_URL_MAX_LENGTH)
      .refine(isValidHttpUrl, "Enter a valid HTTP(S) URL")
      .nullable()
      .optional(),
    date_of_birth: z
      .string()
      .trim()
      .refine(isValidPastOrTodayUtcDate, "Enter a valid YYYY-MM-DD date not in the future")
      .nullable()
      .optional(),
    gender: nonEmptyTrimmedText(MEMBER_GENDER_MAX_LENGTH).nullable().optional(),
    address: nonEmptyTrimmedText(MEMBER_ADDRESS_MAX_LENGTH).nullable().optional(),
    notification_preferences: notificationPreferencesPayloadSchema.optional(),
    branch_access_type: branchAccessTypeSchema.optional(),
    branch_ids: z.array(z.string().uuid()).max(MEMBER_MAX_BRANCH_IDS).optional(),
    role_ids: z.array(z.string().uuid()).max(MEMBER_MAX_ROLE_IDS).optional(),
  })
  .strict()
  .superRefine((values, ctx) => {
    if (
      values.branch_access_type === "all" &&
      values.branch_ids &&
      values.branch_ids.length > 0
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["branch_ids"],
        message: "branch_ids must be empty when branch_access_type is all",
      })
    }
  })

export const updateMemberPayloadSchema = z
  .object({
    first_name: nonEmptyTrimmedText(MEMBER_NAME_MAX_LENGTH).optional(),
    last_name: nonEmptyTrimmedText(MEMBER_NAME_MAX_LENGTH).nullable().optional(),
    email: z
      .string()
      .trim()
      .max(MEMBER_EMAIL_MAX_LENGTH)
      .refine(isEmailAddress, "Enter a valid email address")
      .transform(normalizeEmail)
      .nullable()
      .optional(),
    phone: z
      .string()
      .trim()
      .refine(isE164PhoneNumber, "Enter a valid E.164 phone number")
      .transform(normalizePhoneNumber)
      .nullable()
      .optional(),
    avatar_url: z
      .string()
      .trim()
      .min(1)
      .max(MEMBER_AVATAR_URL_MAX_LENGTH)
      .refine(isValidHttpUrl, "Enter a valid HTTP(S) URL")
      .nullable()
      .optional(),
    date_of_birth: z
      .string()
      .trim()
      .refine(isValidPastOrTodayUtcDate, "Enter a valid YYYY-MM-DD date not in the future")
      .nullable()
      .optional(),
    gender: nonEmptyTrimmedText(MEMBER_GENDER_MAX_LENGTH).nullable().optional(),
    address: nonEmptyTrimmedText(MEMBER_ADDRESS_MAX_LENGTH).nullable().optional(),
    notification_preferences: notificationPreferencesPayloadSchema.optional(),
    branch_access_type: branchAccessTypeSchema.optional(),
    branch_ids: z.array(z.string().uuid()).max(MEMBER_MAX_BRANCH_IDS).optional(),
    role_ids: z.array(z.string().uuid()).max(MEMBER_MAX_ROLE_IDS).optional(),
  })
  .strict()
  .refine((values) => Object.keys(values).length > 0, {
    message: "At least one field must be provided for update",
  })

export const inviteMemberPayloadSchema = z
  .object({
    email: z
      .string()
      .trim()
      .max(MEMBER_EMAIL_MAX_LENGTH)
      .refine(isEmailAddress, "Enter a valid email address")
      .transform(normalizeEmail)
      .optional(),
  })
  .strict()

export const replaceMemberRolesPayloadSchema = z
  .object({
    role_ids: z.array(z.string().uuid()).max(MEMBER_MAX_ROLE_IDS),
  })
  .strict()

export const assignMemberRolePayloadSchema = z
  .object({
    role_id: z.string().uuid(),
  })
  .strict()

export const replaceMemberBranchesPayloadSchema = z
  .object({
    branch_access_type: branchAccessTypeSchema,
    branch_ids: z.array(z.string().uuid()).max(MEMBER_MAX_BRANCH_IDS),
  })
  .strict()
  .superRefine((values, ctx) => {
    if (values.branch_access_type === "all" && values.branch_ids.length > 0) {
      ctx.addIssue({
        code: "custom",
        path: ["branch_ids"],
        message: "branch_ids must be empty for all-branch access",
      })
    }
  })

// ---------------------------------------------------------------------------
// API response schemas (docs/api/members.md & docs/api/permissions.md)
// ---------------------------------------------------------------------------

export const membersListResponseSchema = z.object({
  data: z.object({
    members: z.array(instituteMemberDetailSchema),
  }),
  pagination: memberPaginationSchema,
})

export const memberDetailResponseSchema = apiDataEnvelopeSchema(
  z.object({
    member: instituteMemberDetailSchema,
  }),
)

export const invitationsListResponseSchema = z.object({
  data: z.object({
    invitations: z.array(instituteMemberInvitationSchema),
  }),
  pagination: memberPaginationSchema,
})

export const invitationDetailResponseSchema = apiDataEnvelopeSchema(
  z.object({
    invitation: instituteMemberInvitationSchema,
  }),
)

export const memberRolesResponseSchema = apiDataEnvelopeSchema(
  z.object({
    institute_id: z.string().uuid(),
    member_id: z.string().uuid(),
    member_status: memberStatusSchema,
    is_owner: z.boolean(),
    roles: z.array(instituteRoleWithPermissionsSchema),
  }),
)

export const memberAuthorizationResponseSchema = apiDataEnvelopeSchema(
  z.object({
    institute_id: z.string().uuid(),
    member_id: z.string().uuid(),
    member_status: memberStatusSchema,
    is_owner: z.boolean(),
    branch_access_type: branchAccessTypeSchema,
    roles: z.array(instituteRoleWithPermissionsSchema),
    effective_permissions: z.array(z.string()),
    permissions: z.array(institutePermissionSchema),
  }),
)

export const memberBranchAccessResponseSchema = apiDataEnvelopeSchema(
  z.object({
    institute_id: z.string().uuid(),
    member_id: z.string().uuid(),
    is_owner: z.boolean(),
    branch_access_type: branchAccessTypeSchema,
    effective_branch_access_type: branchAccessTypeSchema,
    assigned_branch_ids: z.array(z.string().uuid()),
    authorized_branches: z.array(branchSummarySchema),
  }),
)

// ---------------------------------------------------------------------------
// UI form schemas & strict payload builders
// ---------------------------------------------------------------------------

export const memberFormSchema = z
  .object({
    first_name: z
      .string()
      .trim()
      .min(1, "Enter first name")
      .max(MEMBER_NAME_MAX_LENGTH, `Keep first name under ${MEMBER_NAME_MAX_LENGTH} characters`),
    last_name: z
      .string()
      .trim()
      .max(MEMBER_NAME_MAX_LENGTH, `Keep last name under ${MEMBER_NAME_MAX_LENGTH} characters`),
    email: z
      .string()
      .trim()
      .max(MEMBER_EMAIL_MAX_LENGTH, `Keep email under ${MEMBER_EMAIL_MAX_LENGTH} characters`)
      .refine((v) => v === "" || isEmailAddress(v), "Enter a valid email address"),
    phone: z
      .string()
      .trim()
      .refine(
        (v) => v === "" || isE164PhoneNumber(v),
        "Enter an international E.164 phone number (e.g. +919876543210)",
      ),
    avatar_url: z
      .string()
      .trim()
      .max(
        MEMBER_AVATAR_URL_MAX_LENGTH,
        `Keep avatar URL under ${MEMBER_AVATAR_URL_MAX_LENGTH} characters`,
      )
      .refine(
        (v) => v === "" || isValidHttpUrl(v),
        "Enter a valid http:// or https:// URL",
      ),
    date_of_birth: z
      .string()
      .trim()
      .refine(
        (v) => v === "" || isValidPastOrTodayUtcDate(v),
        "Enter a valid YYYY-MM-DD date not in the future",
      ),
    gender: z
      .string()
      .trim()
      .max(MEMBER_GENDER_MAX_LENGTH, `Keep gender under ${MEMBER_GENDER_MAX_LENGTH} characters`),
    address: z
      .string()
      .trim()
      .max(MEMBER_ADDRESS_MAX_LENGTH, `Keep address under ${MEMBER_ADDRESS_MAX_LENGTH} characters`),
    branch_access_type: branchAccessTypeSchema,
    branch_ids: z.array(z.string().uuid()).max(MEMBER_MAX_BRANCH_IDS),
    role_ids: z.array(z.string().uuid()).max(MEMBER_MAX_ROLE_IDS),
    email_enabled: z.boolean(),
    sms_enabled: z.boolean(),
    whatsapp_enabled: z.boolean(),
    in_app_enabled: z.boolean(),
    marketing_enabled: z.boolean(),
    quiet_hours_start: z
      .string()
      .trim()
      .refine(
        (v) => v === "" || QUIET_HOURS_PATTERN.test(v),
        "Use 24-hour HH:MM format (e.g. 22:00)",
      ),
    quiet_hours_end: z
      .string()
      .trim()
      .refine(
        (v) => v === "" || QUIET_HOURS_PATTERN.test(v),
        "Use 24-hour HH:MM format (e.g. 07:00)",
      ),
  })

export const inviteMemberFormSchema = z.object({
  email: z
    .string()
    .trim()
    .max(MEMBER_EMAIL_MAX_LENGTH, `Keep email under ${MEMBER_EMAIL_MAX_LENGTH} characters`)
    .refine((v) => v === "" || isEmailAddress(v), "Enter a valid email address"),
})

export const DEFAULT_NOTIFICATION_PREFERENCES: Required<MemberNotificationPreferencesInput> =
  {
    email_enabled: true,
    sms_enabled: true,
    whatsapp_enabled: true,
    in_app_enabled: true,
    marketing_enabled: false,
    quiet_hours_start: null,
    quiet_hours_end: null,
  }

export function extractNotificationPreferences(
  raw: unknown,
): Required<MemberNotificationPreferencesInput> {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_NOTIFICATION_PREFERENCES }
  }
  const obj = raw as Record<string, unknown>
  return {
    email_enabled:
      typeof obj.email_enabled === "boolean"
        ? obj.email_enabled
        : DEFAULT_NOTIFICATION_PREFERENCES.email_enabled,
    sms_enabled:
      typeof obj.sms_enabled === "boolean"
        ? obj.sms_enabled
        : DEFAULT_NOTIFICATION_PREFERENCES.sms_enabled,
    whatsapp_enabled:
      typeof obj.whatsapp_enabled === "boolean"
        ? obj.whatsapp_enabled
        : DEFAULT_NOTIFICATION_PREFERENCES.whatsapp_enabled,
    in_app_enabled:
      typeof obj.in_app_enabled === "boolean"
        ? obj.in_app_enabled
        : DEFAULT_NOTIFICATION_PREFERENCES.in_app_enabled,
    marketing_enabled:
      typeof obj.marketing_enabled === "boolean"
        ? obj.marketing_enabled
        : DEFAULT_NOTIFICATION_PREFERENCES.marketing_enabled,
    quiet_hours_start:
      typeof obj.quiet_hours_start === "string" &&
      QUIET_HOURS_PATTERN.test(obj.quiet_hours_start)
        ? obj.quiet_hours_start
        : null,
    quiet_hours_end:
      typeof obj.quiet_hours_end === "string" &&
      QUIET_HOURS_PATTERN.test(obj.quiet_hours_end)
        ? obj.quiet_hours_end
        : null,
  }
}

function toNotificationPreferencesInput(
  values: MemberFormValues,
): Required<MemberNotificationPreferencesInput> {
  return {
    email_enabled: values.email_enabled,
    sms_enabled: values.sms_enabled,
    whatsapp_enabled: values.whatsapp_enabled,
    in_app_enabled: values.in_app_enabled,
    marketing_enabled: values.marketing_enabled,
    quiet_hours_start: values.quiet_hours_start.trim() || null,
    quiet_hours_end: values.quiet_hours_end.trim() || null,
  }
}

function notificationPreferencesEqual(
  a: Required<MemberNotificationPreferencesInput>,
  b: Required<MemberNotificationPreferencesInput>,
): boolean {
  return (
    a.email_enabled === b.email_enabled &&
    a.sms_enabled === b.sms_enabled &&
    a.whatsapp_enabled === b.whatsapp_enabled &&
    a.in_app_enabled === b.in_app_enabled &&
    a.marketing_enabled === b.marketing_enabled &&
    a.quiet_hours_start === b.quiet_hours_start &&
    a.quiet_hours_end === b.quiet_hours_end
  )
}

function uniqueUuids(ids: readonly string[]): string[] {
  return Array.from(new Set(ids))
}

export function toCreateMemberPayload(
  values: MemberFormValues,
  options?: { includeRoleIds?: boolean },
): CreateMemberInput {
  const payload: CreateMemberInput = {
    first_name: values.first_name.trim(),
    branch_access_type: values.branch_access_type,
    branch_ids:
      values.branch_access_type === "all" ? [] : uniqueUuids(values.branch_ids),
  }

  const lastName = values.last_name.trim()
  if (lastName) payload.last_name = lastName

  const email = values.email.trim()
  if (email) payload.email = normalizeEmail(email)

  const phone = values.phone.trim()
  if (phone) payload.phone = normalizePhoneNumber(phone)

  const avatarUrl = values.avatar_url.trim()
  if (avatarUrl) payload.avatar_url = avatarUrl

  const dob = values.date_of_birth.trim()
  if (dob) payload.date_of_birth = dob

  const gender = values.gender.trim()
  if (gender) payload.gender = gender

  const address = values.address.trim()
  if (address) payload.address = address

  if (options?.includeRoleIds) {
    payload.role_ids = uniqueUuids(values.role_ids)
  }

  const prefs = toNotificationPreferencesInput(values)
  if (!notificationPreferencesEqual(prefs, DEFAULT_NOTIFICATION_PREFERENCES)) {
    payload.notification_preferences = prefs
  }

  return createMemberPayloadSchema.parse(payload)
}

export function toUpdateMemberProfilePayload(
  values: MemberFormValues,
  initial: InstituteMemberDetail,
): UpdateMemberInput | null {
  const patch: UpdateMemberInput = {}

  const nextFirst = values.first_name.trim()
  if (nextFirst !== initial.first_name) {
    patch.first_name = nextFirst
  }

  const nextLast = values.last_name.trim() || null
  if (nextLast !== (initial.last_name ?? null)) {
    patch.last_name = nextLast
  }

  const nextEmail = values.email.trim()
    ? normalizeEmail(values.email)
    : null
  if (nextEmail !== (initial.email ?? null)) {
    patch.email = nextEmail
  }

  const nextPhone = values.phone.trim()
    ? normalizePhoneNumber(values.phone)
    : null
  if (nextPhone !== (initial.phone ?? null)) {
    patch.phone = nextPhone
  }

  const nextAvatar = values.avatar_url.trim() || null
  if (nextAvatar !== (initial.avatar_url ?? null)) {
    patch.avatar_url = nextAvatar
  }

  const nextDob = values.date_of_birth.trim() || null
  if (nextDob !== (initial.date_of_birth ?? null)) {
    patch.date_of_birth = nextDob
  }

  const nextGender = values.gender.trim() || null
  if (nextGender !== (initial.gender ?? null)) {
    patch.gender = nextGender
  }

  const nextAddress = values.address.trim() || null
  if (nextAddress !== (initial.address ?? null)) {
    patch.address = nextAddress
  }

  const initialPrefs = extractNotificationPreferences(
    initial.notification_preferences,
  )
  const nextPrefs = toNotificationPreferencesInput(values)
  if (!notificationPreferencesEqual(nextPrefs, initialPrefs)) {
    patch.notification_preferences = nextPrefs
  }

  if (Object.keys(patch).length === 0) {
    return null
  }

  return updateMemberPayloadSchema.parse(patch)
}

export {
  branchAccessTypeSchema,
  instituteMemberDetailSchema,
  instituteMemberInvitationSchema,
  instituteMemberRoleSummarySchema,
  invitationStatusSchema,
  memberStatusSchema,
}
