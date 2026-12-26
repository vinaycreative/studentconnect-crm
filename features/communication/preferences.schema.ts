import { z } from "zod"

import {
  COMMUNICATION_CATEGORIES,
  COMMUNICATION_CHANNELS,
} from "./constants"

const channelShape = Object.fromEntries(
  COMMUNICATION_CHANNELS.map((key) => [key, z.boolean()])
) as Record<(typeof COMMUNICATION_CHANNELS)[number], z.ZodBoolean>

const categoryShape = Object.fromEntries(
  COMMUNICATION_CATEGORIES.map((key) => [key, z.boolean()])
) as Record<(typeof COMMUNICATION_CATEGORIES)[number], z.ZodBoolean>

const partialChannelShape = Object.fromEntries(
  COMMUNICATION_CHANNELS.map((key) => [key, z.boolean().optional()])
) as Record<(typeof COMMUNICATION_CHANNELS)[number], z.ZodOptional<z.ZodBoolean>>

const partialCategoryShape = Object.fromEntries(
  COMMUNICATION_CATEGORIES.map((key) => [key, z.boolean().optional()])
) as Record<
  (typeof COMMUNICATION_CATEGORIES)[number],
  z.ZodOptional<z.ZodBoolean>
>

export const memberNotificationChannelsSchema = z.object(channelShape).strict()

export const memberNotificationCategoriesSchema = z
  .object(categoryShape)
  .strict()

export const memberNotificationPreferencesSchema = z
  .object({
    version: z.literal(1),
    updated_at: z.string().nullable(),
    channels: memberNotificationChannelsSchema,
    categories: memberNotificationCategoriesSchema,
  })
  .strict()

export const updateMemberNotificationPreferencesPayloadSchema = z
  .object({
    channels: z.object(partialChannelShape).strict().optional(),
    categories: z.object(partialCategoryShape).strict().optional(),
  })
  .strict()
  .refine(
    (payload) =>
      Object.keys(payload.channels ?? {}).length > 0 ||
      Object.keys(payload.categories ?? {}).length > 0,
    { message: "Select at least one preference change before saving." }
  )
