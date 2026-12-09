"use client"

import { startTransition, useCallback } from "react"
import { usePathname, useRouter } from "next/navigation"
import { toast } from "sonner"

import { AUTH_ROUTES } from "@/features/auth/constants"
import { useAuth } from "@/features/auth/hooks/use-auth"

import { getInstituteSwitchErrorMessage } from "../errors"
import {
  ensureInstituteLifecycleWired,
  initializeInstituteContext,
  switchToInstitute,
} from "../service"
import { useInstituteStore } from "../store"

ensureInstituteLifecycleWired()

export function useInstitute() {
  const router = useRouter()
  const pathname = usePathname()
  const { account, isAuthenticated } = useAuth()

  const initializedForAccountId = useInstituteStore(
    (state) => state.initializedForAccountId
  )
  const initStatus = useInstituteStore((state) => state.initStatus)
  const accessibleInstitutes = useInstituteStore(
    (state) => state.accessibleInstitutes
  )
  const activeInstituteId = useInstituteStore(
    (state) => state.activeInstituteId
  )
  const activeInstitute = useInstituteStore((state) => state.activeInstitute)
  const membership = useInstituteStore((state) => state.membership)
  const isSwitching = useInstituteStore((state) => state.isSwitching)
  const isRedirectingToDashboard = useInstituteStore(
    (state) => state.isRedirectingToDashboard
  )
  const pendingInstituteId = useInstituteStore(
    (state) => state.pendingInstituteId
  )
  const error = useInstituteStore((state) => state.error)
  const selectedBranchId = useInstituteStore((state) => state.selectedBranchId)
  const permissions = useInstituteStore((state) => state.permissions)
  const setRedirectingToDashboard = useInstituteStore(
    (state) => state.setRedirectingToDashboard
  )

  const switchInstitute = useCallback(
    async (
      targetInstituteId: string,
      options?: { returnToDashboard?: boolean; showToast?: boolean }
    ) => {
      const returnToDashboard = options?.returnToDashboard ?? true
      const showToast = options?.showToast ?? true
      const needsRedirect =
        returnToDashboard && pathname !== AUTH_ROUTES.home

      if (needsRedirect) {
        router.prefetch(AUTH_ROUTES.home)
      }

      try {
        const outcome = await switchToInstitute(targetInstituteId)
        if (!outcome.switched) {
          setRedirectingToDashboard(false)
          return outcome
        }

        if (needsRedirect) {
          setRedirectingToDashboard(true)
          startTransition(() => {
            router.replace(AUTH_ROUTES.home)
          })
        } else {
          setRedirectingToDashboard(false)
        }

        if (showToast && outcome.institute) {
          toast.success(`Switched to ${outcome.institute.name}`)
        }
        return outcome
      } catch (err) {
        setRedirectingToDashboard(false)
        if (showToast) {
          toast.error(getInstituteSwitchErrorMessage(err))
        }
        throw err
      }
    },
    [pathname, router, setRedirectingToDashboard]
  )

  const accountId = account?.id ?? null

  const retryInitialization = useCallback(async () => {
    if (!isAuthenticated || !accountId) {
      return
    }
    await initializeInstituteContext(accountId, { force: true })
  }, [accountId, isAuthenticated])

  return {
    initializedForAccountId,
    initStatus,
    isInitializing:
      initStatus === "idle" ||
      initStatus === "discovering" ||
      (initStatus === "switching" && !activeInstituteId),
    isReady: initStatus === "ready" && activeInstituteId !== null,
    isEmpty: initStatus === "empty",
    isSelectionRequired: initStatus === "selecting_required",
    isError: initStatus === "error",
    accessibleInstitutes,
    activeInstitute,
    instituteId: activeInstituteId,
    membership,
    isSwitching,
    isRedirectingToDashboard,
    pendingInstituteId,
    error,
    selectedBranchId,
    permissions,
    switchInstitute,
    retryInitialization,
  }
}
