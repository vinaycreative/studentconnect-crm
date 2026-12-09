"use client"

import { useCallback } from "react"
import { useRouter } from "next/navigation"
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
  const pendingInstituteId = useInstituteStore(
    (state) => state.pendingInstituteId
  )
  const error = useInstituteStore((state) => state.error)
  const selectedBranchId = useInstituteStore((state) => state.selectedBranchId)
  const permissions = useInstituteStore((state) => state.permissions)

  const switchInstitute = useCallback(
    async (
      targetInstituteId: string,
      options?: { returnToDashboard?: boolean; showToast?: boolean }
    ) => {
      const returnToDashboard = options?.returnToDashboard ?? true
      const showToast = options?.showToast ?? true

      try {
        const outcome = await switchToInstitute(targetInstituteId)
        if (!outcome.switched) {
          return outcome
        }

        if (showToast && outcome.institute) {
          toast.success(`Switched to ${outcome.institute.name}`)
        }
        if (returnToDashboard) {
          router.replace(AUTH_ROUTES.home)
        }
        return outcome
      } catch (err) {
        if (showToast) {
          toast.error(getInstituteSwitchErrorMessage(err))
        }
        throw err
      }
    },
    [router]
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
    pendingInstituteId,
    error,
    selectedBranchId,
    permissions,
    switchInstitute,
    retryInitialization,
  }
}
