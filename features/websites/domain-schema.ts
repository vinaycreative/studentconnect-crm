import { z } from "zod"

export const websiteDomainStatusSchema = z.enum([
  "pending_verification",
  "pending_dns",
  "provisioning_ssl",
  "active",
  "error",
  "disconnected",
])
export type WebsiteDomainStatus = z.infer<typeof websiteDomainStatusSchema>

export const websiteDomainDnsInstructionSchema = z.object({
  type: z.string().min(1),
  name: z.string().min(1),
  value: z.string().min(1).nullable(),
  purpose: z.enum(["studentconnect_ownership", "vercel_verification", "vercel_routing"]),
  verified: z.boolean().optional(),
  name_format: z.enum(["absolute", "relative_to_dns_zone"]),
})

export const websiteDomainProviderSchema = z.object({
  status: websiteDomainStatusSchema,
  ownership_verified: z.boolean(),
  provider_verified: z.boolean(),
  dns_routing_verified: z.boolean(),
  https_ready: z.boolean(),
  dns_instructions: z.array(websiteDomainDnsInstructionSchema),
  provider_verification: z.array(z.object({
    type: z.string().min(1),
    domain: z.string().min(1),
    value: z.string().min(1),
    reason: z.string().optional(),
  })),
  last_checked_at: z.string().datetime().nullable(),
  status_is_last_known: z.boolean(),
  error_code: z.string().nullable(),
  cleanup_pending: z.boolean(),
})

export const websiteDomainRecordSchema = z.object({
  id: z.string().uuid(),
  hostname: z.string().min(1),
  registrable_domain: z.string().min(1).optional(),
  status: websiteDomainStatusSchema,
  is_primary: z.boolean(),
  verification_token: z.string().nullable().optional(),
  verified: z.boolean().optional(),
  active: z.boolean().optional(),
  provider: websiteDomainProviderSchema,
  created_at: z.string().datetime().optional(),
  updated_at: z.string().datetime().optional(),
  permitted_actions: z.object({ disconnect: z.boolean(), verify: z.boolean() }).optional(),
})

export const websiteDomainDetailResponseSchema = z.object({
  data: z.object({ domain: websiteDomainRecordSchema }),
})

export const websiteDomainCreatePayloadSchema = z.object({ hostname: z.string().min(1).max(300) }).strict()
export const websiteDomainCreateResponseSchema = z.object({
  data: z.object({ domain: websiteDomainRecordSchema }),
})
export const websiteDomainVerifyResponseSchema = websiteDomainCreateResponseSchema
export const websitePrimaryDomainPayloadSchema = z.object({ domain_id: z.string().uuid().nullable() }).strict()
export const websitePrimaryDomainResponseSchema = z.object({
  data: z.object({ configured_primary_hostname: z.string().nullable(), effective_primary_hostname: z.string().min(1), effective_primary_url: z.string().url() }),
})
export const websiteDomainDisconnectResponseSchema = z.object({
  data: z.object({ domain: z.object({ id: z.string().uuid(), hostname: z.string().min(1), status: z.literal("disconnected"), cleanup_pending: z.boolean(), error_code: z.string().nullable().optional() }) }),
})

const invalidHostnameCharacters = /[\s/@?#:*\\\u0000-\u001f\u007f]/
const hostnameLabel = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/

/** Basic shape validation for immediate feedback; the backend owns PSL and reserved-domain validation. */
export function validateWebsiteCustomHostname(input: string): string | null {
  if (!input || input.length > 300 || input.trim() !== input || invalidHostnameCharacters.test(input) || input.includes("://")) {
    return "Enter a hostname only, without a protocol, path, query, wildcard or port."
  }
  const normalized = input.endsWith(".") ? input.slice(0, -1) : input
  let asciiHostname: string
  try { asciiHostname = new URL(`https://${normalized}`).hostname } catch { return "Enter a valid root domain or subdomain, such as example.org or www.example.org." }
  const labels = asciiHostname.toLowerCase().split(".")
  if (asciiHostname.length > 253 || labels.length < 2 || labels.some((label) => label.length > 63 || !hostnameLabel.test(label))) {
    return "Enter a valid root domain or subdomain, such as example.org or www.example.org."
  }
  return null
}
