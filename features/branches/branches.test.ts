import assert from "node:assert/strict"
import { afterEach, describe, it } from "node:test"
import { QueryClient } from "@tanstack/react-query"
import type { AxiosAdapter, AxiosResponse } from "axios"

import {
  getSelfAuthorization,
  type InstituteWithMembership,
  type SelfAuthorizationResult,
} from "@/features/institutes"
import { instituteQueryKeys } from "@/features/institutes/keys"
import { isQueryForOtherInstitute } from "@/features/institutes/service"
import { subscriptionQueryKeys, type ResourceUsageMetric } from "@/features/subscriptions"
import {
  HttpError,
  configureHttpAuth,
  configureHttpInstitute,
  http,
} from "@/lib/http"

import {
  activateBranch,
  archiveBranch,
  createBranch,
  deactivateBranch,
  getBranchDetails,
  listBranches,
  setDefaultBranch,
  updateBranch,
} from "./api"
import {
  getBranchErrorMessage,
  isBranchPermissionError,
  isReplacementRequiredError,
} from "./errors"
import { refreshBranchRelatedQueries } from "./hooks/use-branch-mutations"
import { branchQueryKeys } from "./keys"
import { resolveBranchMutationEligibility } from "./permissions"
import {
  branchFormSchema,
  toCreateBranchPayload,
  toUpdateBranchPayload,
} from "./schema"
import type { InstituteBranch } from "./types"

const INST_A_ID = "11111111-1111-4111-8111-111111111111"
const INST_B_ID = "22222222-2222-4222-8222-222222222222"
const BRANCH_1_ID = "33333333-3333-4333-8333-333333333333"
const BRANCH_2_ID = "44444444-4444-4444-8444-444444444444"
const MEMBER_ID = "55555555-5555-4555-8555-555555555555"
const OWNER_ID = "66666666-6666-4666-8666-666666666666"

function makeBranch(overrides?: Partial<InstituteBranch>): InstituteBranch {
  return {
    id: BRANCH_1_ID,
    institute_id: INST_A_ID,
    code: "MAIN",
    name: "Main Branch",
    email: "main@example.com",
    phone: "+919876543210",
    address: "College Road",
    city: "Nashik",
    state: "Maharashtra",
    postal_code: "422005",
    is_default: true,
    status: "active",
    created_at: "2026-12-04T09:00:00Z",
    updated_at: "2026-12-04T09:00:00Z",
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
    effective_permissions: ["branches.read", "branches.manage"],
    permissions: [],
    branch_access: {
      branch_access_type: "all",
      is_all_branches: true,
      branch_ids: [BRANCH_1_ID, BRANCH_2_ID],
      branches: [
        {
          id: BRANCH_1_ID,
          code: "MAIN",
          name: "Main Branch",
          is_default: true,
          status: "active",
        },
        {
          id: BRANCH_2_ID,
          code: "CR",
          name: "College Road",
          is_default: false,
          status: "active",
        },
      ],
    },
    ...overrides,
  }
}

function makeUsageMetric(
  overrides?: Partial<ResourceUsageMetric>
): ResourceUsageMetric {
  return {
    feature_key: "branches.limit",
    feature_name: "Branches",
    entitlement_scope: "institute",
    unit: "branches",
    is_enabled: true,
    used: 2,
    limit_value: 5,
    remaining: 3,
    unlimited: false,
    exceeded: false,
    tracked: true,
    source: "plan",
    ...overrides,
  }
}

describe("FE-06 Branch Management", () => {
  const originalAdapter = http.defaults.adapter

  afterEach(() => {
    http.defaults.adapter = originalAdapter
    configureHttpAuth(null)
    configureHttpInstitute(null)
  })

  it("validates branch form inputs and normalizes create/patch payloads strictly", () => {
    const validForm = branchFormSchema.safeParse({
      name: "  College Road Branch  ",
      email: "  Branch@Example.COM ",
      phone: "+91 (987) 654-3210",
      address: "  College Road ",
      city: "Nashik",
      state: "Maharashtra",
      postal_code: "422005",
    })
    assert.equal(validForm.success, true)
    if (!validForm.success) return

    const createPayload = toCreateBranchPayload(validForm.data)
    assert.deepEqual(createPayload, {
      name: "College Road Branch",
      email: "branch@example.com",
      phone: "+919876543210",
      address: "College Road",
      city: "Nashik",
      state: "Maharashtra",
      postal_code: "422005",
    })

    const minimalCreate = toCreateBranchPayload({
      name: "East Campus",
      email: "",
      phone: "",
      address: "",
      city: "",
      state: "",
      postal_code: "",
    })
    assert.deepEqual(minimalCreate, { name: "East Campus" })

    const invalidPhone = branchFormSchema.safeParse({
      name: "East Campus",
      email: "",
      phone: "9876543210",
      address: "",
      city: "",
      state: "",
      postal_code: "",
    })
    assert.equal(invalidPhone.success, false)

    const initial = makeBranch()
    const unchangedPatch = toUpdateBranchPayload(
      {
        name: "Main Branch",
        email: "main@example.com",
        phone: "+919876543210",
        address: "College Road",
        city: "Nashik",
        state: "Maharashtra",
        postal_code: "422005",
      },
      initial
    )
    assert.equal(unchangedPatch, null)

    const clearedPatch = toUpdateBranchPayload(
      {
        name: "Main Campus",
        email: "",
        phone: "+91 98765-43210",
        address: "College Road",
        city: "",
        state: "Maharashtra",
        postal_code: "422005",
      },
      initial
    )
    assert.deepEqual(clearedPatch, {
      name: "Main Campus",
      email: null,
      city: null,
    })
  })

  it("calls all eight branch endpoints and me/authorization with institute context", async () => {
    const requests: Array<{
      method: string
      url: string
      params: unknown
      data: unknown
      instituteHeader: unknown
    }> = []

    const branch1 = makeBranch()
    const branch2 = makeBranch({
      id: BRANCH_2_ID,
      code: "CR",
      name: "College Road",
      is_default: false,
    })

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

      if (config.url?.endsWith("/me/authorization")) {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: { data: makeAuth() },
        } as AxiosResponse
      }

      if (config.method === "get" && config.url?.endsWith("/branches")) {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: {
            data: { branches: [branch1, branch2] },
            pagination: { total: 2, limit: 25, offset: 0 },
          },
        } as AxiosResponse
      }

      return {
        status: config.method === "post" && config.url?.endsWith("/branches") ? 201 : 200,
        statusText: "OK",
        headers: {},
        config,
        data: { data: { branch: branch2 } },
      } as AxiosResponse
    }

    http.defaults.adapter = mockAdapter

    const auth = await getSelfAuthorization(INST_A_ID)
    assert.equal(auth.institute_id, INST_A_ID)

    const list = await listBranches(INST_A_ID, {
      status: "active",
      limit: 25,
      offset: 0,
    })
    assert.equal(list.data.branches.length, 2)
    assert.equal(list.pagination.total, 2)

    const detail = await getBranchDetails(INST_A_ID, BRANCH_2_ID)
    assert.equal(detail.id, BRANCH_2_ID)

    await createBranch(INST_A_ID, { name: "College Road", city: "Nashik" })
    await updateBranch(INST_A_ID, BRANCH_2_ID, { email: null })
    await deactivateBranch(INST_A_ID, BRANCH_1_ID, {
      replacement_branch_id: BRANCH_2_ID,
    })
    await activateBranch(INST_A_ID, BRANCH_2_ID)
    await archiveBranch(INST_A_ID, BRANCH_1_ID, {
      replacement_branch_id: BRANCH_2_ID,
    })
    await setDefaultBranch(INST_A_ID, BRANCH_2_ID)

    assert.equal(requests.length, 9)
    for (const req of requests) {
      assert.equal(req.instituteHeader, INST_A_ID)
    }

    assert.deepEqual(requests[1], {
      method: "GET",
      url: `/institutes/${INST_A_ID}/branches`,
      params: { status: "active", limit: 25, offset: 0 },
      data: undefined,
      instituteHeader: INST_A_ID,
    })
    assert.deepEqual(requests[4].data, { email: null })
    assert.deepEqual(requests[5].data, {
      replacement_branch_id: BRANCH_2_ID,
    })
    assert.equal(requests[6].data, undefined)
    assert.equal(requests[8].url, `/institutes/${INST_A_ID}/branches/${BRANCH_2_ID}/set-default`)
  })

  it("enforces permissions, branch scope, subscription eligibility, usage limits, and lifecycle rules", () => {
    const activeDefault = makeBranch({ id: BRANCH_1_ID, is_default: true, status: "active" })
    const activeSecondary = makeBranch({ id: BRANCH_2_ID, is_default: false, status: "active" })
    const inactiveSecondary = makeBranch({ id: BRANCH_2_ID, is_default: false, status: "inactive" })
    const archivedBranch = makeBranch({ id: BRANCH_2_ID, is_default: false, status: "archived" })

    const readOnlyCaps = resolveBranchMutationEligibility({
      auth: makeAuth({ effective_permissions: ["branches.read"] }),
      institute: makeInstitute(),
    })
    assert.equal(readOnlyCaps.canRead, true)
    assert.equal(readOnlyCaps.canManage, false)
    assert.equal(readOnlyCaps.canCreateBranch, false)
    assert.equal(readOnlyCaps.canEditBranch(activeSecondary), false)

    const noAccessCaps = resolveBranchMutationEligibility({
      auth: makeAuth({ effective_permissions: [] }),
      institute: makeInstitute(),
    })
    assert.equal(noAccessCaps.canRead, false)
    assert.equal(noAccessCaps.canManage, false)

    // Selected-branch manager: can edit/deactivate/archive non-default assigned branch,
    // cannot create, cannot set default, cannot deactivate/archive default, cannot mutate unassigned.
    const selectedCaps = resolveBranchMutationEligibility({
      auth: makeAuth({
        effective_permissions: ["branches.manage"],
        branch_access: {
          branch_access_type: "selected",
          is_all_branches: false,
          branch_ids: [BRANCH_2_ID],
          branches: [],
        },
      }),
      institute: makeInstitute(),
    })
    assert.equal(selectedCaps.canRead, true)
    assert.equal(selectedCaps.canCreateBranch, false)
    assert.equal(selectedCaps.canSetDefaultBranch, false)
    assert.equal(selectedCaps.canEditBranch(activeSecondary), true)
    assert.equal(selectedCaps.canEditBranch(activeDefault), false)
    assert.equal(selectedCaps.canActivateBranch(inactiveSecondary), true)
    assert.equal(selectedCaps.canEditBranch(archivedBranch), false)
    assert.equal(selectedCaps.canActivateBranch(archivedBranch), false)

    // Owner cannot bypass unsubscribed / inactive institute / usage limit.
    const unsubscribedOwnerCaps = resolveBranchMutationEligibility({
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
    assert.equal(unsubscribedOwnerCaps.canCreateBranch, false)
    assert.equal(unsubscribedOwnerCaps.canEditBranch(activeSecondary), false)

    const limitExceededCaps = resolveBranchMutationEligibility({
      auth: makeAuth({ is_owner: true }),
      institute: makeInstitute(),
      branchUsageMetric: makeUsageMetric({
        used: 1,
        limit_value: 1,
        remaining: 0,
        exceeded: true,
      }),
    })
    assert.equal(limitExceededCaps.canCreateBranch, false)
    assert.equal(limitExceededCaps.canEditBranch(activeSecondary), true)
    assert.equal(limitExceededCaps.canMakeDefaultBranch(activeSecondary), true)
    assert.equal(limitExceededCaps.canDeactivateBranch(activeDefault), true)
    assert.equal(limitExceededCaps.canArchiveBranch(archivedBranch), false)
  })

  it("isolates branch query caches by institute UUID and refreshes affected queries after mutation", async () => {
    const keyA = branchQueryKeys.list(INST_A_ID, { status: "active" })
    const keyB = branchQueryKeys.list(INST_B_ID, { status: "active" })
    assert.equal(isQueryForOtherInstitute(keyA, INST_A_ID), false)
    assert.equal(isQueryForOtherInstitute(keyA, INST_B_ID), true)
    assert.equal(isQueryForOtherInstitute(keyB, INST_A_ID), true)

    const queryClient = new QueryClient()
    const branch = makeBranch()
    const invalidated: unknown[] = []
    const origInvalidate = queryClient.invalidateQueries.bind(queryClient)
    queryClient.invalidateQueries = async (filters) => {
      invalidated.push(filters?.queryKey)
      return origInvalidate(filters)
    }

    await refreshBranchRelatedQueries(queryClient, INST_A_ID, branch)

    assert.deepEqual(
      queryClient.getQueryData(branchQueryKeys.detail(INST_A_ID, branch.id)),
      branch
    )
    assert.equal(invalidated.length, 3)
    assert.deepEqual(invalidated[0], branchQueryKeys.root(INST_A_ID))
    assert.deepEqual(
      invalidated[1],
      instituteQueryKeys.scoped(INST_A_ID, "me", "authorization")
    )
    assert.deepEqual(invalidated[2], subscriptionQueryKeys.all)
  })

  it("maps documented branch error codes cleanly", () => {
    const replacementErr = new HttpError("msg", {
      status: 409,
      code: "DEFAULT_BRANCH_REPLACEMENT_REQUIRED",
    })
    assert.equal(isReplacementRequiredError(replacementErr), true)
    assert.match(
      getBranchErrorMessage(replacementErr),
      /replacement branch/i
    )

    const deniedErr = new HttpError("msg", {
      status: 403,
      code: "BRANCH_ACCESS_DENIED",
    })
    assert.equal(isBranchPermissionError(deniedErr), true)
    assert.match(getBranchErrorMessage(deniedErr), /branch scope/i)

    const limitErr = new HttpError("msg", {
      status: 403,
      code: "ENTITLEMENT_LIMIT_EXCEEDED",
    })
    assert.match(getBranchErrorMessage(limitErr), /limit reached/i)
  })
})
