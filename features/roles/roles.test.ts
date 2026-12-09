import assert from "node:assert/strict"
import { afterEach, describe, it } from "node:test"
import { QueryClient } from "@tanstack/react-query"
import type { AxiosAdapter, AxiosResponse } from "axios"

import type {
  InstituteWithMembership,
  SelfAuthorizationResult,
} from "@/features/institutes"
import { instituteQueryKeys } from "@/features/institutes/keys"
import { isQueryForOtherInstitute } from "@/features/institutes/service"
import {
  HttpError,
  configureHttpAuth,
  configureHttpInstitute,
  http,
} from "@/lib/http"

import {
  archiveRole,
  createRole,
  getPermissionsCatalog,
  getRoleDetails,
  listRoles,
  replaceRolePermissions,
  updateRole,
} from "./api"
import { getRoleErrorMessage, isRolePermissionError } from "./errors"
import { refreshRoleRelatedQueries } from "./hooks/use-role-mutations"
import { roleQueryKeys } from "./keys"
import { resolveRoleCapabilities } from "./permissions"
import {
  roleFormSchema,
  toCreateRolePayload,
  toUpdateRolePlan,
} from "./schema"
import type {
  InstitutePermission,
  InstituteRoleWithPermissions,
} from "./types"

const INST_A_ID = "11111111-1111-4111-8111-111111111111"
const INST_B_ID = "22222222-2222-4222-8222-222222222222"
const ROLE_CUSTOM_ID = "33333333-3333-4333-8333-333333333333"
const ROLE_ADMIN_ID = "44444444-4444-4444-8444-444444444444"
const ROLE_RECEPT_ID = "55555555-5555-4555-8555-555555555555"
const PERM_1_ID = "66666666-6666-4666-8666-666666666666"
const PERM_2_ID = "77777777-7777-4777-8777-777777777777"
const MEMBER_ID = "88888888-8888-4888-8888-888888888888"
const OWNER_ID = "99999999-9999-4999-8999-999999999999"

function makePermission(
  overrides?: Partial<InstitutePermission>
): InstitutePermission {
  return {
    id: PERM_1_ID,
    key: "branches.read",
    module: "branches",
    description: "Read branch details",
    ...overrides,
  }
}

function makeRole(
  overrides?: Partial<InstituteRoleWithPermissions>
): InstituteRoleWithPermissions {
  return {
    id: ROLE_CUSTOM_ID,
    institute_id: INST_A_ID,
    name: "Branch Coordinator",
    description: "Coordinates branch schedules",
    system_key: null,
    status: "active",
    created_at: "2026-12-04T09:00:00Z",
    updated_at: "2026-12-04T09:00:00Z",
    permissions: [makePermission()],
    ...overrides,
  }
}

function makeInstitute(
  overrides?: Partial<InstituteWithMembership>
): InstituteWithMembership {
  return {
    id: INST_A_ID,
    owner_member_id: OWNER_ID,
    code: "BRI",
    slug: "bright-academy",
    name: "Bright Academy",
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
    effective_permissions: ["roles.manage", "branches.read"],
    permissions: [],
    branch_access: {
      branch_access_type: "all",
      is_all_branches: true,
      branch_ids: [],
      branches: [],
    },
    ...overrides,
  }
}

describe("FE-09 Roles & Permissions Management", () => {
  const originalAdapter = http.defaults.adapter

  afterEach(() => {
    http.defaults.adapter = originalAdapter
    configureHttpAuth(null)
    configureHttpInstitute(null)
  })

  it("validates role form inputs and builds strict create/update/permissions payloads", () => {
    const valid = roleFormSchema.safeParse({
      name: "  Admissions Coordinator  ",
      description: "  Handles enquiries and follow-ups  ",
      status: "active",
      permission_ids: [PERM_1_ID, PERM_1_ID],
    })
    assert.equal(valid.success, true)
    if (!valid.success) return

    const createPayload = toCreateRolePayload(valid.data)
    assert.deepEqual(createPayload, {
      name: "Admissions Coordinator",
      description: "Handles enquiries and follow-ups",
      permission_ids: [PERM_1_ID],
    })

    const minimalCreate = toCreateRolePayload({
      name: "Viewer",
      description: "   ",
      status: "active",
      permission_ids: [],
    })
    assert.deepEqual(minimalCreate, {
      name: "Viewer",
      permission_ids: [],
    })

    const tooShortName = roleFormSchema.safeParse({
      name: "A",
      description: "",
      status: "active",
      permission_ids: [],
    })
    assert.equal(tooShortName.success, false)

    const initial = makeRole({
      permissions: [
        makePermission({ id: PERM_1_ID }),
        makePermission({ id: PERM_2_ID, key: "branches.manage" }),
      ],
    })

    // Same fields and same permission set in reverse order => no-op.
    assert.deepEqual(
      toUpdateRolePlan(
        {
          name: "Branch Coordinator",
          description: "Coordinates branch schedules",
          status: "active",
          permission_ids: [PERM_2_ID, PERM_1_ID],
        },
        initial
      ),
      { kind: "none" }
    )

    // Only permissions changed => routes to PUT /roles/:roleId/permissions.
    assert.deepEqual(
      toUpdateRolePlan(
        {
          name: "Branch Coordinator",
          description: "Coordinates branch schedules",
          status: "active",
          permission_ids: [PERM_1_ID],
        },
        initial
      ),
      {
        kind: "permissions_only",
        payload: { permission_ids: [PERM_1_ID] },
      }
    )

    // Predefined non-admin role always uses permissions_only plan.
    assert.deepEqual(
      toUpdateRolePlan(
        {
          name: "Renamed Attempt",
          description: "",
          status: "inactive",
          permission_ids: [PERM_1_ID],
        },
        initial,
        { permissionsOnly: true }
      ),
      {
        kind: "permissions_only",
        payload: { permission_ids: [PERM_1_ID] },
      }
    )

    // Clearing description sends null in PATCH payload.
    assert.deepEqual(
      toUpdateRolePlan(
        {
          name: "Senior Coordinator",
          description: "",
          status: "inactive",
          permission_ids: [PERM_1_ID],
        },
        initial
      ),
      {
        kind: "patch",
        payload: {
          name: "Senior Coordinator",
          description: null,
          status: "inactive",
          permission_ids: [PERM_1_ID],
        },
      }
    )
  })

  it("calls all seven permissions/roles APIs with institute context and strict bodies", async () => {
    const requests: Array<{
      method: string
      url: string
      params: unknown
      data: unknown
      instituteHeader: unknown
    }> = []

    const perm1 = makePermission()
    const perm2 = makePermission({
      id: PERM_2_ID,
      key: "branches.manage",
      description: "Manage branches",
    })
    const roleCustom = makeRole({ permissions: [perm1] })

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
      const parsedData =
        typeof config.data === "string" ? JSON.parse(config.data) : config.data
      requests.push({
        method: (config.method ?? "get").toUpperCase(),
        url: config.url ?? "",
        params: config.params,
        data: parsedData,
        instituteHeader: config.headers?.get?.("X-Institute-Id"),
      })

      if (config.url?.endsWith("/permissions") && config.method === "get") {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: {
            data: {
              modules: [{ module: "branches", permissions: [perm1, perm2] }],
              permissions: [perm1, perm2],
            },
          },
        } as AxiosResponse
      }

      if (config.url?.endsWith("/roles") && config.method === "get") {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: { data: { roles: [roleCustom] } },
        } as AxiosResponse
      }

      return {
        status:
          config.method === "post" && config.url?.endsWith("/roles") ? 201 : 200,
        statusText: "OK",
        headers: {},
        config,
        data: { data: { role: roleCustom } },
      } as AxiosResponse
    }

    http.defaults.adapter = mockAdapter

    const catalog = await getPermissionsCatalog(INST_A_ID)
    assert.equal(catalog.modules.length, 1)
    assert.equal(catalog.permissions.length, 2)

    const listed = await listRoles(INST_A_ID, { status: "active" })
    assert.equal(listed.length, 1)

    const detail = await getRoleDetails(INST_A_ID, ROLE_CUSTOM_ID)
    assert.equal(detail.id, ROLE_CUSTOM_ID)

    await createRole(INST_A_ID, {
      name: "Branch Coordinator",
      permission_ids: [PERM_1_ID],
    })
    await updateRole(INST_A_ID, ROLE_CUSTOM_ID, { description: null })
    await replaceRolePermissions(INST_A_ID, ROLE_CUSTOM_ID, {
      permission_ids: [PERM_1_ID, PERM_2_ID],
    })
    await archiveRole(INST_A_ID, ROLE_CUSTOM_ID)

    assert.equal(requests.length, 7)
    for (const req of requests) {
      assert.equal(req.instituteHeader, INST_A_ID)
    }

    assert.deepEqual(requests[1], {
      method: "GET",
      url: `/institutes/${INST_A_ID}/roles`,
      params: { status: "active" },
      data: undefined,
      instituteHeader: INST_A_ID,
    })
    assert.deepEqual(requests[4].data, { description: null })
    assert.deepEqual(requests[5], {
      method: "PUT",
      url: `/institutes/${INST_A_ID}/roles/${ROLE_CUSTOM_ID}/permissions`,
      params: undefined,
      data: { permission_ids: [PERM_1_ID, PERM_2_ID] },
      instituteHeader: INST_A_ID,
    })
    assert.equal(
      requests[6].url,
      `/institutes/${INST_A_ID}/roles/${ROLE_CUSTOM_ID}/archive`
    )
    assert.equal(requests[6].data, undefined)
  })

  it("enforces predefined role protection, Administrator protection, delegation authority, and subscription checks", () => {
    const customActive = makeRole({ id: ROLE_CUSTOM_ID, system_key: null, status: "active" })
    const customArchived = makeRole({ id: ROLE_CUSTOM_ID, system_key: null, status: "archived" })
    const receptionist = makeRole({
      id: ROLE_RECEPT_ID,
      name: "Receptionist",
      system_key: "receptionist",
      status: "active",
    })
    const administrator = makeRole({
      id: ROLE_ADMIN_ID,
      name: "Administrator",
      system_key: "administrator",
      status: "active",
    })

    // members.manage only => read-only access
    const readOnlyCaps = resolveRoleCapabilities({
      auth: makeAuth({ effective_permissions: ["members.manage"] }),
      institute: makeInstitute(),
    })
    assert.equal(readOnlyCaps.canRead, true)
    assert.equal(readOnlyCaps.canManage, false)
    assert.equal(readOnlyCaps.canCreateRole, false)
    assert.equal(readOnlyCaps.canEditOrCustomizeRole(customActive), false)
    assert.equal(readOnlyCaps.canArchiveRole(customActive), false)

    // roles.manage non-owner => can manage custom, customize non-admin predefined, protected on admin & archived
    const managerCaps = resolveRoleCapabilities({
      auth: makeAuth({
        is_owner: false,
        effective_permissions: ["roles.manage", "branches.read"],
      }),
      institute: makeInstitute(),
    })
    assert.equal(managerCaps.canCreateRole, true)
    assert.equal(managerCaps.canEditRoleDetails(customActive), true)
    assert.equal(managerCaps.canCustomizeRolePermissions(customActive), true)
    assert.equal(managerCaps.canArchiveRole(customActive), true)

    assert.equal(managerCaps.canEditRoleDetails(receptionist), false)
    assert.equal(managerCaps.canCustomizeRolePermissions(receptionist), true)
    assert.equal(managerCaps.canArchiveRole(receptionist), false)

    assert.equal(managerCaps.canEditRoleDetails(administrator), false)
    assert.equal(managerCaps.canCustomizeRolePermissions(administrator), false)
    assert.equal(managerCaps.canArchiveRole(administrator), false)

    assert.equal(managerCaps.canEditOrCustomizeRole(customArchived), false)
    assert.equal(managerCaps.canArchiveRole(customArchived), false)

    assert.equal(managerCaps.canAssignPermissionKey("branches.read"), true)
    assert.equal(managerCaps.canAssignPermissionKey("employees.manage"), false)

    // Unsubscribed institute blocks mutations even for owner
    const unsubscribedOwnerCaps = resolveRoleCapabilities({
      auth: makeAuth({ is_owner: true, effective_permissions: [] }),
      institute: makeInstitute({
        workspace_state: {
          subscription_status: "expired",
          crm_dashboard_access: true,
          business_operations_enabled: false,
        },
      }),
    })
    assert.equal(unsubscribedOwnerCaps.canRead, true)
    assert.equal(unsubscribedOwnerCaps.canCreateRole, false)
    assert.equal(unsubscribedOwnerCaps.canEditOrCustomizeRole(customActive), false)
    assert.equal(unsubscribedOwnerCaps.canArchiveRole(customActive), false)
  })

  it("isolates role/catalog caches by institute UUID and invalidates + refetches authorization after mutations", async () => {
    const roleKeyA = roleQueryKeys.list(INST_A_ID, { status: "active" })
    const catalogKeyA = roleQueryKeys.catalog(INST_A_ID)
    assert.equal(isQueryForOtherInstitute(roleKeyA, INST_A_ID), false)
    assert.equal(isQueryForOtherInstitute(roleKeyA, INST_B_ID), true)
    assert.equal(isQueryForOtherInstitute(catalogKeyA, INST_B_ID), true)

    const queryClient = new QueryClient()
    const role = makeRole()
    const events: string[] = []

    const origInvalidate = queryClient.invalidateQueries.bind(queryClient)
    const origRefetch = queryClient.refetchQueries.bind(queryClient)

    queryClient.invalidateQueries = async (filters) => {
      events.push(`invalidate:${JSON.stringify(filters?.queryKey)}`)
      return origInvalidate(filters)
    }
    queryClient.refetchQueries = async (filters) => {
      events.push(`refetch:${JSON.stringify(filters?.queryKey)}`)
      return origRefetch(filters)
    }

    await refreshRoleRelatedQueries(queryClient, INST_A_ID, role)

    assert.deepEqual(
      queryClient.getQueryData(roleQueryKeys.detail(INST_A_ID, role.id)),
      role
    )

    const authKey = instituteQueryKeys.scoped(INST_A_ID, "me", "authorization")
    assert.ok(
      events.includes(`invalidate:${JSON.stringify(roleQueryKeys.root(INST_A_ID))}`)
    )
    assert.ok(events.includes(`invalidate:${JSON.stringify(authKey)}`))
    assert.ok(events.includes(`refetch:${JSON.stringify(authKey)}`))
  })

  it("maps documented role & permission error codes cleanly", () => {
    const protectedErr = new HttpError("msg", {
      status: 403,
      code: "SYSTEM_ROLE_PROTECTED",
    })
    assert.equal(isRolePermissionError(protectedErr), true)
    assert.match(getRoleErrorMessage(protectedErr), /administrator|predefined/i)

    const escalationErr = new HttpError("msg", {
      status: 403,
      code: "PRIVILEGE_ESCALATION",
    })
    assert.equal(isRolePermissionError(escalationErr), true)
    assert.match(getRoleErrorMessage(escalationErr), /authority/i)

    const inUseErr = new HttpError("msg", {
      status: 409,
      code: "ROLE_IN_USE",
    })
    assert.match(getRoleErrorMessage(inUseErr), /active members/i)
  })
})
