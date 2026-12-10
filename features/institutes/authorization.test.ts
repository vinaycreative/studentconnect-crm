import assert from "node:assert/strict"
import { afterEach, describe, it } from "node:test"
import { QueryClient } from "@tanstack/react-query"
import type { AxiosAdapter, AxiosResponse } from "axios"

import { findNavItem, navGroups, settingsNavItem } from "@/config/navigation"
import { resolveBranchMutationEligibility } from "@/features/branches/permissions"
import {
  HttpError,
  configureHttpAuth,
  configureHttpInstitute,
  http,
} from "@/lib/http"

import { getSelfAuthorization } from "./api"
import {
  canAccessRequirement,
  createAuthorizationHelpers,
  hasAllBranchAccess,
  hasAllPermissions,
  hasAnyPermission,
  hasBranchAccess,
  hasPermission,
  isOwner,
} from "./authorization"
import { instituteQueryKeys } from "./keys"
import { createInstituteCoordinator } from "./service"
import { useInstituteStore } from "./store"
import type {
  InstituteWithMembership,
  SelfAuthorizationResult,
  SwitchInstituteResult,
} from "./types"

const ACCOUNT_ID = "11111111-1111-4111-8111-111111111111"
const INST_A_ID = "22222222-2222-4222-8222-222222222222"
const INST_B_ID = "33333333-3333-4333-8333-333333333333"
const MEMBER_ID = "44444444-4444-4444-8444-444444444444"
const OWNER_ID = "55555555-5555-4555-8555-555555555555"
const BRANCH_1_ID = "66666666-6666-4666-8666-666666666666"
const BRANCH_2_ID = "77777777-7777-4777-8777-777777777777"
const ROLE_ID = "88888888-8888-4888-8888-888888888888"
const PERM_ID = "99999999-9999-4999-8999-999999999999"

function makeAuth(
  overrides?: Partial<SelfAuthorizationResult>
): SelfAuthorizationResult {
  return {
    institute_id: INST_A_ID,
    member_id: MEMBER_ID,
    is_owner: false,
    roles: [],
    effective_permissions: [],
    permissions: [],
    branch_access: {
      branch_access_type: "selected",
      is_all_branches: false,
      branch_ids: [BRANCH_1_ID],
      branches: [
        {
          id: BRANCH_1_ID,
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

function makeInstitute(
  id: string,
  name: string,
  overrides?: {
    isOwner?: boolean
    businessOperationsEnabled?: boolean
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
    status: "active",
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
    membership: {
      id: MEMBER_ID,
      first_name: "Test",
      last_name: "User",
      branch_access_type: "all",
      status: "active",
      is_owner: overrides?.isOwner ?? false,
    },
    workspace_state: {
      subscription_status:
        overrides?.businessOperationsEnabled === false ? "expired" : "active",
      crm_dashboard_access: true,
      business_operations_enabled:
        overrides?.businessOperationsEnabled ?? true,
    },
  }
}

function makeSwitchResult(
  instituteId: string,
  isOwnerFlag: boolean
): SwitchInstituteResult {
  return {
    access_token: `scoped-token-${instituteId}`,
    token_type: "Bearer",
    expires_in: 900,
    institute_id: instituteId,
    membership: {
      id: MEMBER_ID,
      branch_access_type: isOwnerFlag ? "all" : "selected",
      is_owner: isOwnerFlag,
    },
  }
}

describe("Centralized Permissions & Authorization", () => {
  const originalAdapter = http.defaults.adapter

  afterEach(() => {
    http.defaults.adapter = originalAdapter
    configureHttpAuth(null)
    configureHttpInstitute(null)
    useInstituteStore.getState().resetAll()
  })

  it("denies all protected checks by default when authorization is loading or missing", () => {
    assert.equal(isOwner(null), false)
    assert.equal(isOwner(undefined), false)
    assert.equal(hasPermission(null, "branches.read"), false)
    assert.equal(hasAnyPermission(undefined, ["branches.read"]), false)
    assert.equal(hasAllPermissions(null, []), false)
    assert.equal(hasAllPermissions(null, ["branches.read"]), false)
    assert.equal(hasAllBranchAccess(null), false)
    assert.equal(hasBranchAccess(null, BRANCH_1_ID), false)
    assert.equal(canAccessRequirement(null), false)
    assert.equal(
      canAccessRequirement(undefined, { anyPermissions: ["branches.read"] }),
      false
    )

    const helpers = createAuthorizationHelpers(null)
    assert.equal(helpers.isOwner(), false)
    assert.equal(helpers.hasPermission("branches.read"), false)
    assert.equal(helpers.hasAnyPermission(["branches.read"]), false)
    assert.equal(helpers.hasAllPermissions(["branches.read"]), false)
    assert.equal(helpers.hasAllBranchAccess(), false)
    assert.equal(helpers.hasBranchAccess(BRANCH_1_ID), false)
    assert.equal(helpers.canAccess({ ownerOnly: true }), false)
  })

  it("grants owners all catalog permissions and all-branch access independently of role arrays", () => {
    const ownerAuth = makeAuth({
      is_owner: true,
      effective_permissions: [],
      branch_access: {
        branch_access_type: "all",
        is_all_branches: false,
        branch_ids: [],
        branches: [],
      },
    })

    const helpers = createAuthorizationHelpers(ownerAuth)
    assert.equal(helpers.isOwner(), true)
    assert.equal(helpers.hasPermission("branches.manage"), true)
    assert.equal(helpers.hasAnyPermission(["academic.batches.read"]), true)
    assert.equal(
      helpers.hasAllPermissions(["branches.manage", "employees.manage"]),
      true
    )
    assert.equal(helpers.hasAllBranchAccess(), true)
    assert.equal(helpers.hasBranchAccess(BRANCH_2_ID), true)
    assert.equal(helpers.canAccess({ ownerOnly: true }), true)
  })

  it("never infers authorization from role names or inactive role objects", () => {
    const spoofedRoleAuth = makeAuth({
      is_owner: false,
      roles: [
        {
          id: ROLE_ID,
          institute_id: INST_A_ID,
          name: "Owner",
          description: "Misleading role name and inactive status",
          system_key: "administrator",
          status: "inactive",
          created_at: "2026-12-01T00:00:00Z",
          updated_at: "2026-12-01T00:00:00Z",
          permissions: [
            {
              id: PERM_ID,
              key: "branches.manage",
              module: "branches",
              description: null,
            },
          ],
        },
      ],
      effective_permissions: ["branches.read"],
      branch_access: {
        branch_access_type: "selected",
        is_all_branches: false,
        branch_ids: [BRANCH_1_ID],
        branches: [],
      },
    })

    const helpers = createAuthorizationHelpers(spoofedRoleAuth)
    assert.equal(helpers.isOwner(), false)
    assert.equal(helpers.hasPermission("branches.read"), true)
    assert.equal(helpers.hasPermission("branches.manage"), false)
    assert.equal(
      helpers.hasAnyPermission(["branches.manage", "employees.manage"]),
      false
    )
    assert.equal(
      helpers.hasAllPermissions(["branches.read", "branches.manage"]),
      false
    )
    assert.equal(helpers.hasAllBranchAccess(), false)
    assert.equal(helpers.hasBranchAccess(BRANCH_1_ID), true)
    assert.equal(helpers.hasBranchAccess(BRANCH_2_ID), false)
    assert.equal(helpers.canAccess({ ownerOnly: true }), false)
  })

  it("enforces navigation and direct route access policies across owner, admin, restricted, and empty members", () => {
    const ownerAuth = makeAuth({ is_owner: true })
    const adminAuth = makeAuth({
      is_owner: false,
      effective_permissions: [
        "branches.read",
        "branches.manage",
        "roles.manage",
        "members.read",
        "members.manage",
        "members.invite",
        "employees.read",
        "employees.manage",
        "professors.read",
        "professors.manage",
        "academic.sessions.read",
        "academic.sessions.manage",
        "academic.subjects.read",
        "academic.subjects.manage",
        "academic.courses.read",
        "academic.courses.manage",
        "academic.batches.read",
        "academic.batches.manage",
        "academic.classrooms.read",
        "academic.classrooms.manage",
        "academic.professor_assignments.read",
        "academic.professor_assignments.manage",
      ],
    })
    const branchViewerAuth = makeAuth({
      is_owner: false,
      effective_permissions: ["branches.read"],
    })
    const noPermissionAuth = makeAuth({
      is_owner: false,
      effective_permissions: [],
    })

    const allRouteItems = [
      ...navGroups.flatMap((group) => group.items),
      settingsNavItem,
    ]

    // Owner sees and can directly access all routes.
    for (const item of allRouteItems) {
      assert.equal(
        canAccessRequirement(ownerAuth, item.access),
        true,
        `Owner should access ${item.href}`
      )
    }

    // Administrator accesses all documented modules + settings, but not pending owner-only prototype routes.
    for (const href of [
      "/dashboard",
      "/branches",
      "/courses",
      "/subjects",
      "/batches",
      "/sessions",
      "/classrooms",
      "/professors",
      "/members",
      "/staff",
      "/roles",
      "/settings",
    ]) {
      const item = findNavItem(href)
      assert.ok(item, `Missing nav item for ${href}`)
      assert.equal(canAccessRequirement(adminAuth, item.access), true)
    }
    for (const href of ["/enquiries", "/students", "/fees"]) {
      const item = findNavItem(href)
      assert.ok(item)
      assert.equal(canAccessRequirement(adminAuth, item.access), false)
    }

    // Restricted branch viewer sees Dashboard, Branches, and Settings only.
    assert.equal(
      canAccessRequirement(branchViewerAuth, findNavItem("/branches")?.access),
      true
    )
    assert.equal(
      canAccessRequirement(branchViewerAuth, findNavItem("/settings")?.access),
      true
    )
    for (const href of [
      "/courses",
      "/subjects",
      "/batches",
      "/sessions",
      "/classrooms",
      "/professors",
      "/members",
      "/staff",
      "/roles",
      "/enquiries",
      "/students",
      "/fees",
    ]) {
      assert.equal(
        canAccessRequirement(branchViewerAuth, findNavItem(href)?.access),
        false,
        `Branch viewer must not access ${href}`
      )
    }

    // Zero-permission member is denied every protected route (Dashboard remains accessible).
    assert.equal(
      canAccessRequirement(noPermissionAuth, findNavItem("/dashboard")?.access),
      true
    )
    for (const item of allRouteItems.filter((i) => i.href !== "/dashboard")) {
      assert.equal(
        canAccessRequirement(noPermissionAuth, item.access),
        false,
        `Zero-permission member must not access ${item.href}`
      )
    }
  })

  it("invalidates previous institute authorization and private data cache and revalidates on switch", async () => {
    useInstituteStore.getState().resetAll()
    const queryClient = new QueryClient()
    const instA = makeInstitute(INST_A_ID, "Alpha Academy", { isOwner: true })
    const instB = makeInstitute(INST_B_ID, "Beta Academy", { isOwner: false })
    const persisted = new Map([[ACCOUNT_ID, INST_A_ID]])

    const coordinator = createInstituteCoordinator({
      getStore: () => useInstituteStore.getState(),
      getAuthState: () => ({
        status: "authenticated",
        selectedInstituteId: null,
      }),
      getQueryClient: () => queryClient,
      fetchInstitutes: async () => [instA, instB],
      switchInstituteRequest: async (id) =>
        makeSwitchResult(id, id === INST_A_ID),
      applySwitchSession: () => {},
      clearAuthInstituteScope: () => {},
      refreshAuthToken: async () => "unscoped-token",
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

    const authKeyA = instituteQueryKeys.scoped(
      INST_A_ID,
      "me",
      "authorization",
      ACCOUNT_ID
    )
    const authKeyB = instituteQueryKeys.scoped(
      INST_B_ID,
      "me",
      "authorization",
      ACCOUNT_ID
    )
    const branchesKeyA = instituteQueryKeys.scoped(INST_A_ID, "branches")

    queryClient.setQueryData(authKeyA, makeAuth({ institute_id: INST_A_ID, is_owner: true }))
    queryClient.setQueryData(branchesKeyA, [{ id: BRANCH_1_ID }])
    queryClient.setQueryData(
      ["subscriptions", "current", ACCOUNT_ID, INST_A_ID],
      { subscription_status: "active" }
    )
    // Simulate stale target cache that must be cleared on switch so authorization revalidates.
    queryClient.setQueryData(authKeyB, makeAuth({ institute_id: INST_B_ID, is_owner: true }))
    useInstituteStore.getState().setPermissions(["branches.manage"])

    await coordinator.switchToInstitute(INST_B_ID)

    assert.equal(useInstituteStore.getState().activeInstituteId, INST_B_ID)
    assert.deepEqual(useInstituteStore.getState().permissions, [])
    assert.equal(queryClient.getQueryData(authKeyA), undefined)
    assert.equal(queryClient.getQueryData(branchesKeyA), undefined)
    assert.equal(
      queryClient.getQueryData([
        "subscriptions",
        "current",
        ACCOUNT_ID,
        INST_A_ID,
      ]),
      undefined
    )
    assert.equal(queryClient.getQueryData(authKeyB), undefined)
  })

  it("keeps permissions, branch authorization, and subscription entitlements independent", () => {
    // Member has permission + all-branch access, but subscription is unsubscribed/expired.
    const unsubscribedCaps = resolveBranchMutationEligibility({
      auth: makeAuth({
        is_owner: false,
        effective_permissions: ["branches.manage"],
        branch_access: {
          branch_access_type: "all",
          is_all_branches: true,
          branch_ids: [BRANCH_1_ID],
          branches: [],
        },
      }),
      institute: makeInstitute(INST_A_ID, "Alpha", {
        businessOperationsEnabled: false,
      }),
    })
    assert.equal(unsubscribedCaps.canRead, true)
    assert.equal(unsubscribedCaps.canManage, true)
    assert.equal(unsubscribedCaps.hasAllBranchScope, true)
    assert.equal(unsubscribedCaps.isBusinessOperationsEnabled, false)
    assert.equal(unsubscribedCaps.canCreateBranch, false)

    // Owner with disabled branch entitlement cannot create branches.
    const disabledEntitlementCaps = resolveBranchMutationEligibility({
      auth: makeAuth({ is_owner: true }),
      institute: makeInstitute(INST_A_ID, "Alpha", {
        isOwner: true,
        businessOperationsEnabled: true,
      }),
      branchEntitlement: {
        feature_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        feature_key: "branches.limit",
        feature_name: "Branches",
        feature_type: "limit",
        entitlement_scope: "institute",
        unit: "branches",
        is_enabled: false,
        limit_value: 0,
        unlimited: false,
        source: "plan",
      },
    })
    assert.equal(disabledEntitlementCaps.isOwner, true)
    assert.equal(disabledEntitlementCaps.canRead, true)
    assert.equal(disabledEntitlementCaps.isBranchEntitlementEnabled, false)
    assert.equal(disabledEntitlementCaps.canCreateBranch, false)
  })

  it("fetches GET /institutes/:instituteId/me/authorization with matching X-Institute-Id header", async () => {
    let seenHeader: unknown = null
    let seenUrl = ""

    configureHttpAuth({
      getAccessToken: () => "scoped-token",
      refreshAccessToken: async () => "scoped-token",
    })
    configureHttpInstitute({
      getActiveInstituteId: () => INST_A_ID,
      isTransitioning: () => false,
      getInstituteEpoch: () => 1,
      getRequestSignal: () => undefined,
    })

    const mockAdapter: AxiosAdapter = async (config) => {
      seenHeader = config.headers?.get?.("X-Institute-Id")
      seenUrl = config.url ?? ""
      return {
        status: 200,
        statusText: "OK",
        headers: {},
        config,
        data: {
          data: makeAuth({
            institute_id: INST_A_ID,
            effective_permissions: ["academic.batches.read"],
          }),
        },
      } as AxiosResponse
    }
    http.defaults.adapter = mockAdapter

    const result = await getSelfAuthorization(INST_A_ID)
    assert.equal(seenUrl, `/institutes/${INST_A_ID}/me/authorization`)
    assert.equal(seenHeader, INST_A_ID)
    assert.deepEqual(result.effective_permissions, ["academic.batches.read"])
  })

  it("rejects mismatched institute UUID in getSelfAuthorization before transport", async () => {
    configureHttpAuth({
      getAccessToken: () => "scoped-token",
      refreshAccessToken: async () => "scoped-token",
    })
    configureHttpInstitute({
      getActiveInstituteId: () => INST_A_ID,
      isTransitioning: () => false,
      getInstituteEpoch: () => 1,
      getRequestSignal: () => undefined,
    })

    await assert.rejects(
      () => getSelfAuthorization(INST_B_ID),
      (err: unknown) =>
        err instanceof HttpError && err.code === "INSTITUTE_CONTEXT_MISMATCH"
    )
  })
})
