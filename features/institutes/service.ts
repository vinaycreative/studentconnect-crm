import type { QueryClient, QueryKey } from "@tanstack/react-query"

import {
  applyInstituteSwitchSession,
  clearSelectedInstituteScope,
  refreshAccessToken,
  subscribeInstituteScopeDenied,
  subscribeSessionClear,
  waitForInFlightRefresh,
} from "@/features/auth/session"
import { useAuthStore } from "@/features/auth/store"
import { HttpError, configureHttpInstitute, isRequestCanceledError } from "@/lib/http"
import { getQueryClient } from "@/lib/query-client"

import {
  fetchAllAccessibleInstitutes,
  switchInstituteApi,
} from "./api"
import {
  getInstituteDiscoveryErrorMessage,
  getInstituteSwitchErrorMessage,
} from "./errors"
import {
  clearAllLastSelectedInstitutes,
  clearLastSelectedInstituteId,
  readLastSelectedInstituteId,
  saveLastSelectedInstituteId,
} from "./persistence"
import { instituteQueryKeys } from "./keys"
import { useInstituteStore, type InstituteStoreState } from "./store"
import type {
  InstituteWithMembership,
  MembershipSummary,
  SwitchInstituteOutcome,
  SwitchInstituteResult,
} from "./types"

export type InstituteStateResetter = () => void

export type InstituteCoordinatorDeps = {
  getStore: () => InstituteStoreState
  getAuthState: () => {
    status: "initializing" | "authenticated" | "unauthenticated"
    selectedInstituteId: string | null
  }
  getQueryClient: () => QueryClient
  fetchInstitutes: (options?: {
    signal?: AbortSignal
  }) => Promise<InstituteWithMembership[]>
  switchInstituteRequest: (
    instituteId: string,
    options?: { signal?: AbortSignal }
  ) => Promise<SwitchInstituteResult>
  applySwitchSession: typeof applyInstituteSwitchSession
  clearAuthInstituteScope: typeof clearSelectedInstituteScope
  refreshAuthToken: (options?: {
    suppressExpiredNotification?: boolean
  }) => Promise<string | null>
  waitForRefresh: typeof waitForInFlightRefresh
  readPersistedInstituteId: typeof readLastSelectedInstituteId
  savePersistedInstituteId: typeof saveLastSelectedInstituteId
  clearPersistedInstituteId: typeof clearLastSelectedInstituteId
  clearAllPersistedInstitutes: typeof clearAllLastSelectedInstitutes
}

export function isSelectableInstitute(
  institute: InstituteWithMembership
): boolean {
  return (
    institute.membership !== null &&
    institute.membership.status === "active" &&
    institute.status !== "deactivated"
  )
}

export function isInstituteOrSubscriptionQuery(queryKey: QueryKey): boolean {
  if (!Array.isArray(queryKey) || queryKey.length === 0) {
    return false
  }
  return queryKey[0] === "institute" || queryKey[0] === "subscriptions"
}

export function isQueryForOtherInstitute(
  queryKey: QueryKey,
  activeInstituteId: string | null
): boolean {
  if (!Array.isArray(queryKey) || queryKey.length === 0) {
    return false
  }
  if (queryKey[0] === "institute") {
    return activeInstituteId === null || queryKey[1] !== activeInstituteId
  }
  if (queryKey[0] === "subscriptions") {
    // Keys follow ["subscriptions", kind, ownerAuthId, instituteId, ...]
    const keyInstituteId = queryKey.length >= 4 ? queryKey[3] : null
    return activeInstituteId === null || keyInstituteId !== activeInstituteId
  }
  return false
}

function mergeMembership(
  discovered: InstituteWithMembership | null,
  switched: SwitchInstituteResult["membership"]
): MembershipSummary {
  return {
    id: switched.id,
    branch_access_type: switched.branch_access_type,
    is_owner: switched.is_owner,
    first_name: discovered?.membership?.first_name ?? "",
    last_name: discovered?.membership?.last_name ?? null,
    status: discovered?.membership?.status ?? "active",
  }
}

export function createInstituteCoordinator(deps: InstituteCoordinatorDeps) {
  let currentInstituteAbortController: AbortController | null = null
  let switchAbortController: AbortController | null = null
  let discoveryAbortController: AbortController | null = null
  let switchGeneration = 0
  let initGeneration = 0
  let inFlightInitAccountId: string | null = null
  let inFlightInitPromise: Promise<void> | null = null
  const stateResetters = new Set<InstituteStateResetter>()

  function runStateResetters(): void {
    deps.getStore().resetInstituteScopedClientState()
    for (const resetter of stateResetters) {
      resetter()
    }
  }

  function abortCurrentInstituteRequests(): void {
    if (currentInstituteAbortController) {
      currentInstituteAbortController.abort(
        new DOMException("Institute context changed", "AbortError")
      )
      currentInstituteAbortController = null
    }

    const queryClient = deps.getQueryClient()
    void queryClient.cancelQueries({
      predicate: (query) => isInstituteOrSubscriptionQuery(query.queryKey),
    })
  }

  function purgeOtherInstituteCaches(activeInstituteId: string | null): void {
    const queryClient = deps.getQueryClient()
    queryClient.removeQueries({
      predicate: (query) =>
        isQueryForOtherInstitute(query.queryKey, activeInstituteId),
    })
  }

  function ensureActiveAbortController(): AbortController {
    if (
      !currentInstituteAbortController ||
      currentInstituteAbortController.signal.aborted
    ) {
      currentInstituteAbortController = new AbortController()
    }
    return currentInstituteAbortController
  }

  function getActiveRequestSignal(): AbortSignal | undefined {
    return currentInstituteAbortController?.signal
  }

  async function switchToInstitute(
    targetInstituteId: string,
    options?: {
      accountId?: string
      institutes?: InstituteWithMembership[]
      persist?: boolean
    }
  ): Promise<SwitchInstituteOutcome> {
    const authState = deps.getAuthState()
    const store = deps.getStore()
    const accountId = options?.accountId ?? store.initializedForAccountId

    if (authState.status !== "authenticated" || !accountId) {
      return { switched: false, reason: "unauthenticated" }
    }

    if (
      targetInstituteId === store.activeInstituteId &&
      store.initStatus === "ready" &&
      !store.isSwitching
    ) {
      return { switched: false, reason: "already_active" }
    }

    const myGeneration = ++switchGeneration

    if (switchAbortController) {
      switchAbortController.abort(
        new DOMException("Superseded by newer institute switch", "AbortError")
      )
    }
    const localSwitchController = new AbortController()
    switchAbortController = localSwitchController

    // Snapshot previous active context before transitioning in case switch fails.
    const prevInstituteId = store.activeInstituteId
    const prevInstitute = store.activeInstitute
    const prevMembership = store.membership
    const prevInitStatus = store.initStatus

    store.beginSwitch(targetInstituteId)
    abortCurrentInstituteRequests()

    await deps.waitForRefresh()

    if (
      myGeneration !== switchGeneration ||
      deps.getAuthState().status !== "authenticated"
    ) {
      return { switched: false, reason: "superseded" }
    }

    try {
      const result = await deps.switchInstituteRequest(targetInstituteId, {
        signal: localSwitchController.signal,
      })

      if (
        myGeneration !== switchGeneration ||
        deps.getAuthState().status !== "authenticated"
      ) {
        return { switched: false, reason: "superseded" }
      }

      const instituteList =
        options?.institutes ?? deps.getStore().accessibleInstitutes
      const matchedInstitute =
        instituteList.find((item) => item.id === result.institute_id) ?? null
      const mergedMembership = mergeMembership(
        matchedInstitute,
        result.membership
      )

      // Commit atomically: fresh AbortController, scoped access token,
      // reset previous tenant state, purge previous caches, persist ID only.
      currentInstituteAbortController = new AbortController()
      deps.applySwitchSession({
        accessToken: result.access_token,
        expiresIn: result.expires_in,
        instituteId: result.institute_id,
      })

      if (options?.persist !== false) {
        deps.savePersistedInstituteId(accountId, result.institute_id)
      }

      runStateResetters()
      purgeOtherInstituteCaches(result.institute_id)
      // Revalidate authorization and subscription/entitlement state for the newly active institute context.
      deps.getQueryClient().removeQueries({
        queryKey: instituteQueryKeys.scoped(
          result.institute_id,
          "me",
          "authorization"
        ),
      })
      deps.getQueryClient().removeQueries({
        predicate: (query) =>
          Array.isArray(query.queryKey) && query.queryKey[0] === "subscriptions",
      })

      deps.getStore().commitSwitch({
        accountId,
        instituteId: result.institute_id,
        institute: matchedInstitute,
        membership: mergedMembership,
        institutes: options?.institutes,
      })

      return {
        switched: true,
        instituteId: result.institute_id,
        institute: matchedInstitute,
      }
    } catch (error) {
      if (myGeneration !== switchGeneration) {
        return { switched: false, reason: "superseded" }
      }

      if (isRequestCanceledError(error) && localSwitchController.signal.aborted) {
        return { switched: false, reason: "superseded" }
      }

      if (
        error instanceof HttpError &&
        error.code === "INSTITUTE_ACCESS_DENIED"
      ) {
        const persisted = deps.readPersistedInstituteId(accountId)
        if (persisted === targetInstituteId) {
          deps.clearPersistedInstituteId(accountId)
        }
      }

      if (prevInstituteId) {
        ensureActiveAbortController()
      }

      deps.getStore().rollbackSwitch({
        prevInstituteId,
        prevInstitute,
        prevMembership,
        prevInitStatus,
        error: prevInstituteId ? null : getInstituteSwitchErrorMessage(error),
      })

      throw error
    } finally {
      if (switchAbortController === localSwitchController) {
        switchAbortController = null
      }
    }
  }

  async function initializeInstituteContext(
    accountId: string,
    options?: { force?: boolean }
  ): Promise<void> {
    if (!accountId || deps.getAuthState().status !== "authenticated") {
      return
    }

    const store = deps.getStore()
    if (
      !options?.force &&
      store.initializedForAccountId === accountId &&
      (store.initStatus === "ready" ||
        store.initStatus === "selecting_required" ||
        store.initStatus === "empty")
    ) {
      return
    }

    if (
      !options?.force &&
      inFlightInitPromise &&
      inFlightInitAccountId === accountId
    ) {
      return inFlightInitPromise
    }

    const myInitGen = ++initGeneration
    if (discoveryAbortController) {
      discoveryAbortController.abort(
        new DOMException("Superseded by newer institute discovery", "AbortError")
      )
    }
    const localDiscoveryController = new AbortController()
    discoveryAbortController = localDiscoveryController

    inFlightInitAccountId = accountId

    const promise = (async () => {
      abortCurrentInstituteRequests()
      runStateResetters()
      purgeOtherInstituteCaches(null)
      deps.getStore().beginDiscovery(accountId)

      await deps.waitForRefresh()

      if (
        myInitGen !== initGeneration ||
        deps.getAuthState().status !== "authenticated"
      ) {
        return
      }

      // Per docs/api/institutes.md §6: ensure an unscoped token before full discovery.
      if (deps.getAuthState().selectedInstituteId !== null) {
        deps.clearAuthInstituteScope()
        const unscopedToken = await deps.refreshAuthToken({
          suppressExpiredNotification: true,
        })
        if (
          !unscopedToken ||
          myInitGen !== initGeneration ||
          deps.getAuthState().status !== "authenticated"
        ) {
          return
        }
      }

      let institutes: InstituteWithMembership[]
      try {
        institutes = await deps.fetchInstitutes({
          signal: localDiscoveryController.signal,
        })
      } catch (error) {
        if (myInitGen !== initGeneration || isRequestCanceledError(error)) {
          return
        }
        deps
          .getStore()
          .setInitError(accountId, getInstituteDiscoveryErrorMessage(error))
        return
      }

      if (
        myInitGen !== initGeneration ||
        deps.getAuthState().status !== "authenticated"
      ) {
        return
      }

      const selectable = institutes.filter(isSelectableInstitute)

      if (selectable.length === 0) {
        deps.clearPersistedInstituteId(accountId)
        deps.getStore().setDiscoveryEmpty(accountId, institutes)
        return
      }

      if (selectable.length === 1) {
        const onlyInstitute = selectable[0]
        try {
          await switchToInstitute(onlyInstitute.id, {
            accountId,
            institutes,
          })
        } catch (error) {
          if (myInitGen !== initGeneration) {
            return
          }
          deps
            .getStore()
            .setInitError(
              accountId,
              getInstituteSwitchErrorMessage(error),
              institutes
            )
        }
        return
      }

      const persistedId = deps.readPersistedInstituteId(accountId)
      const persistedMatch = persistedId
        ? selectable.find((item) => item.id === persistedId)
        : undefined

      if (persistedMatch) {
        try {
          await switchToInstitute(persistedMatch.id, {
            accountId,
            institutes,
          })
        } catch (error) {
          if (myInitGen !== initGeneration) {
            return
          }
          if (
            error instanceof HttpError &&
            error.code === "INSTITUTE_ACCESS_DENIED"
          ) {
            deps.clearPersistedInstituteId(accountId)
            deps
              .getStore()
              .setSelectionRequired(
                accountId,
                institutes,
                getInstituteSwitchErrorMessage(error)
              )
            return
          }
          deps
            .getStore()
            .setInitError(
              accountId,
              getInstituteSwitchErrorMessage(error),
              institutes
            )
        }
        return
      }

      if (persistedId) {
        deps.clearPersistedInstituteId(accountId)
      }

      deps.getStore().setSelectionRequired(accountId, institutes)
    })().finally(() => {
      if (inFlightInitPromise === promise) {
        inFlightInitPromise = null
        inFlightInitAccountId = null
      }
      if (discoveryAbortController === localDiscoveryController) {
        discoveryAbortController = null
      }
    })

    inFlightInitPromise = promise
    return promise
  }

  function clearInstituteContext(options?: {
    clearPersistence?: boolean
  }): void {
    initGeneration += 1
    switchGeneration += 1

    if (discoveryAbortController) {
      discoveryAbortController.abort(
        new DOMException("Session cleared", "AbortError")
      )
      discoveryAbortController = null
    }
    if (switchAbortController) {
      switchAbortController.abort(
        new DOMException("Session cleared", "AbortError")
      )
      switchAbortController = null
    }

    abortCurrentInstituteRequests()
    runStateResetters()
    purgeOtherInstituteCaches(null)

    if (options?.clearPersistence) {
      deps.clearAllPersistedInstitutes()
    }

    deps.getStore().resetAll()
  }

  async function handleDeniedInstituteScope(
    deniedInstituteId: string
  ): Promise<void> {
    const accountId = deps.getStore().initializedForAccountId
    if (accountId) {
      const persisted = deps.readPersistedInstituteId(accountId)
      if (persisted === deniedInstituteId) {
        deps.clearPersistedInstituteId(accountId)
      }
    }

    abortCurrentInstituteRequests()
    runStateResetters()
    purgeOtherInstituteCaches(null)

    await deps.waitForRefresh()

    if (accountId && deps.getAuthState().status === "authenticated") {
      try {
        await deps.refreshAuthToken({ suppressExpiredNotification: true })
      } catch {
        // If refresh fails terminally, session clear listener handles reset.
        return
      }
      await initializeInstituteContext(accountId, { force: true })
    } else {
      deps.getStore().resetAll()
    }
  }

  function registerStateResetter(resetter: InstituteStateResetter): () => void {
    stateResetters.add(resetter)
    return () => {
      stateResetters.delete(resetter)
    }
  }

  async function refreshAccessibleInstitutes(options?: {
    expectedInstituteId?: string
    signal?: AbortSignal
  }): Promise<InstituteWithMembership[]> {
    const authState = deps.getAuthState()
    const store = deps.getStore()
    if (authState.status !== "authenticated") {
      return []
    }

    await deps.waitForRefresh()

    let institutes = await deps.fetchInstitutes({ signal: options?.signal })

    if (
      options?.expectedInstituteId &&
      !institutes.some((item) => item.id === options.expectedInstituteId) &&
      deps.getAuthState().selectedInstituteId !== null
    ) {
      const prevInstituteId =
        deps.getStore().activeInstituteId ??
        deps.getAuthState().selectedInstituteId

      deps.clearAuthInstituteScope()
      const unscopedToken = await deps.refreshAuthToken({
        suppressExpiredNotification: true,
      })

      if (unscopedToken && deps.getAuthState().status === "authenticated") {
        institutes = await deps.fetchInstitutes({ signal: options?.signal })

        if (prevInstituteId && !deps.getStore().isSwitching) {
          const rescope = await deps.switchInstituteRequest(prevInstituteId, {
            signal: options?.signal,
          })
          deps.applySwitchSession({
            accessToken: rescope.access_token,
            expiresIn: rescope.expires_in,
            instituteId: rescope.institute_id,
          })
        }
      }
    }

    if (deps.getAuthState().status === "authenticated") {
      store.setAccessibleInstitutes(institutes)
    }

    return institutes
  }

  return {
    initializeInstituteContext,
    switchToInstitute,
    refreshAccessibleInstitutes,
    clearInstituteContext,
    handleDeniedInstituteScope,
    registerStateResetter,
    getActiveRequestSignal,
  }
}

export const instituteCoordinator = createInstituteCoordinator({
  getStore: () => useInstituteStore.getState(),
  getAuthState: () => {
    const state = useAuthStore.getState()
    return {
      status: state.status,
      selectedInstituteId: state.selectedInstituteId,
    }
  },
  getQueryClient,
  fetchInstitutes: fetchAllAccessibleInstitutes,
  switchInstituteRequest: switchInstituteApi,
  applySwitchSession: applyInstituteSwitchSession,
  clearAuthInstituteScope: clearSelectedInstituteScope,
  refreshAuthToken: refreshAccessToken,
  waitForRefresh: waitForInFlightRefresh,
  readPersistedInstituteId: readLastSelectedInstituteId,
  savePersistedInstituteId: saveLastSelectedInstituteId,
  clearPersistedInstituteId: clearLastSelectedInstituteId,
  clearAllPersistedInstitutes: clearAllLastSelectedInstitutes,
})

let isLifecycleWired = false

export function ensureInstituteLifecycleWired(): void {
  if (isLifecycleWired) {
    return
  }
  isLifecycleWired = true

  configureHttpInstitute({
    getActiveInstituteId: () => useInstituteStore.getState().activeInstituteId,
    isTransitioning: () => useInstituteStore.getState().isSwitching,
    getInstituteEpoch: () => useInstituteStore.getState().instituteEpoch,
    getRequestSignal: () => instituteCoordinator.getActiveRequestSignal(),
  })

  subscribeSessionClear((reason) => {
    instituteCoordinator.clearInstituteContext({
      clearPersistence: reason === "logout",
    })
  })

  subscribeInstituteScopeDenied((deniedInstituteId) => {
    void instituteCoordinator.handleDeniedInstituteScope(deniedInstituteId)
  })
}

// Wire immediately when imported on client/server.
ensureInstituteLifecycleWired()

export const initializeInstituteContext =
  instituteCoordinator.initializeInstituteContext
export const switchToInstitute = instituteCoordinator.switchToInstitute
export const refreshAccessibleInstitutes =
  instituteCoordinator.refreshAccessibleInstitutes
export const clearInstituteContext = instituteCoordinator.clearInstituteContext
export const registerInstituteStateResetter =
  instituteCoordinator.registerStateResetter
