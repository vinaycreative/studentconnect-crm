import assert from "node:assert/strict"
import { afterEach, describe, it } from "node:test"
import { QueryClient } from "@tanstack/react-query"
import type { AxiosAdapter, AxiosResponse } from "axios"

import type {
  BranchSummary,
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
  activateBatch,
  archiveBatch,
  cancelBatch,
  completeBatch,
  createBatch,
  getBatchDetails,
  listBatches,
  updateBatch,
} from "./api"
import {
  getBatchErrorCode,
  getBatchErrorMessage,
  isBatchBranchError,
  isBatchCapacityError,
  isBatchCourseError,
  isBatchLifecycleConflictError,
  isBatchPermissionError,
  isBatchSessionError,
} from "./errors"
import { refreshBatchQueries } from "./hooks/use-batch-mutations"
import { batchQueryKeys } from "./keys"
import { resolveBatchCapabilities } from "./permissions"
import {
  BATCH_CAPACITY_MAX,
  BATCH_CAPACITY_MIN,
  batchFormSchema,
  buildUpdateBatchPatch,
  createBatchPayloadSchema,
  listBatchesParamsSchema,
  toCreateBatchPayload,
  updateBatchPayloadSchema,
} from "./schema"
import type { AcademicBatch, BatchFormValues } from "./types"

const INST_A_ID = "11111111-1111-4111-8111-111111111111"
const INST_B_ID = "22222222-2222-4222-8222-222222222222"
const BRANCH_1_ID = "33333333-3333-4333-8333-333333333333"
const BRANCH_2_ID = "44444444-4444-4444-8444-444444444444"
const COURSE_1_ID = "55555555-5555-4555-8555-555555555555"
const SESSION_1_ID = "66666666-6666-4666-8666-666666666666"
const BATCH_1_ID = "77777777-7777-4777-8777-777777777777"
const MEMBER_ID = "88888888-8888-4888-8888-888888888888"

function makeBatch(overrides?: Partial<AcademicBatch>): AcademicBatch {
  return {
    id: BATCH_1_ID,
    institute_id: INST_A_ID,
    branch_id: BRANCH_1_ID,
    course_id: COURSE_1_ID,
    session_id: SESSION_1_ID,
    code: "BAT-001",
    name: "Morning Batch A",
    description: "Weekday morning group",
    capacity: 40,
    start_date: "2027-01-10",
    end_date: "2027-04-30",
    status: "upcoming",
    created_at: "2026-12-10T03:00:00Z",
    updated_at: "2026-12-10T03:00:00Z",
    branch: {
      id: BRANCH_1_ID,
      code: "MAIN",
      name: "Main Branch",
      status: "active",
    },
    course: {
      id: COURSE_1_ID,
      code: "CRS-001",
      name: "JEE Foundation",
      status: "active",
    },
    session: {
      id: SESSION_1_ID,
      name: "Academic Year 2027",
      start_date: "2027-01-01",
      end_date: "2027-12-31",
      status: "upcoming",
    },
    ...overrides,
  }
}

function makeBranchSummary(overrides?: Partial<BranchSummary>): BranchSummary {
  return {
    id: BRANCH_1_ID,
    code: "MAIN",
    name: "Main Branch",
    is_default: true,
    status: "active",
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
      branch_access_type: "all",
      is_owner: true,
      first_name: "Owner",
      last_name: "User",
      status: "active",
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
    effective_permissions: ["academic.batches.read", "academic.batches.manage"],
    permissions: [],
    branch_access: {
      branch_access_type: "selected",
      is_all_branches: false,
      branch_ids: [BRANCH_1_ID],
      branches: [makeBranchSummary()],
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

function makeFormValues(
  overrides?: Partial<BatchFormValues>
): BatchFormValues {
  return {
    branch_id: BRANCH_1_ID,
    course_id: COURSE_1_ID,
    session_id: SESSION_1_ID,
    name: "Morning Batch A",
    description: "Weekday morning group",
    capacity: "40",
    start_date: "2027-01-10",
    end_date: "2027-04-30",
    status: "upcoming",
    ...overrides,
  }
}

const originalAdapter = http.defaults.adapter

afterEach(() => {
  http.defaults.adapter = originalAdapter
  configureHttpAuth(null)
  configureHttpInstitute(null)
})

describe("FE-17 Batches Management", () => {
  it("integrates all eight batch endpoints with institute scoping and strict PATCH omission", async () => {
    const requests: Array<{
      method: string
      url: string
      params: Record<string, unknown> | undefined
      body: unknown
      instituteHeader: unknown
    }> = []

    configureHttpAuth({
      getAccessToken: () => "token-123",
      refreshAccessToken: async () => null,
    })
    configureHttpInstitute({
      getActiveInstituteId: () => INST_A_ID,
      isTransitioning: () => false,
      getInstituteEpoch: () => 1,
      getRequestSignal: () => undefined,
    })

    const adapter: AxiosAdapter = async (config) => {
      const parsedBody =
        typeof config.data === "string" ? JSON.parse(config.data) : config.data
      requests.push({
        method: (config.method ?? "get").toUpperCase(),
        url: config.url ?? "",
        params: config.params as Record<string, unknown> | undefined,
        body: parsedBody,
        instituteHeader: config.headers?.["X-Institute-Id"],
      })

      let payload: unknown
      if (config.url?.endsWith("/batches") && config.method === "get") {
        payload = {
          data: { batches: [makeBatch()] },
          pagination: { total: 1, limit: 20, offset: 0 },
        }
      } else {
        const statusBySuffix: Record<string, AcademicBatch["status"]> = {
          activate: "active",
          complete: "completed",
          cancel: "cancelled",
          archive: "archived",
        }
        const matchedSuffix = Object.keys(statusBySuffix).find((suffix) =>
          config.url?.endsWith(`/${suffix}`)
        )
        payload = {
          data: {
            batch: makeBatch(
              matchedSuffix
                ? { status: statusBySuffix[matchedSuffix] }
                : undefined
            ),
          },
        }
      }

      return {
        data: payload,
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      } satisfies AxiosResponse
    }

    http.defaults.adapter = adapter

    const listResult = await listBatches(INST_A_ID, {
      search: "Morning",
      branch_id: BRANCH_1_ID,
      course_id: COURSE_1_ID,
      session_id: SESSION_1_ID,
      status: "upcoming",
      include_archived: false,
      limit: 20,
      offset: 0,
    })
    assert.equal(listResult.data.batches.length, 1)
    assert.equal(listResult.pagination.total, 1)

    const detailResult = await getBatchDetails(INST_A_ID, BATCH_1_ID)
    assert.equal(detailResult.code, "BAT-001")

    const created = await createBatch(INST_A_ID, {
      branch_id: BRANCH_1_ID,
      course_id: COURSE_1_ID,
      name: "Morning Batch A",
      session_id: null,
      capacity: 40,
      start_date: "2027-01-10",
      end_date: "2027-04-30",
      status: "upcoming",
    })
    assert.equal(created.id, BATCH_1_ID)

    await updateBatch(INST_A_ID, BATCH_1_ID, {
      name: "Morning Batch B",
      session_id: null,
      capacity: 50,
    })

    const activated = await activateBatch(INST_A_ID, BATCH_1_ID)
    assert.equal(activated.status, "active")

    const completed = await completeBatch(INST_A_ID, BATCH_1_ID)
    assert.equal(completed.status, "completed")

    const cancelled = await cancelBatch(INST_A_ID, BATCH_1_ID)
    assert.equal(cancelled.status, "cancelled")

    const archived = await archiveBatch(INST_A_ID, BATCH_1_ID)
    assert.equal(archived.status, "archived")

    assert.equal(requests.length, 8)
    assert.equal(requests[0].method, "GET")
    assert.equal(requests[0].url, `/institutes/${INST_A_ID}/batches`)
    assert.equal(requests[0].params?.course_id, COURSE_1_ID)
    assert.equal(requests[0].params?.session_id, SESSION_1_ID)
    assert.equal(requests[2].method, "POST")
    assert.equal(requests[3].method, "PATCH")
    assert.equal(
      Object.prototype.hasOwnProperty.call(requests[3].body, "branch_id"),
      false
    )
    assert.equal(
      Object.prototype.hasOwnProperty.call(requests[3].body, "course_id"),
      false
    )
    assert.equal(requests[4].url, `/institutes/${INST_A_ID}/batches/${BATCH_1_ID}/activate`)
    assert.equal(requests[5].url, `/institutes/${INST_A_ID}/batches/${BATCH_1_ID}/complete`)
    assert.equal(requests[6].url, `/institutes/${INST_A_ID}/batches/${BATCH_1_ID}/cancel`)
    assert.equal(requests[7].url, `/institutes/${INST_A_ID}/batches/${BATCH_1_ID}/archive`)
    for (const req of requests) {
      assert.equal(req.instituteHeader, INST_A_ID)
    }
  })

  it("validates capacity, calendar dates, nullable fields, and strict immutable PATCH diffs", () => {
    // Rejects capacity 0 and out-of-range capacity
    assert.equal(
      batchFormSchema.safeParse(makeFormValues({ capacity: "0" })).success,
      false
    )
    assert.equal(
      batchFormSchema.safeParse(
        makeFormValues({ capacity: String(BATCH_CAPACITY_MAX + 1) })
      ).success,
      false
    )
    assert.equal(
      batchFormSchema.safeParse(
        makeFormValues({ capacity: String(BATCH_CAPACITY_MIN) })
      ).success,
      true
    )

    // Rejects invalid calendar dates and end_date < start_date; allows equal dates & independent single dates
    assert.equal(
      batchFormSchema.safeParse(makeFormValues({ start_date: "2027-02-30" }))
        .success,
      false
    )
    assert.equal(
      batchFormSchema.safeParse(
        makeFormValues({ start_date: "2027-05-01", end_date: "2027-04-30" })
      ).success,
      false
    )
    assert.equal(
      batchFormSchema.safeParse(
        makeFormValues({ start_date: "2027-04-30", end_date: "2027-04-30" })
      ).success,
      true
    )
    assert.equal(
      batchFormSchema.safeParse(
        makeFormValues({ start_date: "2027-04-30", end_date: "" })
      ).success,
      true
    )
    assert.equal(
      batchFormSchema.safeParse(
        makeFormValues({
          session_id: "",
          description: "",
          capacity: "",
          start_date: "",
          end_date: "",
        })
      ).success,
      true
    )

    // Minimal create payload omits empty optional fields
    const minimalCreate = toCreateBatchPayload(
      makeFormValues({
        session_id: "",
        description: "   ",
        capacity: "",
        start_date: "",
        end_date: "",
        status: "active",
      })
    )
    assert.deepEqual(minimalCreate, {
      branch_id: BRANCH_1_ID,
      course_id: COURSE_1_ID,
      name: "Morning Batch A",
      status: "active",
    })

    // Create payload rejects completed/cancelled/archived status
    assert.equal(
      createBatchPayloadSchema.safeParse({
        branch_id: BRANCH_1_ID,
        course_id: COURSE_1_ID,
        name: "Test",
        status: "completed",
      }).success,
      false
    )

    // Strict PATCH rejects immutable & unknown keys
    assert.equal(
      updateBatchPayloadSchema.safeParse({
        name: "Updated",
        branch_id: BRANCH_2_ID,
      }).success,
      false
    )
    assert.equal(
      updateBatchPayloadSchema.safeParse({
        name: "Updated",
        course_id: COURSE_1_ID,
      }).success,
      false
    )
    assert.equal(
      updateBatchPayloadSchema.safeParse({
        name: "Updated",
        status: "active",
      }).success,
      false
    )
    assert.equal(
      listBatchesParamsSchema.safeParse({ search: "A", extra: true }).success,
      false
    )

    // Patch diff clears nullable fields to null and omits branch_id/course_id
    const initial = makeBatch()
    const noChanges = buildUpdateBatchPatch(makeFormValues(), initial)
    assert.equal(noChanges.kind, "no_changes")

    // Single-date edit checked against initial record's other date
    const invalidSingleDateEdit = buildUpdateBatchPatch(
      makeFormValues({ start_date: "2027-05-01" }),
      initial
    )
    assert.equal(invalidSingleDateEdit.kind, "invalid_dates")

    const clearedPatch = buildUpdateBatchPatch(
      makeFormValues({
        session_id: "",
        description: "",
        capacity: "",
        start_date: "",
        end_date: "",
        name: "Morning Batch B",
      }),
      initial
    )
    assert.equal(clearedPatch.kind, "valid")
    if (clearedPatch.kind === "valid") {
      assert.deepEqual(clearedPatch.payload, {
        name: "Morning Batch B",
        session_id: null,
        description: null,
        capacity: null,
        start_date: null,
        end_date: null,
      })
    }
  })

  it("maps documented batch error codes including occupancy, assignability, course availability, branch access, and lifecycle conflicts", () => {
    const occupancyErr = new HttpError("Capacity 10 is below current enrollment 18", {
      status: 409,
      code: "BATCH_CAPACITY_BELOW_OCCUPANCY",
    })
    assert.equal(isBatchCapacityError(occupancyErr), true)
    assert.equal(
      getBatchErrorCode(occupancyErr),
      "BATCH_CAPACITY_BELOW_OCCUPANCY"
    )
    assert.equal(
      getBatchErrorMessage(occupancyErr),
      "Capacity 10 is below current enrollment 18"
    )

    const notAssignableErr = new HttpError("Completed batch cannot accept assignments", {
      status: 409,
      code: "BATCH_NOT_ASSIGNABLE",
    })
    assert.equal(isBatchLifecycleConflictError(notAssignableErr), true)
    assert.equal(
      getBatchErrorMessage(notAssignableErr),
      "Completed batch cannot accept assignments"
    )

    const courseUnavailableErr = new HttpError(
      "Course is not available at selected branch",
      {
        status: 409,
        code: "COURSE_NOT_AVAILABLE_AT_BRANCH",
      }
    )
    assert.equal(isBatchCourseError(courseUnavailableErr), true)
    assert.equal(
      getBatchErrorMessage(courseUnavailableErr),
      "Course is not available at selected branch"
    )

    const branchDeniedErr = new HttpError("Forbidden branch", {
      status: 403,
      code: "BRANCH_ACCESS_DENIED",
    })
    assert.equal(isBatchBranchError(branchDeniedErr), true)
    assert.equal(isBatchPermissionError(branchDeniedErr), true)

    const sessionErr = new HttpError("Session completed", {
      status: 409,
      code: "SESSION_NOT_ASSIGNABLE",
    })
    assert.equal(isBatchSessionError(sessionErr), true)

    const completedErr = new HttpError("Completed batch can only be archived", {
      status: 409,
      code: "BATCH_COMPLETED",
    })
    assert.equal(isBatchLifecycleConflictError(completedErr), true)
  })

  it("enforces branch-scoped permissions, academic.enabled entitlement, and batch lifecycle gates", () => {
    // Selected-branch manager CAN manage batches in authorized active branch without all-branch access
    const selectedManagerCaps = resolveBatchCapabilities({
      auth: makeAuth(),
      institute: makeInstitute(),
      academicEntitlement: makeAcademicEntitlement(true),
      hasResolvedEntitlements: true,
    })
    assert.equal(selectedManagerCaps.canRead, true)
    assert.equal(selectedManagerCaps.canManage, true)
    assert.equal(selectedManagerCaps.canCreateBatch, true)

    const upcomingBatchInScope = makeBatch({ status: "upcoming" })
    const activeBatchInScope = makeBatch({ status: "active" })
    const completedBatchInScope = makeBatch({ status: "completed" })
    const cancelledBatchInScope = makeBatch({ status: "cancelled" })
    const archivedBatchInScope = makeBatch({ status: "archived" })
    const outOfScopeBatch = makeBatch({
      branch_id: BRANCH_2_ID,
      branch: {
        id: BRANCH_2_ID,
        code: "NORTH",
        name: "North Branch",
        status: "active",
      },
    })

    // Upcoming: edit, activate, cancel, archive
    assert.equal(selectedManagerCaps.canEditBatch(upcomingBatchInScope), true)
    assert.equal(
      selectedManagerCaps.canActivateBatch(upcomingBatchInScope),
      true
    )
    assert.equal(
      selectedManagerCaps.canCompleteBatch(upcomingBatchInScope),
      false
    )
    assert.equal(
      selectedManagerCaps.canCancelBatch(upcomingBatchInScope),
      true
    )
    assert.equal(
      selectedManagerCaps.canArchiveBatch(upcomingBatchInScope),
      true
    )

    // Active: edit, complete, cancel, archive
    assert.equal(selectedManagerCaps.canEditBatch(activeBatchInScope), true)
    assert.equal(
      selectedManagerCaps.canActivateBatch(activeBatchInScope),
      false
    )
    assert.equal(
      selectedManagerCaps.canCompleteBatch(activeBatchInScope),
      true
    )
    assert.equal(selectedManagerCaps.canCancelBatch(activeBatchInScope), true)
    assert.equal(selectedManagerCaps.canArchiveBatch(activeBatchInScope), true)

    // Completed & Cancelled: archive only
    for (const terminalBatch of [completedBatchInScope, cancelledBatchInScope]) {
      assert.equal(selectedManagerCaps.canEditBatch(terminalBatch), false)
      assert.equal(selectedManagerCaps.canActivateBatch(terminalBatch), false)
      assert.equal(selectedManagerCaps.canCompleteBatch(terminalBatch), false)
      assert.equal(selectedManagerCaps.canCancelBatch(terminalBatch), false)
      assert.equal(selectedManagerCaps.canArchiveBatch(terminalBatch), true)
    }

    // Archived & Out-of-scope: no mutations
    assert.equal(
      selectedManagerCaps.canArchiveBatch(archivedBatchInScope),
      false
    )
    assert.equal(selectedManagerCaps.canEditBatch(outOfScopeBatch), false)
    assert.equal(selectedManagerCaps.canArchiveBatch(outOfScopeBatch), false)

    // Read-only member
    const readerCaps = resolveBatchCapabilities({
      auth: makeAuth({ effective_permissions: ["academic.batches.read"] }),
      institute: makeInstitute(),
      academicEntitlement: makeAcademicEntitlement(true),
      hasResolvedEntitlements: true,
    })
    assert.equal(readerCaps.canRead, true)
    assert.equal(readerCaps.canManage, false)
    assert.equal(readerCaps.canCreateBatch, false)
    assert.equal(readerCaps.canEditBatch(activeBatchInScope), false)

    // Disabled academic.enabled entitlement
    const disabledEntitlementCaps = resolveBatchCapabilities({
      auth: makeAuth(),
      institute: makeInstitute(),
      academicEntitlement: makeAcademicEntitlement(false),
      hasResolvedEntitlements: true,
    })
    assert.equal(disabledEntitlementCaps.canRead, true)
    assert.equal(disabledEntitlementCaps.canCreateBatch, false)
    assert.equal(
      disabledEntitlementCaps.canEditBatch(activeBatchInScope),
      false
    )

    // Inactive branch cannot create or mutate batches
    const inactiveBranchCaps = resolveBatchCapabilities({
      auth: makeAuth({
        branch_access: {
          branch_access_type: "selected",
          is_all_branches: false,
          branch_ids: [BRANCH_1_ID],
          branches: [makeBranchSummary({ status: "inactive" })],
        },
      }),
      institute: makeInstitute(),
      academicEntitlement: makeAcademicEntitlement(true),
      hasResolvedEntitlements: true,
    })
    assert.equal(inactiveBranchCaps.canCreateBatch, false)
  })

  it("scopes batch query keys by institute/filters and invalidates queries on mutation", async () => {
    const listKeyA = batchQueryKeys.list(INST_A_ID, {
      branch_id: BRANCH_1_ID,
      course_id: COURSE_1_ID,
      session_id: SESSION_1_ID,
      status: "active",
      limit: 20,
      offset: 0,
    })
    const detailKeyA = batchQueryKeys.detail(INST_A_ID, BATCH_1_ID)

    assert.equal(isQueryForOtherInstitute(listKeyA, INST_B_ID), true)
    assert.equal(isQueryForOtherInstitute(listKeyA, INST_A_ID), false)
    assert.equal(isQueryForOtherInstitute(detailKeyA, INST_B_ID), true)

    const queryClient = new QueryClient()
    const invalidatedKeys: unknown[] = []
    const originalInvalidate = queryClient.invalidateQueries.bind(queryClient)
    queryClient.invalidateQueries = (async (filters) => {
      invalidatedKeys.push(filters?.queryKey)
      return originalInvalidate(filters)
    }) as typeof queryClient.invalidateQueries

    const updatedBatch = makeBatch({ status: "active" })
    await refreshBatchQueries(queryClient, INST_A_ID, { updatedBatch })

    assert.deepEqual(queryClient.getQueryData(detailKeyA), updatedBatch)
    assert.deepEqual(invalidatedKeys, [batchQueryKeys.root(INST_A_ID)])
    queryClient.clear()
  })
})
