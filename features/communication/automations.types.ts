import type { z } from "zod"

import type {
  AUTOMATION_RECIPIENT_TYPES,
  CONFIGURABLE_EVENT_TYPES,
  REMINDER_POLICY_KEYS,
  eventsPolicyResponseSchema,
  patchEventsPolicyPayloadSchema,
  putRemindersPolicyPayloadSchema,
  remindersMapSchema,
  remindersPolicyResponseSchema,
  targetPolicySchema,
} from "./automations.schema"

export type AutomationRecipientType =
  (typeof AUTOMATION_RECIPIENT_TYPES)[number]

export type ConfigurableEventType = (typeof CONFIGURABLE_EVENT_TYPES)[number]

export type ReminderPolicyKey = (typeof REMINDER_POLICY_KEYS)[number]

export type AutomationTargetPolicy = z.output<typeof targetPolicySchema>

export type RemindersPolicyMap = z.output<typeof remindersMapSchema>

export type EventsPolicyResponse = z.output<typeof eventsPolicyResponseSchema>

export type PatchEventsPolicyPayload = z.input<
  typeof patchEventsPolicyPayloadSchema
>

export type RemindersPolicyResponse = z.output<
  typeof remindersPolicyResponseSchema
>

export type PutRemindersPolicyPayload = z.input<
  typeof putRemindersPolicyPayloadSchema
>
