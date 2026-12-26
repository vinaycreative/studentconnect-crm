import type { z } from "zod"

import type {
  memberNotificationCategoriesSchema,
  memberNotificationChannelsSchema,
  memberNotificationPreferencesSchema,
  updateMemberNotificationPreferencesPayloadSchema,
} from "./preferences.schema"

export type MemberNotificationChannels = z.output<
  typeof memberNotificationChannelsSchema
>

export type MemberNotificationCategories = z.output<
  typeof memberNotificationCategoriesSchema
>

export type MemberNotificationPreferences = z.output<
  typeof memberNotificationPreferencesSchema
>

export type UpdateMemberNotificationPreferencesPayload = z.input<
  typeof updateMemberNotificationPreferencesPayloadSchema
>
