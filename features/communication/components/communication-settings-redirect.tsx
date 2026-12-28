"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"

import { Skeleton } from "@/components/ui/skeleton"

import {
  resolveDefaultCommunicationSettingsHref,
  useCommunicationSettingsFlags,
} from "./communication-settings-layout"

/**
 * Resolves `/communication/settings` to the first section accessible to the
 * current user (never falling back to an unauthorized institute-wide screen).
 */
export function CommunicationSettingsRedirect() {
  const router = useRouter()
  const { isLoading, isReady, flags } = useCommunicationSettingsFlags()

  useEffect(() => {
    if (isLoading || !isReady) {
      return
    }
    const destination = resolveDefaultCommunicationSettingsHref(flags)
    router.replace(destination)
  }, [flags, isLoading, isReady, router])

  return (
    <div
      className="space-y-4"
      aria-busy="true"
      aria-label="Opening communication settings"
    >
      <Skeleton className="h-7 w-48" />
      <Skeleton className="h-44 w-full rounded-xl" />
    </div>
  )
}
