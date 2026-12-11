import assert from "node:assert/strict"
import { afterEach, describe, it } from "node:test"
import { QueryClient } from "@tanstack/react-query"
import type { AxiosAdapter, AxiosResponse } from "axios"

import type {
  InstituteWithMembership,
  SelfAuthorizationResult,
} from "@/features/institutes"
import { isQueryForOtherInstitute } from "@/features/institutes/service"
import type { EffectiveEntitlement } from "@/features/subscriptions"
import {
  HttpError,
  configureHttpAuth,
  configureHttpInstitute,
  http,
} from "@/lib/http"

import {
  activateAcademicSession,
  archiveAcademicSession,
  completeAcademicSession,
  createAcademicSession,
  getAcademicSessionDetails,
  listAcademicSessions,
  updateAcademicSession,
} from "./api"
import {
  getAcademicSessionErrorCode,
  getAcademicSessionErrorMessage,
  isAcademicSessionPermissionError,
  isSessionNameConflictError,
} from "./errors"
import { refreshAcademicSessionQueries } from "./hooks/use-academic-session-mutations"
import { academicSessionQueryKeys } from "./keys"
import { resolveAcademicSessionCapabilities } from "./permissions"
import {
  buildUpdateSessionPatch,
  createSessionPayloadSchema,
  isValidCalendarDate,
  listAcademicSessionsParamsSchema,
  sessionFormSchema,
  toCreateSessionPayload,
  updateSessionPayloadSchema,
} from "./schema"
import type { AcademicSession } from "./types"

const INST_A_ID = "11111111-1111-4111-8111-111111111111"
const INST_B_ID = "22222222-2222-4222-8222-222222222222"
const SESSION_1_ID = "33333333-3333-4333-8333-333333333333"
const SESSION_2_ID = "44444444-4444-4444-8444-444444444444"
const MEMBER_ID = "55555555-5555-4555-8555-555555555555"
const BRANCH_ID = "66666666-6666-4666-8666-666666666666"

function makeSession(overrides?: Partial<AcademicSession>): AcademicSession {
  return {
    id: SESSION_1_ID,
    institute_id: INST_A_ID,
    name: "Academic Year 2026–27",
    start_date: "2026-06-01",
    end_date: "2027-03-31",
    status: "upcoming",
    created_at: "2026-05-20T09:00:00Z",
    updated_at: "2026-05-20T09:00:00Z",
    ...overrides,
  }
}

function makeInstitute(
  overrides?: Partial<InstituteWithMembership>
): InstituteWithMembership {
  return {
    id: INST_A_ID,
    owner_member_id: MEMBER_ID,
    code: "INST-A",
    slug: "inst-a",
    name: "Institute A",
    legal_name: null,
    description: null,
    email: null,
    phone: null,
    gstin: null,
    address: null,
    city: null,
    state: null,
    postal_code: null,
    country_code: "IN",
    timezone: "Asia/Kolkata",
    currency: "INR",
    branding: {},
    settings: {},
    status: "active",
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    membership: {
      id: MEMBER_ID,
      first_name: "Test",
      last_name: "Owner",
      branch_access_type: "all",
      status: "active",
      is_owner: true,
    },
    workspace_state: {
      subscription_status: "active",
      crm_dashboard_access: true,
      business_operations_enabled: true,
    },
    ...overrides,
  }
}

function makeAuth(
  overrides?: Partial<SelfAuthorizationResult>
): SelfAuthorizationResult {
  return {
    institute_id: INST_A_ID,
    member_id: MEMBER_ID,
    is_owner: false,
    roles: [],
    effective_permissions: ["academic.sessions.read", "academic.sessions.manage"],
    permissions: [],
    branch_access: {
      branch_access_type: "all",
      is_all_branches: true,
      branch_ids: [BRANCH_ID],
      branches: [
        {
          id: BRANCH_ID,
          code: "MAIN",
          name: "Main Branch",
          is_default: true,
          status: "active",
        },
      ],
    },
    ...overrides,
  }
}

function makeEntitlement(isEnabled: boolean): EffectiveEntitlement {
  return {
    feature_id: "77777777-7777-4777-8777-777777777777",
    feature_key: "academic.enabled",
    feature_name: "Academic Management",
    feature_type: "boolean",
    entitlement_scope: "institute",
    unit: null,
    is_enabled: isEnabled,
    limit_value: null,
    unlimited: true,
    source: "plan",
  }
}

const originalAdapter = http.defaults.adapter

afterEach(() => {
  http.defaults.adapter = originalAdapter
  configureHttpAuth(null)
  configureHttpInstitute(null)
})

describe("FE-13 Academic Sessions Management", () => {
  it("integrates all seven academic session endpoints with strict payloads and X-Institute-Id scoping", async () => {
    const requests: Array<{
      method: string
      url: string
      params: unknown
      body: unknown
      headerInstituteId: unknown
    }> = []

    configureHttpAuth({
      getAccessToken: () => "scoped-token-a",
      refreshAccessToken: async () => null,
    })
    configureHttpInstitute({
      getActiveInstituteId: () => INST_A_ID,
      isTransitioning: () => false,
      getInstituteEpoch: () => 1,
      getRequestSignal: () => undefined,
    })

    const mockAdapter: AxiosAdapter = async (config) => {
      const parsedBody =
        typeof config.data === "string" ? JSON.parse(config.data) : config.data

      requests.push({
        method: (config.method ?? "get").toUpperCase(),
        url: config.url ?? "",
        params: config.params,
        body: parsedBody,
        headerInstituteId: config.headers?.["X-Institute-Id"],
      })

      let payload: unknown
      if (config.method === "get" && config.url?.endsWith("/academic-sessions")) {
        payload = {
          data: {
            sessions: [
              makeSession({ status: "active" }),
              makeSession({
                id: SESSION_2_ID,
                name: "Foundation Overlap 2026",
                start_date: "2026-07-01",
                end_date: "2027-02-28",
                status: "upcoming",
              }),
            ],
          },
          pagination: { total: 2, limit: 20, offset: 0 },
        }
      } else if (config.url?.endsWith("/activate")) {
        payload = { data: { session: makeSession({ status: "active" }) } }
      } else if (config.url?.endsWith("/complete")) {
        payload = { data: { session: makeSession({ status: "completed" }) } }
      } else if (config.url?.endsWith("/archive")) {
        payload = { data: { session: makeSession({ status: "archived" }) } }
      } else if (config.method === "patch") {
        payload = {
          data: {
            session: makeSession({
              name: "Updated Session 2026–27",
              end_date: "2027-04-30",
              status: "upcoming",
            }),
          },
        }
      } else {
        payload = { data: { session: makeSession({ status: "upcoming" }) } }
      }

      const response: AxiosResponse = {
        data: payload,
        status: config.method === "post" && config.url?.endsWith("/academic-sessions") ? 201 : 200,
        statusText: "OK",
        headers: {},
        config,
      }
      return response
    }

    http.defaults.adapter = mockAdapter

    const listResult = await listAcademicSessions(INST_A_ID, {
      search: "  2026  ",
      status: "active",
      start_date_from: "2026-01-01",
      start_date_to: "2026-12-31",
      limit: 20,
      offset: 0,
    })
    assert.equal(listResult.data.sessions.length, 2)
    assert.equal(listResult.pagination.total, 2)

    const detail = await getAcademicSessionDetails(INST_A_ID, SESSION_1_ID)
    assert.equal(detail.id, SESSION_1_ID)

    const created = await createAcademicSession(INST_A_ID, {
      name: "  Academic Year 2027–28  ",
      start_date: "2027-06-01",
      end_date: "2028-03-31",
    })
    assert.equal(created.status, "upcoming")

    const updated = await updateAcademicSession(INST_A_ID, SESSION_1_ID, {
      name: "Updated Session 2026–27",
      end_date: "2027-04-30",
    })
    assert.equal(updated.name, "Updated Session 2026–27")

    const activated = await activateAcademicSession(INST_A_ID, SESSION_1_ID)
    assert.equal(activated.status, "active")

    const completed = await completeAcademicSession(INST_A_ID, SESSION_1_ID)
    assert.equal(completed.status, "completed")

    const archived = await archiveAcademicSession(INST_A_ID, SESSION_1_ID)
    assert.equal(archived.status, "archived")

    assert.equal(requests.length, 7)
    for (const req of requests) {
      assert.equal(req.headerInstituteId, INST_A_ID)
    }

    assert.equal(requests[0].method, "GET")
    assert.equal(requests[0].url, `/institutes/${INST_A_ID}/academic-sessions`)
    assert.deepEqual(requests[0].params, {
      search: "2026",
      status: "active",
      start_date_from: "2026-01-01",
      start_date_to: "2026-12-31",
      limit: 20,
      offset: 0,
    })

    assert.equal(requests[1].method, "GET")
    assert.equal(
      requests[1].url,
      `/institutes/${INST_A_ID}/academic-sessions/${SESSION_1_ID}`
    )

    assert.equal(requests[2].method, "POST")
    assert.deepEqual(requests[2].body, {
      name: "Academic Year 2027–28",
      start_date: "2027-06-01",
      end_date: "2028-03-31",
    })

    assert.equal(requests[3].method, "PATCH")
    assert.deepEqual(requests[3].body, {
      name: "Updated Session 2026–27",
      end_date: "2027-04-30",
    })

    assert.equal(
      requests[4].url,
      `/institutes/${INST_A_ID}/academic-sessions/${SESSION_1_ID}/activate`
    )
    assert.equal(
      requests[5].url,
      `/institutes/${INST_A_ID}/academic-sessions/${SESSION_1_ID}/complete`
    )
    assert.equal(
      requests[6].url,
      `/institutes/${INST_A_ID}/academic-sessions/${SESSION_1_ID}/archive`
    )
  })

  it("validates calendar dates, date order, strict create/patch payloads, and rejects branch_id", () => {
    assert.equal(isValidCalendarDate("2026-02-28"), true)
    assert.equal(isValidCalendarDate("2026-02-30"), false)
    assert.equal(isValidCalendarDate("2024-02-29"), true)
    assert.equal(isValidCalendarDate("2025-02-29"), false)

    // Equal start and end dates are allowed.
    const sameDay = sessionFormSchema.safeParse({
      name: "Single Day Workshop",
      start_date: "2026-08-15",
      end_date: "2026-08-15",
    })
    assert.equal(sameDay.success, true)
    if (sameDay.success) {
      assert.deepEqual(toCreateSessionPayload(sameDay.data), {
        name: "Single Day Workshop",
        start_date: "2026-08-15",
        end_date: "2026-08-15",
      })
    }

    // End date before start date is rejected.
    const reversed = sessionFormSchema.safeParse({
      name: "Invalid Range",
      start_date: "2026-09-01",
      end_date: "2026-08-31",
    })
    assert.equal(reversed.success, false)

    // Unknown fields (status, branch_id) are rejected by strict create/list schemas.
    assert.equal(
      createSessionPayloadSchema.safeParse({
        name: "Session",
        start_date: "2026-06-01",
        end_date: "2027-03-31",
        status: "active",
      }).success,
      false
    )
    assert.equal(
      listAcademicSessionsParamsSchema.safeParse({
        branch_id: BRANCH_ID,
      }).success,
      false
    )
    assert.equal(
      listAcademicSessionsParamsSchema.safeParse({
        start_date_from: "2026-06-01",
        start_date_to: "2026-05-01",
      }).success,
      false
    )

    // Patch rejects empty diffs, null values, and unchanged submissions.
    const initial = makeSession()
    assert.deepEqual(
      buildUpdateSessionPatch(
        {
          name: initial.name,
          start_date: initial.start_date,
          end_date: initial.end_date,
        },
        initial
      ),
      { kind: "no_changes" }
    )
    assert.deepEqual(
      buildUpdateSessionPatch(
        {
          name: "Academic Year 2026–27 (Batch A)",
          start_date: initial.start_date,
          end_date: initial.end_date,
        },
        initial
      ),
      {
        kind: "valid",
        payload: { name: "Academic Year 2026–27 (Batch A)" },
      }
    )
    assert.equal(
      updateSessionPayloadSchema.safeParse({ name: null }).success,
      false
    )
    assert.equal(updateSessionPayloadSchema.safeParse({}).success, false)
  })

  it("enforces all-branch authorization, academic.sessions permissions, and academic.enabled entitlement", () => {
    const activeInstitute = makeInstitute()

    // Read-only member: can read even without active subscription/entitlement, cannot mutate.
    const readOnlyCaps = resolveAcademicSessionCapabilities({
      auth: makeAuth({
        effective_permissions: ["academic.sessions.read"],
      }),
      institute: makeInstitute({
        workspace_state: {
          subscription_status: "expired",
          crm_dashboard_access: true,
          business_operations_enabled: false,
        },
      }),
      academicEntitlement: makeEntitlement(false),
      hasResolvedEntitlements: true,
    })
    assert.equal(readOnlyCaps.canRead, true)
    assert.equal(readOnlyCaps.canManage, false)
    assert.equal(readOnlyCaps.canCreateSession, false)

    // Selected-branch member with academic.sessions.manage: cannot mutate institute-wide sessions.
    const selectedBranchManagerCaps = resolveAcademicSessionCapabilities({
      auth: makeAuth({
        branch_access: {
          branch_access_type: "selected",
          is_all_branches: false,
          branch_ids: [BRANCH_ID],
          branches: [
            {
              id: BRANCH_ID,
              code: "MAIN",
              name: "Main Branch",
              is_default: true,
              status: "active",
            },
          ],
        },
      }),
      institute: activeInstitute,
      academicEntitlement: makeEntitlement(true),
      hasResolvedEntitlements: true,
    })
    assert.equal(selectedBranchManagerCaps.canRead, true)
    assert.equal(selectedBranchManagerCaps.canManage, true)
    assert.equal(selectedBranchManagerCaps.hasAllBranchScope, false)
    assert.equal(selectedBranchManagerCaps.canCreateSession, false)
    assert.match(
      selectedBranchManagerCaps.mutationsBlockedReason ?? "",
      /All-branch authorization/
    )

    // All-branch non-owner manager when owner entitlement query is unavailable (403): not blocked on client.
    const allBranchNonOwnerCaps = resolveAcademicSessionCapabilities({
      auth: makeAuth(),
      institute: activeInstitute,
      academicEntitlement: null,
      hasResolvedEntitlements: false,
    })
    assert.equal(allBranchNonOwnerCaps.canCreateSession, true)

    // Owner with academic.enabled = false: mutations blocked.
    const disabledEntitlementCaps = resolveAcademicSessionCapabilities({
      auth: makeAuth({ is_owner: true }),
      institute: activeInstitute,
      academicEntitlement: makeEntitlement(false),
      hasResolvedEntitlements: true,
    })
    assert.equal(disabledEntitlementCaps.isAcademicEntitlementEnabled, false)
    assert.equal(disabledEntitlementCaps.canCreateSession, false)

    // Lifecycle permissions follow server statuses accurately.
    const fullCaps = resolveAcademicSessionCapabilities({
      auth: makeAuth({ is_owner: true }),
      institute: activeInstitute,
      academicEntitlement: makeEntitlement(true),
      hasResolvedEntitlements: true,
    })
    const upcoming = makeSession({ status: "upcoming" })
    const active = makeSession({ status: "active" })
    const completed = makeSession({ status: "completed" })
    const archived = makeSession({ status: "archived" })

    assert.equal(fullCaps.canEditSession(upcoming), true)
    assert.equal(fullCaps.canActivateSession(upcoming), true)
    assert.equal(fullCaps.canCompleteSession(upcoming), true)
    assert.equal(fullCaps.canArchiveSession(upcoming), true)

    assert.equal(fullCaps.canEditSession(active), true)
    assert.equal(fullCaps.canActivateSession(active), false)
    assert.equal(fullCaps.canCompleteSession(active), true)
    assert.equal(fullCaps.canArchiveSession(active), true)

    assert.equal(fullCaps.canEditSession(completed), true)
    assert.equal(fullCaps.canActivateSession(completed), false)
    assert.equal(fullCaps.canCompleteSession(completed), false)
    assert.equal(fullCaps.canArchiveSession(completed), true)

    assert.equal(fullCaps.canEditSession(archived), false)
    assert.equal(fullCaps.canActivateSession(archived), false)
    assert.equal(fullCaps.canCompleteSession(archived), false)
    assert.equal(fullCaps.canArchiveSession(archived), false)
  })

  it("maps documented academic session error codes and detects SESSION_NAME_CONFLICT", () => {
    const nameConflict = new HttpError("Duplicate name", {
      status: 409,
      code: "SESSION_NAME_CONFLICT",
    })
    assert.equal(getAcademicSessionErrorCode(nameConflict), "SESSION_NAME_CONFLICT")
    assert.equal(isSessionNameConflictError(nameConflict), true)
    assert.match(
      getAcademicSessionErrorMessage(nameConflict),
      /already exists in this institute/i
    )

    const branchDenied = new HttpError("Branch access denied", {
      status: 403,
      code: "BRANCH_ACCESS_DENIED",
    })
    assert.equal(isAcademicSessionPermissionError(branchDenied), true)
    assert.match(
      getAcademicSessionErrorMessage(branchDenied),
      /All-branch authorization/i
    )

    const entitlementDisabled = new HttpError("Entitlement disabled", {
      status: 403,
      code: "ENTITLEMENT_DISABLED",
    })
    assert.equal(isAcademicSessionPermissionError(entitlementDisabled), true)
    assert.match(
      getAcademicSessionErrorMessage(entitlementDisabled),
      /academic\.enabled/i
    )

    const completedConflict = new HttpError("Already completed", {
      status: 409,
      code: "SESSION_COMPLETED",
    })
    assert.match(
      getAcademicSessionErrorMessage(completedConflict),
      /cannot transition back to active or upcoming/i
    )
  })

  it("isolates query keys per institute and invalidates session queries after mutations", async () => {
    const queryClient = new QueryClient()
    const listKeyA = academicSessionQueryKeys.list(INST_A_ID, {
      status: "active",
      limit: 50,
      offset: 0,
    })
    const listKeyB = academicSessionQueryKeys.list(INST_B_ID, {
      status: "active",
      limit: 50,
      offset: 0,
    })

    assert.equal(isQueryForOtherInstitute(listKeyA, INST_B_ID), true)
    assert.equal(isQueryForOtherInstitute(listKeyB, INST_B_ID), false)

    queryClient.setQueryData(listKeyA, {
      data: { sessions: [makeSession()] },
      pagination: { total: 1, limit: 50, offset: 0 },
    })
    queryClient.setQueryData(listKeyB, {
      data: { sessions: [] },
      pagination: { total: 0, limit: 50, offset: 0 },
    })

    const updatedSession = makeSession({ status: "active" })
    await refreshAcademicSessionQueries(queryClient, INST_A_ID, {
      updatedSession,
    })

    assert.deepEqual(
      queryClient.getQueryData(
        academicSessionQueryKeys.detail(INST_A_ID, SESSION_1_ID)
      ),
      updatedSession
    )
    assert.equal(queryClient.getQueryState(listKeyA)?.isInvalidated, true)
    assert.equal(queryClient.getQueryState(listKeyB)?.isInvalidated, false)
  })
})
