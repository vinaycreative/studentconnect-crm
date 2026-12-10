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
  archiveSubject,
  createSubject,
  deactivateSubject,
  getSubjectDetails,
  listSubjects,
  reactivateSubject,
  updateSubject,
} from "./api"
import {
  getSubjectErrorCode,
  getSubjectErrorMessage,
  isSubjectConflictError,
  isSubjectPermissionError,
} from "./errors"
import { refreshSubjectQueries } from "./hooks/use-subject-mutations"
import { subjectQueryKeys } from "./keys"
import { resolveSubjectCapabilities } from "./permissions"
import {
  buildUpdateSubjectPatch,
  createSubjectPayloadSchema,
  listSubjectsParamsSchema,
  subjectFormSchema,
  toCreateSubjectPayload,
  updateSubjectPayloadSchema,
} from "./schema"
import type { AcademicSubject } from "./types"

const INST_A_ID = "11111111-1111-4111-8111-111111111111"
const INST_B_ID = "22222222-2222-4222-8222-222222222222"
const SUBJECT_1_ID = "33333333-3333-4333-8333-333333333333"
const SUBJECT_2_ID = "44444444-4444-4444-8444-444444444444"
const COURSE_1_ID = "55555555-5555-4555-8555-555555555555"
const MEMBER_ID = "66666666-6666-4666-8666-666666666666"
const BRANCH_ID = "77777777-7777-4777-8777-777777777777"

function makeSubject(overrides?: Partial<AcademicSubject>): AcademicSubject {
  return {
    id: SUBJECT_1_ID,
    institute_id: INST_A_ID,
    code: "SUB-001",
    name: "Mathematics",
    description: "Algebra and calculus",
    status: "active",
    created_at: "2026-12-10T03:00:00Z",
    updated_at: "2026-12-10T03:00:00Z",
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
    effective_permissions: [
      "academic.subjects.read",
      "academic.subjects.manage",
    ],
    permissions: [],
    branch_access: {
      branch_access_type: "all",
      is_all_branches: true,
      branch_ids: [BRANCH_ID],
      branches: [],
    },
    ...overrides,
  }
}

function makeAcademicEntitlement(isEnabled: boolean): EffectiveEntitlement {
  return {
    feature_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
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

function setupHttpContext(instituteId = INST_A_ID) {
  configureHttpAuth({
    getAccessToken: () => "scoped-token",
    refreshAccessToken: async () => "scoped-token",
  })
  configureHttpInstitute({
    getActiveInstituteId: () => instituteId,
    isTransitioning: () => false,
    getInstituteEpoch: () => 1,
    getRequestSignal: () => undefined,
  })
}

afterEach(() => {
  http.defaults.adapter = originalAdapter
  configureHttpAuth(null)
  configureHttpInstitute(null)
})

describe("FE-14 Subjects Management", () => {
  it("integrates all seven subject endpoints with institute scoping and no branch filter", async () => {
    setupHttpContext(INST_A_ID)
    const calls: Array<{
      method: string
      url: string
      params?: unknown
      body?: unknown
      header?: unknown
    }> = []

    const activeSubject = makeSubject({ code: "SUB-101", status: "active" })
    const updatedSubject = makeSubject({
      code: "SUB-101",
      name: "Applied Mathematics",
      description: null,
      status: "active",
    })
    const inactiveSubject = makeSubject({
      code: "SUB-101",
      name: "Applied Mathematics",
      description: null,
      status: "inactive",
    })
    const reactivatedSubject = makeSubject({
      code: "SUB-101",
      name: "Applied Mathematics",
      description: null,
      status: "active",
    })
    const archivedSubject = makeSubject({
      code: "SUB-101",
      name: "Applied Mathematics",
      description: null,
      status: "archived",
    })

    const mockAdapter: AxiosAdapter = async (config) => {
      const method = (config.method ?? "get").toUpperCase()
      const url = config.url ?? ""
      const parsedBody =
        typeof config.data === "string"
          ? (JSON.parse(config.data) as unknown)
          : config.data
      calls.push({
        method,
        url,
        params: config.params,
        body: parsedBody,
        header: config.headers?.get?.("X-Institute-Id"),
      })

      if (method === "GET" && url === `/institutes/${INST_A_ID}/subjects`) {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: {
            data: { subjects: [activeSubject] },
            pagination: { total: 1, limit: 20, offset: 0 },
          },
        } as AxiosResponse
      }

      if (
        method === "GET" &&
        url === `/institutes/${INST_A_ID}/subjects/${SUBJECT_1_ID}`
      ) {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: { data: { subject: activeSubject } },
        } as AxiosResponse
      }

      if (method === "POST" && url === `/institutes/${INST_A_ID}/subjects`) {
        return {
          status: 201,
          statusText: "Created",
          headers: {},
          config,
          data: { data: { subject: activeSubject } },
        } as AxiosResponse
      }

      if (
        method === "PATCH" &&
        url === `/institutes/${INST_A_ID}/subjects/${SUBJECT_1_ID}`
      ) {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: { data: { subject: updatedSubject } },
        } as AxiosResponse
      }

      if (
        method === "POST" &&
        url === `/institutes/${INST_A_ID}/subjects/${SUBJECT_1_ID}/deactivate`
      ) {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: { data: { subject: inactiveSubject } },
        } as AxiosResponse
      }

      if (
        method === "POST" &&
        url === `/institutes/${INST_A_ID}/subjects/${SUBJECT_1_ID}/reactivate`
      ) {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: { data: { subject: reactivatedSubject } },
        } as AxiosResponse
      }

      if (
        method === "POST" &&
        url === `/institutes/${INST_A_ID}/subjects/${SUBJECT_1_ID}/archive`
      ) {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: { data: { subject: archivedSubject } },
        } as AxiosResponse
      }

      throw new Error(`Unexpected request: ${method} ${url}`)
    }
    http.defaults.adapter = mockAdapter

    const listResult = await listSubjects(INST_A_ID, {
      search: "  math  ",
      status: "active",
      include_archived: false,
      course_id: COURSE_1_ID,
      limit: 20,
      offset: 0,
    })
    assert.equal(listResult.data.subjects.length, 1)
    assert.equal(listResult.data.subjects[0]?.code, "SUB-101")
    assert.equal(listResult.pagination.total, 1)

    const detail = await getSubjectDetails(INST_A_ID, SUBJECT_1_ID)
    assert.equal(detail.id, SUBJECT_1_ID)
    assert.equal(detail.code, "SUB-101")

    const created = await createSubject(INST_A_ID, {
      name: "Mathematics",
      description: "Algebra and calculus",
    })
    assert.equal(created.code, "SUB-101")
    assert.equal(created.status, "active")

    const patched = await updateSubject(INST_A_ID, SUBJECT_1_ID, {
      name: "Applied Mathematics",
      description: null,
    })
    assert.equal(patched.name, "Applied Mathematics")
    assert.equal(patched.description, null)

    const deactivated = await deactivateSubject(INST_A_ID, SUBJECT_1_ID)
    assert.equal(deactivated.status, "inactive")

    const reactivated = await reactivateSubject(INST_A_ID, SUBJECT_1_ID)
    assert.equal(reactivated.status, "active")

    const archived = await archiveSubject(INST_A_ID, SUBJECT_1_ID)
    assert.equal(archived.status, "archived")

    assert.equal(calls.length, 7)
    for (const call of calls) {
      assert.equal(call.header, INST_A_ID)
    }
    assert.deepEqual(calls[0]?.params, {
      search: "math",
      status: "active",
      include_archived: false,
      course_id: COURSE_1_ID,
      limit: 20,
      offset: 0,
    })
    assert.equal(
      Object.prototype.hasOwnProperty.call(calls[0]?.params ?? {}, "branch_id"),
      false
    )

    await assert.rejects(
      () => listSubjects(INST_B_ID),
      (err: unknown) =>
        err instanceof HttpError && err.code === "INSTITUTE_CONTEXT_MISMATCH"
    )
  })

  it("enforces strict subject payload schemas, blank description omission, and null clearing", () => {
    // Blank description is omitted on create (never sent as empty string).
    const createWithoutDescription = toCreateSubjectPayload({
      name: "  Physics  ",
      description: "   ",
    })
    assert.deepEqual(createWithoutDescription, { name: "Physics" })
    assert.equal(
      Object.prototype.hasOwnProperty.call(
        createWithoutDescription,
        "description"
      ),
      false
    )

    // Non-blank description is trimmed on create.
    const createWithDescription = toCreateSubjectPayload({
      name: "Chemistry",
      description: "  Organic & inorganic  ",
    })
    assert.deepEqual(createWithDescription, {
      name: "Chemistry",
      description: "Organic & inorganic",
    })

    // Unknown fields (code, status, branch_id, course_id) are strictly rejected.
    assert.equal(
      createSubjectPayloadSchema.safeParse({
        name: "Biology",
        code: "SUB-999",
      }).success,
      false
    )
    assert.equal(
      createSubjectPayloadSchema.safeParse({
        name: "Biology",
        status: "active",
      }).success,
      false
    )
    assert.equal(
      createSubjectPayloadSchema.safeParse({
        name: "Biology",
        description: "",
      }).success,
      false
    )
    assert.equal(
      listSubjectsParamsSchema.safeParse({
        branch_id: BRANCH_ID,
      }).success,
      false
    )

    // Edit patch detects no-op, partial name change, and explicit null description clearing.
    const initial = makeSubject({
      name: "Mathematics",
      description: "Algebra and calculus",
    })
    assert.deepEqual(
      buildUpdateSubjectPatch(
        { name: "Mathematics", description: "Algebra and calculus" },
        initial
      ),
      { kind: "no_changes" }
    )

    assert.deepEqual(
      buildUpdateSubjectPatch(
        { name: "Applied Mathematics", description: "" },
        initial
      ),
      {
        kind: "valid",
        payload: {
          name: "Applied Mathematics",
          description: null,
        },
      }
    )

    assert.equal(updateSubjectPayloadSchema.safeParse({}).success, false)
    assert.equal(
      subjectFormSchema.safeParse({ name: "   ", description: "" }).success,
      false
    )
  })

  it("maps SUBJECT_CONFLICT, lifecycle conflicts, and permission/entitlement error codes cleanly", () => {
    const conflictErr = new HttpError("Subject name already exists.", {
      status: 409,
      code: "SUBJECT_CONFLICT",
    })
    assert.equal(getSubjectErrorCode(conflictErr), "SUBJECT_CONFLICT")
    assert.equal(isSubjectConflictError(conflictErr), true)
    assert.equal(
      getSubjectErrorMessage(conflictErr),
      "Subject name already exists."
    )

    const branchErr = new HttpError("All-branch required", {
      status: 403,
      code: "BRANCH_ACCESS_DENIED",
    })
    assert.equal(isSubjectPermissionError(branchErr), true)
    assert.equal(isSubjectConflictError(branchErr), false)
    assert.match(getSubjectErrorMessage(branchErr), /All-branch authorization/)

    const entitlementErr = new HttpError("Disabled", {
      status: 403,
      code: "ENTITLEMENT_DISABLED",
    })
    assert.equal(isSubjectPermissionError(entitlementErr), true)
    assert.match(getSubjectErrorMessage(entitlementErr), /academic\.enabled/)

    const archivedErr = new HttpError("Archived", {
      status: 409,
      code: "SUBJECT_ARCHIVED",
    })
    assert.match(
      getSubjectErrorMessage(archivedErr),
      /Archived subjects cannot be modified/
    )

    const alreadyInactiveErr = new HttpError("Already inactive", {
      status: 409,
      code: "SUBJECT_ALREADY_INACTIVE",
    })
    assert.match(
      getSubjectErrorMessage(alreadyInactiveErr),
      /already inactive/i
    )

    const alreadyActiveErr = new HttpError("Already active", {
      status: 409,
      code: "SUBJECT_ALREADY_ACTIVE",
    })
    assert.match(getSubjectErrorMessage(alreadyActiveErr), /already active/i)
  })

  it("enforces all-branch authorization, academic.subjects permissions, academic.enabled, and lifecycle gates", () => {
    const activeSubject = makeSubject({ status: "active" })
    const inactiveSubject = makeSubject({ status: "inactive" })
    const archivedSubject = makeSubject({ status: "archived" })

    // Read-only member: can read, cannot create/edit/transition.
    const readOnlyCaps = resolveSubjectCapabilities({
      auth: makeAuth({
        effective_permissions: ["academic.subjects.read"],
      }),
      institute: makeInstitute(),
      academicEntitlement: makeAcademicEntitlement(true),
      hasResolvedEntitlements: true,
    })
    assert.equal(readOnlyCaps.canRead, true)
    assert.equal(readOnlyCaps.canManage, false)
    assert.equal(readOnlyCaps.canCreateSubject, false)
    assert.equal(readOnlyCaps.canEditSubject(activeSubject), false)
    assert.equal(readOnlyCaps.canDeactivateSubject(activeSubject), false)
    assert.match(
      readOnlyCaps.mutationsBlockedReason ?? "",
      /academic\.subjects\.manage/
    )

    // Selected-branch member even with academic.subjects.manage: cannot mutate institute-wide catalog.
    const selectedBranchCaps = resolveSubjectCapabilities({
      auth: makeAuth({
        branch_access: {
          branch_access_type: "selected",
          is_all_branches: false,
          branch_ids: [BRANCH_ID],
          branches: [],
        },
      }),
      institute: makeInstitute(),
      academicEntitlement: makeAcademicEntitlement(true),
      hasResolvedEntitlements: true,
    })
    assert.equal(selectedBranchCaps.canRead, true)
    assert.equal(selectedBranchCaps.canManage, true)
    assert.equal(selectedBranchCaps.hasAllBranchScope, false)
    assert.equal(selectedBranchCaps.canCreateSubject, false)
    assert.match(
      selectedBranchCaps.mutationsBlockedReason ?? "",
      /All-branch authorization/
    )

    // Entitlement disabled blocks mutations even for institute owner.
    const disabledEntitlementCaps = resolveSubjectCapabilities({
      auth: makeAuth({ is_owner: true }),
      institute: makeInstitute(),
      academicEntitlement: makeAcademicEntitlement(false),
      hasResolvedEntitlements: true,
    })
    assert.equal(disabledEntitlementCaps.canRead, true)
    assert.equal(disabledEntitlementCaps.isAcademicEntitlementEnabled, false)
    assert.equal(disabledEntitlementCaps.canCreateSubject, false)
    assert.match(
      disabledEntitlementCaps.mutationsBlockedReason ?? "",
      /academic\.enabled/
    )

    // Inactive institute or disabled subscription blocks mutations.
    const unsubscribedCaps = resolveSubjectCapabilities({
      auth: makeAuth({ is_owner: true }),
      institute: makeInstitute({
        workspace_state: {
          subscription_status: "expired",
          crm_dashboard_access: true,
          business_operations_enabled: false,
        },
      }),
      academicEntitlement: makeAcademicEntitlement(true),
      hasResolvedEntitlements: true,
    })
    assert.equal(unsubscribedCaps.canCreateSubject, false)

    // Full manager: lifecycle transitions strictly match backend rules.
    const managerCaps = resolveSubjectCapabilities({
      auth: makeAuth(),
      institute: makeInstitute(),
      academicEntitlement: makeAcademicEntitlement(true),
      hasResolvedEntitlements: true,
    })
    assert.equal(managerCaps.canCreateSubject, true)
    assert.equal(managerCaps.mutationsBlockedReason, null)

    // Active: edit, deactivate, archive allowed; reactivate disallowed.
    assert.equal(managerCaps.canEditSubject(activeSubject), true)
    assert.equal(managerCaps.canDeactivateSubject(activeSubject), true)
    assert.equal(managerCaps.canReactivateSubject(activeSubject), false)
    assert.equal(managerCaps.canArchiveSubject(activeSubject), true)

    // Inactive: edit, reactivate, archive allowed; deactivate disallowed.
    assert.equal(managerCaps.canEditSubject(inactiveSubject), true)
    assert.equal(managerCaps.canDeactivateSubject(inactiveSubject), false)
    assert.equal(managerCaps.canReactivateSubject(inactiveSubject), true)
    assert.equal(managerCaps.canArchiveSubject(inactiveSubject), true)

    // Archived: strictly read-only.
    assert.equal(managerCaps.canEditSubject(archivedSubject), false)
    assert.equal(managerCaps.canDeactivateSubject(archivedSubject), false)
    assert.equal(managerCaps.canReactivateSubject(archivedSubject), false)
    assert.equal(managerCaps.canArchiveSubject(archivedSubject), false)
  })

  it("scopes subject query keys by institute (without branch_id) and invalidates caches on mutations", async () => {
    const queryClient = new QueryClient()
    const keyA = subjectQueryKeys.list(INST_A_ID, {
      status: "active",
      search: "math",
    })
    const keyB = subjectQueryKeys.list(INST_B_ID, {
      status: "active",
      search: "math",
    })

    // Query keys contain no branch_id and remain strictly isolated per institute.
    assert.equal(isQueryForOtherInstitute(keyA, INST_B_ID), true)
    assert.equal(isQueryForOtherInstitute(keyB, INST_B_ID), false)
    assert.equal(
      Object.prototype.hasOwnProperty.call(keyA[3] as object, "branch_id"),
      false
    )

    const updatedSubject = makeSubject({
      id: SUBJECT_2_ID,
      institute_id: INST_A_ID,
      code: "SUB-202",
      name: "Physics",
      status: "inactive",
    })

    queryClient.setQueryData(keyA, {
      data: { subjects: [] },
      pagination: { total: 0, limit: 50, offset: 0 },
    })
    queryClient.setQueryData(keyB, {
      data: { subjects: [] },
      pagination: { total: 0, limit: 50, offset: 0 },
    })

    await refreshSubjectQueries(queryClient, INST_A_ID, { updatedSubject })

    assert.deepEqual(
      queryClient.getQueryData(
        subjectQueryKeys.detail(INST_A_ID, SUBJECT_2_ID)
      ),
      updatedSubject
    )
    assert.equal(queryClient.getQueryState(keyA)?.isInvalidated, true)
    assert.equal(queryClient.getQueryState(keyB)?.isInvalidated, false)
  })
})
