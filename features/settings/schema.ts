import { z } from "zod"

import { instituteWithMembershipSchema } from "@/features/auth/schema"

const objectOrEmpty = <T extends z.ZodType>(schema: T) =>
  z.preprocess(
    (value) => (value && typeof value === "object" && !Array.isArray(value) ? value : {}),
    schema
  )

export const brandingSchema = objectOrEmpty(
  z
    .object({
    logo_url: z.string().nullable().optional(),
    favicon_url: z.string().nullable().optional(),
    banner_url: z.string().nullable().optional(),
    primary_color: z.string().nullable().optional(),
    secondary_color: z.string().nullable().optional(),
    accent_color: z.string().nullable().optional(),
    font_family: z.string().nullable().optional(),
    tagline: z.string().nullable().optional(),
    theme_mode: z.enum(["light", "dark", "system"]).optional(),
    })
    .passthrough()
)

export const instituteSettingsSchema = objectOrEmpty(
  z
    .object({
    academic: z
      .object({
        academic_year_start_month: z.number().int().optional(),
        working_days: z.array(z.enum(["mon", "tue", "wed", "thu", "fri", "sat", "sun"])).optional(),
        default_class_duration_minutes: z.number().int().optional(),
      })
      .passthrough()
      .optional(),
    communication: z
      .object({
        email_enabled: z.boolean().optional(),
        sms_enabled: z.boolean().optional(),
        whatsapp_enabled: z.boolean().optional(),
        sender_name: z.string().nullable().optional(),
        reply_to_email: z.string().nullable().optional(),
      })
      .passthrough()
      .optional(),
    reminders: z
      .object({
        fee_due_reminder_days_before: z.array(z.number().int()).optional(),
        attendance_absence_alert: z.boolean().optional(),
        exam_schedule_reminder_hours_before: z.number().int().optional(),
      })
      .passthrough()
      .optional(),
    operations: z
      .object({
        date_format: z.enum(["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"]).optional(),
        time_format: z.enum(["12h", "24h"]).optional(),
        student_code_prefix: z.string().optional(),
        receipt_prefix: z.string().optional(),
      })
      .passthrough()
      .optional(),
    })
    .passthrough()
)

export const instituteSettingsResponseSchema = z.object({
  data: z.object({
    institute: instituteWithMembershipSchema.extend({
      branding: brandingSchema,
      settings: instituteSettingsSchema,
    }),
  }),
})

const httpUrl = z.string().trim().regex(/^https?:\/\//i, "Use an HTTP or HTTPS URL").url().max(500).nullable().optional()
const nullableText = (max: number) => z.string().trim().min(1).max(max).nullable().optional()

export const brandingInputSchema = z.object({
  logo_url: httpUrl,
  favicon_url: httpUrl,
  banner_url: httpUrl,
  primary_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).nullable().optional(),
  secondary_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).nullable().optional(),
  accent_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).nullable().optional(),
  font_family: nullableText(80),
  tagline: nullableText(200),
  theme_mode: z.enum(["light", "dark", "system"]).optional(),
}).strict()

export const settingsInputSchema = z.object({
  academic: z.object({
    academic_year_start_month: z.number().int().min(1).max(12).optional(),
    working_days: z.array(z.enum(["mon", "tue", "wed", "thu", "fri", "sat", "sun"])).min(1).max(7).refine((days) => new Set(days).size === days.length, "Working days must be unique").optional(),
    default_class_duration_minutes: z.number().int().min(15).max(480).optional(),
  }).strict().optional(),
  communication: z.object({
    email_enabled: z.boolean().optional(),
    sms_enabled: z.boolean().optional(),
    whatsapp_enabled: z.boolean().optional(),
    sender_name: nullableText(100),
    reply_to_email: z.string().trim().email().max(320).nullable().optional(),
  }).strict().optional(),
  reminders: z.object({
    fee_due_reminder_days_before: z.array(z.number().int().min(0).max(90)).max(10).refine((days) => new Set(days).size === days.length, "Reminder days must be unique").optional(),
    attendance_absence_alert: z.boolean().optional(),
    exam_schedule_reminder_hours_before: z.number().int().min(1).max(168).optional(),
  }).strict().optional(),
  operations: z.object({
    date_format: z.enum(["DD/MM/YYYY", "MM/DD/YYYY", "YYYY-MM-DD"]).optional(),
    time_format: z.enum(["12h", "24h"]).optional(),
    student_code_prefix: z.string().trim().regex(/^[A-Za-z0-9_-]{1,12}$/).optional(),
    receipt_prefix: z.string().trim().regex(/^[A-Za-z0-9_-]{1,12}$/).optional(),
  }).strict().optional(),
}).strict()

export const instituteUpdateInputSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  legal_name: nullableText(200),
  description: nullableText(1000),
  email: z.string().trim().email().max(320).nullable().optional(),
  phone: z.string().trim().regex(/^\+[1-9]\d{6,14}$/).nullable().optional(),
  gstin: z.string().trim().regex(/^[A-Za-z0-9]{1,20}$/).nullable().optional(),
  address: nullableText(500),
  city: nullableText(120),
  state: nullableText(120),
  postal_code: nullableText(20),
  country_code: z.string().trim().regex(/^[A-Za-z]{2}$/).optional(),
  timezone: z.string().trim().min(1).max(80).optional(),
  currency: z.string().trim().regex(/^[A-Za-z]{3}$/).optional(),
  branding: brandingInputSchema.optional(),
  settings: settingsInputSchema.optional(),
}).strict().refine((value) => Object.keys(value).length > 0, "Save at least one changed field")

export type InstituteSettingsRecord = z.infer<typeof instituteSettingsSchema>
export type BrandingRecord = z.infer<typeof brandingSchema>
export type InstituteUpdateInput = z.infer<typeof instituteUpdateInputSchema>
