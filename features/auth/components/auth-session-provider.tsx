"use client"

import { useEffect, type ReactNode } from "react"
import { usePathname, useRouter } from "next/navigation"
import { toast } from "sonner"

import { ensureInstituteLifecycleWired } from "@/features/institutes/service"

import { AUTH_ROUTES } from "../constants"
import { getSessionExpiredMessage } from "../errors"
import {
  bootstrapSession,
  checkAndRefreshNearExpiry,
  ensureAuthChannel,
  subscribeSessionEvents,
} from "../session"

const PUBLIC_AUTH_PATHS = new Set<string>([
  AUTH_ROUTES.login,
  AUTH_ROUTES.registerInstitute,
  AUTH_ROUTES.activate,
  AUTH_ROUTES.activateAccount,
  AUTH_ROUTES.forgotPassword,
  AUTH_ROUTES.resetPassword,
  "/design-system",
])

export function AuthSessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    ensureInstituteLifecycleWired()
    ensureAuthChannel()
    void bootstrapSession()
  }, [])

  useEffect(() => {
    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        checkAndRefreshNearExpiry()
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange)
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange)
    }
  }, [])

  useEffect(() => {
    return subscribeSessionEvents((reason, code) => {
      if (reason === "expired") {
        toast.error(getSessionExpiredMessage(code))
      }
      if (!PUBLIC_AUTH_PATHS.has(pathname)) {
        router.replace(AUTH_ROUTES.login)
      }
    })
  }, [pathname, router])

  return children
}
