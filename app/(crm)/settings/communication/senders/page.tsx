import { redirect } from "next/navigation"

import {
  buildLegacyRedirectUrl,
  type LegacySearchParams,
} from "@/features/communication/redirect"

export const instant = false

export default async function LegacySettingsCommunicationSendersPage({
  searchParams,
}: {
  searchParams: Promise<LegacySearchParams>
}) {
  redirect(
    buildLegacyRedirectUrl(
      "/communication/settings/channels/senders",
      await searchParams
    )
  )
}
