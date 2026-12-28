import { redirect } from "next/navigation"

import {
  buildLegacyRedirectUrl,
  type LegacySearchParams,
} from "@/features/communication/redirect"

export const instant = false

export default async function LegacySettingsCommunicationCreditsPage({
  searchParams,
}: {
  searchParams: Promise<LegacySearchParams>
}) {
  redirect(
    buildLegacyRedirectUrl(
      "/communication/settings/usage/credits",
      await searchParams
    )
  )
}
