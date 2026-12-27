import type { z } from "zod"

import type {
  createProviderConfigPayloadSchema,
  listProvidersParamsSchema,
  listProvidersResponseSchema,
  providerIdSchema,
  providerStatusSchema,
  replaceProviderCredentialsPayloadSchema,
  safeProviderConfigSchema,
  selectChannelProviderPayloadSchema,
  selectChannelProviderResponseSchema,
  updateProviderConfigPayloadSchema,
  validateProviderActionPayloadSchema,
  validateProviderResponseSchema,
} from "./providers.schema"

export type CommunicationProviderId = z.output<typeof providerIdSchema>
export type CommunicationProviderStatus = z.output<typeof providerStatusSchema>
export type SafeProviderConfig = z.output<typeof safeProviderConfigSchema>
export type ListProvidersParams = {
  channel?: z.output<typeof listProvidersParamsSchema>["channel"]
  provider?: z.output<typeof listProvidersParamsSchema>["provider"]
  status?: z.output<typeof listProvidersParamsSchema>["status"]
  limit?: number
  offset?: number
}
export type ListProvidersResult = z.output<typeof listProvidersResponseSchema>
export type CreateProviderConfigPayload = z.input<
  typeof createProviderConfigPayloadSchema
>
export type UpdateProviderConfigPayload = z.input<
  typeof updateProviderConfigPayloadSchema
>
export type ReplaceProviderCredentialsPayload = z.input<
  typeof replaceProviderCredentialsPayloadSchema
>
export type ValidateProviderActionPayload = z.input<
  typeof validateProviderActionPayloadSchema
>
export type ValidateProviderResult = z.output<
  typeof validateProviderResponseSchema
>
export type SelectChannelProviderPayload = z.input<
  typeof selectChannelProviderPayloadSchema
>
export type SelectChannelProviderResult = z.output<
  typeof selectChannelProviderResponseSchema
>
