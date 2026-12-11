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
import { subjectQueryKeys } from "@/features/subjects/keys"
import {
  HttpError,
  configureHttpAuth,
  configureHttpInstitute,
  http,
} from "@/lib/http"

import {
  archiveCourse,
  assignCourseSubject,
  createCourse,
  deactivateCourse,
  getCourseBranches,
  getCourseDetails,
  getCourseSubjects,
  listCourses,
  reactivateCourse,
  removeCourseSubject,
  reorderCourseSubjects,
  setCourseBranchPricing,
  setCourseBranches,
  updateCourse,
} from "./api"
import {
  getCourseErrorCode,
  getCourseErrorMessage,
  isCourseBranchesRequiredError,
  isCourseConflictError,
  isCourseEntitlementDisabledError,
  isCourseNotAvailableAtBranchError,
  isCoursePermissionError,
} from "./errors"
import { refreshCourseQueries } from "./hooks/use-course-mutations"
import { courseQueryKeys } from "./keys"
import { resolveCourseCapabilities } from "./permissions"
import {
  buildUpdateCoursePatch,
  courseFormSchema,
  createCoursePayloadSchema,
  listCoursesParamsSchema,
  reorderCourseSubjectsPayloadSchema,
  setCourseBranchPricingPayloadSchema,
  setCourseBranchesPayloadSchema,
  toCreateCoursePayload,
  updateCoursePayloadSchema,
} from "./schema"
import type {
  AcademicCourse,
  AcademicCourseDetail,
  CourseBranchAvailability,
  CourseSubjectItem,
} from "./types"

const INST_A_ID = "11111111-1111-4111-8111-111111111111"
const INST_B_ID = "22222222-2222-4222-8222-222222222222"
const COURSE_1_ID = "33333333-3333-4333-8333-333333333333"
const BRANCH_1_ID = "44444444-4444-4444-8444-444444444444"
const BRANCH_2_ID = "55555555-5555-4555-8555-555555555555"
const SUBJECT_1_ID = "66666666-6666-4666-8666-666666666666"
const SUBJECT_2_ID = "77777777-7777-4777-8777-777777777777"
const MEMBER_ID = "88888888-8888-4888-8888-888888888888"

function makeBranchAvailability(
  overrides?: Partial<CourseBranchAvailability>
): CourseBranchAvailability {
  return {
    branch_id: BRANCH_1_ID,
    branch_code: "MAIN",
    branch_name: "Main Branch",
    is_default: true,
    branch_status: "active",
    fee_override: null,
    effective_fee: "24000.00",
    is_fee_overridden: false,
    ...overrides,
  }
}

function makeCourseSubject(
  overrides?: Partial<CourseSubjectItem>
): CourseSubjectItem {
  return {
    subject_id: SUBJECT_1_ID,
    code: "SUB-001",
    name: "Mathematics",
    description: "Core algebra",
    status: "active",
    sort_order: 0,
    ...overrides,
  }
}

function makeCourse(overrides?: Partial<AcademicCourse>): AcademicCourse {
  return {
    id: COURSE_1_ID,
    institute_id: INST_A_ID,
    code: "CRS-001",
    name: "JEE Foundation",
    description: "Foundation program",
    duration_value: 12,
    duration_unit: "months",
    base_fee: "24000.00",
    branch_availability_type: "all",
    status: "active",
    created_at: "2026-12-10T03:00:00Z",
    updated_at: "2026-12-10T03:00:00Z",
    ...overrides,
  }
}

function makeCourseDetail(
  overrides?: Partial<AcademicCourseDetail>
): AcademicCourseDetail {
  return {
    ...makeCourse(),
    branches: [makeBranchAvailability()],
    subjects: [makeCourseSubject()],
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
      "academic.courses.read",
      "academic.courses.manage",
      "academic.subjects.read",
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

describe("FE-15 Courses Management", () => {
  it("integrates all 14 documented course, branch-pricing, and subject endpoints with institute scoping", async () => {
    setupHttpContext(INST_A_ID)
    const calls: Array<{
      method: string
      url: string
      params?: unknown
      body?: unknown
      header?: unknown
    }> = []

    const branch1Inherited = makeBranchAvailability()
    const branch2Zero = makeBranchAvailability({
      branch_id: BRANCH_2_ID,
      branch_code: "WEST",
      branch_name: "West Branch",
      is_default: false,
      fee_override: "0.00",
      effective_fee: "0.00",
      is_fee_overridden: true,
    })
    const subject1 = makeCourseSubject({ sort_order: 0 })
    const subject2 = makeCourseSubject({
      subject_id: SUBJECT_2_ID,
      code: "SUB-002",
      name: "Physics",
      sort_order: 1,
    })

    const detail = makeCourseDetail({
      branches: [branch1Inherited, branch2Zero],
      subjects: [subject1],
    })
    const branchFilteredCourse = makeCourse({
      branch_pricing: {
        branch_id: BRANCH_2_ID,
        fee_override: "0.00",
        effective_fee: "0.00",
        is_fee_overridden: true,
      },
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

      if (method === "GET" && url === `/institutes/${INST_A_ID}/courses`) {
        const hasBranchFilter = Boolean(
          (config.params as Record<string, unknown> | undefined)?.branch_id
        )
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: {
            data: {
              courses: [hasBranchFilter ? branchFilteredCourse : makeCourse()],
            },
            pagination: { total: 1, limit: 20, offset: 0 },
          },
        } as AxiosResponse
      }

      if (
        method === "GET" &&
        url === `/institutes/${INST_A_ID}/courses/${COURSE_1_ID}`
      ) {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: { data: { course: detail } },
        } as AxiosResponse
      }

      if (method === "POST" && url === `/institutes/${INST_A_ID}/courses`) {
        return {
          status: 201,
          statusText: "Created",
          headers: {},
          config,
          data: { data: { course: detail } },
        } as AxiosResponse
      }

      if (
        method === "PATCH" &&
        url === `/institutes/${INST_A_ID}/courses/${COURSE_1_ID}`
      ) {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: {
            data: {
              course: makeCourseDetail({
                base_fee: "25000.00",
                duration_value: null,
                duration_unit: null,
              }),
            },
          },
        } as AxiosResponse
      }

      if (
        method === "POST" &&
        url === `/institutes/${INST_A_ID}/courses/${COURSE_1_ID}/deactivate`
      ) {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: { data: { course: makeCourseDetail({ status: "inactive" }) } },
        } as AxiosResponse
      }

      if (
        method === "POST" &&
        url === `/institutes/${INST_A_ID}/courses/${COURSE_1_ID}/reactivate`
      ) {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: { data: { course: makeCourseDetail({ status: "active" }) } },
        } as AxiosResponse
      }

      if (
        method === "POST" &&
        url === `/institutes/${INST_A_ID}/courses/${COURSE_1_ID}/archive`
      ) {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: { data: { course: makeCourseDetail({ status: "archived" }) } },
        } as AxiosResponse
      }

      if (
        method === "GET" &&
        url === `/institutes/${INST_A_ID}/courses/${COURSE_1_ID}/branches`
      ) {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: {
            data: {
              course_id: COURSE_1_ID,
              branch_availability_type: "all",
              base_fee: "24000.00",
              branches: [branch1Inherited, branch2Zero],
            },
          },
        } as AxiosResponse
      }

      if (
        method === "PUT" &&
        url === `/institutes/${INST_A_ID}/courses/${COURSE_1_ID}/branches`
      ) {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: {
            data: {
              course_id: COURSE_1_ID,
              branch_availability_type: "selected",
              base_fee: "24000.00",
              branches: [branch2Zero],
            },
          },
        } as AxiosResponse
      }

      if (
        method === "PATCH" &&
        url ===
          `/institutes/${INST_A_ID}/courses/${COURSE_1_ID}/branches/${BRANCH_2_ID}`
      ) {
        const feeOverride = (parsedBody as { fee_override: unknown })
          .fee_override
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: {
            data: {
              branch:
                feeOverride === null
                  ? makeBranchAvailability({
                      branch_id: BRANCH_2_ID,
                      branch_code: "WEST",
                      branch_name: "West Branch",
                      is_default: false,
                      fee_override: null,
                      effective_fee: "24000.00",
                      is_fee_overridden: false,
                    })
                  : branch2Zero,
            },
          },
        } as AxiosResponse
      }

      if (
        method === "GET" &&
        url === `/institutes/${INST_A_ID}/courses/${COURSE_1_ID}/subjects`
      ) {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: {
            data: {
              course_id: COURSE_1_ID,
              subjects: [subject1],
            },
          },
        } as AxiosResponse
      }

      if (
        method === "POST" &&
        url === `/institutes/${INST_A_ID}/courses/${COURSE_1_ID}/subjects`
      ) {
        return {
          status: 201,
          statusText: "Created",
          headers: {},
          config,
          data: {
            data: {
              course_id: COURSE_1_ID,
              subject: subject2,
              subjects: [subject1, subject2],
            },
          },
        } as AxiosResponse
      }

      if (
        method === "PUT" &&
        url ===
          `/institutes/${INST_A_ID}/courses/${COURSE_1_ID}/subjects/reorder`
      ) {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: {
            data: {
              course_id: COURSE_1_ID,
              subjects: [
                { ...subject2, sort_order: 0 },
                { ...subject1, sort_order: 1 },
              ],
            },
          },
        } as AxiosResponse
      }

      if (
        method === "DELETE" &&
        url ===
          `/institutes/${INST_A_ID}/courses/${COURSE_1_ID}/subjects/${SUBJECT_1_ID}`
      ) {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: {
            data: {
              course_id: COURSE_1_ID,
              removed_subject_id: SUBJECT_1_ID,
              subjects: [{ ...subject2, sort_order: 0 }],
            },
          },
        } as AxiosResponse
      }

      throw new Error(`Unexpected request: ${method} ${url}`)
    }
    http.defaults.adapter = mockAdapter

    const unfilteredList = await listCourses(INST_A_ID, {
      search: "  JEE  ",
      status: "active",
      include_archived: false,
      branch_availability_type: "all",
      subject_id: SUBJECT_1_ID,
      limit: 20,
      offset: 0,
    })
    assert.equal(unfilteredList.data.courses[0].branch_pricing, undefined)
    assert.equal(unfilteredList.data.courses[0].base_fee, "24000.00")

    const branchFilteredList = await listCourses(INST_A_ID, {
      branch_id: BRANCH_2_ID,
    })
    assert.equal(
      branchFilteredList.data.courses[0].branch_pricing?.effective_fee,
      "0.00"
    )
    assert.equal(
      branchFilteredList.data.courses[0].branch_pricing?.is_fee_overridden,
      true
    )

    const fetched = await getCourseDetails(INST_A_ID, COURSE_1_ID)
    assert.equal(fetched.code, "CRS-001")
    assert.equal(fetched.branches.length, 2)

    const created = await createCourse(INST_A_ID, {
      name: "JEE Foundation",
      base_fee: "24000.00",
      duration_value: 12,
      duration_unit: "months",
    })
    assert.equal(created.code, "CRS-001")

    const updated = await updateCourse(INST_A_ID, COURSE_1_ID, {
      duration_value: null,
      duration_unit: null,
      base_fee: "25000.00",
    })
    assert.equal(updated.base_fee, "25000.00")
    assert.equal(updated.duration_value, null)

    assert.equal(
      (await deactivateCourse(INST_A_ID, COURSE_1_ID)).status,
      "inactive"
    )
    assert.equal(
      (await reactivateCourse(INST_A_ID, COURSE_1_ID)).status,
      "active"
    )
    assert.equal(
      (await archiveCourse(INST_A_ID, COURSE_1_ID)).status,
      "archived"
    )

    const branchesRes = await getCourseBranches(INST_A_ID, COURSE_1_ID)
    assert.equal(branchesRes.branches[1].fee_override, "0.00")

    const updatedAvailability = await setCourseBranches(
      INST_A_ID,
      COURSE_1_ID,
      {
        branch_availability_type: "selected",
        branches: [{ branch_id: BRANCH_2_ID, fee_override: 0 }],
      }
    )
    assert.equal(updatedAvailability.branch_availability_type, "selected")

    const zeroOverrideBranch = await setCourseBranchPricing(
      INST_A_ID,
      COURSE_1_ID,
      BRANCH_2_ID,
      { fee_override: 0 }
    )
    assert.equal(zeroOverrideBranch.effective_fee, "0.00")
    assert.equal(zeroOverrideBranch.is_fee_overridden, true)

    const resetBranch = await setCourseBranchPricing(
      INST_A_ID,
      COURSE_1_ID,
      BRANCH_2_ID,
      { fee_override: null }
    )
    assert.equal(resetBranch.fee_override, null)
    assert.equal(resetBranch.effective_fee, "24000.00")
    assert.equal(resetBranch.is_fee_overridden, false)

    const subjectsRes = await getCourseSubjects(INST_A_ID, COURSE_1_ID)
    assert.equal(subjectsRes.subjects.length, 1)

    const assignedRes = await assignCourseSubject(INST_A_ID, COURSE_1_ID, {
      subject_id: SUBJECT_2_ID,
      sort_order: 1,
    })
    assert.equal(assignedRes.subjects.length, 2)

    const reorderedRes = await reorderCourseSubjects(INST_A_ID, COURSE_1_ID, {
      subjects: [
        { subject_id: SUBJECT_2_ID, sort_order: 0 },
        { subject_id: SUBJECT_1_ID, sort_order: 1 },
      ],
    })
    assert.equal(reorderedRes.subjects[0].subject_id, SUBJECT_2_ID)

    const removedRes = await removeCourseSubject(
      INST_A_ID,
      COURSE_1_ID,
      SUBJECT_1_ID
    )
    assert.equal(removedRes.removed_subject_id, SUBJECT_1_ID)
    assert.equal(removedRes.subjects.length, 1)

    assert.equal(calls.length, 16)
    for (const call of calls) {
      assert.equal(call.header, INST_A_ID)
    }
    assert.deepEqual(calls[0].params, {
      search: "JEE",
      status: "active",
      include_archived: false,
      branch_availability_type: "all",
      subject_id: SUBJECT_1_ID,
      limit: 20,
      offset: 0,
    })
  })

  it("enforces duration pair, selected-branch requirement, zero/null fee overrides, and strict update patches", () => {
    // duration_value and duration_unit must be supplied together or both omitted
    assert.equal(
      createCoursePayloadSchema.safeParse({
        name: "Physics Crash Course",
        base_fee: 5000,
        duration_value: 6,
      }).success,
      false
    )
    assert.equal(
      createCoursePayloadSchema.safeParse({
        name: "Physics Crash Course",
        base_fee: 5000,
        duration_unit: "weeks",
      }).success,
      false
    )
    assert.equal(
      createCoursePayloadSchema.safeParse({
        name: "Physics Crash Course",
        base_fee: 0,
      }).success,
      true
    )

    // selected branch availability requires at least one branch
    assert.equal(
      createCoursePayloadSchema.safeParse({
        name: "Selected Course",
        base_fee: 1000,
        branch_availability_type: "selected",
        branches: [],
      }).success,
      false
    )
    assert.equal(
      setCourseBranchesPayloadSchema.safeParse({
        branch_availability_type: "selected",
        branches: [],
      }).success,
      false
    )

    // duplicate branch or subject IDs rejected
    assert.equal(
      createCoursePayloadSchema.safeParse({
        name: "Dup Branches",
        base_fee: 1000,
        branch_availability_type: "selected",
        branches: [{ branch_id: BRANCH_1_ID }, { branch_id: BRANCH_1_ID }],
      }).success,
      false
    )
    assert.equal(
      reorderCourseSubjectsPayloadSchema.safeParse({
        subjects: [
          { subject_id: SUBJECT_1_ID, sort_order: 0 },
          { subject_id: SUBJECT_1_ID, sort_order: 1 },
        ],
      }).success,
      false
    )

    // fee_override: 0 and null are both valid and required on branch pricing
    assert.equal(
      setCourseBranchPricingPayloadSchema.safeParse({ fee_override: 0 }).success,
      true
    )
    assert.equal(
      setCourseBranchPricingPayloadSchema.safeParse({ fee_override: null })
        .success,
      true
    )
    assert.equal(
      setCourseBranchPricingPayloadSchema.safeParse({}).success,
      false
    )

    // update duration requires both keys
    assert.equal(
      updateCoursePayloadSchema.safeParse({ duration_value: null }).success,
      false
    )
    assert.equal(
      updateCoursePayloadSchema.safeParse({
        duration_value: null,
        duration_unit: null,
      }).success,
      true
    )

    // form schema & payload builders
    const formValues = courseFormSchema.parse({
      name: "  NEET Complete  ",
      description: "   ",
      duration_value: "12",
      duration_unit: "months",
      base_fee: "15000.50",
      branch_availability_type: "selected",
      branches: [
        { branch_id: BRANCH_1_ID, included: true, fee_override: "0" },
        { branch_id: BRANCH_2_ID, included: false, fee_override: "999" },
      ],
      subjects: [],
    })
    const createPayload = toCreateCoursePayload(formValues)
    assert.equal(createPayload.name, "NEET Complete")
    assert.equal("description" in createPayload, false)
    assert.deepEqual(createPayload.branches, [
      { branch_id: BRANCH_1_ID, fee_override: 0 },
    ])
    assert.equal("subjects" in createPayload, false)

    // buildUpdateCoursePatch emits no_changes when unchanged and clears duration/description properly
    const initialCourse = makeCourseDetail({
      name: "NEET Complete",
      description: "Original",
      duration_value: 12,
      duration_unit: "months",
      base_fee: "15000.50",
      branch_availability_type: "selected",
      branches: [
        makeBranchAvailability({
          branch_id: BRANCH_1_ID,
          fee_override: "0.00",
          effective_fee: "0.00",
          is_fee_overridden: true,
        }),
      ],
    })
    const unchanged = buildUpdateCoursePatch(
      {
        name: "NEET Complete",
        description: "Original",
        duration_value: "12",
        duration_unit: "months",
        base_fee: "15000.5",
        branch_availability_type: "selected",
        branches: [
          { branch_id: BRANCH_1_ID, included: true, fee_override: "0" },
        ],
        subjects: [],
      },
      initialCourse
    )
    assert.equal(unchanged.kind, "no_changes")

    const cleared = buildUpdateCoursePatch(
      {
        name: "NEET Complete",
        description: "",
        duration_value: "",
        duration_unit: "",
        base_fee: "15000.50",
        branch_availability_type: "selected",
        branches: [
          { branch_id: BRANCH_1_ID, included: true, fee_override: "0" },
        ],
        subjects: [],
      },
      initialCourse
    )
    assert.equal(cleared.kind, "valid")
    if (cleared.kind === "valid") {
      assert.deepEqual(cleared.payload, {
        description: null,
        duration_value: null,
        duration_unit: null,
      })
    }

    assert.equal(
      listCoursesParamsSchema.safeParse({ branch_id: "all" }).success,
      false
    )
  })

  it("maps COURSE_CONFLICT, COURSE_BRANCHES_REQUIRED, COURSE_NOT_AVAILABLE_AT_BRANCH, and ENTITLEMENT_DISABLED cleanly", () => {
    const conflictErr = new HttpError("Course name already exists", {
      status: 409,
      code: "COURSE_CONFLICT",
    })
    assert.equal(getCourseErrorCode(conflictErr), "COURSE_CONFLICT")
    assert.equal(isCourseConflictError(conflictErr), true)
    assert.equal(
      getCourseErrorMessage(conflictErr),
      "Course name already exists"
    )

    const branchesReqErr = new HttpError("Select at least one branch", {
      status: 400,
      code: "COURSE_BRANCHES_REQUIRED",
    })
    assert.equal(isCourseBranchesRequiredError(branchesReqErr), true)
    assert.equal(
      getCourseErrorMessage(branchesReqErr),
      "Select at least one branch"
    )

    const notAvailableErr = new HttpError(
      "Course is not available at West Branch",
      {
        status: 409,
        code: "COURSE_NOT_AVAILABLE_AT_BRANCH",
      }
    )
    assert.equal(isCourseNotAvailableAtBranchError(notAvailableErr), true)
    assert.equal(
      getCourseErrorMessage(notAvailableErr),
      "Course is not available at West Branch"
    )

    const entitlementErr = new HttpError("Entitlement disabled", {
      status: 403,
      code: "ENTITLEMENT_DISABLED",
    })
    assert.equal(isCourseEntitlementDisabledError(entitlementErr), true)
    assert.equal(isCoursePermissionError(entitlementErr), true)
    assert.match(getCourseErrorMessage(entitlementErr), /academic\.enabled/)
  })

  it("enforces global all-branch gates, restricted selected-branch pricing access, and academic.enabled restrictions", () => {
    const activeInstitute = makeInstitute()
    const enabledEntitlement = makeAcademicEntitlement(true)
    const disabledEntitlement = makeAcademicEntitlement(false)

    const activeCourse = makeCourse({ status: "active" })
    const inactiveCourse = makeCourse({ status: "inactive" })
    const archivedCourse = makeCourse({ status: "archived" })

    const activeBranch1 = makeBranchAvailability({
      branch_id: BRANCH_1_ID,
      branch_status: "active",
    })
    const inactiveBranch1 = makeBranchAvailability({
      branch_id: BRANCH_1_ID,
      branch_status: "inactive",
    })
    const activeBranch2 = makeBranchAvailability({
      branch_id: BRANCH_2_ID,
      branch_status: "active",
    })

    // 1. All-branch manager with academic.enabled
    const globalManager = resolveCourseCapabilities({
      auth: makeAuth(),
      institute: activeInstitute,
      academicEntitlement: enabledEntitlement,
      hasResolvedEntitlements: true,
    })
    assert.equal(globalManager.canRead, true)
    assert.equal(globalManager.canCreateCourse, true)
    assert.equal(globalManager.canEditCourse(activeCourse), true)
    assert.equal(globalManager.canDeactivateCourse(activeCourse), true)
    assert.equal(globalManager.canReactivateCourse(inactiveCourse), true)
    assert.equal(globalManager.canArchiveCourse(activeCourse), true)
    assert.equal(globalManager.canManageCourseAvailability(activeCourse), true)
    assert.equal(globalManager.canManageCourseSubjects(activeCourse), true)
    assert.equal(
      globalManager.canManageBranchPricingForCourse(activeCourse, activeBranch2),
      true
    )
    assert.equal(globalManager.canEditCourse(archivedCourse), false)
    assert.equal(
      globalManager.canManageBranchPricingForCourse(archivedCourse, activeBranch1),
      false
    )

    // 2. Restricted selected-branch manager: blocked from global course ops & subject mapping,
    //    allowed to manage pricing ONLY for their accessible active branches!
    const restrictedBranchManager = resolveCourseCapabilities({
      auth: makeAuth({
        branch_access: {
          branch_access_type: "selected",
          is_all_branches: false,
          branch_ids: [BRANCH_1_ID],
          branches: [],
        },
      }),
      institute: activeInstitute,
      academicEntitlement: enabledEntitlement,
      hasResolvedEntitlements: true,
    })
    assert.equal(restrictedBranchManager.canRead, true)
    assert.equal(restrictedBranchManager.canManage, true)
    assert.equal(restrictedBranchManager.hasAllBranchScope, false)
    assert.equal(restrictedBranchManager.canCreateCourse, false)
    assert.equal(restrictedBranchManager.canEditCourse(activeCourse), false)
    assert.equal(
      restrictedBranchManager.canManageCourseAvailability(activeCourse),
      false
    )
    assert.equal(
      restrictedBranchManager.canManageCourseSubjects(activeCourse),
      false
    )
    assert.equal(restrictedBranchManager.canManageAnyBranchPricing, true)
    assert.equal(
      restrictedBranchManager.canManageBranchPricingForCourse(
        activeCourse,
        activeBranch1
      ),
      true
    )
    assert.equal(
      restrictedBranchManager.canManageBranchPricingForCourse(
        activeCourse,
        inactiveBranch1
      ),
      false
    )
    assert.equal(
      restrictedBranchManager.canManageBranchPricingForCourse(
        activeCourse,
        activeBranch2
      ),
      false
    )

    // 3. Read-only member
    const readOnlyCaps = resolveCourseCapabilities({
      auth: makeAuth({ effective_permissions: ["academic.courses.read"] }),
      institute: activeInstitute,
      academicEntitlement: enabledEntitlement,
      hasResolvedEntitlements: true,
    })
    assert.equal(readOnlyCaps.canRead, true)
    assert.equal(readOnlyCaps.canManage, false)
    assert.equal(readOnlyCaps.canManageAnyBranchPricing, false)
    assert.equal(
      readOnlyCaps.canManageBranchPricingForCourse(activeCourse, activeBranch1),
      false
    )

    // 4. academic.enabled disabled blocks both global and branch pricing mutations
    const entitlementDisabledCaps = resolveCourseCapabilities({
      auth: makeAuth(),
      institute: activeInstitute,
      academicEntitlement: disabledEntitlement,
      hasResolvedEntitlements: true,
    })
    assert.equal(entitlementDisabledCaps.canRead, true)
    assert.equal(entitlementDisabledCaps.canCreateCourse, false)
    assert.equal(entitlementDisabledCaps.canManageAnyBranchPricing, false)
    assert.match(
      entitlementDisabledCaps.globalMutationsBlockedReason ?? "",
      /academic\.enabled/
    )
  })

  it("scopes course query keys by institute/branch/subject and invalidates course + subject queries on relationship mutations", async () => {
    const queryClient = new QueryClient()

    const listKeyA = courseQueryKeys.list(INST_A_ID, {
      branch_id: BRANCH_1_ID,
      subject_id: SUBJECT_1_ID,
    })
    const detailKeyA = courseQueryKeys.detail(INST_A_ID, COURSE_1_ID)
    const branchesKeyA = courseQueryKeys.branches(INST_A_ID, COURSE_1_ID)
    const subjectsRelKeyA = courseQueryKeys.subjects(INST_A_ID, COURSE_1_ID)
    const catalogSubjectKeyA = subjectQueryKeys.list(INST_A_ID, {
      course_id: COURSE_1_ID,
    })
    const listKeyB = courseQueryKeys.list(INST_B_ID)

    queryClient.setQueryData(listKeyA, {
      data: { courses: [] },
      pagination: { total: 0, limit: 50, offset: 0 },
    })
    queryClient.setQueryData(detailKeyA, makeCourseDetail())
    queryClient.setQueryData(branchesKeyA, {
      course_id: COURSE_1_ID,
      branch_availability_type: "all",
      base_fee: "24000.00",
      branches: [],
    })
    queryClient.setQueryData(subjectsRelKeyA, {
      course_id: COURSE_1_ID,
      subjects: [],
    })
    queryClient.setQueryData(catalogSubjectKeyA, {
      data: { subjects: [] },
      pagination: { total: 0, limit: 50, offset: 0 },
    })
    queryClient.setQueryData(listKeyB, {
      data: { courses: [] },
      pagination: { total: 0, limit: 50, offset: 0 },
    })

    assert.equal(isQueryForOtherInstitute(listKeyA, INST_A_ID), false)
    assert.equal(isQueryForOtherInstitute(listKeyB, INST_A_ID), true)

    await refreshCourseQueries(queryClient, INST_A_ID, {
      courseId: COURSE_1_ID,
      updatedSubjects: {
        course_id: COURSE_1_ID,
        subjects: [makeCourseSubject()],
      },
      invalidateSubjects: true,
    })

    assert.equal(queryClient.getQueryState(listKeyA)?.isInvalidated, true)
    assert.equal(queryClient.getQueryState(detailKeyA)?.isInvalidated, true)
    assert.equal(queryClient.getQueryState(branchesKeyA)?.isInvalidated, true)
    assert.equal(
      queryClient.getQueryState(subjectsRelKeyA)?.isInvalidated,
      true
    )
    assert.equal(
      queryClient.getQueryState(catalogSubjectKeyA)?.isInvalidated,
      true
    )
    assert.equal(queryClient.getQueryState(listKeyB)?.isInvalidated, false)
  })
})
