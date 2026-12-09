import { create } from "zustand"

import type {
  InstituteInitStatus,
  InstituteWithMembership,
  MembershipSummary,
} from "./types"

export type InstituteStoreState = {
  initializedForAccountId: string | null
  initStatus: InstituteInitStatus
  accessibleInstitutes: InstituteWithMembership[]
  activeInstituteId: string | null
  outgoingInstituteId: string | null
  activeInstitute: InstituteWithMembership | null
  membership: MembershipSummary | null
  isSwitching: boolean
  isRedirectingToDashboard: boolean
  pendingInstituteId: string | null
  error: string | null
  /** Monotonic counter incremented on every switch start, commit, or clear. */
  instituteEpoch: number
  /** Resettable institute-scoped client state slots for downstream modules. */
  selectedBranchId: string | null
  permissions: readonly string[]

  beginDiscovery: (accountId: string) => void
  setDiscoveryEmpty: (
    accountId: string,
    institutes: InstituteWithMembership[]
  ) => void
  setSelectionRequired: (
    accountId: string,
    institutes: InstituteWithMembership[],
    error?: string | null
  ) => void
  setInitError: (
    accountId: string,
    error: string,
    institutes?: InstituteWithMembership[]
  ) => void
  beginSwitch: (targetInstituteId: string) => void
  commitSwitch: (input: {
    accountId: string
    instituteId: string
    institute: InstituteWithMembership | null
    membership: MembershipSummary
    institutes?: InstituteWithMembership[]
  }) => void
  rollbackSwitch: (input: {
    prevInstituteId: string | null
    prevInstitute: InstituteWithMembership | null
    prevMembership: MembershipSummary | null
    prevInitStatus: InstituteInitStatus
    error: string | null
  }) => void
  setSelectedBranchId: (branchId: string | null) => void
  setPermissions: (permissions: readonly string[]) => void
  setRedirectingToDashboard: (redirecting: boolean) => void
  resetInstituteScopedClientState: () => void
  resetAll: () => void
}

export const useInstituteStore = create<InstituteStoreState>()((set) => ({
  initializedForAccountId: null,
  initStatus: "idle",
  accessibleInstitutes: [],
  activeInstituteId: null,
  outgoingInstituteId: null,
  activeInstitute: null,
  membership: null,
  isSwitching: false,
  isRedirectingToDashboard: false,
  pendingInstituteId: null,
  error: null,
  instituteEpoch: 0,
  selectedBranchId: null,
  permissions: [],

  beginDiscovery: (accountId) =>
    set((state) => ({
      initializedForAccountId: accountId,
      initStatus: "discovering",
      activeInstituteId: null,
      outgoingInstituteId: null,
      activeInstitute: null,
      membership: null,
      isSwitching: false,
      pendingInstituteId: null,
      error: null,
      instituteEpoch: state.instituteEpoch + 1,
      selectedBranchId: null,
      permissions: [],
    })),

  setDiscoveryEmpty: (accountId, accessibleInstitutes) =>
    set((state) => ({
      initializedForAccountId: accountId,
      initStatus: "empty",
      accessibleInstitutes,
      activeInstituteId: null,
      outgoingInstituteId: null,
      activeInstitute: null,
      membership: null,
      isSwitching: false,
      pendingInstituteId: null,
      error: null,
      instituteEpoch: state.instituteEpoch + 1,
      selectedBranchId: null,
      permissions: [],
    })),

  setSelectionRequired: (accountId, accessibleInstitutes, error = null) =>
    set((state) => ({
      initializedForAccountId: accountId,
      initStatus: "selecting_required",
      accessibleInstitutes,
      activeInstituteId: null,
      outgoingInstituteId: null,
      activeInstitute: null,
      membership: null,
      isSwitching: false,
      pendingInstituteId: null,
      error,
      instituteEpoch: state.instituteEpoch + 1,
      selectedBranchId: null,
      permissions: [],
    })),

  setInitError: (accountId, error, accessibleInstitutes) =>
    set((state) => ({
      initializedForAccountId: accountId,
      initStatus: "error",
      accessibleInstitutes: accessibleInstitutes ?? state.accessibleInstitutes,
      activeInstituteId: null,
      outgoingInstituteId: null,
      activeInstitute: null,
      membership: null,
      isSwitching: false,
      pendingInstituteId: null,
      error,
      instituteEpoch: state.instituteEpoch + 1,
      selectedBranchId: null,
      permissions: [],
    })),

  beginSwitch: (targetInstituteId) =>
    set((state) => ({
      initStatus: state.activeInstituteId ? state.initStatus : "switching",
      outgoingInstituteId: state.activeInstituteId,
      isSwitching: true,
      pendingInstituteId: targetInstituteId,
      error: null,
      instituteEpoch: state.instituteEpoch + 1,
    })),

  commitSwitch: ({
    accountId,
    instituteId,
    institute,
    membership,
    institutes,
  }) =>
    set((state) => ({
      initializedForAccountId: accountId,
      initStatus: "ready",
      accessibleInstitutes: institutes ?? state.accessibleInstitutes,
      activeInstituteId: instituteId,
      activeInstitute: institute,
      membership,
      isSwitching: false,
      pendingInstituteId: null,
      error: null,
      instituteEpoch: state.instituteEpoch + 1,
      selectedBranchId: null,
      permissions: [],
    })),

  rollbackSwitch: ({
    prevInstituteId,
    prevInstitute,
    prevMembership,
    prevInitStatus,
    error,
  }) =>
    set((state) => ({
      initStatus: prevInstituteId ? prevInitStatus : prevInitStatus === "discovering" || prevInitStatus === "switching" ? "selecting_required" : prevInitStatus,
      activeInstituteId: prevInstituteId,
      outgoingInstituteId: null,
      activeInstitute: prevInstitute,
      membership: prevMembership,
      isSwitching: false,
      isRedirectingToDashboard: false,
      pendingInstituteId: null,
      error,
      instituteEpoch: state.instituteEpoch + 1,
    })),

  setSelectedBranchId: (selectedBranchId) => set({ selectedBranchId }),

  setPermissions: (permissions) => set({ permissions }),

  setRedirectingToDashboard: (isRedirectingToDashboard) =>
    set((state) => ({
      isRedirectingToDashboard,
      outgoingInstituteId: isRedirectingToDashboard
        ? state.outgoingInstituteId
        : null,
    })),

  resetInstituteScopedClientState: () =>
    set({
      selectedBranchId: null,
      permissions: [],
    }),

  resetAll: () =>
    set((state) => ({
      initializedForAccountId: null,
      initStatus: "idle",
      accessibleInstitutes: [],
      activeInstituteId: null,
      outgoingInstituteId: null,
      activeInstitute: null,
      membership: null,
      isSwitching: false,
      isRedirectingToDashboard: false,
      pendingInstituteId: null,
      error: null,
      instituteEpoch: state.instituteEpoch + 1,
      selectedBranchId: null,
      permissions: [],
    })),
}))
