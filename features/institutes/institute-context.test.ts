import assert from "node:assert/strict"
import { afterEach, describe, it } from "node:test"
import { QueryClient } from "@tanstack/react-query"
import type { AxiosAdapter, AxiosResponse } from "axios"

import {
  HttpError,
  configureHttpAuth,
  configureHttpInstitute,
  http,
  isRequestCanceledError,
} from "@/lib/http"

import { fetchAllAccessibleInstitutes } from "./api"
import {
  createInstituteCoordinator,
  isQueryForOtherInstitute,
  isSelectableInstitute,
} from "./service"
import { useInstituteStore } from "./store"
import type { InstituteWithMembership, SwitchInstituteResult } from "./types"

const ACCOUNT_ID = "11111111-1111-4111-8111-111111111111"
const INST_A_ID = "22222222-2222-4222-8222-222222222222"
const INST_B_ID = "33333333-3333-4333-8333-333333333333"
const INST_C_ID = "44444444-4444-4444-8444-444444444444"
const OWNER_ID = "55555555-5555-4555-8555-555555555555"

function makeInstitute(
  id: string,
  name: string,
  overrides?: {
    status?: InstituteWithMembership["status"]
    membershipStatus?: "active" | "inactive" | "archived"
    membershipNull?: boolean
    isOwner?: boolean
  }
): InstituteWithMembership {
  return {
    id,
    owner_member_id: OWNER_ID,
    code: name.slice(0, 3).toUpperCase(),
    slug: name.toLowerCase().replace(/\s+/g, "-"),
    name,
    legal_name: null,
    description: null,
    email: null,
    phone: null,
    gstin: null,
    address: null,
    city: "Nashik",
    state: "Maharashtra",
    postal_code: null,
    country_code: "IN",
    timezone: "Asia/Kolkata",
    currency: "INR",
    branding: null,
    settings: null,
    status: overrides?.status ?? "active",
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
    membership: overrides?.membershipNull
      ? null
      : {
          id: "66666666-6666-4666-8666-666666666666",
          first_name: "Test",
          last_name: "Owner",
          branch_access_type: "all",
          status: overrides?.membershipStatus ?? "active",
          is_owner: overrides?.isOwner ?? true,
        },
    workspace_state: {
      subscription_status: "active",
      crm_dashboard_access: true,
      business_operations_enabled: true,
    },
  }
}

function makeSwitchResult(
  instituteId: string,
  accessToken: string
): SwitchInstituteResult {
  return {
    access_token: accessToken,
    token_type: "Bearer",
    expires_in: 900,
    institute_id: instituteId,
    membership: {
      id: "66666666-6666-4666-8666-666666666666",
      branch_access_type: "all",
      is_owner: true,
    },
  }
}

function createHarness(options?: {
  institutes?: InstituteWithMembership[]
  persistedByAccount?: Map<string, string>
  switchImpl?: (
    instituteId: string,
    opts?: { signal?: AbortSignal }
  ) => Promise<SwitchInstituteResult>
  waitForRefreshImpl?: () => Promise<void>
}) {
  useInstituteStore.getState().resetAll()
  const queryClient = new QueryClient()
  const persisted = options?.persistedByAccount ?? new Map<string, string>()

  const authState: {
    status: "initializing" | "authenticated" | "unauthenticated"
    selectedInstituteId: string | null
    accessToken: string | null
  } = {
    status: "authenticated",
    selectedInstituteId: null,
    accessToken: "unscoped-token",
  }

  let refreshCount = 0
  let switchCalls: string[] = []
  let resetterCalled = 0

  const coordinator = createInstituteCoordinator({
    getStore: () => useInstituteStore.getState(),
    getAuthState: () => ({
      status: authState.status,
      selectedInstituteId: authState.selectedInstituteId,
    }),
    getQueryClient: () => queryClient,
    fetchInstitutes: async () => options?.institutes ?? [],
    switchInstituteRequest: async (instituteId, opts) => {
      switchCalls.push(instituteId)
      if (options?.switchImpl) {
        return options.switchImpl(instituteId, opts)
      }
      return makeSwitchResult(instituteId, `scoped-token-${instituteId}`)
    },
    applySwitchSession: ({ accessToken, instituteId }) => {
      authState.accessToken = accessToken
      authState.selectedInstituteId = instituteId
    },
    clearAuthInstituteScope: () => {
      authState.selectedInstituteId = null
    },
    refreshAuthToken: async () => {
      refreshCount += 1
      authState.accessToken = "refreshed-unscoped-token"
      return authState.accessToken
    },
    waitForRefresh: options?.waitForRefreshImpl ?? (async () => {}),
    readPersistedInstituteId: (accountId) => persisted.get(accountId) ?? null,
    savePersistedInstituteId: (accountId, instituteId) => {
      persisted.set(accountId, instituteId)
    },
    clearPersistedInstituteId: (accountId) => {
      persisted.delete(accountId)
    },
    clearAllPersistedInstitutes: () => {
      persisted.clear()
    },
  })

  coordinator.registerStateResetter(() => {
    resetterCalled += 1
  })

  return {
    coordinator,
    queryClient,
    persisted,
    authState,
    getSwitchCalls: () => switchCalls,
    resetSwitchCalls: () => {
      switchCalls = []
    },
    getRefreshCount: () => refreshCount,
    getResetterCalled: () => resetterCalled,
  }
}

const originalAdapter = http.defaults.adapter

afterEach(() => {
  http.defaults.adapter = originalAdapter
  configureHttpAuth(null)
  configureHttpInstitute(null)
  useInstituteStore.getState().resetAll()
})

describe("FE-05 Institute Context & Switching", () => {
  it("auto-selects and switches when only one accessible institute exists", async () => {
    const instA = makeInstitute(INST_A_ID, "Bright Academy")
    const h = createHarness({ institutes: [instA] })

    await h.coordinator.initializeInstituteContext(ACCOUNT_ID)

    const state = useInstituteStore.getState()
    assert.equal(state.initStatus, "ready")
    assert.equal(state.activeInstituteId, INST_A_ID)
    assert.equal(state.activeInstitute?.name, "Bright Academy")
    assert.equal(h.authState.accessToken, `scoped-token-${INST_A_ID}`)
    assert.equal(h.authState.selectedInstituteId, INST_A_ID)
    assert.equal(h.persisted.get(ACCOUNT_ID), INST_A_ID)
    assert.deepEqual(h.getSwitchCalls(), [INST_A_ID])
  })

  it("handles accounts with zero accessible institutes gracefully", async () => {
    const inactive = makeInstitute(INST_A_ID, "Inactive Inst", {
      membershipStatus: "inactive",
    })
    const h = createHarness({ institutes: [inactive] })

    await h.coordinator.initializeInstituteContext(ACCOUNT_ID)

    const state = useInstituteStore.getState()
    assert.equal(state.initStatus, "empty")
    assert.equal(state.activeInstituteId, null)
    assert.deepEqual(h.getSwitchCalls(), [])
  })

  it("prompts selection when multiple institutes exist and no persisted ID is stored", async () => {
    const instA = makeInstitute(INST_A_ID, "Bright Academy")
    const instB = makeInstitute(INST_B_ID, "Pioneer Academy")
    const h = createHarness({ institutes: [instA, instB] })

    await h.coordinator.initializeInstituteContext(ACCOUNT_ID)

    const state = useInstituteStore.getState()
    assert.equal(state.initStatus, "selecting_required")
    assert.equal(state.activeInstituteId, null)
    assert.equal(state.accessibleInstitutes.length, 2)
    assert.deepEqual(h.getSwitchCalls(), [])
  })

  it("revalidates and restores persisted selection across reload when membership is active", async () => {
    const instA = makeInstitute(INST_A_ID, "Bright Academy")
    const instB = makeInstitute(INST_B_ID, "Pioneer Academy")
    const persisted = new Map([[ACCOUNT_ID, INST_B_ID]])
    const h = createHarness({ institutes: [instA, instB], persistedByAccount: persisted })

    await h.coordinator.initializeInstituteContext(ACCOUNT_ID)

    const state = useInstituteStore.getState()
    assert.equal(state.initStatus, "ready")
    assert.equal(state.activeInstituteId, INST_B_ID)
    assert.equal(h.authState.accessToken, `scoped-token-${INST_B_ID}`)
    assert.deepEqual(h.getSwitchCalls(), [INST_B_ID])
  })

  it("clears invalid persisted selection when membership is no longer active", async () => {
    const instA = makeInstitute(INST_A_ID, "Bright Academy")
    const instC = makeInstitute(INST_C_ID, "Summit Academy")
    const instB = makeInstitute(INST_B_ID, "Revoked Academy", {
      membershipStatus: "archived",
    })
    const persisted = new Map([[ACCOUNT_ID, INST_B_ID]])
    const h = createHarness({
      institutes: [instA, instB, instC],
      persistedByAccount: persisted,
    })

    await h.coordinator.initializeInstituteContext(ACCOUNT_ID)

    const state = useInstituteStore.getState()
    assert.equal(state.initStatus, "selecting_required")
    assert.equal(state.activeInstituteId, null)
    assert.equal(h.persisted.has(ACCOUNT_ID), false)
  })

  it("switches institutes, resets state, aborts in-flight signals, and purges previous tenant caches", async () => {
    const instA = makeInstitute(INST_A_ID, "Bright Academy")
    const instB = makeInstitute(INST_B_ID, "Pioneer Academy")
    const persisted = new Map([[ACCOUNT_ID, INST_A_ID]])
    const h = createHarness({ institutes: [instA, instB], persistedByAccount: persisted })

    await h.coordinator.initializeInstituteContext(ACCOUNT_ID)

    // Populate institute-scoped state and TanStack Query caches for Institute A + global me.
    useInstituteStore.getState().setSelectedBranchId("branch-1")
    useInstituteStore.getState().setPermissions(["students:read"])
    h.queryClient.setQueryData(["auth", "me"], { id: ACCOUNT_ID })
    h.queryClient.setQueryData(["institute", INST_A_ID, "students"], ["s1"])
    h.queryClient.setQueryData(
      ["subscriptions", "current", ACCOUNT_ID, INST_A_ID],
      { plan: "trial" }
    )

    const signalDuringA = h.coordinator.getActiveRequestSignal()
    assert.equal(signalDuringA?.aborted, false)

    await h.coordinator.switchToInstitute(INST_B_ID)

    assert.equal(signalDuringA?.aborted, true)
    assert.equal(useInstituteStore.getState().activeInstituteId, INST_B_ID)
    assert.equal(useInstituteStore.getState().selectedBranchId, null)
    assert.deepEqual(useInstituteStore.getState().permissions, [])
    assert.ok(h.getResetterCalled() >= 2)
    assert.equal(h.authState.accessToken, `scoped-token-${INST_B_ID}`)
    assert.equal(h.persisted.get(ACCOUNT_ID), INST_B_ID)

    // Previous institute caches purged; global auth cache kept.
    assert.equal(
      h.queryClient.getQueryData(["institute", INST_A_ID, "students"]),
      undefined
    )
    assert.equal(
      h.queryClient.getQueryData([
        "subscriptions",
        "current",
        ACCOUNT_ID,
        INST_A_ID,
      ]),
      undefined
    )
    assert.deepEqual(h.queryClient.getQueryData(["auth", "me"]), {
      id: ACCOUNT_ID,
    })
  })

  it("preserves previous institute context on failed/unauthorized switch without mixing data", async () => {
    const instA = makeInstitute(INST_A_ID, "Bright Academy")
    const instB = makeInstitute(INST_B_ID, "Unauthorized Academy")
    const persisted = new Map([[ACCOUNT_ID, INST_A_ID]])

    const h = createHarness({
      institutes: [instA, instB],
      persistedByAccount: persisted,
      switchImpl: async (instituteId) => {
        if (instituteId === INST_B_ID) {
          throw new HttpError("Forbidden", {
            status: 403,
            code: "INSTITUTE_ACCESS_DENIED",
          })
        }
        return makeSwitchResult(instituteId, `scoped-token-${instituteId}`)
      },
    })

    await h.coordinator.initializeInstituteContext(ACCOUNT_ID)

    await assert.rejects(
      () => h.coordinator.switchToInstitute(INST_B_ID),
      (err: unknown) =>
        err instanceof HttpError && err.code === "INSTITUTE_ACCESS_DENIED"
    )

    const state = useInstituteStore.getState()
    assert.equal(state.activeInstituteId, INST_A_ID)
    assert.equal(state.activeInstitute?.name, "Bright Academy")
    assert.equal(state.isSwitching, false)
    assert.equal(state.initStatus, "ready")
    assert.equal(h.authState.accessToken, `scoped-token-${INST_A_ID}`)
    assert.equal(h.coordinator.getActiveRequestSignal()?.aborted, false)
  })

  it("handles rapid switching (B then C) and commits only the latest switch", async () => {
    const instA = makeInstitute(INST_A_ID, "Alpha")
    const instB = makeInstitute(INST_B_ID, "Beta")
    const instC = makeInstitute(INST_C_ID, "Gamma")
    const persisted = new Map([[ACCOUNT_ID, INST_A_ID]])

    let resolveB: ((res: SwitchInstituteResult) => void) | undefined
    let bSignal: AbortSignal | undefined

    const h = createHarness({
      institutes: [instA, instB, instC],
      persistedByAccount: persisted,
      switchImpl: (instituteId, opts) => {
        if (instituteId === INST_B_ID) {
          bSignal = opts?.signal
          return new Promise<SwitchInstituteResult>((resolve) => {
            resolveB = resolve
          })
        }
        return Promise.resolve(
          makeSwitchResult(instituteId, `scoped-token-${instituteId}`)
        )
      },
    })

    await h.coordinator.initializeInstituteContext(ACCOUNT_ID)

    const switchB = h.coordinator.switchToInstitute(INST_B_ID)
    // Allow switchB to advance past waitForRefresh and dispatch its HTTP request.
    await Promise.resolve()
    const switchC = h.coordinator.switchToInstitute(INST_C_ID)

    const outcomeC = await switchC
    assert.equal(bSignal?.aborted, true)
    assert.equal(outcomeC.switched, true)
    assert.equal(useInstituteStore.getState().activeInstituteId, INST_C_ID)

    // Even if B's slow network promise resolves afterward, it is ignored.
    const resolveSlowB = resolveB as
      | ((res: SwitchInstituteResult) => void)
      | undefined
    resolveSlowB?.(makeSwitchResult(INST_B_ID, `scoped-token-${INST_B_ID}`))
    const outcomeB = await switchB
    assert.equal(outcomeB.switched, false)
    assert.equal(useInstituteStore.getState().activeInstituteId, INST_C_ID)
    assert.equal(h.authState.accessToken, `scoped-token-${INST_C_ID}`)
  })

  it("clears all private institute state on logout", async () => {
    const instA = makeInstitute(INST_A_ID, "Bright Academy")
    const h = createHarness({ institutes: [instA] })

    await h.coordinator.initializeInstituteContext(ACCOUNT_ID)
    h.queryClient.setQueryData(["institute", INST_A_ID, "fees"], [1, 2])
    const signal = h.coordinator.getActiveRequestSignal()

    h.coordinator.clearInstituteContext({ clearPersistence: true })

    const state = useInstituteStore.getState()
    assert.equal(signal?.aborted, true)
    assert.equal(state.initStatus, "idle")
    assert.equal(state.activeInstituteId, null)
    assert.equal(state.accessibleInstitutes.length, 0)
    assert.equal(h.persisted.size, 0)
    assert.equal(
      h.queryClient.getQueryData(["institute", INST_A_ID, "fees"]),
      undefined
    )
  })

  it("paginates GET /institutes across multiple pages and stops cleanly", async () => {
    const page1 = [makeInstitute(INST_A_ID, "Inst 1")]
    const page2 = [makeInstitute(INST_B_ID, "Inst 2")]
    const requestedOffsets: number[] = []

    configureHttpAuth({
      getAccessToken: () => "unscoped-token",
      refreshAccessToken: async () => "unscoped-token",
    })

    const mockAdapter: AxiosAdapter = async (config) => {
      const offset = Number((config.params as { offset?: number })?.offset ?? 0)
      requestedOffsets.push(offset)
      assert.equal(config.headers.get("X-Institute-Id"), undefined)
      const institutes = offset === 0 ? page1 : page2
      const response: AxiosResponse = {
        data: {
          data: { institutes },
          pagination: { total: 2, limit: 100, offset },
        },
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      }
      return response
    }

    http.defaults.adapter = mockAdapter

    const all = await fetchAllAccessibleInstitutes()
    assert.equal(all.length, 2)
    assert.deepEqual(requestedOffsets, [0, 1])
  })

  it("enforces X-Institute-Id, transition blocking, mismatch rejection, and stale response discarding in lib/http.ts", async () => {
    let activeId: string | null = INST_A_ID
    let transitioning = false
    let epoch = 1
    let controller = new AbortController()

    configureHttpAuth({
      getAccessToken: () => `token-${activeId}`,
      refreshAccessToken: async () => `token-${activeId}`,
    })
    configureHttpInstitute({
      getActiveInstituteId: () => activeId,
      isTransitioning: () => transitioning,
      getInstituteEpoch: () => epoch,
      getRequestSignal: () => controller.signal,
    })

    http.defaults.adapter = async (config) => {
      // Simulate switching institute mid-flight when url targets slow-stale.
      if (config.url?.includes("slow-stale")) {
        epoch += 1
        activeId = INST_B_ID
      }
      return {
        data: { ok: true, header: config.headers.get("X-Institute-Id") },
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      }
    }

    // 1. Valid institute-scoped request attaches X-Institute-Id.
    const okRes = await http.get<{ ok: boolean; header: string }>(
      `/institutes/${INST_A_ID}/students`
    )
    assert.equal(okRes.data.header, INST_A_ID)

    // 2. Mismatched route UUID is rejected before transport.
    await assert.rejects(
      () => http.get(`/institutes/${INST_B_ID}/students`),
      (err: unknown) =>
        err instanceof HttpError && err.code === "INSTITUTE_CONTEXT_MISMATCH"
    )

    // 3. Transitioning blocks institute-scoped requests.
    transitioning = true
    await assert.rejects(
      () => http.get("/subscriptions/current"),
      (err: unknown) =>
        err instanceof HttpError &&
        err.code === "INSTITUTE_CONTEXT_TRANSITIONING"
    )
    transitioning = false

    // 4. Stale response from previous institute epoch is discarded.
    await assert.rejects(
      () => http.get(`/institutes/${INST_A_ID}/slow-stale`),
      (err: unknown) => isRequestCanceledError(err)
    )

    controller = new AbortController()
  })

  it("identifies selectable institutes and other-institute cache keys accurately", () => {
    assert.equal(isSelectableInstitute(makeInstitute(INST_A_ID, "A")), true)
    assert.equal(
      isSelectableInstitute(
        makeInstitute(INST_A_ID, "A", { status: "deactivated" })
      ),
      false
    )
    assert.equal(
      isSelectableInstitute(
        makeInstitute(INST_A_ID, "A", { membershipNull: true })
      ),
      false
    )

    assert.equal(
      isQueryForOtherInstitute(["institute", INST_A_ID, "students"], INST_B_ID),
      true
    )
    assert.equal(
      isQueryForOtherInstitute(["institute", INST_B_ID, "students"], INST_B_ID),
      false
    )
    assert.equal(
      isQueryForOtherInstitute(
        ["subscriptions", "current", ACCOUNT_ID, INST_A_ID],
        INST_B_ID
      ),
      true
    )
    assert.equal(
      isQueryForOtherInstitute(
        ["subscriptions", "current", ACCOUNT_ID, INST_B_ID],
        INST_B_ID
      ),
      false
    )
  })

  it("recovers from denied institute scope on refresh by re-discovering with an unscoped token", async () => {
    const instA = makeInstitute(INST_A_ID, "Bright Academy")
    const instB = makeInstitute(INST_B_ID, "Pioneer Academy")
    let currentInstitutes = [instA, instB]
    const persisted = new Map([[ACCOUNT_ID, INST_A_ID]])

    const h = createHarness({
      persistedByAccount: persisted,
    })

    // Override fetchInstitutes dynamically by creating a fresh harness with mutable list.
    useInstituteStore.getState().resetAll()
    const queryClient = new QueryClient()
    const authState = {
      status: "authenticated" as const,
      selectedInstituteId: null as string | null,
      accessToken: "unscoped-token" as string | null,
    }
    let unscopedRefreshCount = 0

    const coordinator = createInstituteCoordinator({
      getStore: () => useInstituteStore.getState(),
      getAuthState: () => ({
        status: authState.status,
        selectedInstituteId: authState.selectedInstituteId,
      }),
      getQueryClient: () => queryClient,
      fetchInstitutes: async () => currentInstitutes,
      switchInstituteRequest: async (id) =>
        makeSwitchResult(id, `scoped-token-${id}`),
      applySwitchSession: ({ accessToken, instituteId }) => {
        authState.accessToken = accessToken
        authState.selectedInstituteId = instituteId
      },
      clearAuthInstituteScope: () => {
        authState.selectedInstituteId = null
      },
      refreshAuthToken: async () => {
        unscopedRefreshCount += 1
        authState.accessToken = "unscoped-after-denied"
        return authState.accessToken
      },
      waitForRefresh: async () => {},
      readPersistedInstituteId: (id) => persisted.get(id) ?? null,
      savePersistedInstituteId: (id, val) => {
        persisted.set(id, val)
      },
      clearPersistedInstituteId: (id) => {
        persisted.delete(id)
      },
      clearAllPersistedInstitutes: () => {
        persisted.clear()
      },
    })

    await coordinator.initializeInstituteContext(ACCOUNT_ID)
    assert.equal(useInstituteStore.getState().activeInstituteId, INST_A_ID)

    // Simulate Institute A membership revoked mid-session and refresh denied.
    currentInstitutes = [instB]
    authState.selectedInstituteId = null
    await coordinator.handleDeniedInstituteScope(INST_A_ID)

    assert.equal(unscopedRefreshCount, 1)
    assert.equal(useInstituteStore.getState().initStatus, "ready")
    assert.equal(useInstituteStore.getState().activeInstituteId, INST_B_ID)
    assert.equal(persisted.get(ACCOUNT_ID), INST_B_ID)
    void h
  })

  it("waits for in-flight token refresh before dispatching institute switch", async () => {
    const instA = makeInstitute(INST_A_ID, "Bright Academy")
    const instB = makeInstitute(INST_B_ID, "Pioneer Academy")
    const persisted = new Map([[ACCOUNT_ID, INST_A_ID]])
    const events: string[] = []
    let releaseRefresh: (() => void) | null = null

    const h = createHarness({
      institutes: [instA, instB],
      persistedByAccount: persisted,
      waitForRefreshImpl: () => {
        if (!releaseRefresh) {
          return Promise.resolve()
        }
        events.push("wait-start")
        return new Promise<void>((resolve) => {
          const prev = releaseRefresh
          releaseRefresh = () => {
            events.push("refresh-done")
            prev?.()
            resolve()
          }
        })
      },
      switchImpl: async (id) => {
        events.push(`switch-${id}`)
        return makeSwitchResult(id, `scoped-token-${id}`)
      },
    })

    await h.coordinator.initializeInstituteContext(ACCOUNT_ID)
    events.length = 0

    let done = false
    releaseRefresh = () => {
      done = true
    }

    const switchPromise = h.coordinator.switchToInstitute(INST_B_ID)
    assert.deepEqual(events, ["wait-start"])
    assert.equal(done, false)

    // Release the in-flight refresh; only then should switch dispatch.
    const release = releaseRefresh as (() => void) | null
    release?.()
    await switchPromise
    assert.deepEqual(events, ["wait-start", "refresh-done", `switch-${INST_B_ID}`])
  })
})
