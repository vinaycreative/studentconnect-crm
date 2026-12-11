import assert from "node:assert/strict"
import { afterEach, describe, it } from "node:test"
import { QueryClient } from "@tanstack/react-query"
import type { AxiosAdapter, AxiosResponse } from "axios"

import {
  acceptInvitation,
  inspectInvitation,
} from "@/features/auth/api"
import {
  getSafeRedirectTarget,
  isInvitationNextPath,
} from "@/features/auth/components/login-form"
import {
  getInvitationAcceptErrorMessage,
  getInvitationInspectErrorMessage,
} from "@/features/auth/errors"
import { isInvitationToken } from "@/features/auth/schema"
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
  archiveMember,
  assignMemberRole,
  createMember,
  deactivateMember,
  getMemberBranchAccess,
  getMemberDetails,
  getMemberPermissions,
  getMemberRoles,
  inviteMember,
  listInvitations,
  listMembers,
  reactivateMember,
  replaceMemberBranchAccess,
  replaceMemberRoles,
  resendInvitation,
  revokeInvitation,
  revokeMemberRole,
  updateMember,
} from "./api"
import { getMemberErrorMessage, isMemberPermissionError } from "./errors"
import { refreshMemberRelatedQueries } from "./hooks/use-member-mutations"
import { memberQueryKeys } from "./keys"
import { resolveMemberCapabilities } from "./permissions"
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  isValidPastOrTodayUtcDate,
  memberFormSchema,
  replaceMemberBranchesPayloadSchema,
  toCreateMemberPayload,
  toUpdateMemberProfilePayload,
} from "./schema"
import type {
  InstituteMemberDetail,
  InstituteMemberInvitation,
  InstituteRoleWithPermissions,
} from "./types"

const INST_A_ID = "11111111-1111-4111-8111-111111111111"
const INST_B_ID = "22222222-2222-4222-8222-222222222222"
const MEMBER_OWNER_ID = "33333333-3333-4333-8333-333333333333"
const MEMBER_STAFF_ID = "44444444-4444-4444-8444-444444444444"
const INVITE_ID = "55555555-5555-4555-8555-555555555555"
const ROLE_RECEPT_ID = "66666666-6666-4666-8666-666666666666"
const ROLE_ADMIN_ID = "77777777-7777-4777-8777-777777777777"
const BRANCH_1_ID = "88888888-8888-4888-8888-888888888888"
const BRANCH_2_ID = "99999999-9999-4999-8999-999999999999"
const AUTH_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const SESSION_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const PERM_1_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"
const PERM_2_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd"

function makeInvitation(
  overrides?: Partial<InstituteMemberInvitation>,
): InstituteMemberInvitation {
  return {
    id: INVITE_ID,
    institute_id: INST_A_ID,
    member_id: MEMBER_STAFF_ID,
    email: "anita@example.com",
    status: "pending",
    invited_by_member_id: MEMBER_OWNER_ID,
    sent_at: "2026-12-09T10:05:00Z",
    expires_at: "2026-12-10T10:05:00Z",
    accepted_at: null,
    accepted_auth_id: null,
    revoked_at: null,
    revoked_by_member_id: null,
    created_at: "2026-12-09T10:05:00Z",
    updated_at: "2026-12-09T10:05:00Z",
    ...overrides,
  }
}

function makeMember(
  overrides?: Partial<InstituteMemberDetail>,
): InstituteMemberDetail {
  return {
    id: MEMBER_STAFF_ID,
    institute_id: INST_A_ID,
    auth_id: null,
    first_name: "Anita",
    last_name: "Patil",
    email: "anita@example.com",
    phone: "+919876543210",
    avatar_url: null,
    date_of_birth: null,
    gender: null,
    address: null,
    branch_access_type: "selected",
    notification_preferences: {},
    status: "active",
    created_at: "2026-12-09T10:00:00Z",
    updated_at: "2026-12-09T10:00:00Z",
    is_owner: false,
    has_crm_access: false,
    roles: [],
    assigned_branch_ids: [BRANCH_1_ID],
    latest_invitation: null,
    ...overrides,
  }
}

function makeInstitute(
  overrides?: Partial<InstituteWithMembership>,
): InstituteWithMembership {
  return {
    id: INST_A_ID,
    owner_member_id: MEMBER_OWNER_ID,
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
      id: MEMBER_OWNER_ID,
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
  overrides?: Partial<SelfAuthorizationResult>,
): SelfAuthorizationResult {
  return {
    institute_id: INST_A_ID,
    member_id: MEMBER_OWNER_ID,
    is_owner: false,
    roles: [],
    effective_permissions: [
      "members.read",
      "members.manage",
      "members.invite",
      "roles.manage",
      "branches.read",
    ],
    permissions: [],
    branch_access: {
      branch_access_type: "all",
      is_all_branches: true,
      branch_ids: [BRANCH_1_ID, BRANCH_2_ID],
      branches: [],
    },
    ...overrides,
  }
}

function makeRole(
  overrides?: Partial<InstituteRoleWithPermissions>,
): InstituteRoleWithPermissions {
  return {
    id: ROLE_RECEPT_ID,
    institute_id: INST_A_ID,
    name: "Receptionist",
    description: null,
    system_key: "receptionist",
    status: "active",
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
    permissions: [
      {
        id: PERM_1_ID,
        key: "members.read",
        module: "members",
        description: null,
      },
    ],
    ...overrides,
  }
}

describe("FE-10 Members & Invitations Management", () => {
  const originalAdapter = http.defaults.adapter

  afterEach(() => {
    http.defaults.adapter = originalAdapter
    configureHttpAuth(null)
    configureHttpInstitute(null)
  })

  it("validates member form inputs, calendar dates, and builds strict create/patch payloads", () => {
    assert.equal(isValidPastOrTodayUtcDate("2000-02-29"), true)
    assert.equal(isValidPastOrTodayUtcDate("2025-02-29"), false)
    assert.equal(isValidPastOrTodayUtcDate("2099-01-01"), false)

    const validForm = memberFormSchema.safeParse({
      first_name: "  Anita  ",
      last_name: "  Patil ",
      email: "  ANITA@EXAMPLE.COM ",
      phone: "+91 98765-43210",
      avatar_url: "",
      date_of_birth: "1998-05-14",
      gender: "Female",
      address: "MG Road",
      branch_access_type: "selected",
      branch_ids: [BRANCH_1_ID, BRANCH_1_ID],
      role_ids: [ROLE_RECEPT_ID],
      ...DEFAULT_NOTIFICATION_PREFERENCES,
      quiet_hours_start: "",
      quiet_hours_end: "",
    })
    assert.equal(validForm.success, true)
    if (!validForm.success) return

    const createPayload = toCreateMemberPayload(validForm.data, {
      includeRoleIds: true,
    })
    assert.deepEqual(createPayload, {
      first_name: "Anita",
      last_name: "Patil",
      email: "anita@example.com",
      phone: "+919876543210",
      date_of_birth: "1998-05-14",
      gender: "Female",
      address: "MG Road",
      branch_access_type: "selected",
      branch_ids: [BRANCH_1_ID],
      role_ids: [ROLE_RECEPT_ID],
    })

    const initial = makeMember()
    // Unchanged profile => null
    assert.equal(
      toUpdateMemberProfilePayload(
        {
          first_name: "Anita",
          last_name: "Patil",
          email: "anita@example.com",
          phone: "+919876543210",
          avatar_url: "",
          date_of_birth: "",
          gender: "",
          address: "",
          branch_access_type: "selected",
          branch_ids: [BRANCH_1_ID],
          role_ids: [],
          ...DEFAULT_NOTIFICATION_PREFERENCES,
          quiet_hours_start: "",
          quiet_hours_end: "",
        },
        initial,
      ),
      null,
    )

    // Clearing optional email/last_name sends explicit null, never empty string
    const patch = toUpdateMemberProfilePayload(
      {
        first_name: "Anita",
        last_name: "",
        email: "",
        phone: "+91 (98765) 43211",
        avatar_url: "",
        date_of_birth: "",
        gender: "",
        address: "",
        branch_access_type: "all",
        branch_ids: [],
        role_ids: [],
        ...DEFAULT_NOTIFICATION_PREFERENCES,
        marketing_enabled: true,
        quiet_hours_start: "22:00",
        quiet_hours_end: "07:00",
      },
      initial,
    )
    assert.deepEqual(patch, {
      last_name: null,
      email: null,
      phone: "+919876543211",
      notification_preferences: {
        ...DEFAULT_NOTIFICATION_PREFERENCES,
        marketing_enabled: true,
        quiet_hours_start: "22:00",
        quiet_hours_end: "07:00",
      },
    })

    const invalidAllBranches = replaceMemberBranchesPayloadSchema.safeParse({
      branch_access_type: "all",
      branch_ids: [BRANCH_1_ID],
    })
    assert.equal(invalidAllBranches.success, false)
  })

  it("calls all member, invitation, and permissions.md member role/branch APIs with institute context", async () => {
    const requests: Array<{
      method: string
      url: string
      params: unknown
      data: unknown
      instituteHeader: unknown
    }> = []

    const member = makeMember()
    const invitation = makeInvitation()
    const role = makeRole()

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

      const url = config.url ?? ""
      const method = (config.method ?? "get").toUpperCase()

      if (url.endsWith("/members") && method === "GET") {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: {
            data: { members: [member] },
            pagination: { total: 1, limit: 20, offset: 0 },
          },
        } as AxiosResponse
      }

      if (url.endsWith("/invitations") && method === "GET") {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: {
            data: { invitations: [invitation] },
            pagination: { total: 1, limit: 20, offset: 0 },
          },
        } as AxiosResponse
      }

      if (url.endsWith("/invite") || url.endsWith("/resend") || url.endsWith("/revoke")) {
        return {
          status: url.endsWith("/invite") ? 201 : 200,
          statusText: "OK",
          headers: {},
          config,
          data: { data: { invitation } },
        } as AxiosResponse
      }

      if (url.endsWith("/roles") && method === "GET") {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: {
            data: {
              institute_id: INST_A_ID,
              member_id: MEMBER_STAFF_ID,
              member_status: "active",
              is_owner: false,
              roles: [role],
            },
          },
        } as AxiosResponse
      }

      if (
        url.endsWith("/permissions") ||
        (url.includes("/roles") && method !== "GET")
      ) {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: {
            data: {
              institute_id: INST_A_ID,
              member_id: MEMBER_STAFF_ID,
              member_status: "active",
              is_owner: false,
              branch_access_type: "selected",
              roles: [role],
              effective_permissions: ["members.read"],
              permissions: role.permissions,
            },
          },
        } as AxiosResponse
      }

      if (url.endsWith("/branches")) {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: {
            data: {
              institute_id: INST_A_ID,
              member_id: MEMBER_STAFF_ID,
              is_owner: false,
              branch_access_type: "selected",
              effective_branch_access_type: "selected",
              assigned_branch_ids: [BRANCH_1_ID],
              authorized_branches: [
                {
                  id: BRANCH_1_ID,
                  code: "MAIN",
                  name: "Main",
                  is_default: true,
                  status: "active",
                },
              ],
            },
          },
        } as AxiosResponse
      }

      return {
        status: method === "POST" && url.endsWith("/members") ? 201 : 200,
        statusText: "OK",
        headers: {},
        config,
        data: { data: { member } },
      } as AxiosResponse
    }

    http.defaults.adapter = mockAdapter

    await listMembers(INST_A_ID, {
      search: "  anita ",
      has_auth: false,
      invitation_status: "none",
      limit: 20,
      offset: 0,
    })
    await getMemberDetails(INST_A_ID, MEMBER_STAFF_ID)
    await createMember(INST_A_ID, {
      first_name: "Anita",
      branch_access_type: "selected",
      branch_ids: [BRANCH_1_ID],
    })
    await updateMember(INST_A_ID, MEMBER_STAFF_ID, { address: null })
    await deactivateMember(INST_A_ID, MEMBER_STAFF_ID)
    await reactivateMember(INST_A_ID, MEMBER_STAFF_ID)
    await archiveMember(INST_A_ID, MEMBER_STAFF_ID)
    await listInvitations(INST_A_ID, { status: "pending", limit: 20, offset: 0 })
    await inviteMember(INST_A_ID, MEMBER_STAFF_ID, {})
    await resendInvitation(INST_A_ID, INVITE_ID)
    await revokeInvitation(INST_A_ID, INVITE_ID)
    await getMemberRoles(INST_A_ID, MEMBER_STAFF_ID)
    await getMemberPermissions(INST_A_ID, MEMBER_STAFF_ID)
    await replaceMemberRoles(INST_A_ID, MEMBER_STAFF_ID, [ROLE_RECEPT_ID])
    await assignMemberRole(INST_A_ID, MEMBER_STAFF_ID, ROLE_RECEPT_ID)
    await revokeMemberRole(INST_A_ID, MEMBER_STAFF_ID, ROLE_RECEPT_ID)
    await getMemberBranchAccess(INST_A_ID, MEMBER_STAFF_ID)
    await replaceMemberBranchAccess(INST_A_ID, MEMBER_STAFF_ID, {
      branch_access_type: "all",
      branch_ids: [BRANCH_1_ID],
    })

    assert.equal(requests.length, 18)
    for (const req of requests) {
      assert.equal(req.instituteHeader, INST_A_ID)
    }

    assert.deepEqual(requests[0].params, {
      search: "anita",
      has_auth: false,
      invitation_status: "none",
      limit: 20,
      offset: 0,
    })
    assert.equal(
      requests[5].url,
      `/institutes/${INST_A_ID}/members/${MEMBER_STAFF_ID}/reactivate`,
    )
    assert.deepEqual(requests[15], {
      method: "DELETE",
      url: `/institutes/${INST_A_ID}/members/${MEMBER_STAFF_ID}/roles/${ROLE_RECEPT_ID}`,
      params: undefined,
      data: undefined,
      instituteHeader: INST_A_ID,
    })
    assert.deepEqual(requests[17].data, {
      branch_access_type: "all",
      branch_ids: [],
    })
  })

  it("inspects and accepts sc_inv_ tokens cleanly and preserves token across existing-account login", async () => {
    assert.equal(isInvitationToken("sc_inv_abc123"), true)
    assert.equal(isInvitationToken("owner_act_abc123"), false)
    assert.equal(isInvitationToken(null), false)

    const loginNext = "/activate?token=sc_inv_test_123"
    assert.equal(isInvitationNextPath(loginNext), true)
    assert.equal(getSafeRedirectTarget(loginNext), loginNext)
    assert.equal(getSafeRedirectTarget("/activate?token=owner_123"), "/dashboard")
    assert.equal(getSafeRedirectTarget("//evil.example"), "/dashboard")

    const sentHeaders: Array<{
      url: string
      authHeader: unknown
      instituteHeader: unknown
      body: unknown
    }> = []

    // Even when a stale/active bearer token exists in memory, new-account acceptance must NOT send Authorization.
    configureHttpAuth({
      getAccessToken: () => "existing-user-bearer",
      refreshAccessToken: async () => "existing-user-bearer",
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
      sentHeaders.push({
        url: config.url ?? "",
        authHeader: config.headers?.get?.("Authorization"),
        instituteHeader: config.headers?.get?.("X-Institute-Id"),
        body: parsedData,
      })

      if (config.url?.endsWith("/invitations/inspect")) {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: {
            data: {
              invitation: {
                id: INVITE_ID,
                institute_id: INST_A_ID,
                institute_name: "Bright Academy",
                member_id: MEMBER_STAFF_ID,
                member_first_name: "Anita",
                member_last_name: "Patil",
                email: "anita@example.com",
                status: "pending",
                expires_at: "2026-12-10T10:05:00Z",
              },
              account_exists: false,
              flow: "create_account",
            },
          },
        } as AxiosResponse
      }

      if (parsedData.password) {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: {
            data: {
              flow: "create_account",
              access_token: "new-access-token",
              token_type: "Bearer",
              expires_in: 900,
              refresh_token: "new-refresh-token",
              session: {
                id: SESSION_ID,
                auth_id: AUTH_ID,
                ip_address: null,
                user_agent: null,
                created_at: "2026-12-09T10:10:00Z",
                last_used_at: "2026-12-09T10:10:00Z",
                expires_at: "2027-01-09T10:10:00Z",
                revoked_at: null,
              },
              account: {
                id: AUTH_ID,
                email: "anita@example.com",
                phone: null,
                email_verified_at: "2026-12-09T10:10:00Z",
                phone_verified_at: null,
                status: "active",
                last_login_at: "2026-12-09T10:10:00Z",
                created_at: "2026-12-09T10:10:00Z",
                updated_at: "2026-12-09T10:10:00Z",
              },
              institute: makeInstitute(),
              member: makeMember({ auth_id: AUTH_ID, has_crm_access: true }),
              invitation: makeInvitation({
                status: "accepted",
                accepted_at: "2026-12-09T10:10:00Z",
                accepted_auth_id: AUTH_ID,
              }),
            },
          },
        } as AxiosResponse
      }

      return {
        status: 200,
        statusText: "OK",
        headers: {},
        config,
        data: {
          data: {
            flow: "link_existing_account",
            account: {
              id: AUTH_ID,
              email: "anita@example.com",
              phone: null,
              email_verified_at: "2026-12-09T09:00:00Z",
              phone_verified_at: null,
              status: "active",
              last_login_at: "2026-12-09T10:10:00Z",
              created_at: "2026-12-01T00:00:00Z",
              updated_at: "2026-12-09T10:10:00Z",
            },
            institute: makeInstitute(),
            member: makeMember({ auth_id: AUTH_ID, has_crm_access: true }),
            invitation: makeInvitation({
              status: "accepted",
              accepted_at: "2026-12-09T10:10:00Z",
              accepted_auth_id: AUTH_ID,
            }),
          },
        },
      } as AxiosResponse
    }

    http.defaults.adapter = mockAdapter

    const inspected = await inspectInvitation("sc_inv_test_123")
    assert.equal(inspected.flow, "create_account")

    const acceptedNew = await acceptInvitation({
      flow: "create_account",
      token: "sc_inv_test_123",
      password: "Password123",
    })
    assert.equal(acceptedNew.flow, "create_account")

    const acceptedExisting = await acceptInvitation({
      flow: "link_existing_account",
      token: "sc_inv_test_123",
    })
    assert.equal(acceptedExisting.flow, "link_existing_account")

    // Inspect and create_account must never attach Authorization or X-Institute-Id
    assert.equal(sentHeaders[0].authHeader, undefined)
    assert.equal(sentHeaders[0].instituteHeader, undefined)
    assert.equal(sentHeaders[1].authHeader, undefined)
    assert.equal(sentHeaders[1].instituteHeader, undefined)

    // link_existing_account attaches Bearer token without X-Institute-Id or password
    assert.equal(sentHeaders[2].authHeader, "Bearer existing-user-bearer")
    assert.equal(sentHeaders[2].instituteHeader, undefined)
    assert.deepEqual(sentHeaders[2].body, { token: "sc_inv_test_123" })
  })

  it("enforces owner protection, branch scope boundaries, delegation authority, and subscription rules", () => {
    const ownerMember = makeMember({
      id: MEMBER_OWNER_ID,
      is_owner: true,
      branch_access_type: "all",
      assigned_branch_ids: [],
      auth_id: AUTH_ID,
      has_crm_access: true,
    })
    const activeUnlinked = makeMember({ status: "active", auth_id: null })
    const inactiveMember = makeMember({ status: "inactive" })
    const archivedMember = makeMember({ status: "archived" })

    const lowRole = makeRole()
    const escalatedRole = makeRole({
      id: ROLE_ADMIN_ID,
      name: "Admin",
      permissions: [
        {
          id: PERM_2_ID,
          key: "employees.manage",
          module: "employees",
          description: null,
        },
      ],
    })

    // Non-owner manager with selected branch scope
    const nonOwnerManagerCaps = resolveMemberCapabilities({
      auth: makeAuth({
        is_owner: false,
        effective_permissions: [
          "members.read",
          "members.manage",
          "members.invite",
          "roles.manage",
        ],
        branch_access: {
          branch_access_type: "selected",
          is_all_branches: false,
          branch_ids: [BRANCH_1_ID],
          branches: [],
        },
      }),
      institute: makeInstitute(),
    })

    // Primary owner is protected against non-owner modifications
    assert.equal(nonOwnerManagerCaps.isOwnerProtectedTarget(ownerMember), true)
    assert.equal(nonOwnerManagerCaps.canEditMember(ownerMember), false)
    assert.equal(nonOwnerManagerCaps.canDeactivateMember(ownerMember), false)
    assert.equal(nonOwnerManagerCaps.canArchiveMember(ownerMember), false)
    assert.equal(nonOwnerManagerCaps.canManageMemberRoles(ownerMember), false)
    assert.equal(nonOwnerManagerCaps.canManageMemberBranches(ownerMember), false)

    // Active vs inactive vs archived rules
    assert.equal(nonOwnerManagerCaps.canEditMember(activeUnlinked), true)
    assert.equal(nonOwnerManagerCaps.canInviteMember(activeUnlinked), true)
    assert.equal(nonOwnerManagerCaps.canDeactivateMember(activeUnlinked), true)
    assert.equal(nonOwnerManagerCaps.canReactivateMember(inactiveMember), true)
    assert.equal(nonOwnerManagerCaps.canManageMemberRoles(inactiveMember), false)
    assert.equal(nonOwnerManagerCaps.canInviteMember(inactiveMember), false)
    assert.equal(nonOwnerManagerCaps.canEditMember(archivedMember), false)
    assert.equal(nonOwnerManagerCaps.canReactivateMember(archivedMember), false)
    assert.equal(nonOwnerManagerCaps.canArchiveMember(archivedMember), false)

    // Branch scope and delegation checks
    assert.equal(nonOwnerManagerCaps.hasAllBranchScope, false)
    assert.equal(nonOwnerManagerCaps.canAssignBranch(BRANCH_1_ID), true)
    assert.equal(nonOwnerManagerCaps.canAssignBranch(BRANCH_2_ID), false)
    assert.equal(nonOwnerManagerCaps.canDelegateRole(lowRole), true)
    assert.equal(nonOwnerManagerCaps.canDelegateRole(escalatedRole), false)

    // Unsubscribed institute blocks mutations even for primary owner
    const unsubscribedOwnerCaps = resolveMemberCapabilities({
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
    assert.equal(unsubscribedOwnerCaps.canCreateMember, false)
    assert.equal(unsubscribedOwnerCaps.canInviteMember(activeUnlinked), false)
  })

  it("isolates member/invitation caches by institute UUID and refetches authorization after mutations", async () => {
    const membersKeyA = memberQueryKeys.list(INST_A_ID, { limit: 20, offset: 0 })
    const invitesKeyA = memberQueryKeys.invitationsList(INST_A_ID, {
      limit: 20,
      offset: 0,
    })
    assert.equal(isQueryForOtherInstitute(membersKeyA, INST_A_ID), false)
    assert.equal(isQueryForOtherInstitute(membersKeyA, INST_B_ID), true)
    assert.equal(isQueryForOtherInstitute(invitesKeyA, INST_B_ID), true)

    const queryClient = new QueryClient()
    const member = makeMember()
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

    await refreshMemberRelatedQueries(queryClient, INST_A_ID, {
      updatedMember: member,
      includeInvitations: true,
      refreshAuthorization: true,
    })

    assert.deepEqual(
      queryClient.getQueryData(memberQueryKeys.detail(INST_A_ID, member.id)),
      member,
    )

    const authKey = instituteQueryKeys.scoped(INST_A_ID, "me", "authorization")
    assert.ok(
      events.includes(
        `invalidate:${JSON.stringify(memberQueryKeys.root(INST_A_ID))}`,
      ),
    )
    assert.ok(
      events.includes(
        `invalidate:${JSON.stringify(memberQueryKeys.invitationsRoot(INST_A_ID))}`,
      ),
    )
    assert.ok(events.includes(`invalidate:${JSON.stringify(authKey)}`))
    assert.ok(events.includes(`refetch:${JSON.stringify(authKey)}`))
  })

  it("maps member and invitation error codes cleanly", () => {
    const ownerErr = new HttpError("msg", {
      status: 403,
      code: "OWNER_PROTECTED",
    })
    assert.equal(isMemberPermissionError(ownerErr), true)
    assert.match(getMemberErrorMessage(ownerErr), /primary institute owner/i)

    const cooldownErr = new HttpError("msg", {
      status: 429,
      code: "INVITATION_RESEND_COOLDOWN",
    })
    assert.match(getMemberErrorMessage(cooldownErr), /wait before resending/i)

    assert.match(
      getInvitationInspectErrorMessage(
        new HttpError("msg", { status: 400, code: "INVITATION_EXPIRED" }),
      ),
      /expired/i,
    )
    assert.match(
      getInvitationInspectErrorMessage(
        new HttpError("msg", { status: 409, code: "INVITATION_REVOKED" }),
      ),
      /revoked/i,
    )
    assert.match(
      getInvitationInspectErrorMessage(
        new HttpError("msg", {
          status: 409,
          code: "INVITATION_ALREADY_ACCEPTED",
        }),
      ),
      /already been accepted/i,
    )
    assert.match(
      getInvitationAcceptErrorMessage(
        new HttpError("msg", { status: 403, code: "INVITATION_EMAIL_MISMATCH" }),
      ),
      /different email/i,
    )
  })
})
