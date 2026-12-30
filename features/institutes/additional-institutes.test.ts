import assert from "node:assert/strict"
import { afterEach, describe, it } from "node:test"
import { QueryClient } from "@tanstack/react-query"
import type { AxiosAdapter, AxiosResponse } from "axios"

import type { OwnerSubscriptionOverview } from "@/features/subscriptions"
import {
  HttpError,
  configureHttpAuth,
  configureHttpInstitute,
  http,
} from "@/lib/http"

import { createAdditionalInstituteApi, getOnboardingStatus } from "./api"
import {
  getCreateInstituteErrorMessage,
  getOnboardingStatusErrorMessage,
  isInstituteCreationRestrictedError,
  isInstituteQuotaExhaustedError,
  isInstituteSlugTakenError,
} from "./errors"
import { resolveAdditionalInstituteEligibility } from "./hooks/use-additional-institute-eligibility"
import { instituteQueryKeys } from "./keys"
import {
  createAdditionalInstituteFormSchema,
  toCreateAdditionalInstitutePayload,
} from "./schema"
import { createInstituteCoordinator } from "./service"
import { useInstituteStore } from "./store"
import type {
  AdditionalInstituteResult,
  InstituteWithMembership,
  OnboardingStatusResult,
  SwitchInstituteResult,
} from "./types"

const ACCOUNT_ID = "11111111-1111-4111-8111-111111111111"
const OTHER_OWNER_ID = "99999999-9999-4999-8999-999999999999"
const INST_A_ID = "22222222-2222-4222-8222-222222222222"
const INST_NEW_ID = "33333333-3333-4333-8333-333333333333"
const OWNER_MEMBER_ID = "44444444-4444-4444-8444-444444444444"
const DEFAULT_BRANCH_ID = "55555555-5555-4555-8555-555555555555"
const ROLE_ID = "66666666-6666-4666-8666-666666666666"

function makeInstitute(
  id: string,
  name: string,
  overrides?: Partial<InstituteWithMembership>
): InstituteWithMembership {
  return {
    id,
    owner_member_id: OWNER_MEMBER_ID,
    code: "INS-001",
    slug: name.toLowerCase().replace(/\s+/g, "-"),
    name,
    legal_name: null,
    description: null,
    email: null,
    phone: null,
    gstin: null,
    address: null,
    city: "Pune",
    state: "Maharashtra",
    postal_code: null,
    country_code: "IN",
    timezone: "Asia/Kolkata",
    currency: "INR",
    branding: {},
    settings: {},
    status: "active",
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
    membership: {
      id: OWNER_MEMBER_ID,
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

function makeOnboardingStatus(
  overrides?: Partial<OnboardingStatusResult>
): OnboardingStatusResult {
  return {
    account: {
      id: ACCOUNT_ID,
      email: "owner@example.com",
      phone: "+919876543210",
      email_verified_at: "2026-12-01T00:00:00Z",
      phone_verified_at: null,
      status: "active",
      last_login_at: "2026-12-10T00:00:00Z",
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-10T00:00:00Z",
    },
    setup_required: false,
    onboarding_completed: true,
    pending_institute: null,
    can_create_additional_institute: true,
    workspace_count: 1,
    workspaces: [makeInstitute(INST_A_ID, "Primary Institute")],
    ...overrides,
  }
}

function makeCreatedResult(
  name = "North Campus Academy"
): AdditionalInstituteResult {
  const created = makeInstitute(INST_NEW_ID, name, {
    code: "INS-NCA01",
    slug: "north-campus-academy",
  })
  return {
    institute: {
      id: created.id,
      owner_member_id: created.owner_member_id,
      code: created.code,
      slug: created.slug,
      name: created.name,
      legal_name: created.legal_name,
      description: created.description,
      email: created.email,
      phone: created.phone,
      gstin: created.gstin,
      address: created.address,
      city: created.city,
      state: created.state,
      postal_code: created.postal_code,
      country_code: created.country_code,
      timezone: created.timezone,
      currency: created.currency,
      branding: created.branding,
      settings: created.settings,
      status: created.status,
      created_at: created.created_at,
      updated_at: created.updated_at,
    },
    owner_membership: {
      id: OWNER_MEMBER_ID,
      institute_id: INST_NEW_ID,
      auth_id: ACCOUNT_ID,
      first_name: "Test",
      last_name: "Owner",
      email: "owner@example.com",
      phone: "+919876543210",
      avatar_url: null,
      date_of_birth: null,
      gender: null,
      address: null,
      branch_access_type: "all",
      notification_preferences: {},
      status: "active",
      created_at: "2026-12-10T00:00:00Z",
      updated_at: "2026-12-10T00:00:00Z",
    },
    default_branch: {
      id: DEFAULT_BRANCH_ID,
      institute_id: INST_NEW_ID,
      code: "MAIN",
      name: "Main Branch",
      email: null,
      phone: null,
      address: null,
      city: null,
      state: null,
      postal_code: null,
      is_default: true,
      status: "active",
      created_at: "2026-12-10T00:00:00Z",
      updated_at: "2026-12-10T00:00:00Z",
    },
    roles: [
      {
        id: ROLE_ID,
        institute_id: INST_NEW_ID,
        name: "Administrator",
        description: null,
        system_key: "administrator",
        status: "active",
        created_at: "2026-12-10T00:00:00Z",
        updated_at: "2026-12-10T00:00:00Z",
      },
    ],
    workspace_state: {
      subscription_status: "active",
      crm_dashboard_access: true,
      business_operations_enabled: true,
    },
  }
}

function makeSubscriptionOverview(options: {
  ownerAuthId?: string
  subscriptionStatus?: "unsubscribed" | "active" | "expired" | "cancelled"
  isEnabled?: boolean
  used?: number | null
  limitValue?: number | null
  remaining?: number | null
  unlimited?: boolean
  exceeded?: boolean
}): OwnerSubscriptionOverview {
  const isEnabled = options.isEnabled ?? true
  const subscriptionStatus = options.subscriptionStatus ?? "active"
  const accessMode =
    subscriptionStatus === "active"
      ? "full"
      : subscriptionStatus === "expired" || subscriptionStatus === "cancelled"
        ? "read_only"
        : "denied"
  return {
    owner_auth_id: options.ownerAuthId ?? ACCOUNT_ID,
    subscription_status: subscriptionStatus,
    access_mode: accessMode,
    current_subscription: null,
    upcoming_subscriptions: [],
    latest_subscription: null,
    overrides: [],
    entitlements: [
      {
        feature_id: "feat-institutes-limit",
        feature_key: "institutes.limit",
        feature_name: "Institutes limit",
        feature_type: "limit",
        entitlement_scope: "owner",
        unit: "institutes",
        is_enabled: isEnabled,
        limit_value: options.limitValue ?? 3,
        unlimited: options.unlimited ?? false,
        source: "plan",
      },
    ],
    usage: {
      owner_auth_id: options.ownerAuthId ?? ACCOUNT_ID,
      subscription_status: subscriptionStatus,
      access_mode: accessMode,
      owner_limits: [
        {
          feature_key: "institutes.limit",
          feature_name: "Institutes limit",
          entitlement_scope: "owner",
          unit: "institutes",
          is_enabled: isEnabled,
          used: options.used ?? 1,
          limit_value: options.limitValue ?? 3,
          remaining: options.remaining ?? 2,
          unlimited: options.unlimited ?? false,
          exceeded: options.exceeded ?? false,
          tracked: true,
          source: "plan",
        },
      ],
      institutes: [],
    },
  }
}

describe("FE-21 Additional Institute Creation", () => {
  const originalAdapter = http.defaults.adapter

  afterEach(() => {
    http.defaults.adapter = originalAdapter
    configureHttpAuth(null)
    configureHttpInstitute(null)
    useInstituteStore.getState().resetAll()
  })

  it("calls GET /institutes/onboarding/status and POST /institutes as account-level routes without X-Institute-Id", async () => {
    const requests: Array<{
      url: string | undefined
      method: string | undefined
      headers: Record<string, unknown>
      data: unknown
    }> = []

    configureHttpAuth({
      getAccessToken: () => "scoped-token-inst-a",
      refreshAccessToken: async () => null,
    })
    configureHttpInstitute({
      getActiveInstituteId: () => INST_A_ID,
      isTransitioning: () => true, // Even while switching, account-level routes must not be blocked
      getInstituteEpoch: () => 5,
      getRequestSignal: () => undefined,
    })

    const onboardingPayload = makeOnboardingStatus()
    const createdPayload = makeCreatedResult()

    http.defaults.adapter = (async (config): Promise<AxiosResponse> => {
      requests.push({
        url: config.url,
        method: config.method,
        headers: { ...(config.headers as Record<string, unknown>) },
        data:
          typeof config.data === "string"
            ? JSON.parse(config.data)
            : config.data,
      })

      if (config.url === "/institutes/onboarding/status") {
        return {
          data: { data: onboardingPayload },
          status: 200,
          statusText: "OK",
          headers: {},
          config,
        }
      }

      if (config.url === "/institutes" && config.method === "post") {
        return {
          data: { data: createdPayload },
          status: 201,
          statusText: "Created",
          headers: {},
          config,
        }
      }

      throw new Error(`Unexpected request: ${config.method} ${config.url}`)
    }) as AxiosAdapter

    const status = await getOnboardingStatus()
    assert.equal(status.can_create_additional_institute, true)

    const created = await createAdditionalInstituteApi({
      name: "North Campus Academy",
      default_branch: { name: "Main Branch", code: "main" },
    })
    assert.equal(created.institute.id, INST_NEW_ID)
    assert.equal(created.institute.code, "INS-NCA01")
    assert.equal(created.default_branch.code, "MAIN")

    assert.equal(requests.length, 2)
    for (const req of requests) {
      assert.equal(req.headers.Authorization, "Bearer scoped-token-inst-a")
      assert.equal(req.headers["X-Institute-Id"], undefined)
    }
    assert.deepEqual(requests[1].data, {
      name: "North Campus Academy",
      default_branch: { name: "Main Branch", code: "MAIN" },
    })
  })

  it("validates form rules, omits blank optional fields, normalizes values, and rejects invalid inputs", () => {
    const minimalParsed = createAdditionalInstituteFormSchema.safeParse({
      name: "  North Campus Academy  ",
      slug: "",
      legal_name: "   ",
      description: "",
      email: "",
      phone: "",
      gstin: "",
      address: "",
      city: "",
      state: "",
      postal_code: "",
      country_code: "",
      timezone: "",
      currency: "",
      owner_first_name: "",
      owner_last_name: "",
      default_branch_name: "",
      default_branch_code: "",
    })
    assert.equal(minimalParsed.success, true)
    if (!minimalParsed.success) return

    const minimalPayload = toCreateAdditionalInstitutePayload(minimalParsed.data)
    assert.deepEqual(minimalPayload, { name: "North Campus Academy" })
    assert.equal("slug" in minimalPayload, false)
    assert.equal("owner" in minimalPayload, false)
    assert.equal("default_branch" in minimalPayload, false)

    const fullParsed = createAdditionalInstituteFormSchema.safeParse({
      name: "South Campus Academy",
      slug: "  South-Campus-2 ",
      legal_name: "South Campus Trust",
      description: "Test coaching center",
      email: "  Admin@Example.COM ",
      phone: "+91 (987) 654-3210",
      gstin: " 27aaacp1234a1z5 ",
      address: "MG Road",
      city: "Pune",
      state: "Maharashtra",
      postal_code: "411001",
      country_code: "in",
      timezone: "Asia/Kolkata",
      currency: "inr",
      owner_first_name: "Rahul",
      owner_last_name: "Sharma",
      default_branch_name: "Pune HQ",
      default_branch_code: "pune_hq-1",
    })
    assert.equal(fullParsed.success, true)
    if (!fullParsed.success) return

    assert.deepEqual(toCreateAdditionalInstitutePayload(fullParsed.data), {
      name: "South Campus Academy",
      slug: "south-campus-2",
      legal_name: "South Campus Trust",
      description: "Test coaching center",
      email: "admin@example.com",
      phone: "+919876543210",
      gstin: "27AAACP1234A1Z5",
      address: "MG Road",
      city: "Pune",
      state: "Maharashtra",
      postal_code: "411001",
      country_code: "IN",
      timezone: "Asia/Kolkata",
      currency: "INR",
      owner: { first_name: "Rahul", last_name: "Sharma" },
      default_branch: { name: "Pune HQ", code: "PUNE_HQ-1" },
    })

    const invalid = createAdditionalInstituteFormSchema.safeParse({
      name: "Valid Name",
      slug: "Bad--Slug!",
      legal_name: "",
      description: "",
      email: "not-an-email",
      phone: "9876543210",
      gstin: "",
      address: "",
      city: "",
      state: "",
      postal_code: "",
      country_code: "IND",
      timezone: "Mars/Olympus",
      currency: "12A",
      owner_first_name: "",
      owner_last_name: "",
      default_branch_name: "",
      default_branch_code: "INVALID CODE!",
    })
    assert.equal(invalid.success, false)
    if (!invalid.success) {
      const paths = new Set(invalid.error.issues.map((i) => i.path[0]))
      assert.equal(paths.has("slug"), true)
      assert.equal(paths.has("email"), true)
      assert.equal(paths.has("phone"), true)
      assert.equal(paths.has("country_code"), true)
      assert.equal(paths.has("timezone"), true)
      assert.equal(paths.has("currency"), true)
      assert.equal(paths.has("default_branch_code"), true)
    }
  })

  it("uses can_create_additional_institute and owner institutes.limit without deriving quota from accessible institute counts", () => {
    // Eligible owner with remaining quota (even when workspace_count is 10 accessible non-owned workspaces)
    const eligible = resolveAdditionalInstituteEligibility({
      onboardingStatus: makeOnboardingStatus({
        can_create_additional_institute: true,
        workspace_count: 10,
      }),
      accountId: ACCOUNT_ID,
      isActiveInstituteOwner: true,
      subscriptionOverview: makeSubscriptionOverview({
        ownerAuthId: ACCOUNT_ID,
        used: 1,
        limitValue: 3,
        remaining: 2,
      }),
    })
    assert.equal(eligible.canCreate, true)
    assert.equal(eligible.restrictionReason, null)
    assert.equal(eligible.institutesLimitMetric?.remaining, 2)

    // Exhausted owner institutes.limit blocks creation
    const exhausted = resolveAdditionalInstituteEligibility({
      onboardingStatus: makeOnboardingStatus({
        can_create_additional_institute: false,
        workspace_count: 1,
      }),
      accountId: ACCOUNT_ID,
      isActiveInstituteOwner: true,
      subscriptionOverview: makeSubscriptionOverview({
        ownerAuthId: ACCOUNT_ID,
        used: 1,
        limitValue: 1,
        remaining: 0,
        exceeded: true,
      }),
    })
    assert.equal(exhausted.canCreate, false)
    assert.equal(exhausted.restrictionReason, "quota_exhausted")

    // Non-owner in currently selected institute: ignores selected institute's subscription & relies on can_create_additional_institute
    const employeeInRestrictedInstitute = resolveAdditionalInstituteEligibility({
      onboardingStatus: makeOnboardingStatus({
        can_create_additional_institute: true,
        workspace_count: 5,
      }),
      accountId: ACCOUNT_ID,
      isActiveInstituteOwner: false,
      subscriptionOverview: makeSubscriptionOverview({
        ownerAuthId: OTHER_OWNER_ID,
        subscriptionStatus: "expired",
        isEnabled: false,
        used: 1,
        limitValue: 1,
        remaining: 0,
        exceeded: true,
      }),
    })
    assert.equal(employeeInRestrictedInstitute.canCreate, true)
    assert.equal(employeeInRestrictedInstitute.institutesLimitMetric, null)

    // Onboarding incomplete
    const onboardingIncomplete = resolveAdditionalInstituteEligibility({
      onboardingStatus: makeOnboardingStatus({
        onboarding_completed: false,
        setup_required: true,
        can_create_additional_institute: false,
      }),
      accountId: ACCOUNT_ID,
      isActiveInstituteOwner: true,
      subscriptionOverview: null,
    })
    assert.equal(onboardingIncomplete.canCreate, false)
    assert.equal(
      onboardingIncomplete.restrictionReason,
      "onboarding_incomplete"
    )
  })

  it("maps documented creation and onboarding errors by code", () => {
    const slugError = new HttpError("Slug taken", {
      status: 409,
      code: "INSTITUTE_SLUG_TAKEN",
    })
    assert.equal(isInstituteSlugTakenError(slugError), true)
    assert.match(getCreateInstituteErrorMessage(slugError), /slug/i)

    const serviceLimitError = new HttpError("Sub required", {
      status: 403,
      code: "SUBSCRIPTION_ENTITLEMENT_REQUIRED",
    })
    const dbLimitError = new HttpError("Limit exceeded", {
      status: 403,
      code: "ENTITLEMENT_LIMIT_EXCEEDED",
    })
    assert.equal(isInstituteQuotaExhaustedError(serviceLimitError), true)
    assert.equal(isInstituteQuotaExhaustedError(dbLimitError), true)
    assert.equal(isInstituteCreationRestrictedError(serviceLimitError), true)
    assert.equal(isInstituteCreationRestrictedError(dbLimitError), true)
    assert.match(
      getCreateInstituteErrorMessage(dbLimitError),
      /maximum number of institutes/i
    )

    const onboardingError = new HttpError("Onboarding required", {
      status: 403,
      code: "ONBOARDING_REQUIRED",
    })
    assert.equal(isInstituteCreationRestrictedError(onboardingError), true)

    const networkError = new HttpError("Network error", { status: null })
    assert.match(
      getCreateInstituteErrorMessage(networkError),
      /refreshed your institute list/i
    )
    assert.match(
      getOnboardingStatusErrorMessage(
        new HttpError("Rate limited", { status: 429 })
      ),
      /too many requests/i
    )
  })

  it("refreshes accessible institutes (with unscoped fallback if needed) and switches cleanly to the newly created institute", async () => {
    const queryClient = new QueryClient()
    const instA = makeInstitute(INST_A_ID, "Primary Institute")
    const instNew = makeInstitute(INST_NEW_ID, "North Campus Academy", {
      code: "INS-NCA01",
      slug: "north-campus-academy",
    })

    let selectedInstituteId: string | null = INST_A_ID
    let discoveryCalls = 0
    let refreshTokenCalls = 0
    let appliedToken: string | null = "token-inst-a"
    const switchedTo: string[] = []

    useInstituteStore.getState().commitSwitch({
      accountId: ACCOUNT_ID,
      instituteId: INST_A_ID,
      institute: instA,
      membership: instA.membership!,
      institutes: [instA],
    })
    useInstituteStore.getState().setSelectedBranchId("branch-old")
    useInstituteStore.getState().setPermissions(["branches.read"])

    queryClient.setQueryData(
      instituteQueryKeys.scoped(INST_A_ID, "branches"),
      [{ id: "branch-old" }]
    )
    queryClient.setQueryData(
      ["subscriptions", "current", ACCOUNT_ID, INST_A_ID],
      { status: "active" }
    )

    const coordinator = createInstituteCoordinator({
      getStore: () => useInstituteStore.getState(),
      getAuthState: () => ({
        status: "authenticated",
        selectedInstituteId,
      }),
      getQueryClient: () => queryClient,
      fetchInstitutes: async () => {
        discoveryCalls += 1
        // Simulate scoped token only returning INST_A_ID until unscoped refresh occurs
        return selectedInstituteId === null ? [instNew, instA] : [instA]
      },
      switchInstituteRequest: async (targetId): Promise<SwitchInstituteResult> => {
        switchedTo.push(targetId)
        return {
          access_token: `token-${targetId}`,
          token_type: "Bearer",
          expires_in: 900,
          institute_id: targetId,
          membership: {
            id: OWNER_MEMBER_ID,
            branch_access_type: "all",
            is_owner: true,
          },
        }
      },
      applySwitchSession: ({ accessToken, instituteId }) => {
        appliedToken = accessToken
        selectedInstituteId = instituteId
      },
      clearAuthInstituteScope: () => {
        selectedInstituteId = null
      },
      refreshAuthToken: async () => {
        refreshTokenCalls += 1
        return "unscoped-token"
      },
      waitForRefresh: async () => {},
      readPersistedInstituteId: () => INST_A_ID,
      savePersistedInstituteId: () => {},
      clearPersistedInstituteId: () => {},
      clearAllPersistedInstitutes: () => {},
    })

    const refreshed = await coordinator.refreshAccessibleInstitutes({
      expectedInstituteId: INST_NEW_ID,
    })

    assert.equal(discoveryCalls, 2)
    assert.equal(refreshTokenCalls, 1)
    assert.equal(refreshed.length, 2)
    assert.equal(useInstituteStore.getState().accessibleInstitutes.length, 2)
    // Re-scoped back to INST_A_ID while staying on A
    assert.equal(appliedToken, `token-${INST_A_ID}`)
    assert.equal(useInstituteStore.getState().activeInstituteId, INST_A_ID)

    // Now switch to the newly created institute
    const outcome = await coordinator.switchToInstitute(INST_NEW_ID)
    assert.equal(outcome.switched, true)
    assert.equal(appliedToken, `token-${INST_NEW_ID}`)
    assert.equal(useInstituteStore.getState().activeInstituteId, INST_NEW_ID)
    assert.equal(
      useInstituteStore.getState().activeInstitute?.name,
      "North Campus Academy"
    )
    assert.equal(useInstituteStore.getState().selectedBranchId, null)
    assert.deepEqual(useInstituteStore.getState().permissions, [])
    assert.equal(
      queryClient.getQueryData(
        instituteQueryKeys.scoped(INST_A_ID, "branches")
      ),
      undefined
    )
    assert.equal(
      queryClient.getQueryData([
        "subscriptions",
        "current",
        ACCOUNT_ID,
        INST_A_ID,
      ]),
      undefined
    )
    assert.deepEqual(switchedTo, [INST_A_ID, INST_NEW_ID])
  })
})
