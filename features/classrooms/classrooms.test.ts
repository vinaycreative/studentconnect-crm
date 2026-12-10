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
  archiveClassroom,
  createClassroom,
  deactivateClassroom,
  getClassroomDetails,
  listClassrooms,
  reactivateClassroom,
  updateClassroom,
} from "./api"
import {
  getClassroomErrorCode,
  getClassroomErrorMessage,
  isClassroomBranchError,
  isClassroomConflictError,
  isClassroomPermissionError,
  isInvalidClassroomAmenitiesError,
} from "./errors"
import { refreshClassroomQueries } from "./hooks/use-classroom-mutations"
import { classroomQueryKeys } from "./keys"
import { resolveClassroomCapabilities } from "./permissions"
import {
  CLASSROOM_EQUIPMENT_MAX_ITEMS,
  CLASSROOM_SEATING_TYPES,
  buildUpdateClassroomPatch,
  classroomAmenitiesPayloadSchema,
  classroomFormSchema,
  createClassroomPayloadSchema,
  listClassroomsParamsSchema,
  toClassroomAmenitiesFormValues,
  toCreateClassroomPayload,
  updateClassroomPayloadSchema,
  validateNewEquipmentItem,
} from "./schema"
import type { ClassroomFormValues, InstituteClassroom } from "./types"

const INST_A_ID = "11111111-1111-4111-8111-111111111111"
const INST_B_ID = "22222222-2222-4222-8222-222222222222"
const BRANCH_1_ID = "33333333-3333-4333-8333-333333333333"
const BRANCH_2_ID = "44444444-4444-4444-8444-444444444444"
const CLASSROOM_1_ID = "55555555-5555-4555-8555-555555555555"
const MEMBER_ID = "66666666-6666-4666-8666-666666666666"

function makeClassroom(
  overrides?: Partial<InstituteClassroom>
): InstituteClassroom {
  return {
    id: CLASSROOM_1_ID,
    institute_id: INST_A_ID,
    branch_id: BRANCH_1_ID,
    code: "CR-001",
    name: "Physics Lab",
    capacity: 30,
    description: "Practical teaching room",
    amenities: {
      has_projector: true,
      has_ac: false,
      seating_type: "lab_stations",
      equipment: ["Microscope", "Workbenches"],
      notes: "Equipment must be returned after use.",
    },
    status: "active",
    created_at: "2026-12-10T03:00:00Z",
    updated_at: "2026-12-10T03:00:00Z",
    branch: {
      id: BRANCH_1_ID,
      code: "MAIN",
      name: "Main Branch",
      status: "active",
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
      "academic.classrooms.read",
      "academic.classrooms.manage",
    ],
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

function makeEntitlement(isEnabled: boolean): EffectiveEntitlement {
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
  overrides?: Partial<ClassroomFormValues>
): ClassroomFormValues {
  return {
    branch_id: BRANCH_1_ID,
    name: "Physics Lab",
    capacity: "30",
    description: "Practical teaching room",
    amenities: toClassroomAmenitiesFormValues(null),
    ...overrides,
  }
}

const originalAdapter = http.defaults.adapter

afterEach(() => {
  http.defaults.adapter = originalAdapter
  configureHttpAuth(null)
  configureHttpInstitute(null)
})

describe("FE-16 Classrooms Management", () => {
  it("integrates all seven classroom endpoints with institute scoping and immutable branch_id on update", async () => {
    const calls: Array<{
      method: string
      url: string
      params?: Record<string, unknown>
      data?: unknown
      headers: Record<string, unknown>
    }> = []

    configureHttpAuth({
      getAccessToken: () => "token-classrooms",
      refreshAccessToken: async () => null,
    })
    configureHttpInstitute({
      getActiveInstituteId: () => INST_A_ID,
      isTransitioning: () => false,
      getInstituteEpoch: () => 1,
      getRequestSignal: () => undefined,
    })

    const activeRoom = makeClassroom()
    const updatedRoom = makeClassroom({
      name: "Physics Lab A",
      capacity: 40,
      description: null,
    })
    const inactiveRoom = makeClassroom({ status: "inactive" })
    const archivedRoom = makeClassroom({ status: "archived" })

    const adapter: AxiosAdapter = async (config) => {
      const parsedData =
        typeof config.data === "string"
          ? JSON.parse(config.data)
          : config.data

      calls.push({
        method: (config.method ?? "get").toUpperCase(),
        url: config.url ?? "",
        params: config.params as Record<string, unknown> | undefined,
        data: parsedData,
        headers: config.headers as Record<string, unknown>,
      })

      let payload: unknown
      let status = 200

      if (config.url === `/institutes/${INST_A_ID}/classrooms`) {
        if ((config.method ?? "get").toLowerCase() === "get") {
          payload = {
            data: { classrooms: [activeRoom] },
            pagination: { total: 1, limit: 20, offset: 0 },
          }
        } else {
          status = 201
          payload = { data: { classroom: activeRoom } }
        }
      } else if (
        config.url === `/institutes/${INST_A_ID}/classrooms/${CLASSROOM_1_ID}`
      ) {
        if ((config.method ?? "get").toLowerCase() === "get") {
          payload = { data: { classroom: activeRoom } }
        } else {
          payload = { data: { classroom: updatedRoom } }
        }
      } else if (
        config.url ===
        `/institutes/${INST_A_ID}/classrooms/${CLASSROOM_1_ID}/deactivate`
      ) {
        payload = { data: { classroom: inactiveRoom } }
      } else if (
        config.url ===
        `/institutes/${INST_A_ID}/classrooms/${CLASSROOM_1_ID}/reactivate`
      ) {
        payload = { data: { classroom: activeRoom } }
      } else if (
        config.url ===
        `/institutes/${INST_A_ID}/classrooms/${CLASSROOM_1_ID}/archive`
      ) {
        payload = { data: { classroom: archivedRoom } }
      } else {
        throw new Error(`Unexpected request: ${config.method} ${config.url}`)
      }

      return {
        data: payload,
        status,
        statusText: "OK",
        headers: {},
        config,
      } satisfies AxiosResponse
    }

    http.defaults.adapter = adapter

    const listed = await listClassrooms(INST_A_ID, {
      search: "  lab  ",
      branch_id: BRANCH_1_ID,
      status: "active",
      limit: 20,
      offset: 0,
    })
    assert.equal(listed.data.classrooms.length, 1)
    assert.equal(listed.data.classrooms[0].code, "CR-001")
    assert.deepEqual(calls[0].params, {
      search: "lab",
      branch_id: BRANCH_1_ID,
      status: "active",
      limit: 20,
      offset: 0,
    })

    const detail = await getClassroomDetails(INST_A_ID, CLASSROOM_1_ID)
    assert.equal(detail.id, CLASSROOM_1_ID)
    assert.equal(detail.branch.code, "MAIN")

    const created = await createClassroom(INST_A_ID, {
      branch_id: BRANCH_1_ID,
      name: "  Physics Lab  ",
      capacity: 30,
      description: "  Practical teaching room  ",
      amenities: {
        has_projector: true,
        has_ac: false,
        seating_type: "lab_stations",
        equipment: ["Microscope", "Workbenches"],
        notes: "Equipment must be returned after use.",
      },
    })
    assert.equal(created.code, "CR-001")
    assert.equal(calls[2].method, "POST")
    assert.deepEqual(calls[2].data, {
      branch_id: BRANCH_1_ID,
      name: "Physics Lab",
      capacity: 30,
      description: "Practical teaching room",
      amenities: {
        has_projector: true,
        has_ac: false,
        seating_type: "lab_stations",
        equipment: ["Microscope", "Workbenches"],
        notes: "Equipment must be returned after use.",
      },
    })

    const updated = await updateClassroom(INST_A_ID, CLASSROOM_1_ID, {
      name: "Physics Lab A",
      capacity: 40,
      description: null,
    })
    assert.equal(updated.name, "Physics Lab A")
    assert.equal(updated.description, null)
    assert.equal(calls[3].method, "PATCH")
    assert.equal(
      "branch_id" in (calls[3].data as Record<string, unknown>),
      false
    )

    const deactivated = await deactivateClassroom(INST_A_ID, CLASSROOM_1_ID)
    assert.equal(deactivated.status, "inactive")

    const reactivated = await reactivateClassroom(INST_A_ID, CLASSROOM_1_ID)
    assert.equal(reactivated.status, "active")

    const archived = await archiveClassroom(INST_A_ID, CLASSROOM_1_ID)
    assert.equal(archived.status, "archived")

    for (const call of calls) {
      assert.equal(call.headers["X-Institute-Id"], INST_A_ID)
      assert.equal(call.headers["Authorization"], "Bearer token-classrooms")
    }
  })

  it("enforces strict amenities, seating types, capacity integer rules, equipment limits, and immutable branch updates", () => {
    const defaultCreatePayload = toCreateClassroomPayload(
      makeFormValues({ capacity: "", description: "" })
    )
    assert.deepEqual(defaultCreatePayload, {
      branch_id: BRANCH_1_ID,
      name: "Physics Lab",
      amenities: {},
    })

    for (const seatingType of CLASSROOM_SEATING_TYPES) {
      const parsed = classroomAmenitiesPayloadSchema.parse({
        seating_type: seatingType,
      })
      assert.equal(parsed.seating_type, seatingType)
    }

    assert.throws(() =>
      classroomAmenitiesPayloadSchema.parse({ seating_type: "standing" })
    )
    assert.throws(() =>
      classroomAmenitiesPayloadSchema.parse({ has_coffee_bar: true })
    )
    assert.throws(() =>
      classroomAmenitiesPayloadSchema.parse({ has_projector: "true" })
    )
    assert.throws(() =>
      classroomAmenitiesPayloadSchema.parse({ notes: "   " })
    )

    assert.throws(() =>
      classroomAmenitiesPayloadSchema.parse({
        equipment: ["Microscope", "microscope"],
      })
    )
    assert.throws(() =>
      classroomAmenitiesPayloadSchema.parse({
        equipment: ["   "],
      })
    )
    assert.throws(() =>
      classroomAmenitiesPayloadSchema.parse({
        equipment: Array.from(
          { length: CLASSROOM_EQUIPMENT_MAX_ITEMS + 1 },
          (_, index) => `Item ${index + 1}`
        ),
      })
    )

    const dupCheck = validateNewEquipmentItem("projector", ["Projector"])
    assert.equal(dupCheck.valid, false)

    assert.throws(() =>
      createClassroomPayloadSchema.parse({
        branch_id: BRANCH_1_ID,
        name: "Room 1",
        capacity: "30",
      })
    )
    assert.throws(() =>
      createClassroomPayloadSchema.parse({
        branch_id: BRANCH_1_ID,
        name: "Room 1",
        capacity: 0,
      })
    )
    assert.throws(() =>
      createClassroomPayloadSchema.parse({
        branch_id: BRANCH_1_ID,
        name: "Room 1",
        capacity: 12.5,
      })
    )

    const invalidCapacityForm = classroomFormSchema.safeParse(
      makeFormValues({ capacity: "0" })
    )
    assert.equal(invalidCapacityForm.success, false)

    assert.throws(() =>
      updateClassroomPayloadSchema.parse({
        branch_id: BRANCH_2_ID,
        name: "Attempt move",
      })
    )
    assert.throws(() => updateClassroomPayloadSchema.parse({}))
    assert.throws(() =>
      updateClassroomPayloadSchema.parse({ amenities: null })
    )

    const initial = makeClassroom()
    const noChanges = buildUpdateClassroomPatch(
      {
        branch_id: BRANCH_2_ID, // ignored in PATCH
        name: "Physics Lab",
        capacity: "30",
        description: "Practical teaching room",
        amenities: toClassroomAmenitiesFormValues(initial.amenities),
      },
      initial
    )
    assert.equal(noChanges.kind, "no_changes")

    const clearedAndUpdated = buildUpdateClassroomPatch(
      {
        branch_id: BRANCH_2_ID,
        name: "Physics Lab A",
        capacity: "",
        description: "",
        amenities: {
          ...toClassroomAmenitiesFormValues(initial.amenities),
          seating_type: "",
          equipment: [],
          notes: "",
        },
      },
      initial
    )
    assert.equal(clearedAndUpdated.kind, "valid")
    if (clearedAndUpdated.kind === "valid") {
      assert.equal("branch_id" in clearedAndUpdated.payload, false)
      assert.deepEqual(clearedAndUpdated.payload, {
        name: "Physics Lab A",
        capacity: null,
        description: null,
        amenities: {
          has_projector: true,
          has_ac: false,
          seating_type: null,
          equipment: [],
          notes: null,
        },
      })
    }

    const paramsParsed = listClassroomsParamsSchema.parse({
      branch_id: BRANCH_1_ID,
      status: "archived",
      limit: 50,
      offset: 0,
    })
    assert.equal(paramsParsed.branch_id, BRANCH_1_ID)
  })

  it("maps CLASSROOM_CONFLICT, INVALID_CLASSROOM_AMENITIES, BRANCH_NOT_ACTIVE, and BRANCH_ACCESS_DENIED", () => {
    const conflictErr = new HttpError("Duplicate code in branch", {
      status: 409,
      code: "CLASSROOM_CONFLICT",
    })
    assert.equal(getClassroomErrorCode(conflictErr), "CLASSROOM_CONFLICT")
    assert.equal(isClassroomConflictError(conflictErr), true)
    assert.equal(
      getClassroomErrorMessage(conflictErr),
      "Duplicate code in branch"
    )

    const amenitiesErr = new HttpError("Invalid amenities payload", {
      status: 400,
      code: "INVALID_CLASSROOM_AMENITIES",
    })
    assert.equal(isInvalidClassroomAmenitiesError(amenitiesErr), true)
    assert.equal(
      getClassroomErrorMessage(amenitiesErr),
      "Invalid amenities payload"
    )

    const branchNotActiveErr = new HttpError("Branch inactive", {
      status: 409,
      code: "BRANCH_NOT_ACTIVE",
    })
    assert.equal(isClassroomBranchError(branchNotActiveErr), true)
    assert.equal(
      getClassroomErrorMessage(branchNotActiveErr),
      "The target branch must be active before creating or modifying classrooms."
    )

    const branchDeniedErr = new HttpError("Outside scope", {
      status: 403,
      code: "BRANCH_ACCESS_DENIED",
    })
    assert.equal(isClassroomBranchError(branchDeniedErr), true)
    assert.equal(isClassroomPermissionError(branchDeniedErr), true)
    assert.equal(
      getClassroomErrorMessage(branchDeniedErr),
      "You do not have branch access for this classroom or selected branch."
    )
  })

  it("enforces branch-scoped permissions (without all-branch requirement), active branch rules, and academic.enabled", () => {
    const institute = makeInstitute()

    // Selected-branch manager with active branch CAN create and manage classrooms in their branch
    const selectedBranchCaps = resolveClassroomCapabilities({
      auth: makeAuth({
        branch_access: {
          branch_access_type: "selected",
          is_all_branches: false,
          branch_ids: [BRANCH_1_ID],
          branches: [makeBranchSummary({ id: BRANCH_1_ID, status: "active" })],
        },
      }),
      institute,
      academicEntitlement: makeEntitlement(true),
      hasResolvedEntitlements: true,
    })
    assert.equal(selectedBranchCaps.canRead, true)
    assert.equal(selectedBranchCaps.canManage, true)
    assert.equal(selectedBranchCaps.hasAllBranchScope, false)
    assert.equal(selectedBranchCaps.canCreateClassroom, true)
    assert.equal(
      selectedBranchCaps.canEditClassroom(makeClassroom({ branch_id: BRANCH_1_ID })),
      true
    )
    assert.equal(
      selectedBranchCaps.canEditClassroom(
        makeClassroom({
          branch_id: BRANCH_2_ID,
          branch: {
            id: BRANCH_2_ID,
            code: "SEC",
            name: "Second Branch",
            status: "active",
          },
        })
      ),
      false
    )

    // Selected-branch manager with only inactive branch CANNOT create or mutate
    const inactiveBranchCaps = resolveClassroomCapabilities({
      auth: makeAuth({
        branch_access: {
          branch_access_type: "selected",
          is_all_branches: false,
          branch_ids: [BRANCH_1_ID],
          branches: [
            makeBranchSummary({ id: BRANCH_1_ID, status: "inactive" }),
          ],
        },
      }),
      institute,
      academicEntitlement: makeEntitlement(true),
      hasResolvedEntitlements: true,
    })
    assert.equal(inactiveBranchCaps.canCreateClassroom, false)
    assert.match(
      inactiveBranchCaps.createBlockedReason ?? "",
      /accessible active branch/i
    )
    assert.equal(
      inactiveBranchCaps.canEditClassroom(
        makeClassroom({
          branch: {
            id: BRANCH_1_ID,
            code: "MAIN",
            name: "Main Branch",
            status: "inactive",
          },
        })
      ),
      false
    )

    // Read-only user works even when academic.enabled is false
    const readOnlyCaps = resolveClassroomCapabilities({
      auth: makeAuth({
        effective_permissions: ["academic.classrooms.read"],
      }),
      institute,
      academicEntitlement: makeEntitlement(false),
      hasResolvedEntitlements: true,
    })
    assert.equal(readOnlyCaps.canRead, true)
    assert.equal(readOnlyCaps.canManage, false)
    assert.equal(readOnlyCaps.canCreateClassroom, false)

    // Disabled academic.enabled blocks writes
    const disabledEntitlementCaps = resolveClassroomCapabilities({
      auth: makeAuth({ is_owner: true }),
      institute,
      academicEntitlement: makeEntitlement(false),
      hasResolvedEntitlements: true,
    })
    assert.equal(disabledEntitlementCaps.canCreateClassroom, false)
    assert.match(
      disabledEntitlementCaps.createBlockedReason ?? "",
      /academic\.enabled/i
    )

    // Lifecycle status gating
    assert.equal(
      selectedBranchCaps.canDeactivateClassroom(
        makeClassroom({ status: "active" })
      ),
      true
    )
    assert.equal(
      selectedBranchCaps.canReactivateClassroom(
        makeClassroom({ status: "inactive" })
      ),
      true
    )
    assert.equal(
      selectedBranchCaps.canArchiveClassroom(
        makeClassroom({ status: "archived" })
      ),
      false
    )
  })

  it("scopes classroom query keys by institute and branch_id and invalidates caches cleanly", async () => {
    const queryClient = new QueryClient()
    const instAListKey = classroomQueryKeys.list(INST_A_ID, {
      branch_id: BRANCH_1_ID,
      status: "active",
      limit: 20,
      offset: 0,
    })
    const instBListKey = classroomQueryKeys.list(INST_B_ID, {
      branch_id: BRANCH_2_ID,
      status: "active",
      limit: 20,
      offset: 0,
    })

    queryClient.setQueryData(instAListKey, {
      data: { classrooms: [makeClassroom()] },
      pagination: { total: 1, limit: 20, offset: 0 },
    })
    queryClient.setQueryData(instBListKey, {
      data: { classrooms: [makeClassroom({ institute_id: INST_B_ID })] },
      pagination: { total: 1, limit: 20, offset: 0 },
    })

    assert.equal(isQueryForOtherInstitute(instBListKey, INST_A_ID), true)
    assert.equal(isQueryForOtherInstitute(instAListKey, INST_A_ID), false)

    const updated = makeClassroom({ name: "Physics Lab Updated" })
    await refreshClassroomQueries(queryClient, INST_A_ID, {
      updatedClassroom: updated,
    })

    assert.deepEqual(
      queryClient.getQueryData(
        classroomQueryKeys.detail(INST_A_ID, CLASSROOM_1_ID)
      ),
      updated
    )
    assert.equal(queryClient.getQueryState(instAListKey)?.isInvalidated, true)
    assert.equal(queryClient.getQueryState(instBListKey)?.isInvalidated, false)
  })
})
