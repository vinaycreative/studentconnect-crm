import assert from "node:assert/strict"
import { afterEach, describe, it } from "node:test"
import { QueryClient } from "@tanstack/react-query"
import type { AxiosAdapter, AxiosResponse } from "axios"

import { refreshEmployeeRelatedQueries } from "@/features/employees/hooks/use-employee-mutations"
import { employeeQueryKeys } from "@/features/employees/keys"
import type { InstituteEmployeeDetail } from "@/features/employees/types"
import type {
  InstituteWithMembership,
  SelfAuthorizationResult,
} from "@/features/institutes"
import { isQueryForOtherInstitute } from "@/features/institutes/service"
import { refreshMemberRelatedQueries } from "@/features/members/hooks/use-member-mutations"
import { memberQueryKeys } from "@/features/members/keys"
import { DEFAULT_NOTIFICATION_PREFERENCES } from "@/features/members/schema"
import type { InstituteMemberDetail } from "@/features/members/types"
import {
  subscriptionQueryKeys,
  type EffectiveEntitlement,
  type ResourceUsageMetric,
} from "@/features/subscriptions"
import {
  HttpError,
  configureHttpAuth,
  configureHttpInstitute,
  http,
} from "@/lib/http"

import {
  archiveProfessor,
  assignProfessorSubject,
  createProfessor,
  deactivateProfessor,
  getProfessorDetails,
  getProfessorSubjects,
  listProfessorSubjects,
  listProfessors,
  reactivateProfessor,
  removeProfessorSubject,
  updateProfessor,
} from "./api"
import {
  getProfessorErrorCode,
  getProfessorErrorMessage,
  getProfessorExpertiseErrorMessage,
  isProfessorPermissionError,
} from "./errors"
import {
  refreshProfessorExpertiseQueries,
  refreshProfessorRelatedQueries,
} from "./hooks/use-professor-mutations"
import { professorQueryKeys } from "./keys"
import { resolveProfessorCapabilities } from "./permissions"
import {
  assignProfessorSubjectPayloadSchema,
  buildUpdateProfessorPatch,
  createProfessorPayloadSchema,
  instituteProfessorDetailSchema,
  isValidExperienceMonthsString,
  listProfessorSubjectsParamsSchema,
  listProfessorsParamsSchema,
  professorExistingMemberFormSchema,
  professorNewMemberFormSchema,
  professorSubjectMappingSchema,
  toCreateProfessorExistingMemberPayload,
  toCreateProfessorNewMemberPayload,
} from "./schema"
import type { InstituteProfessorDetail } from "./types"

const INST_A_ID = "11111111-1111-4111-8111-111111111111"
const INST_B_ID = "22222222-2222-4222-8222-222222222222"
const MEMBER_OWNER_ID = "33333333-3333-4333-8333-333333333333"
const MEMBER_PROF_ID = "44444444-4444-4444-8444-444444444444"
const EMPLOYEE_ID = "55555555-5555-4555-8555-555555555555"
const PROFESSOR_ID = "66666666-6666-4666-8666-666666666666"
const ROLE_ID = "77777777-7777-4777-8777-777777777777"
const BRANCH_1_ID = "88888888-8888-4888-8888-888888888888"
const BRANCH_2_ID = "99999999-9999-4999-8999-999999999999"
const AUTH_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const SUBJECT_1_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const SUBJECT_2_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"

function makeProfessor(
  overrides?: Partial<InstituteProfessorDetail>,
): InstituteProfessorDetail {
  return {
    id: PROFESSOR_ID,
    institute_id: INST_A_ID,
    member_id: MEMBER_PROF_ID,
    professor_code: "PROF-0001",
    qualifications: "M.Sc. Physics",
    teaching_experience_months: 36,
    bio: "Physics educator",
    status: "active",
    created_at: "2026-12-09T10:00:00Z",
    updated_at: "2026-12-09T10:00:00Z",
    member: {
      id: MEMBER_PROF_ID,
      institute_id: INST_A_ID,
      auth_id: null,
      first_name: "Asha",
      last_name: "Patil",
      email: "asha@example.com",
      phone: "+919876543210",
      avatar_url: null,
      date_of_birth: null,
      gender: null,
      address: null,
      branch_access_type: "selected",
      status: "active",
      is_owner: false,
      has_crm_access: false,
      roles: [],
      assigned_branch_ids: [BRANCH_1_ID],
    },
    employee_profile: null,
    ...overrides,
  }
}

function makeEmployee(
  overrides?: Partial<InstituteEmployeeDetail>,
): InstituteEmployeeDetail {
  return {
    id: EMPLOYEE_ID,
    institute_id: INST_A_ID,
    member_id: MEMBER_PROF_ID,
    employee_code: "EMP-0001",
    designation: "Senior Lecturer",
    employment_type: "full_time",
    joining_date: "2026-12-01",
    leaving_date: null,
    status: "active",
    created_at: "2026-12-09T10:00:00Z",
    updated_at: "2026-12-09T10:00:00Z",
    member: makeProfessor().member,
    professor_profile: null,
    ...overrides,
  }
}

function makeMember(
  overrides?: Partial<InstituteMemberDetail>,
): InstituteMemberDetail {
  return {
    id: MEMBER_PROF_ID,
    institute_id: INST_A_ID,
    auth_id: null,
    first_name: "Asha",
    last_name: "Patil",
    email: "asha@example.com",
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
      "professors.read",
      "professors.manage",
      "members.read",
      "members.manage",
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

function makeProfessorUsageMetric(
  overrides?: Partial<ResourceUsageMetric>,
): ResourceUsageMetric {
  return {
    feature_key: "professors.limit",
    feature_name: "Professors",
    entitlement_scope: "institute",
    unit: "professors",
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

describe("FE-12 Professors Management", () => {
  const originalAdapter = http.defaults.adapter

  afterEach(() => {
    http.defaults.adapter = originalAdapter
    configureHttpAuth(null)
    configureHttpInstitute(null)
  })

  it("validates experience months (incl. 0), nullable employee_profile, and strict create/patch payloads", () => {
    assert.equal(isValidExperienceMonthsString(""), true)
    assert.equal(isValidExperienceMonthsString("0"), true)
    assert.equal(isValidExperienceMonthsString("1200"), true)
    assert.equal(isValidExperienceMonthsString("1201"), false)
    assert.equal(isValidExperienceMonthsString("-1"), false)
    assert.equal(isValidExperienceMonthsString("12.5"), false)
    assert.equal(isValidExperienceMonthsString("abc"), false)

    // Existing member creation form & payload (zero months is valid!)
    const existingZeroForm = professorExistingMemberFormSchema.safeParse({
      member_id: MEMBER_PROF_ID,
      qualifications: "  M.Sc. Mathematics ",
      teaching_experience_months: "0",
      bio: "",
    })
    assert.equal(existingZeroForm.success, true)
    if (existingZeroForm.success) {
      assert.deepEqual(
        toCreateProfessorExistingMemberPayload(existingZeroForm.data),
        {
          member_id: MEMBER_PROF_ID,
          qualifications: "M.Sc. Mathematics",
          teaching_experience_months: 0,
        },
      )
    }

    // New member creation form & payload
    const newMemberForm = professorNewMemberFormSchema.safeParse({
      first_name: "  Asha ",
      last_name: " Patil ",
      email: "  ASHA@EXAMPLE.COM ",
      phone: "+91 98765-43210",
      avatar_url: "",
      date_of_birth: "",
      gender: "",
      address: "",
      branch_access_type: "selected",
      branch_ids: [BRANCH_1_ID],
      role_ids: [ROLE_ID],
      ...DEFAULT_NOTIFICATION_PREFERENCES,
      quiet_hours_start: "",
      quiet_hours_end: "",
      qualifications: " M.Sc. Physics ",
      teaching_experience_months: "36",
      bio: " Physics educator ",
    })
    assert.equal(newMemberForm.success, true)
    if (newMemberForm.success) {
      assert.deepEqual(
        toCreateProfessorNewMemberPayload(newMemberForm.data, {
          includeRoleIds: true,
        }),
        {
          member: {
            first_name: "Asha",
            last_name: "Patil",
            email: "asha@example.com",
            phone: "+919876543210",
            branch_access_type: "selected",
            branch_ids: [BRANCH_1_ID],
            role_ids: [ROLE_ID],
          },
          qualifications: "M.Sc. Physics",
          teaching_experience_months: 36,
          bio: "Physics educator",
        },
      )
    }

    // Reject both member_id and member, or unknown fields like professor_code / subject_ids
    assert.equal(
      createProfessorPayloadSchema.safeParse({
        member_id: MEMBER_PROF_ID,
        member: { first_name: "Asha" },
        qualifications: "M.Sc.",
      }).success,
      false,
    )
    assert.equal(
      createProfessorPayloadSchema.safeParse({
        member_id: MEMBER_PROF_ID,
        professor_code: "PROF-9999",
      }).success,
      false,
    )
    assert.equal(
      createProfessorPayloadSchema.safeParse({
        member_id: MEMBER_PROF_ID,
        subject_ids: [ROLE_ID],
      }).success,
      false,
    )

    // Update patch diffing, zero months handling, and explicit null clearing
    const initial = makeProfessor({
      qualifications: "M.Sc. Physics",
      teaching_experience_months: 36,
      bio: "Physics educator",
    })
    assert.deepEqual(
      buildUpdateProfessorPatch(
        {
          qualifications: "M.Sc. Physics",
          teaching_experience_months: "36",
          bio: "Physics educator",
        },
        initial,
      ),
      { kind: "no_changes" },
    )
    assert.deepEqual(
      buildUpdateProfessorPatch(
        {
          qualifications: "Ph.D. Physics",
          teaching_experience_months: "0",
          bio: "",
        },
        initial,
      ),
      {
        kind: "valid",
        payload: {
          qualifications: "Ph.D. Physics",
          teaching_experience_months: 0,
          bio: null,
        },
      },
    )

    // Clearing 0 months sends null
    const zeroInitial = makeProfessor({ teaching_experience_months: 0 })
    assert.deepEqual(
      buildUpdateProfessorPatch(
        {
          qualifications: "M.Sc. Physics",
          teaching_experience_months: "",
          bio: "Physics educator",
        },
        zeroInitial,
      ),
      {
        kind: "valid",
        payload: { teaching_experience_months: null },
      },
    )

    // Query params validation
    assert.equal(
      listProfessorsParamsSchema.safeParse({
        is_employee: false,
        min_experience_months: 0,
        branch_id: BRANCH_1_ID,
      }).success,
      true,
    )
    assert.equal(
      listProfessorsParamsSchema.safeParse({
        min_experience_months: 1201,
      }).success,
      false,
    )

    // Nullable vs populated employee_profile
    const externalProf = instituteProfessorDetailSchema.parse(makeProfessor())
    assert.equal(externalProf.employee_profile, null)
    const linkedEmployeeProf = instituteProfessorDetailSchema.parse(
      makeProfessor({
        employee_profile: {
          id: EMPLOYEE_ID,
          employee_code: "EMP-0001",
          designation: "Senior Lecturer",
          employment_type: "full_time",
          joining_date: "2026-12-01",
          leaving_date: null,
          status: "terminated",
        },
      }),
    )
    assert.equal(linkedEmployeeProf.employee_profile?.employee_code, "EMP-0001")
    assert.equal(linkedEmployeeProf.employee_profile?.status, "terminated")
  })

  it("calls all seven documented professor endpoints with institute context", async () => {
    const requests: Array<{
      method: string
      url: string
      params: unknown
      data: unknown
      instituteHeader: unknown
    }> = []

    const prof = makeProfessor()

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

      if (url.endsWith("/professors") && method === "GET") {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: {
            data: { professors: [prof] },
            pagination: { total: 1, limit: 20, offset: 0 },
          },
        } as AxiosResponse
      }

      return {
        status: method === "POST" && url.endsWith("/professors") ? 201 : 200,
        statusText: "OK",
        headers: {},
        config,
        data: { data: { professor: prof } },
      } as AxiosResponse
    }

    http.defaults.adapter = mockAdapter

    await listProfessors(INST_A_ID, {
      search: "  asha ",
      status: "active",
      branch_id: BRANCH_1_ID,
      is_employee: false,
      min_experience_months: 12,
      limit: 20,
      offset: 0,
    })
    await getProfessorDetails(INST_A_ID, PROFESSOR_ID)
    await createProfessor(INST_A_ID, {
      member_id: MEMBER_PROF_ID,
      qualifications: "M.Sc. Mathematics",
      teaching_experience_months: 60,
      bio: "Mathematics educator",
    })
    await createProfessor(INST_A_ID, {
      member: {
        first_name: "Asha",
        last_name: "Patil",
        branch_access_type: "selected",
        branch_ids: [BRANCH_1_ID],
        role_ids: [],
      },
      qualifications: "M.Sc. Physics",
      teaching_experience_months: 36,
    })
    await updateProfessor(INST_A_ID, PROFESSOR_ID, {
      qualifications: "Ph.D. Physics",
      teaching_experience_months: 84,
      bio: null,
    })
    await deactivateProfessor(INST_A_ID, PROFESSOR_ID)
    await reactivateProfessor(INST_A_ID, PROFESSOR_ID)
    await archiveProfessor(INST_A_ID, PROFESSOR_ID)

    assert.equal(requests.length, 8)
    for (const req of requests) {
      assert.equal(req.instituteHeader, INST_A_ID)
    }

    assert.deepEqual(requests[0].params, {
      search: "asha",
      status: "active",
      branch_id: BRANCH_1_ID,
      is_employee: false,
      min_experience_months: 12,
      limit: 20,
      offset: 0,
    })
    assert.equal(
      requests[1].url,
      `/institutes/${INST_A_ID}/professors/${PROFESSOR_ID}`,
    )
    assert.equal(requests[4].method, "PATCH")
    assert.deepEqual(requests[4].data, {
      qualifications: "Ph.D. Physics",
      teaching_experience_months: 84,
      bio: null,
    })
    assert.equal(
      requests[5].url,
      `/institutes/${INST_A_ID}/professors/${PROFESSOR_ID}/deactivate`,
    )
    assert.equal(
      requests[6].url,
      `/institutes/${INST_A_ID}/professors/${PROFESSOR_ID}/reactivate`,
    )
    assert.equal(
      requests[7].url,
      `/institutes/${INST_A_ID}/professors/${PROFESSOR_ID}/archive`,
    )
  })

  it("enforces permissions, lifecycle rules, owner protection, subscription eligibility, and optional quota limits", () => {
    const activeProfessor = makeProfessor({ status: "active" })
    const inactiveProfessor = makeProfessor({ status: "inactive" })
    const inactiveWithInactiveMember = makeProfessor({
      status: "inactive",
      member: {
        ...makeProfessor().member,
        status: "inactive",
      },
    })
    const archivedProfessor = makeProfessor({ status: "archived" })
    const ownerProfessor = makeProfessor({
      member: {
        ...makeProfessor().member,
        id: MEMBER_OWNER_ID,
        is_owner: true,
        auth_id: AUTH_ID,
        has_crm_access: true,
      },
    })

    // Read-only permissions
    const readOnlyCaps = resolveProfessorCapabilities({
      auth: makeAuth({ effective_permissions: ["professors.read"] }),
      institute: makeInstitute(),
    })
    assert.equal(readOnlyCaps.canRead, true)
    assert.equal(readOnlyCaps.canManage, false)
    assert.equal(readOnlyCaps.canCreateProfessor, false)
    assert.equal(readOnlyCaps.canEditProfessor(activeProfessor), false)

    // Manager permissions without members.manage cannot edit personal info or owner profile
    const professorManagerOnly = resolveProfessorCapabilities({
      auth: makeAuth({ effective_permissions: ["professors.manage"] }),
      institute: makeInstitute(),
    })
    assert.equal(professorManagerOnly.canRead, true)
    assert.equal(professorManagerOnly.canCreateProfessor, true)
    assert.equal(professorManagerOnly.canEditProfessor(activeProfessor), true)
    assert.equal(
      professorManagerOnly.canEditProfessor(inactiveProfessor),
      true,
    )
    assert.equal(
      professorManagerOnly.canEditMemberPersonalInfo(activeProfessor),
      false,
    )
    assert.equal(professorManagerOnly.canEditProfessor(ownerProfessor), false)
    assert.equal(
      professorManagerOnly.canDeactivateProfessor(ownerProfessor),
      false,
    )
    assert.equal(
      professorManagerOnly.canArchiveProfessor(ownerProfessor),
      false,
    )

    // Lifecycle transitions
    assert.equal(
      professorManagerOnly.canDeactivateProfessor(activeProfessor),
      true,
    )
    assert.equal(
      professorManagerOnly.canReactivateProfessor(inactiveProfessor),
      true,
    )
    assert.equal(
      professorManagerOnly.canReactivateProfessor(inactiveWithInactiveMember),
      false,
    )
    assert.equal(
      professorManagerOnly.canEditProfessor(archivedProfessor),
      false,
    )
    assert.equal(
      professorManagerOnly.canReactivateProfessor(archivedProfessor),
      false,
    )
    assert.equal(
      professorManagerOnly.canArchiveProfessor(archivedProfessor),
      false,
    )

    // Optional quota metric when present & exceeded
    const limitExceededCaps = resolveProfessorCapabilities({
      auth: makeAuth({ is_owner: true }),
      institute: makeInstitute(),
      professorUsageMetric: makeProfessorUsageMetric({
        used: 5,
        limit_value: 5,
        remaining: 0,
        exceeded: true,
      }),
    })
    assert.equal(limitExceededCaps.isProfessorLimitReached, true)
    assert.equal(limitExceededCaps.canCreateProfessor, false)
    assert.match(
      limitExceededCaps.createBlockedReason ?? "",
      /Professor limit reached \(5 of 5 used\)/,
    )
    assert.equal(limitExceededCaps.canEditProfessor(activeProfessor), true)

    // Unsubscribed institute blocks mutations even for owner
    const unsubscribedOwnerCaps = resolveProfessorCapabilities({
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
    assert.equal(unsubscribedOwnerCaps.canCreateProfessor, false)
    assert.equal(unsubscribedOwnerCaps.canEditProfessor(activeProfessor), false)
  })

  it("isolates professor caches by institute and invalidates professor, employee, member, and subscription queries", async () => {
    const keyA = professorQueryKeys.list(INST_A_ID, { status: "active" })
    const keyB = professorQueryKeys.list(INST_B_ID, { status: "active" })
    assert.equal(isQueryForOtherInstitute(keyA, INST_A_ID), false)
    assert.equal(isQueryForOtherInstitute(keyA, INST_B_ID), true)
    assert.equal(isQueryForOtherInstitute(keyB, INST_A_ID), true)

    const queryClient = new QueryClient()
    const professor = makeProfessor()
    const invalidated: unknown[] = []
    const origInvalidate = queryClient.invalidateQueries.bind(queryClient)
    queryClient.invalidateQueries = async (filters) => {
      invalidated.push(filters?.queryKey)
      return origInvalidate(filters)
    }

    await refreshProfessorRelatedQueries(queryClient, INST_A_ID, {
      updatedProfessor: professor,
      refreshSubscriptions: true,
    })

    assert.deepEqual(
      queryClient.getQueryData(
        professorQueryKeys.detail(INST_A_ID, professor.id),
      ),
      professor,
    )
    assert.deepEqual(invalidated[0], professorQueryKeys.root(INST_A_ID))
    assert.deepEqual(invalidated[1], professorQueryKeys.expertiseRoot(INST_A_ID))
    assert.deepEqual(invalidated[2], employeeQueryKeys.root(INST_A_ID))
    assert.deepEqual(invalidated[3], memberQueryKeys.root(INST_A_ID))
    assert.deepEqual(invalidated[4], subscriptionQueryKeys.all)

    // Employee updates also invalidate professor queries
    invalidated.length = 0
    await refreshEmployeeRelatedQueries(queryClient, INST_A_ID, {
      updatedEmployee: makeEmployee(),
    })
    assert.equal(
      invalidated.some(
        (key) =>
          JSON.stringify(key) ===
          JSON.stringify(professorQueryKeys.root(INST_A_ID)),
      ),
      true,
    )

    // Member updates also invalidate professor queries
    invalidated.length = 0
    await refreshMemberRelatedQueries(queryClient, INST_A_ID, {
      updatedMember: makeMember(),
    })
    assert.equal(
      invalidated.some(
        (key) =>
          JSON.stringify(key) ===
          JSON.stringify(professorQueryKeys.root(INST_A_ID)),
      ),
      true,
    )
  })

  it("maps documented professor error codes cleanly", () => {
    const limitErr = new HttpError("Limit exceeded", {
      status: 403,
      code: "ENTITLEMENT_LIMIT_EXCEEDED",
    })
    assert.equal(getProfessorErrorCode(limitErr), "ENTITLEMENT_LIMIT_EXCEEDED")
    assert.equal(isProfessorPermissionError(limitErr), true)
    assert.match(getProfessorErrorMessage(limitErr), /limit reached/i)

    const branchDeniedErr = new HttpError("Denied", {
      status: 403,
      code: "BRANCH_ACCESS_DENIED",
    })
    assert.equal(isProfessorPermissionError(branchDeniedErr), true)
    assert.match(getProfessorErrorMessage(branchDeniedErr), /branch/i)

    const existsErr = new HttpError("Exists", {
      status: 409,
      code: "PROFESSOR_PROFILE_EXISTS",
    })
    assert.match(
      getProfessorErrorMessage(existsErr),
      /already has a professor/i,
    )

    const archivedErr = new HttpError("Archived", {
      status: 409,
      code: "PROFESSOR_ARCHIVED",
    })
    assert.match(getProfessorErrorMessage(archivedErr), /archived/i)

    const inactiveMemberErr = new HttpError("Member inactive", {
      status: 409,
      code: "MEMBER_NOT_ACTIVE",
    })
    assert.match(getProfessorErrorMessage(inactiveMemberErr), /active/i)
  })
})

describe("FE-18 Professor Subject Expertise", () => {
  afterEach(() => {
    http.defaults.adapter = undefined
    configureHttpAuth(null)
    configureHttpInstitute(null)
  })

  it("validates strict expertise payloads, filter params, and nullable global mapping professor", () => {
    assert.throws(() =>
      assignProfessorSubjectPayloadSchema.parse({
        subject_id: SUBJECT_1_ID,
        branch_id: BRANCH_1_ID,
      }),
    )
    assert.throws(() =>
      listProfessorSubjectsParamsSchema.parse({
        professor_id: PROFESSOR_ID,
        branch_id: BRANCH_1_ID,
      }),
    )
    assert.throws(() =>
      listProfessorSubjectsParamsSchema.parse({
        search: "math",
      }),
    )

    const parsedParams = listProfessorSubjectsParamsSchema.parse({
      professor_id: PROFESSOR_ID,
      subject_id: SUBJECT_1_ID,
      limit: 20,
      offset: 40,
    })
    assert.equal(parsedParams.professor_id, PROFESSOR_ID)
    assert.equal(parsedParams.subject_id, SUBJECT_1_ID)
    assert.equal(parsedParams.limit, 20)
    assert.equal(parsedParams.offset, 40)

    const nullableMapping = professorSubjectMappingSchema.parse({
      institute_id: INST_A_ID,
      professor_id: PROFESSOR_ID,
      subject_id: SUBJECT_1_ID,
      professor: null,
      subject: {
        id: SUBJECT_1_ID,
        code: "SUB-001",
        name: "Physics",
        description: null,
        status: "inactive",
      },
    })
    assert.equal(nullableMapping.professor, null)
    assert.equal(nullableMapping.subject.status, "inactive")
  })

  it("calls all four documented professor subject expertise endpoints with institute context", async () => {
    const calls: Array<{
      method: string
      url: string
      params?: Record<string, unknown>
      data?: unknown
      headers?: Record<string, unknown>
    }> = []

    const adapter: AxiosAdapter = async (config) => {
      const method = (config.method ?? "get").toUpperCase()
      const url = config.url ?? ""
      calls.push({
        method,
        url,
        params: config.params as Record<string, unknown> | undefined,
        data: config.data ? JSON.parse(String(config.data)) : undefined,
        headers: config.headers as Record<string, unknown> | undefined,
      })

      let payload: unknown
      if (url.endsWith("/professor-subjects") && method === "GET") {
        payload = {
          data: {
            professor_subjects: [
              {
                institute_id: INST_A_ID,
                professor_id: PROFESSOR_ID,
                subject_id: SUBJECT_1_ID,
                professor: {
                  id: PROFESSOR_ID,
                  professor_code: "PROF-0001",
                  member_id: MEMBER_PROF_ID,
                  first_name: "Asha",
                  last_name: "Patil",
                  status: "active",
                },
                subject: {
                  id: SUBJECT_1_ID,
                  code: "SUB-001",
                  name: "Physics",
                  description: "Mechanics and optics",
                  status: "active",
                },
              },
            ],
          },
          pagination: { total: 1, limit: 20, offset: 0 },
        }
      } else if (
        url.endsWith(`/professors/${PROFESSOR_ID}/subjects`) &&
        method === "GET"
      ) {
        payload = {
          data: {
            professor_id: PROFESSOR_ID,
            subjects: [
              {
                subject_id: SUBJECT_1_ID,
                code: "SUB-001",
                name: "Physics",
                description: null,
                status: "active",
              },
              {
                subject_id: SUBJECT_2_ID,
                code: "SUB-002",
                name: "Chemistry",
                description: "Organic chemistry",
                status: "inactive",
              },
            ],
          },
        }
      } else if (
        url.endsWith(`/professors/${PROFESSOR_ID}/subjects`) &&
        method === "POST"
      ) {
        payload = {
          data: {
            professor_id: PROFESSOR_ID,
            subject: {
              subject_id: SUBJECT_2_ID,
              code: "SUB-002",
              name: "Chemistry",
              description: "Organic chemistry",
              status: "active",
            },
            subjects: [
              {
                subject_id: SUBJECT_1_ID,
                code: "SUB-001",
                name: "Physics",
                description: null,
                status: "active",
              },
              {
                subject_id: SUBJECT_2_ID,
                code: "SUB-002",
                name: "Chemistry",
                description: "Organic chemistry",
                status: "active",
              },
            ],
          },
        }
      } else if (
        url.endsWith(`/professors/${PROFESSOR_ID}/subjects/${SUBJECT_1_ID}`) &&
        method === "DELETE"
      ) {
        payload = {
          data: {
            professor_id: PROFESSOR_ID,
            removed_subject_id: SUBJECT_1_ID,
            subjects: [
              {
                subject_id: SUBJECT_2_ID,
                code: "SUB-002",
                name: "Chemistry",
                description: "Organic chemistry",
                status: "active",
              },
            ],
          },
        }
      }

      const response: AxiosResponse = {
        data: payload,
        status: method === "POST" ? 201 : 200,
        statusText: method === "POST" ? "Created" : "OK",
        headers: {},
        config,
      }
      return response
    }

    http.defaults.adapter = adapter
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

    const mappings = await listProfessorSubjects(INST_A_ID, {
      professor_id: PROFESSOR_ID,
      subject_id: SUBJECT_1_ID,
      limit: 20,
      offset: 0,
    })
    assert.equal(mappings.data.professor_subjects.length, 1)
    assert.equal(mappings.pagination.total, 1)

    const scoped = await getProfessorSubjects(INST_A_ID, PROFESSOR_ID)
    assert.equal(scoped.subjects.length, 2)
    assert.equal(scoped.subjects[1].status, "inactive")

    const assigned = await assignProfessorSubject(INST_A_ID, PROFESSOR_ID, {
      subject_id: SUBJECT_2_ID,
    })
    assert.equal(assigned.subject.subject_id, SUBJECT_2_ID)
    assert.equal(assigned.subjects.length, 2)

    const removed = await removeProfessorSubject(
      INST_A_ID,
      PROFESSOR_ID,
      SUBJECT_1_ID,
    )
    assert.equal(removed.removed_subject_id, SUBJECT_1_ID)
    assert.equal(removed.subjects.length, 1)

    assert.equal(calls.length, 4)
    assert.equal(calls[0].url, `/institutes/${INST_A_ID}/professor-subjects`)
    assert.deepEqual(calls[0].params, {
      professor_id: PROFESSOR_ID,
      subject_id: SUBJECT_1_ID,
      limit: 20,
      offset: 0,
    })
    assert.equal(
      calls[1].url,
      `/institutes/${INST_A_ID}/professors/${PROFESSOR_ID}/subjects`,
    )
    assert.equal(
      calls[2].url,
      `/institutes/${INST_A_ID}/professors/${PROFESSOR_ID}/subjects`,
    )
    assert.deepEqual(calls[2].data, { subject_id: SUBJECT_2_ID })
    assert.equal(
      calls[3].url,
      `/institutes/${INST_A_ID}/professors/${PROFESSOR_ID}/subjects/${SUBJECT_1_ID}`,
    )
    for (const call of calls) {
      assert.equal(call.headers?.["X-Institute-Id"], INST_A_ID)
    }
  })

  it("enforces academic.professor_assignments permissions, academic.enabled, and professor lifecycle without requiring all-branch scope", () => {
    const activeProfessor = makeProfessor({ status: "active" })
    const inactiveProfessor = makeProfessor({ status: "inactive" })
    const archivedProfessor = makeProfessor({ status: "archived" })

    // Read-only expertise member (even without academic.enabled or subscription)
    const readOnlyCaps = resolveProfessorCapabilities({
      auth: makeAuth({
        effective_permissions: ["academic.professor_assignments.read"],
        branch_access: {
          branch_access_type: "selected",
          is_all_branches: false,
          branch_ids: [BRANCH_1_ID],
          branches: [],
        },
      }),
      institute: makeInstitute({
        workspace_state: {
          subscription_status: "expired",
          crm_dashboard_access: true,
          business_operations_enabled: false,
        },
      }),
      academicEntitlement: {
        feature_id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
        feature_key: "academic.enabled",
        feature_name: "Academic Management",
        feature_type: "boolean",
        entitlement_scope: "institute",
        unit: null,
        is_enabled: false,
        limit_value: null,
        unlimited: true,
        source: "plan",
      } satisfies EffectiveEntitlement,
      hasResolvedEntitlements: true,
    })
    assert.equal(readOnlyCaps.canReadExpertise, true)
    assert.equal(readOnlyCaps.canManageExpertise, false)
    assert.equal(readOnlyCaps.canMutateExpertise, false)
    assert.equal(readOnlyCaps.canAssignProfessorExpertise(activeProfessor), false)
    assert.equal(readOnlyCaps.canRemoveProfessorExpertise(activeProfessor), false)

    // Selected-branch expertise manager with academic.enabled = true is allowed client-side (backend enforces scope)
    const selectedBranchManagerCaps = resolveProfessorCapabilities({
      auth: makeAuth({
        effective_permissions: [
          "professors.read",
          "academic.professor_assignments.manage",
          "academic.subjects.read",
        ],
        branch_access: {
          branch_access_type: "selected",
          is_all_branches: false,
          branch_ids: [BRANCH_1_ID],
          branches: [],
        },
      }),
      institute: makeInstitute(),
      academicEntitlement: {
        feature_id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
        feature_key: "academic.enabled",
        feature_name: "Academic Management",
        feature_type: "boolean",
        entitlement_scope: "institute",
        unit: null,
        is_enabled: true,
        limit_value: null,
        unlimited: true,
        source: "plan",
      } satisfies EffectiveEntitlement,
      hasResolvedEntitlements: true,
    })
    assert.equal(selectedBranchManagerCaps.hasAllBranchScope, false)
    assert.equal(selectedBranchManagerCaps.canMutateExpertise, true)
    assert.equal(
      selectedBranchManagerCaps.canAssignProfessorExpertise(activeProfessor),
      true,
    )
    assert.equal(
      selectedBranchManagerCaps.canAssignProfessorExpertise(inactiveProfessor),
      false,
    )
    assert.equal(
      selectedBranchManagerCaps.canAssignProfessorExpertise(archivedProfessor),
      false,
    )
    assert.equal(
      selectedBranchManagerCaps.canRemoveProfessorExpertise(activeProfessor),
      true,
    )
    assert.equal(
      selectedBranchManagerCaps.canRemoveProfessorExpertise(archivedProfessor),
      false,
    )

    // Disabled academic.enabled blocks expertise mutations while keeping reads
    const disabledAcademicCaps = resolveProfessorCapabilities({
      auth: makeAuth({ is_owner: true }),
      institute: makeInstitute(),
      academicEntitlement: {
        feature_id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
        feature_key: "academic.enabled",
        feature_name: "Academic Management",
        feature_type: "boolean",
        entitlement_scope: "institute",
        unit: null,
        is_enabled: false,
        limit_value: null,
        unlimited: true,
        source: "plan",
      } satisfies EffectiveEntitlement,
      hasResolvedEntitlements: true,
    })
    assert.equal(disabledAcademicCaps.canReadExpertise, true)
    assert.equal(disabledAcademicCaps.canMutateExpertise, false)
    assert.match(
      disabledAcademicCaps.expertiseMutationsBlockedReason ?? "",
      /academic\.enabled/i,
    )
  })

  it("isolates expertise caches by institute and syncs/invalidates queries after mutations", async () => {
    const keyA = professorQueryKeys.expertiseList(INST_A_ID, {
      subject_id: SUBJECT_1_ID,
    })
    const keyB = professorQueryKeys.expertiseList(INST_B_ID, {
      subject_id: SUBJECT_1_ID,
    })
    assert.equal(isQueryForOtherInstitute(keyA, INST_A_ID), false)
    assert.equal(isQueryForOtherInstitute(keyA, INST_B_ID), true)
    assert.equal(isQueryForOtherInstitute(keyB, INST_A_ID), true)

    const queryClient = new QueryClient()
    const invalidated: unknown[] = []
    const origInvalidate = queryClient.invalidateQueries.bind(queryClient)
    queryClient.invalidateQueries = async (filters) => {
      invalidated.push(filters?.queryKey)
      return origInvalidate(filters)
    }

    const updatedExpertise = {
      professor_id: PROFESSOR_ID,
      subjects: [
        {
          subject_id: SUBJECT_1_ID,
          code: "SUB-001",
          name: "Physics",
          description: null,
          status: "active" as const,
        },
      ],
    }

    await refreshProfessorExpertiseQueries(queryClient, INST_A_ID, {
      professorId: PROFESSOR_ID,
      updatedExpertise,
    })

    assert.deepEqual(
      queryClient.getQueryData(
        professorQueryKeys.subjects(INST_A_ID, PROFESSOR_ID),
      ),
      updatedExpertise,
    )
    assert.deepEqual(invalidated[0], professorQueryKeys.expertiseRoot(INST_A_ID))
    assert.deepEqual(
      invalidated[1],
      professorQueryKeys.subjects(INST_A_ID, PROFESSOR_ID),
    )
  })

  it("maps documented professor subject expertise error codes cleanly", () => {
    const duplicateErr = new HttpError("Already assigned", {
      status: 409,
      code: "PROFESSOR_SUBJECT_ALREADY_ASSIGNED",
    })
    assert.match(
      getProfessorExpertiseErrorMessage(duplicateErr),
      /already assigned/i,
    )

    const mappingNotFoundErr = new HttpError("Not found", {
      status: 404,
      code: "PROFESSOR_SUBJECT_NOT_FOUND",
    })
    assert.match(
      getProfessorExpertiseErrorMessage(mappingNotFoundErr),
      /association was not found/i,
    )

    const subjectNotFoundErr = new HttpError("Subject missing", {
      status: 404,
      code: "SUBJECT_NOT_FOUND",
    })
    assert.match(
      getProfessorExpertiseErrorMessage(subjectNotFoundErr),
      /subject was not found/i,
    )

    const subjectNotActiveErr = new HttpError("Inactive subject", {
      status: 409,
      code: "SUBJECT_NOT_ACTIVE",
    })
    assert.match(
      getProfessorExpertiseErrorMessage(subjectNotActiveErr),
      /only active subjects/i,
    )

    const professorNotFoundErr = new HttpError("Prof missing", {
      status: 404,
      code: "PROFESSOR_NOT_FOUND",
    })
    assert.match(
      getProfessorExpertiseErrorMessage(professorNotFoundErr),
      /professor profile was not found/i,
    )

    const entitlementDisabledErr = new HttpError("Academic disabled", {
      status: 403,
      code: "ENTITLEMENT_DISABLED",
    })
    assert.match(
      getProfessorExpertiseErrorMessage(entitlementDisabledErr),
      /academic\.enabled/i,
    )
  })
})
