import type { z } from "zod"

import type {
  communicationChannelEntitlementSchema,
  communicationChannelFlagsSchema,
  communicationEntitlementsSchema,
  communicationSettingsSchema,
  externalCommunicationChannelSchema,
  providerOwnershipModelSchema,
  supportedCommunicationProviderSchema,
  updateCommunicationChannelsPayloadSchema,
} from "./channel-settings.schema"

export type ExternalCommunicationChannel = z.output<
  typeof externalCommunicationChannelSchema
>

export type ProviderOwnershipModel = z.output<
  typeof providerOwnershipModelSchema
>

export type CommunicationChannelFlags = z.output<
  typeof communicationChannelFlagsSchema
>

export type CommunicationSettings = z.output<
  typeof communicationSettingsSchema
>

export type UpdateCommunicationChannelsPayload = z.input<
  typeof updateCommunicationChannelsPayloadSchema
>

export type CommunicationChannelEntitlement = z.output<
  typeof communicationChannelEntitlementSchema
>

export type CommunicationEntitlements = z.output<
  typeof communicationEntitlementsSchema
>

export type SupportedCommunicationProvider = z.output<
  typeof supportedCommunicationProviderSchema
>
