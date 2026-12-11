import assert from "node:assert/strict"
import { afterEach, describe, it } from "node:test"
import { QueryClient } from "@tanstack/react-query"
import type { AxiosAdapter, AxiosResponse } from "axios"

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
  type ResourceUsageMetric,
} from "@/features/subscriptions"
import {
  HttpError,
  configureHttpAuth,
  configureHttpInstitute,
  http,
} from "@/lib/http"

import {
  archiveEmployee,
  createEmployee,
  deactivateEmployee,
  getEmployeeDetails,
  listEmployees,
  reactivateEmployee,
  terminateEmployee,
  updateEmployee,
} from "./api"
import {
  getEmployeeErrorCode,
  getEmployeeErrorMessage,
  isEmployeePermissionError,
} from "./errors"
import { refreshEmployeeRelatedQueries } from "./hooks/use-employee-mutations"
import { employeeQueryKeys } from "./keys"
import { resolveEmployeeCapabilities } from "./permissions"
import {
  buildUpdateEmployeePatch,
  createEmployeePayloadSchema,
  employeeExistingMemberFormSchema,
  employeeNewMemberFormSchema,
  instituteEmployeeDetailSchema,
  isValidCalendarDate,
  listEmployeesParamsSchema,
  toCreateEmployeeExistingMemberPayload,
  toCreateEmployeeNewMemberPayload,
  toTerminateEmployeePayload,
} from "./schema"
import type { InstituteEmployeeDetail } from "./types"

const INST_A_ID = "11111111-1111-4111-8111-111111111111"
const INST_B_ID = "22222222-2222-4222-8222-222222222222"
const MEMBER_OWNER_ID = "33333333-3333-4333-8333-333333333333"
const MEMBER_STAFF_ID = "44444444-4444-4444-8444-444444444444"
const EMPLOYEE_ID = "55555555-5555-4555-8555-555555555555"
const PROFESSOR_ID = "66666666-6666-4666-8666-666666666666"
const ROLE_ID = "77777777-7777-4777-8777-777777777777"
const BRANCH_1_ID = "88888888-8888-4888-8888-888888888888"
const BRANCH_2_ID = "99999999-9999-4999-8999-999999999999"
const AUTH_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"

function makeEmployee(
  overrides?: Partial<InstituteEmployeeDetail>,
): InstituteEmployeeDetail {
  return {
    id: EMPLOYEE_ID,
    institute_id: INST_A_ID,
    member_id: MEMBER_STAFF_ID,
    employee_code: "EMP-0001",
    designation: "Office Administrator",
    employment_type: "full_time",
    joining_date: "2026-12-01",
    leaving_date: null,
    status: "active",
    created_at: "2026-12-09T10:00:00Z",
    updated_at: "2026-12-09T10:00:00Z",
    member: {
      id: MEMBER_STAFF_ID,
      institute_id: INST_A_ID,
      auth_id: null,
      first_name: "Anaya",
      last_name: "Patil",
      email: "anaya@example.com",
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
    professor_profile: null,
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
    first_name: "Anaya",
    last_name: "Patil",
    email: "anaya@example.com",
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
      "employees.read",
      "employees.manage",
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

function makeEmployeeUsageMetric(
  overrides?: Partial<ResourceUsageMetric>,
): ResourceUsageMetric {
  return {
    feature_key: "employees.limit",
    feature_name: "Employees",
    entitlement_scope: "institute",
    unit: "employees",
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

describe("FE-11 Employees Management", () => {
  const originalAdapter = http.defaults.adapter

  afterEach(() => {
    http.defaults.adapter = originalAdapter
    configureHttpAuth(null)
    configureHttpInstitute(null)
  })

  it("validates employment dates, nullable professor_profile, and strict create/patch/terminate payloads", () => {
    assert.equal(isValidCalendarDate("2024-02-29"), true)
    assert.equal(isValidCalendarDate("2025-02-29"), false)
    assert.equal(isValidCalendarDate("2026-12-31"), true)

    // Existing member creation form & payload
    const existingForm = employeeExistingMemberFormSchema.safeParse({
      member_id: MEMBER_STAFF_ID,
      designation: "  Office Administrator  ",
      employment_type: "full_time",
      joining_date: "2026-12-01",
      leaving_date: "",
    })
    assert.equal(existingForm.success, true)
    if (existingForm.success) {
      assert.deepEqual(toCreateEmployeeExistingMemberPayload(existingForm.data), {
        member_id: MEMBER_STAFF_ID,
        designation: "Office Administrator",
        employment_type: "full_time",
        joining_date: "2026-12-01",
      })
    }

    // Leaving date cannot precede joining date
    const badDates = employeeExistingMemberFormSchema.safeParse({
      member_id: MEMBER_STAFF_ID,
      designation: "Office Administrator",
      employment_type: "full_time",
      joining_date: "2026-12-10",
      leaving_date: "2026-12-01",
    })
    assert.equal(badDates.success, false)

    // New member creation form & payload
    const newMemberForm = employeeNewMemberFormSchema.safeParse({
      first_name: "  Anaya ",
      last_name: " Patil ",
      email: "  ANAYA@EXAMPLE.COM ",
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
      designation: "  Receptionist ",
      employment_type: "part_time",
      joining_date: "2026-12-01",
      leaving_date: "",
    })
    assert.equal(newMemberForm.success, true)
    if (newMemberForm.success) {
      assert.deepEqual(
        toCreateEmployeeNewMemberPayload(newMemberForm.data, {
          includeRoleIds: true,
        }),
        {
          member: {
            first_name: "Anaya",
            last_name: "Patil",
            email: "anaya@example.com",
            phone: "+919876543210",
            branch_access_type: "selected",
            branch_ids: [BRANCH_1_ID],
            role_ids: [ROLE_ID],
          },
          designation: "Receptionist",
          employment_type: "part_time",
          joining_date: "2026-12-01",
        },
      )
    }

    // Never allow both member_id and member or unknown fields like employee_code
    assert.equal(
      createEmployeePayloadSchema.safeParse({
        member_id: MEMBER_STAFF_ID,
        member: { first_name: "Anaya" },
        designation: "Clerk",
        employment_type: "full_time",
      }).success,
      false,
    )
    assert.equal(
      createEmployeePayloadSchema.safeParse({
        member_id: MEMBER_STAFF_ID,
        designation: "Clerk",
        employment_type: "full_time",
        employee_code: "EMP-9999",
      }).success,
      false,
    )

    // Update patch diffing & validation against persisted dates
    const initial = makeEmployee({
      joining_date: "2026-12-10",
      leaving_date: null,
    })
    assert.deepEqual(
      buildUpdateEmployeePatch(
        {
          designation: "Office Administrator",
          employment_type: "full_time",
          joining_date: "2026-12-10",
          leaving_date: "",
        },
        initial,
      ),
      { kind: "no_changes" },
    )
    assert.equal(
      buildUpdateEmployeePatch(
        {
          designation: "Office Administrator",
          employment_type: "full_time",
          joining_date: "2026-12-10",
          leaving_date: "2026-12-05",
        },
        initial,
      ).kind,
      "invalid_dates",
    )
    assert.deepEqual(
      buildUpdateEmployeePatch(
        {
          designation: "Senior Office Administrator",
          employment_type: "contract",
          joining_date: "",
          leaving_date: "2027-01-15",
        },
        initial,
      ),
      {
        kind: "valid",
        payload: {
          designation: "Senior Office Administrator",
          employment_type: "contract",
          joining_date: null,
          leaving_date: "2027-01-15",
        },
      },
    )

    // Terminate payload omits leaving_date when empty, never null
    assert.deepEqual(toTerminateEmployeePayload(""), {})
    assert.deepEqual(toTerminateEmployeePayload("2026-12-31"), {
      leaving_date: "2026-12-31",
    })

    // Query params validation: joining_date_to >= joining_date_from, is_professor boolean
    assert.equal(
      listEmployeesParamsSchema.safeParse({
        joining_date_from: "2026-12-10",
        joining_date_to: "2026-12-01",
      }).success,
      false,
    )
    assert.equal(
      listEmployeesParamsSchema.safeParse({
        is_professor: false,
        branch_id: BRANCH_1_ID,
      }).success,
      true,
    )

    // Nullable vs populated professor_profile
    const nonProfessor = instituteEmployeeDetailSchema.parse(makeEmployee())
    assert.equal(nonProfessor.professor_profile, null)
    const withProfessor = instituteEmployeeDetailSchema.parse(
      makeEmployee({
        professor_profile: {
          id: PROFESSOR_ID,
          professor_code: "PROF-0001",
          qualifications: "M.Sc. Physics",
          teaching_experience_months: 42,
          status: "active",
        },
      }),
    )
    assert.equal(withProfessor.professor_profile?.professor_code, "PROF-0001")
  })

  it("calls all eight documented employee endpoints with institute context", async () => {
    const requests: Array<{
      method: string
      url: string
      params: unknown
      data: unknown
      instituteHeader: unknown
    }> = []

    const emp = makeEmployee()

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

      if (url.endsWith("/employees") && method === "GET") {
        return {
          status: 200,
          statusText: "OK",
          headers: {},
          config,
          data: {
            data: { employees: [emp] },
            pagination: { total: 1, limit: 20, offset: 0 },
          },
        } as AxiosResponse
      }

      return {
        status: method === "POST" && url.endsWith("/employees") ? 201 : 200,
        statusText: "OK",
        headers: {},
        config,
        data: { data: { employee: emp } },
      } as AxiosResponse
    }

    http.defaults.adapter = mockAdapter

    await listEmployees(INST_A_ID, {
      search: "  anaya ",
      status: "active",
      employment_type: "full_time",
      branch_id: BRANCH_1_ID,
      is_professor: false,
      limit: 20,
      offset: 0,
    })
    await getEmployeeDetails(INST_A_ID, EMPLOYEE_ID)
    await createEmployee(INST_A_ID, {
      member_id: MEMBER_STAFF_ID,
      designation: "Office Administrator",
      employment_type: "full_time",
      joining_date: "2026-12-01",
    })
    await createEmployee(INST_A_ID, {
      member: {
        first_name: "Anaya",
        last_name: "Patil",
        branch_access_type: "selected",
        branch_ids: [BRANCH_1_ID],
        role_ids: [],
      },
      designation: "Receptionist",
      employment_type: "part_time",
      joining_date: "2026-12-01",
    })
    await updateEmployee(INST_A_ID, EMPLOYEE_ID, {
      designation: "Senior Office Administrator",
      leaving_date: null,
    })
    await deactivateEmployee(INST_A_ID, EMPLOYEE_ID)
    await reactivateEmployee(INST_A_ID, EMPLOYEE_ID)
    await terminateEmployee(INST_A_ID, EMPLOYEE_ID, {
      leaving_date: "2026-12-31",
    })
    await archiveEmployee(INST_A_ID, EMPLOYEE_ID)

    assert.equal(requests.length, 9)
    for (const req of requests) {
      assert.equal(req.instituteHeader, INST_A_ID)
    }

    assert.deepEqual(requests[0].params, {
      search: "anaya",
      status: "active",
      employment_type: "full_time",
      branch_id: BRANCH_1_ID,
      is_professor: false,
      limit: 20,
      offset: 0,
    })
    assert.equal(
      requests[1].url,
      `/institutes/${INST_A_ID}/employees/${EMPLOYEE_ID}`,
    )
    assert.equal(requests[4].method, "PATCH")
    assert.deepEqual(requests[4].data, {
      designation: "Senior Office Administrator",
      leaving_date: null,
    })
    assert.equal(
      requests[5].url,
      `/institutes/${INST_A_ID}/employees/${EMPLOYEE_ID}/deactivate`,
    )
    assert.equal(
      requests[6].url,
      `/institutes/${INST_A_ID}/employees/${EMPLOYEE_ID}/reactivate`,
    )
    assert.equal(
      requests[7].url,
      `/institutes/${INST_A_ID}/employees/${EMPLOYEE_ID}/terminate`,
    )
    assert.deepEqual(requests[7].data, { leaving_date: "2026-12-31" })
    assert.equal(
      requests[8].url,
      `/institutes/${INST_A_ID}/employees/${EMPLOYEE_ID}/archive`,
    )
  })

  it("enforces permissions, lifecycle rules, owner protection, subscription eligibility, and employees.limit quota", () => {
    const activeEmployee = makeEmployee({ status: "active" })
    const inactiveEmployee = makeEmployee({ status: "inactive" })
    const inactiveWithInactiveMember = makeEmployee({
      status: "inactive",
      member: {
        ...makeEmployee().member,
        status: "inactive",
      },
    })
    const terminatedEmployee = makeEmployee({
      status: "terminated",
      leaving_date: "2026-12-31",
    })
    const archivedEmployee = makeEmployee({ status: "archived" })
    const ownerEmployee = makeEmployee({
      member: {
        ...makeEmployee().member,
        id: MEMBER_OWNER_ID,
        is_owner: true,
        auth_id: AUTH_ID,
        has_crm_access: true,
      },
    })

    // Read-only permissions
    const readOnlyCaps = resolveEmployeeCapabilities({
      auth: makeAuth({ effective_permissions: ["employees.read"] }),
      institute: makeInstitute(),
    })
    assert.equal(readOnlyCaps.canRead, true)
    assert.equal(readOnlyCaps.canManage, false)
    assert.equal(readOnlyCaps.canCreateEmployee, false)
    assert.equal(readOnlyCaps.canEditEmployee(activeEmployee), false)

    // Manager permissions without members.manage cannot edit personal info
    const employeeManagerOnly = resolveEmployeeCapabilities({
      auth: makeAuth({ effective_permissions: ["employees.manage"] }),
      institute: makeInstitute(),
    })
    assert.equal(employeeManagerOnly.canRead, true)
    assert.equal(employeeManagerOnly.canCreateEmployee, true)
    assert.equal(employeeManagerOnly.canEditEmployee(activeEmployee), true)
    assert.equal(
      employeeManagerOnly.canEditMemberPersonalInfo(activeEmployee),
      false,
    )
    assert.equal(employeeManagerOnly.canEditEmployee(ownerEmployee), false)
    assert.equal(employeeManagerOnly.canDeactivateEmployee(ownerEmployee), false)
    assert.equal(employeeManagerOnly.canTerminateEmployee(ownerEmployee), false)
    assert.equal(employeeManagerOnly.canArchiveEmployee(ownerEmployee), false)

    // Lifecycle transitions
    assert.equal(employeeManagerOnly.canDeactivateEmployee(activeEmployee), true)
    assert.equal(
      employeeManagerOnly.canReactivateEmployee(inactiveEmployee),
      true,
    )
    assert.equal(
      employeeManagerOnly.canReactivateEmployee(inactiveWithInactiveMember),
      false,
    )
    assert.equal(
      employeeManagerOnly.canEditEmployee(terminatedEmployee),
      false,
    )
    assert.equal(
      employeeManagerOnly.canDeactivateEmployee(terminatedEmployee),
      false,
    )
    assert.equal(
      employeeManagerOnly.canReactivateEmployee(terminatedEmployee),
      false,
    )
    assert.equal(
      employeeManagerOnly.canTerminateEmployee(terminatedEmployee),
      false,
    )
    assert.equal(
      employeeManagerOnly.canArchiveEmployee(terminatedEmployee),
      true,
    )
    assert.equal(employeeManagerOnly.canEditEmployee(archivedEmployee), false)
    assert.equal(
      employeeManagerOnly.canArchiveEmployee(archivedEmployee),
      false,
    )

    // Per-institute employees.limit reached blocks creation even for owner
    const limitExceededCaps = resolveEmployeeCapabilities({
      auth: makeAuth({ is_owner: true }),
      institute: makeInstitute(),
      employeeUsageMetric: makeEmployeeUsageMetric({
        used: 5,
        limit_value: 5,
        remaining: 0,
        exceeded: true,
      }),
    })
    assert.equal(limitExceededCaps.isEmployeeLimitReached, true)
    assert.equal(limitExceededCaps.canCreateEmployee, false)
    assert.match(
      limitExceededCaps.createBlockedReason ?? "",
      /Employee limit reached \(5 of 5 used\)/,
    )
    assert.equal(limitExceededCaps.canEditEmployee(activeEmployee), true)

    // Disabled entitlement & unsubscribed institute block mutations
    const unsubscribedOwnerCaps = resolveEmployeeCapabilities({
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
    assert.equal(unsubscribedOwnerCaps.canCreateEmployee, false)
    assert.equal(unsubscribedOwnerCaps.canEditEmployee(activeEmployee), false)
  })

  it("isolates employee caches by institute and invalidates employee, member, and subscription queries", async () => {
    const keyA = employeeQueryKeys.list(INST_A_ID, { status: "active" })
    const keyB = employeeQueryKeys.list(INST_B_ID, { status: "active" })
    assert.equal(isQueryForOtherInstitute(keyA, INST_A_ID), false)
    assert.equal(isQueryForOtherInstitute(keyA, INST_B_ID), true)
    assert.equal(isQueryForOtherInstitute(keyB, INST_A_ID), true)

    const queryClient = new QueryClient()
    const employee = makeEmployee()
    const invalidated: unknown[] = []
    const origInvalidate = queryClient.invalidateQueries.bind(queryClient)
    queryClient.invalidateQueries = async (filters) => {
      invalidated.push(filters?.queryKey)
      return origInvalidate(filters)
    }

    await refreshEmployeeRelatedQueries(queryClient, INST_A_ID, {
      updatedEmployee: employee,
      refreshSubscriptions: true,
    })

    assert.deepEqual(
      queryClient.getQueryData(
        employeeQueryKeys.detail(INST_A_ID, employee.id),
      ),
      employee,
    )
    assert.deepEqual(invalidated[0], employeeQueryKeys.root(INST_A_ID))
    assert.deepEqual(invalidated[1], memberQueryKeys.root(INST_A_ID))
    assert.deepEqual(invalidated[2], subscriptionQueryKeys.all)

    // Member updates also invalidate employee queries
    invalidated.length = 0
    await refreshMemberRelatedQueries(queryClient, INST_A_ID, {
      updatedMember: makeMember(),
    })
    assert.equal(
      invalidated.some(
        (key) =>
          JSON.stringify(key) ===
          JSON.stringify(employeeQueryKeys.root(INST_A_ID)),
      ),
      true,
    )
  })

  it("maps documented employee error codes cleanly", () => {
    const limitErr = new HttpError("Limit exceeded", {
      status: 403,
      code: "ENTITLEMENT_LIMIT_EXCEEDED",
    })
    assert.equal(getEmployeeErrorCode(limitErr), "ENTITLEMENT_LIMIT_EXCEEDED")
    assert.equal(isEmployeePermissionError(limitErr), true)
    assert.match(getEmployeeErrorMessage(limitErr), /limit reached/i)

    const branchDeniedErr = new HttpError("Denied", {
      status: 403,
      code: "BRANCH_ACCESS_DENIED",
    })
    assert.equal(isEmployeePermissionError(branchDeniedErr), true)
    assert.match(getEmployeeErrorMessage(branchDeniedErr), /branch/i)

    const existsErr = new HttpError("Exists", {
      status: 409,
      code: "EMPLOYEE_PROFILE_EXISTS",
    })
    assert.match(getEmployeeErrorMessage(existsErr), /already has an employee/i)

    const terminatedErr = new HttpError("Terminated", {
      status: 409,
      code: "EMPLOYEE_TERMINATED",
    })
    assert.match(getEmployeeErrorMessage(terminatedErr), /terminated/i)

    const inactiveMemberErr = new HttpError("Member inactive", {
      status: 409,
      code: "MEMBER_NOT_ACTIVE",
    })
    assert.match(getEmployeeErrorMessage(inactiveMemberErr), /active/i)
  })
})
