import { z } from "zod"

import { communicationChannelSchema } from "./communication.schema"

export const AUTOMATION_RECIPIENT_TYPES = [
  "student",
  "member",
  "guardian",
] as const

export const CONFIGURABLE_EVENT_TYPES = [
  "announcement.published",
  "communication.request_submitted",
  "enquiry.created",
  "enquiry.follow_up_due",
  "student.admission_confirmed",
  "student.enrollment_created",
  "student.batch_assignment_changed",
  "fees.installment_reminder_due",
  "fees.payment_confirmed",
  "fees.receipt_available",
  "fees.adjustment_applied",
  "fees.refund_processed",
  "attendance.absence_finalized",
  "attendance.corrected",
  "academic.lecture_published",
  "academic.lecture_rescheduled",
  "academic.lecture_cancelled",
  "academic.holiday_changed",
  "academic.material_published",
  "academic.assignment_published",
  "academic.assignment_deadline_changed",
  "academic.assignment_evaluated",
  "exam.scheduled",
  "exam.approaching",
  "exam.schedule_changed",
  "exam.cancelled",
  "exam.results_published",
  "exam.results_corrected",
  "ranking.published",
  "reward.status_changed",
  "website.publication_changed",
  "communication.delivery_terminal_failure",
  "communication.credits_low",
  "communication.credits_depleted",
  "communication.purchase_confirmed",
  "communication.manual_credit_adjusted",
  "communication.provider_config_status_changed",
] as const

export const REMINDER_POLICY_KEYS = [
  "enquiry_follow_up",
  "fee_upcoming",
  "fee_overdue",
  "assignment_deadline",
  "exam_schedule",
  "subscription_expiry",
] as const

const unique = <T,>(items: T[]) => items.length === new Set(items).size
const POLICY_VERSION_MAX = 2_147_483_646

export const automationRecipientSchema = z.enum(AUTOMATION_RECIPIENT_TYPES)

export const targetPolicySchema = z
  .object({
    enabled: z.boolean(),
    recipients: z
      .array(automationRecipientSchema)
      .min(1, "Select at least one recipient type.")
      .max(3)
      .refine(unique, "Duplicate recipients are not allowed."),
    channels: z
      .array(communicationChannelSchema)
      .min(1, "Select at least one channel.")
      .max(4)
      .refine(unique, "Duplicate channels are not allowed."),
  })
  .strict()

const offsetsSchema = (min: number, max: number) =>
  z
    .array(z.number().int().min(min).max(max))
    .min(1, "Provide at least one offset.")
    .max(10, "Maximum 10 offsets allowed.")
    .refine(unique, "Duplicate offsets are not allowed.")

export const enquiryFollowUpReminderSchema = targetPolicySchema.extend({
  at_due: z.literal(true),
})

export const feeUpcomingReminderSchema = targetPolicySchema.extend({
  days_before: offsetsSchema(0, 90),
})

export const feeOverdueReminderSchema = targetPolicySchema.extend({
  days_after: offsetsSchema(1, 90),
})

export const assignmentDeadlineReminderSchema = targetPolicySchema.extend({
  hours_before: offsetsSchema(1, 168),
})

export const examScheduleReminderSchema = targetPolicySchema.extend({
  hours_before: z.number().int().min(1).max(168),
})

export const subscriptionExpiryReminderSchema = targetPolicySchema.extend({
  days_before: offsetsSchema(1, 90),
})

export const remindersMapSchema = z
  .object({
    enquiry_follow_up: enquiryFollowUpReminderSchema.optional(),
    fee_upcoming: feeUpcomingReminderSchema.optional(),
    fee_overdue: feeOverdueReminderSchema.optional(),
    assignment_deadline: assignmentDeadlineReminderSchema.optional(),
    exam_schedule: examScheduleReminderSchema.optional(),
    subscription_expiry: subscriptionExpiryReminderSchema.optional(),
  })
  .strict()

export const eventsPolicyResponseSchema = z.object({
  version: z.number().int().min(0).max(POLICY_VERSION_MAX),
  timezone: z.string(),
  updated_at: z.string().nullable(),
  updated_by_member_id: z.string().nullable(),
  events: z.record(z.string(), targetPolicySchema).default({}),
})

export const patchEventsPolicyPayloadSchema = z
  .object({
    expected_version: z.number().int().min(0).max(POLICY_VERSION_MAX),
    events: z
      .partialRecord(
        z.enum(CONFIGURABLE_EVENT_TYPES),
        targetPolicySchema.nullable()
      )
      .refine((obj) => Object.keys(obj).length > 0, {
        message: "Provide at least one event policy change.",
      }),
  })
  .strict()

export const remindersPolicyResponseSchema = z.object({
  version: z.number().int().min(0).max(POLICY_VERSION_MAX),
  timezone: z.string(),
  updated_at: z.string().nullable(),
  updated_by_member_id: z.string().nullable(),
  reminders: remindersMapSchema.default({}),
})

export const putRemindersPolicyPayloadSchema = z
  .object({
    expected_version: z.number().int().min(0).max(POLICY_VERSION_MAX),
    reminders: remindersMapSchema,
  })
  .strict()
