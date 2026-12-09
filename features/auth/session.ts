import { HttpError, configureHttpAuth } from "@/lib/http"
import { getQueryClient } from "@/lib/query-client"

import {
  acceptInvitation as apiAcceptInvitation,
  activateAccount as apiActivateAccount,
  getCurrentAccount,
  login as apiLogin,
  logout as apiLogout,
  refreshToken as apiRefreshToken,
  resetPassword as apiResetPassword,
} from "./api"
import { AUTH_HINT_COOKIE_NAME } from "./constants"
import { isTerminalSessionError } from "./errors"
import { authQueryKeys } from "./query-keys"
import { useAuthStore } from "./store"
import type {
  AcceptInvitationRequest,
  AcceptInvitationResult,
  ActivateInstituteRequest,
  ActivateInstituteResult,
  AuthSession,
  LoginRequest,
  LoginResult,
  ResetPasswordRequest,
  ResetPasswordResult,
} from "./types"

const AUTH_CHANNEL_NAME = "sc_institute_auth"
const REFRESH_LOCK_NAME = "sc_institute_auth_refresh"
const BROADCAST_REUSE_WINDOW_MS = 4_000

type AuthBroadcastMessage =
  | {
      type: "TOKEN_REFRESHED"
      tabId: string
      accessToken: string
      expiresIn: number
      session: AuthSession
      instituteId: string | null
      issuedAt: number
    }
  | {
      type: "LOGIN"
      tabId: string
      issuedAt: number
    }
  | {
      type: "LOGOUT"
      tabId: string
      reason: "logout" | "expired"
      code?: string
      issuedAt: number
    }

type BroadcastTokenSnapshot = {
  accessToken: string
  expiresIn: number
  session: AuthSession
  instituteId: string | null
  issuedAt: number
}

export type SessionExpiredListener = (reason: "logout" | "expired", code?: string) => void
export type SessionClearListener = (reason: "logout" | "expired") => void
export type InstituteScopeDeniedListener = (deniedInstituteId: string) => void

const tabId =
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `tab_${Math.random().toString(36).slice(2)}`

let authChannel: BroadcastChannel | null = null
let proactiveRefreshTimer: ReturnType<typeof setTimeout> | null = null
let inFlightRefreshPromise: Promise<string | null> | null = null
let inFlightBootstrapPromise: Promise<boolean> | null = null
let recentBroadcastToken: BroadcastTokenSnapshot | null = null
let isLoggingOut = false
const sessionListeners = new Set<SessionExpiredListener>()
const sessionClearListeners = new Set<SessionClearListener>()
const instituteScopeDeniedListeners = new Set<InstituteScopeDeniedListener>()

function setAuthHintCookie(): void {
  if (typeof document === "undefined") {
    return
  }
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; Secure"
      : ""
  document.cookie = `${AUTH_HINT_COOKIE_NAME}=1; Path=/; SameSite=Lax${secure}`
}

function clearAuthHintCookie(): void {
  if (typeof document === "undefined") {
    return
  }
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; Secure"
      : ""
  document.cookie = `${AUTH_HINT_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax${secure}`
}

function clearProactiveRefreshTimer(): void {
  if (proactiveRefreshTimer !== null) {
    clearTimeout(proactiveRefreshTimer)
    proactiveRefreshTimer = null
  }
}

function scheduleProactiveRefresh(expiresInSeconds: number): void {
  clearProactiveRefreshTimer()

  if (typeof window === "undefined" || isLoggingOut) {
    return
  }

  const ttlMs = Math.max(0, expiresInSeconds * 1000)
  // Refresh ahead of expiry using the server-provided expires_in value.
  const leadMs = Math.min(60_000, Math.floor(ttlMs / 3))
  const delayMs = Math.max(1_000, ttlMs - leadMs)

  proactiveRefreshTimer = setTimeout(() => {
    proactiveRefreshTimer = null
    const state = useAuthStore.getState()
    if (state.status === "authenticated" && !isLoggingOut) {
      void refreshAccessToken().catch(() => {
        // Terminal failures are handled inside refreshAccessToken; transient
        // failures will retry on the next API request or visibility change.
      })
    }
  }, delayMs)
}

function postAuthBroadcast(message: AuthBroadcastMessage): void {
  const channel = ensureAuthChannel()
  if (!channel) {
    return
  }
  try {
    channel.postMessage(message)
  } catch {
    // Ignore closed-channel errors during page teardown.
  }
}

function finalizeLocalSessionClear(
  reason: "logout" | "expired",
  code: string | undefined,
  notifyListeners: boolean
): void {
  clearProactiveRefreshTimer()
  clearAuthHintCookie()
  recentBroadcastToken = null
  useAuthStore.getState().clearSession()
  for (const listener of sessionClearListeners) {
    listener(reason)
  }
  getQueryClient().clear()

  if (notifyListeners) {
    for (const listener of sessionListeners) {
      listener(reason, code)
    }
  }
}

function handleBroadcastMessage(event: MessageEvent<AuthBroadcastMessage>): void {
  const msg = event.data
  if (!msg || typeof msg !== "object" || msg.tabId === tabId) {
    return
  }

  switch (msg.type) {
    case "TOKEN_REFRESHED": {
      if (isLoggingOut) {
        return
      }
      recentBroadcastToken = {
        accessToken: msg.accessToken,
        expiresIn: msg.expiresIn,
        session: msg.session,
        instituteId: msg.instituteId,
        issuedAt: msg.issuedAt,
      }
      const state = useAuthStore.getState()
      if (
        state.status === "authenticated" &&
        state.selectedInstituteId === msg.instituteId
      ) {
        state.setSessionTokens({
          accessToken: msg.accessToken,
          expiresIn: msg.expiresIn,
          session: msg.session,
          instituteId: msg.instituteId,
        })
        scheduleProactiveRefresh(msg.expiresIn)
      }
      break
    }
    case "LOGIN": {
      const state = useAuthStore.getState()
      if (state.status === "unauthenticated") {
        void bootstrapSession()
      }
      break
    }
    case "LOGOUT": {
      const wasAuthenticated =
        useAuthStore.getState().status === "authenticated"
      finalizeLocalSessionClear(msg.reason, msg.code, wasAuthenticated)
      break
    }
  }
}

export function ensureAuthChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === "undefined") {
    return null
  }
  if (!authChannel) {
    authChannel = new BroadcastChannel(AUTH_CHANNEL_NAME)
    authChannel.addEventListener("message", handleBroadcastMessage)
  }
  return authChannel
}

async function withCrossTabRefreshLock<T>(fn: () => Promise<T>): Promise<T> {
  if (
    typeof navigator !== "undefined" &&
    navigator.locks &&
    typeof navigator.locks.request === "function"
  ) {
    return navigator.locks.request(REFRESH_LOCK_NAME, () => fn())
  }
  return fn()
}

function canReuseBroadcastToken(
  snapshot: BroadcastTokenSnapshot | null,
  instituteId: string | null,
  startedAt: number
): snapshot is BroadcastTokenSnapshot {
  if (!snapshot || snapshot.instituteId !== instituteId) {
    return false
  }
  const ageMs = Date.now() - snapshot.issuedAt
  const expiresAt = snapshot.issuedAt + snapshot.expiresIn * 1000
  const freshForThisAttempt =
    snapshot.issuedAt >= startedAt - 1_000 || ageMs <= BROADCAST_REUSE_WINDOW_MS
  return freshForThisAttempt && Date.now() + 5_000 < expiresAt
}

export async function refreshAccessToken(options?: {
  suppressExpiredNotification?: boolean
}): Promise<string | null> {
  if (isLoggingOut) {
    return null
  }

  if (inFlightRefreshPromise) {
    return inFlightRefreshPromise
  }

  const startedAt = Date.now()
  const epochAtStart = useAuthStore.getState().authEpoch
  const instituteId = useAuthStore.getState().selectedInstituteId

  const promise = withCrossTabRefreshLock(async () => {
    if (isLoggingOut || useAuthStore.getState().authEpoch !== epochAtStart) {
      return null
    }

    if (canReuseBroadcastToken(recentBroadcastToken, instituteId, startedAt)) {
      const adopted = recentBroadcastToken
      useAuthStore.getState().setSessionTokens({
        accessToken: adopted.accessToken,
        expiresIn: adopted.expiresIn,
        session: adopted.session,
        instituteId: adopted.instituteId,
      })
      scheduleProactiveRefresh(adopted.expiresIn)
      return adopted.accessToken
    }

    try {
      const bundle = await apiRefreshToken(instituteId)

      if (isLoggingOut || useAuthStore.getState().authEpoch !== epochAtStart) {
        return null
      }

      useAuthStore.getState().setSessionTokens({
        accessToken: bundle.access_token,
        expiresIn: bundle.expires_in,
        session: bundle.session,
        instituteId,
      })
      setAuthHintCookie()
      scheduleProactiveRefresh(bundle.expires_in)

      // Never include refresh_token in BroadcastChannel messages.
      postAuthBroadcast({
        type: "TOKEN_REFRESHED",
        tabId,
        accessToken: bundle.access_token,
        expiresIn: bundle.expires_in,
        session: bundle.session,
        instituteId,
        issuedAt: Date.now(),
      })

      return bundle.access_token
    } catch (error) {
      if (isLoggingOut || useAuthStore.getState().authEpoch !== epochAtStart) {
        return null
      }

      if (isTerminalSessionError(error)) {
        const code = error instanceof HttpError ? error.code : undefined
        const wasAuthenticated =
          useAuthStore.getState().status === "authenticated"
        const shouldNotify =
          !options?.suppressExpiredNotification && wasAuthenticated

        finalizeLocalSessionClear("expired", code, shouldNotify)
        postAuthBroadcast({
          type: "LOGOUT",
          tabId,
          reason: "expired",
          code,
          issuedAt: Date.now(),
        })
      } else if (
        error instanceof HttpError &&
        error.code === "INSTITUTE_ACCESS_DENIED" &&
        instituteId
      ) {
        useAuthStore.getState().setSelectedInstituteId(null)
        for (const listener of instituteScopeDeniedListeners) {
          listener(instituteId)
        }
      }

      throw error
    }
  }).finally(() => {
    if (inFlightRefreshPromise === promise) {
      inFlightRefreshPromise = null
    }
  })

  inFlightRefreshPromise = promise
  return promise
}

export async function bootstrapSession(): Promise<boolean> {
  if (inFlightBootstrapPromise) {
    return inFlightBootstrapPromise
  }

  ensureAuthChannel()

  const promise = (async () => {
    const state = useAuthStore.getState()
    if (state.status === "authenticated" && state.accessToken) {
      return true
    }

    const epochAtBootstrapStart = state.authEpoch

    try {
      const token = await refreshAccessToken({
        suppressExpiredNotification: true,
      })
      if (!token) {
        if (useAuthStore.getState().authEpoch === epochAtBootstrapStart) {
          finalizeLocalSessionClear("expired", undefined, false)
        }
        return false
      }

      const epochAfterRefresh = useAuthStore.getState().authEpoch
      await getQueryClient().fetchQuery({
        queryKey: authQueryKeys.me,
        queryFn: getCurrentAccount,
        staleTime: 0,
      })

      if (
        isLoggingOut ||
        useAuthStore.getState().authEpoch !== epochAfterRefresh
      ) {
        return false
      }

      useAuthStore.getState().setStatus("authenticated")
      return true
    } catch {
      if (
        useAuthStore.getState().status !== "authenticated" &&
        useAuthStore.getState().authEpoch === epochAtBootstrapStart
      ) {
        finalizeLocalSessionClear("expired", undefined, false)
      }
      return useAuthStore.getState().status === "authenticated"
    }
  })().finally(() => {
    if (inFlightBootstrapPromise === promise) {
      inFlightBootstrapPromise = null
    }
  })

  inFlightBootstrapPromise = promise
  return promise
}

function establishAuthenticatedSession(result: LoginResult): void {
  const wasAuthenticated = useAuthStore.getState().status === "authenticated"
  if (wasAuthenticated) {
    for (const listener of sessionClearListeners) {
      listener("logout")
    }
    getQueryClient().clear()
  }

  isLoggingOut = false
  recentBroadcastToken = null

  useAuthStore.getState().setSessionTokens({
    accessToken: result.access_token,
    expiresIn: result.expires_in,
    session: result.session,
    instituteId: null,
  })
  setAuthHintCookie()
  getQueryClient().setQueryData(authQueryKeys.me, result.account)
  useAuthStore.getState().setStatus("authenticated")
  scheduleProactiveRefresh(result.expires_in)

  postAuthBroadcast({
    type: "LOGIN",
    tabId,
    issuedAt: Date.now(),
  })
}

export async function performLogin(
  request: LoginRequest
): Promise<LoginResult> {
  ensureAuthChannel()
  const result = await apiLogin(request)
  establishAuthenticatedSession(result)
  return result
}

export async function performActivateAccount(
  request: ActivateInstituteRequest
): Promise<ActivateInstituteResult> {
  ensureAuthChannel()
  const result = await apiActivateAccount(request)
  establishAuthenticatedSession(result)
  return result
}

export async function performAcceptInvitation(
  request: AcceptInvitationRequest
): Promise<AcceptInvitationResult> {
  ensureAuthChannel()
  const result = await apiAcceptInvitation(request)
  if (result.flow === "create_account") {
    establishAuthenticatedSession(result)
  }
  return result
}

export async function performResetPassword(
  request: ResetPasswordRequest
): Promise<ResetPasswordResult> {
  ensureAuthChannel()
  const result = await apiResetPassword(request)
  const wasAuthenticated = useAuthStore.getState().status === "authenticated"
  finalizeLocalSessionClear("logout", undefined, false)
  if (wasAuthenticated) {
    postAuthBroadcast({
      type: "LOGOUT",
      tabId,
      reason: "logout",
      issuedAt: Date.now(),
    })
  }
  return result
}

export async function performLogout(): Promise<{ revokedOnServer: boolean }> {
  ensureAuthChannel()
  isLoggingOut = true
  clearProactiveRefreshTimer()

  try {
    await apiLogout()
    finalizeLocalSessionClear("logout", undefined, false)
    postAuthBroadcast({
      type: "LOGOUT",
      tabId,
      reason: "logout",
      issuedAt: Date.now(),
    })
    return { revokedOnServer: true }
  } catch (error) {
    if (error instanceof HttpError && error.status === 401) {
      finalizeLocalSessionClear("logout", undefined, false)
      postAuthBroadcast({
        type: "LOGOUT",
        tabId,
        reason: "logout",
        issuedAt: Date.now(),
      })
      return { revokedOnServer: false }
    }
    throw error
  } finally {
    isLoggingOut = false
    const state = useAuthStore.getState()
    if (state.status === "authenticated" && state.accessTokenExpiresAt) {
      const remainingSec = Math.max(
        1,
        Math.floor((state.accessTokenExpiresAt - Date.now()) / 1000)
      )
      scheduleProactiveRefresh(remainingSec)
    }
  }
}

export function subscribeSessionEvents(
  listener: SessionExpiredListener
): () => void {
  sessionListeners.add(listener)
  return () => {
    sessionListeners.delete(listener)
  }
}

export function subscribeSessionClear(
  listener: SessionClearListener
): () => void {
  sessionClearListeners.add(listener)
  return () => {
    sessionClearListeners.delete(listener)
  }
}

export function subscribeInstituteScopeDenied(
  listener: InstituteScopeDeniedListener
): () => void {
  instituteScopeDeniedListeners.add(listener)
  return () => {
    instituteScopeDeniedListeners.delete(listener)
  }
}

export function applyInstituteSwitchSession(input: {
  accessToken: string
  expiresIn: number
  instituteId: string
}): void {
  const current = useAuthStore.getState()
  if (!current.session || current.status !== "authenticated" || isLoggingOut) {
    return
  }

  recentBroadcastToken = null
  current.setSessionTokens({
    accessToken: input.accessToken,
    expiresIn: input.expiresIn,
    session: current.session,
    instituteId: input.instituteId,
  })
  setAuthHintCookie()
  scheduleProactiveRefresh(input.expiresIn)
}

export function clearSelectedInstituteScope(): void {
  recentBroadcastToken = null
  useAuthStore.getState().setSelectedInstituteId(null)
}

export async function waitForInFlightRefresh(): Promise<void> {
  if (!inFlightRefreshPromise) {
    return
  }
  try {
    await inFlightRefreshPromise
  } catch {
    // Callers inspect store / proceed with fresh auth state.
  }
}

export function checkAndRefreshNearExpiry(): void {
  const state = useAuthStore.getState()
  if (
    state.status !== "authenticated" ||
    !state.accessTokenExpiresAt ||
    isLoggingOut
  ) {
    return
  }

  const remainingMs = state.accessTokenExpiresAt - Date.now()
  if (remainingMs <= 60_000) {
    void refreshAccessToken().catch(() => {
      // Handled inside refreshAccessToken if terminal.
    })
  }
}

// Wire lib/http.ts immediately at module load so any request shares one auth boundary.
configureHttpAuth({
  getAccessToken: () => useAuthStore.getState().accessToken,
  refreshAccessToken: () => refreshAccessToken(),
})
