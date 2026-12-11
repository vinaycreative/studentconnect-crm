import { create } from "zustand"

import type { AuthSession } from "./types"

export type AuthStatus = "initializing" | "authenticated" | "unauthenticated"

export type SetSessionTokensInput = {
  accessToken: string
  expiresIn: number
  session: AuthSession
  instituteId?: string | null
}

export type AuthStoreState = {
  status: AuthStatus
  accessToken: string | null
  accessTokenExpiresAt: number | null
  session: AuthSession | null
  selectedInstituteId: string | null
  /** Monotonic counter used to reject stale in-flight refresh results after logout/clear. */
  authEpoch: number
  setSessionTokens: (input: SetSessionTokensInput) => void
  setSelectedInstituteId: (instituteId: string | null) => void
  setStatus: (status: AuthStatus) => void
  clearSession: () => void
}

/**
 * In-memory authentication store.
 * Access and refresh tokens are never persisted to localStorage or sessionStorage.
 */
export const useAuthStore = create<AuthStoreState>()((set) => ({
  status: "initializing",
  accessToken: null,
  accessTokenExpiresAt: null,
  session: null,
  selectedInstituteId: null,
  authEpoch: 0,

  setSessionTokens: ({ accessToken, expiresIn, session, instituteId }) =>
    set((state) => ({
      accessToken,
      accessTokenExpiresAt: Date.now() + expiresIn * 1000,
      session,
      selectedInstituteId:
        instituteId !== undefined ? instituteId : state.selectedInstituteId,
      authEpoch: state.authEpoch + 1,
    })),

  setSelectedInstituteId: (selectedInstituteId) =>
    set((state) => ({
      selectedInstituteId,
      authEpoch: state.authEpoch + 1,
    })),

  setStatus: (status) => set({ status }),

  clearSession: () =>
    set((state) => ({
      status: "unauthenticated",
      accessToken: null,
      accessTokenExpiresAt: null,
      session: null,
      selectedInstituteId: null,
      authEpoch: state.authEpoch + 1,
    })),
}))
