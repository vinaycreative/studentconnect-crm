export type LegacySearchParams = Record<string, string | string[] | undefined>

/**
 * Canonical one-way redirects for relocated communication routes.
 * Enforced in `proxy.ts` before client route guards run so bookmarks,
 * deep links, and query parameters resolve cleanly with zero flicker or loops.
 */
export const LEGACY_COMMUNICATION_REDIRECTS: Readonly<Record<string, string>> = {
  "/communication/deliveries": "/communication/history",
  "/communication/automations": "/communication/settings/automation",
  "/communication/templates": "/communication/settings/templates",
  "/settings/communication": "/communication/settings",
  "/settings/communication/channels": "/communication/settings/channels",
  "/settings/communication/policies": "/communication/settings/channels/policies",
  "/settings/communication/providers": "/communication/settings/channels/providers",
  "/settings/communication/senders": "/communication/settings/channels/senders",
  "/settings/communication/preferences": "/communication/settings/notifications",
  "/settings/communication/usage": "/communication/settings/usage",
  "/settings/communication/pricing": "/communication/settings/usage/pricing",
  "/settings/communication/credits": "/communication/settings/usage/credits",
  "/settings/communication/transactions": "/communication/settings/usage/transactions",
}

export function resolveLegacyCommunicationRedirect(
  pathname: string,
  search = ""
): string | null {
  const target = LEGACY_COMMUNICATION_REDIRECTS[pathname]
  if (!target) {
    return null
  }
  return search ? `${target}${search}` : target
}

/**
 * Builds a relative redirect destination preserving all incoming query
 * parameters (including multi-value keys) without altering resource identifiers.
 */
export function buildLegacyRedirectUrl(
  targetPath: string,
  searchParams?: LegacySearchParams
): string {
  if (!searchParams) {
    return targetPath
  }

  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(searchParams)) {
    if (Array.isArray(value)) {
      for (const entry of value) {
        if (typeof entry === "string") {
          params.append(key, entry)
        }
      }
    } else if (typeof value === "string") {
      params.set(key, value)
    }
  }

  const query = params.toString()
  return query ? `${targetPath}?${query}` : targetPath
}
