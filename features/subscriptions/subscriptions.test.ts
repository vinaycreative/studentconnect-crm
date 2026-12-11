import assert from "node:assert/strict"
import { afterEach, describe, it } from "node:test"
import { QueryClient } from "@tanstack/react-query"
import type { AxiosAdapter, AxiosResponse } from "axios"

import { resolveBranchMutationEligibility } from "@/features/branches/permissions"
import { resolveEmployeeCapabilities } from "@/features/employees/permissions"
import { resolveAdditionalInstituteEligibility } from "@/features/institutes/hooks/use-additional-institute-eligibility"
import type {
  InstituteWithMembership,
  SelfAuthorizationResult,
} from "@/features/institutes"
import {
  createInstituteCoordinator,
  isQueryForOtherInstitute,
} from "@/features/institutes/service"
import { useInstituteStore } from "@/features/institutes/store"
import { resolveAcademicSessionCapabilities } from "@/features/sessions/permissions"
import {
  HttpError,
  configureHttpAuth,
  configureHttpInstitute,
  http,
} from "@/lib/http"

import {
  getCurrentSubscription,
  getInstituteEntitlements,
  getInstituteUsage,
  getPublicPlan,
  getPublicPlans,
  getSubscriptionEntitlements,
  getSubscriptionHistory,
  getSubscriptionUsage,
} from "./api"
import {
  getSubscriptionErrorCode,
  getSubscriptionErrorMessage,
  isEntitlementDisabledError,
  isEntitlementLimitExceededError,
  isOwnerRequiredError,
  isSubscriptionRequiredError,
} from "./errors"
import { planQueryKeys, subscriptionQueryKeys } from "./keys"
import {
  formatRemainingTrialDays,
  formatUsageMetricSummary,
  selectEntitlement,
  selectHasRemainingQuota,
  selectInstituteUsageMetric,
  selectIsActiveTrial,
  selectIsExpiredSubscription,
  selectIsFeatureEnabled,
  selectIsPaidSubscription,
  selectIsQuotaExhausted,
  selectOwnerUsageMetric,
  selectRemainingTrialDays,
  selectSubscriptionStatusViewModel,
  selectTrialDurationDays,
} from "./selectors"
import type {
  EffectiveEntitlement,
  InstituteEntitlementSnapshot,
  InstituteUsageReport,
  OwnerSubscriptionOverview,
  ResourceUsageMetric,
  Subscription,
} from "./types"

const ACCOUNT_ID = "11111111-1111-4111-8111-111111111111"
const INST_A_ID = "22222222-2222-4222-8222-222222222222"
const INST_B_ID = "33333333-3333-4333-8333-333333333333"
const FEATURE_ID_1 = "44444444-4444-4444-8444-444444444444"
const SUB_ID = "66666666-6666-4666-8666-666666666666"
const PLAN_ID = "77777777-7777-4777-8777-777777777777"
const PLAN_VER_ID = "88888888-8888-4888-8888-888888888888"

function makeSubscription(overrides?: Partial<Subscription>): Subscription {
  return {
    id: SUB_ID,
    owner_auth_id: ACCOUNT_ID,
    plan_version_id: PLAN_VER_ID,
    previous_subscription_id: null,
    subscription_code: "SUB-001",
    agreed_price: "0.00",
    currency: "INR",
    billing_interval: "annual",
    starts_at: "2026-12-01T00:00:00Z",
    ends_at: "2026-12-15T00:00:00Z",
    trial_ends_at: "2026-12-15T00:00:00Z",
    grace_ends_at: null,
    cancelled_at: null,
    auto_renew: false,
    status: "trial",
    effective_status: "trial",
    cancellation_reason: null,
    created_by: null,
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
    plan: {
      id: PLAN_ID,
      code: "trial",
      name: "14-Day Trial",
      version_number: 1,
    },
    ...overrides,
  }
}

function makeEntitlement(
  overrides?: Partial<EffectiveEntitlement>
): EffectiveEntitlement {
  return {
    feature_id: FEATURE_ID_1,
    feature_key: "branches.limit",
    feature_name: "Branch Limit",
    feature_type: "limit",
    entitlement_scope: "institute",
    unit: "branches",
    is_enabled: true,
    limit_value: 2,
    unlimited: false,
    source: "plan",
    ...overrides,
  }
}

function makeMetric(
  overrides?: Partial<ResourceUsageMetric>
): ResourceUsageMetric {
  return {
    feature_key: "branches.limit",
    feature_name: "Branch Limit",
    entitlement_scope: "institute",
    unit: "branches",
    is_enabled: true,
    used: 1,
    limit_value: 2,
    remaining: 1,
    unlimited: false,
    exceeded: false,
    tracked: true,
    source: "plan",
    ...overrides,
  }
}

function makeOverview(
  overrides?: Partial<OwnerSubscriptionOverview>
): OwnerSubscriptionOverview {
  return {
    owner_auth_id: ACCOUNT_ID,
    subscription_status: "active",
    current_subscription: makeSubscription(),
    upcoming_subscriptions: [],
    latest_subscription: makeSubscription(),
    overrides: [],
    entitlements: [makeEntitlement()],
    usage: {
      owner_auth_id: ACCOUNT_ID,
      subscription_status: "active",
      owner_limits: [
        makeMetric({
          feature_key: "institutes.limit",
          feature_name: "Institute Limit",
          entitlement_scope: "owner",
          unit: "institutes",
          used: 1,
          limit_value: 3,
          remaining: 2,
        }),
      ],
      institutes: [
        {
          institute_id: INST_A_ID,
          code: "INS-A",
          name: "Alpha Institute",
          status: "active",
          limits: [makeMetric()],
        },
      ],
    },
    ...overrides,
  }
}

function makeAuth(
  overrides?: Partial<SelfAuthorizationResult>
): SelfAuthorizationResult {
  return {
    institute_id: INST_A_ID,
    member_id: "99999999-9999-4999-8999-999999999999",
    is_owner: false,
    roles: [],
    effective_permissions: [],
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

function makeInstitute(
  id: string,
  name: string,
  overrides?: Partial<InstituteWithMembership>
): InstituteWithMembership {
  return {
    id,
    owner_member_id: "99999999-9999-4999-8999-999999999999",
    code: "INS-001",
    slug: name.toLowerCase().replace(/\s+/g, "-"),
    name,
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
    branding: null,
    settings: null,
    status: "active",
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
    membership: {
      id: "99999999-9999-4999-8999-999999999999",
      first_name: "Test",
      last_name: "User",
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

const originalAdapter = http.defaults.adapter

afterEach(() => {
  http.defaults.adapter = originalAdapter
  configureHttpAuth(null)
  configureHttpInstitute(null)
  useInstituteStore.getState().resetAll()
})

describe("FE-22 Subscriptions, Entitlements, Usage & Plans", () => {
  it("integrates all eight documented subscription, institute, and public plan endpoints", async () => {
    const requests: Array<{
      method: string
      url: string
      params: unknown
      authHeader: unknown
      instituteHeader: unknown
    }> = []

    configureHttpAuth({
      getAccessToken: () => "scoped-token-a",
      refreshAccessToken: async () => "scoped-token-a",
    })
    configureHttpInstitute({
      getActiveInstituteId: () => INST_A_ID,
      isTransitioning: () => false,
      getInstituteEpoch: () => 1,
      getRequestSignal: () => undefined,
    })

    const overview = makeOverview()
    const snapshot: InstituteEntitlementSnapshot = {
      institute_id: INST_A_ID,
      institute_status: "active",
      subscription_status: "active",
      is_effective: true,
      business_operations_enabled: true,
      subscription: {
        id: SUB_ID,
        billing_interval: "annual",
        starts_at: "2026-12-01T00:00:00Z",
        ends_at: "2026-12-15T00:00:00Z",
        status: "trial",
        plan: { code: "trial", name: "14-Day Trial" },
      },
      entitlements: [makeEntitlement()],
      usage: [makeMetric()],
    }
    const instituteUsage: InstituteUsageReport = {
      institute_id: INST_A_ID,
      subscription_status: "active",
      business_operations_enabled: true,
      limits: [makeMetric()],
    }
    const publicPlan = {
      id: PLAN_ID,
      code: "starter",
      name: "Starter",
      description: "Starter plan",
      sort_order: 1,
      versions: [
        {
          id: PLAN_VER_ID,
          version_number: 1,
          billing_interval: "annual",
          price: "9999.00",
          currency: "INR",
          trial_days: 14,
          effective_from: "2026-12-01T00:00:00Z",
          entitlements: [
            {
              feature_key: "branches.limit",
              feature_name: "Branch Limit",
              feature_type: "limit",
              entitlement_scope: "institute",
              unit: "branches",
              is_enabled: true,
              limit_value: 2,
            },
          ],
        },
      ],
    }

    const mockAdapter: AxiosAdapter = async (config) => {
      const url = config.url ?? ""
      requests.push({
        method: (config.method ?? "get").toUpperCase(),
        url,
        params: config.params,
        authHeader: config.headers?.get?.("Authorization"),
        instituteHeader: config.headers?.get?.("X-Institute-Id"),
      })

      let data: unknown
      if (url === "/subscriptions/current") {
        data = { data: overview }
      } else if (url === "/subscriptions/history") {
        data = {
          data: { subscriptions: [makeSubscription({ status: "expired", effective_status: "expired" })] },
          pagination: { total: 1, limit: 25, offset: 0 },
        }
      } else if (url === "/subscriptions/entitlements") {
        data = {
          data: {
            owner_auth_id: ACCOUNT_ID,
            subscription_status: "active",
            subscription_id: SUB_ID,
            entitlements: [makeEntitlement()],
          },
        }
      } else if (url === "/subscriptions/usage") {
        data = { data: overview.usage }
      } else if (url === `/institutes/${INST_A_ID}/entitlements`) {
        data = { data: snapshot }
      } else if (url === `/institutes/${INST_A_ID}/usage`) {
        data = { data: instituteUsage }
      } else if (url === "/plans") {
        data = { data: { plans: [publicPlan] } }
      } else if (url === "/plans/starter") {
        data = { data: { plan: publicPlan } }
      }

      return {
        status: 200,
        statusText: "OK",
        headers: {},
        config,
        data,
      } satisfies AxiosResponse
    }

    http.defaults.adapter = mockAdapter

    const current = await getCurrentSubscription()
    const history = await getSubscriptionHistory({ status: "expired", limit: 25, offset: 0 })
    const ownerEnts = await getSubscriptionEntitlements()
    const ownerUsage = await getSubscriptionUsage()
    const instEnts = await getInstituteEntitlements(INST_A_ID)
    const instUsage = await getInstituteUsage(INST_A_ID)
    const plans = await getPublicPlans({ billing_interval: "annual", currency: "inr" })
    const planDetail = await getPublicPlan("starter", { currency: "inr" })

    assert.equal(current.owner_auth_id, ACCOUNT_ID)
    assert.equal(history.pagination.total, 1)
    assert.equal(ownerEnts.subscription_id, SUB_ID)
    assert.equal(ownerUsage.owner_limits.length, 1)
    assert.equal(instEnts.business_operations_enabled, true)
    assert.equal(instUsage.limits.length, 1)
    assert.equal(plans.plans[0]?.code, "starter")
    assert.equal(planDetail.plan.code, "starter")

    assert.equal(requests.length, 8)
    // Authenticated owner and institute requests carry Bearer and X-Institute-Id
    for (const req of requests.slice(0, 6)) {
      assert.equal(req.method, "GET")
      assert.equal(req.authHeader, "Bearer scoped-token-a")
      assert.equal(req.instituteHeader, INST_A_ID)
    }
    // Public plan endpoints skip auth and X-Institute-Id and normalize currency
    assert.equal(requests[6]?.authHeader, undefined)
    assert.equal(requests[6]?.instituteHeader, undefined)
    assert.deepEqual(requests[6]?.params, {
      billing_interval: "annual",
      currency: "INR",
    })
    assert.equal(requests[7]?.authHeader, undefined)
    assert.equal(requests[7]?.instituteHeader, undefined)
    assert.deepEqual(requests[7]?.params, { currency: "INR" })

    // Rejects mismatched or non-UUID institute ID before transport
    await assert.rejects(() => getInstituteEntitlements(INST_B_ID), HttpError)
    await assert.rejects(() => getInstituteUsage("not-a-uuid"))
  })

  it("derives trial status, dynamic duration, expiration, and paid/expired transitions accurately", () => {
    const now = new Date("2026-12-08T12:00:00Z")

    const activeTrial = makeOverview({
      current_subscription: makeSubscription({
        starts_at: "2026-12-01T00:00:00Z",
        trial_ends_at: "2026-12-11T00:00:00Z", // 10-day custom trial, not hardcoded 14
        status: "trial",
        effective_status: "trial",
      }),
    })
    assert.equal(selectIsActiveTrial(activeTrial, now), true)
    assert.equal(selectTrialDurationDays(activeTrial), 10)
    assert.equal(selectRemainingTrialDays(activeTrial, now), 3)
    assert.equal(formatRemainingTrialDays(3), "3 days left")

    // Stored status 'trial' with backend effective_status 'expired' is expired, not active
    const backendExpiredTrial = makeOverview({
      subscription_status: "expired",
      current_subscription: makeSubscription({
        status: "trial",
        effective_status: "expired",
        trial_ends_at: "2026-12-20T00:00:00Z",
      }),
    })
    assert.equal(selectIsActiveTrial(backendExpiredTrial, now), false)
    assert.equal(selectIsExpiredSubscription(backendExpiredTrial, now), true)

    // Paid active / past_due subscription
    const paidOverview = makeOverview({
      subscription_status: "active",
      current_subscription: makeSubscription({
        status: "active",
        effective_status: "active",
        trial_ends_at: null,
        agreed_price: "4999.00",
      }),
    })
    const paidVm = selectSubscriptionStatusViewModel(paidOverview, now)
    assert.equal(selectIsPaidSubscription(paidOverview), true)
    assert.equal(paidVm?.kind, "paid")
    assert.equal(paidVm?.isActiveTrial, false)

    const operationallyActiveTrial = makeOverview({
      current_subscription: makeSubscription({
        status: "trial",
        effective_status: "active",
        trial_ends_at: "2026-12-11T00:00:00Z",
      }),
    })
    assert.equal(selectIsActiveTrial(operationallyActiveTrial, now), true)
    assert.equal(selectIsPaidSubscription(operationallyActiveTrial), false)

    const expiredOperationalTrial = makeOverview({
      subscription_status: "expired",
      current_subscription: makeSubscription({
        status: "trial",
        effective_status: "expired",
        trial_ends_at: "2026-12-07T00:00:00Z",
      }),
    })
    assert.equal(selectIsActiveTrial(expiredOperationalTrial, now), false)
    assert.equal(selectIsPaidSubscription(expiredOperationalTrial), false)
  })

  it("handles unlimited resources, exhausted quotas, disabled features, and unavailable usage without assuming zero", () => {
    const unlimited = makeMetric({
      unlimited: true,
      used: null,
      limit_value: null,
      remaining: null,
      tracked: false,
    })
    assert.equal(selectHasRemainingQuota(unlimited), true)
    assert.equal(selectIsQuotaExhausted(unlimited), false)
    assert.equal(formatUsageMetricSummary(unlimited), "Unlimited")

    // Disabled feature with null limit_value must NEVER be treated as unlimited
    const disabledWithNullLimit = makeMetric({
      is_enabled: false,
      unlimited: false,
      limit_value: null,
      used: null,
      remaining: null,
      tracked: false,
    })
    assert.equal(selectHasRemainingQuota(disabledWithNullLimit), false)
    assert.equal(formatUsageMetricSummary(disabledWithNullLimit), "Disabled")

    // Finite remaining === 0 blocks creation even when exceeded === false
    const zeroRemaining = makeMetric({
      used: 2,
      limit_value: 2,
      remaining: 0,
      exceeded: false,
    })
    assert.equal(selectHasRemainingQuota(zeroRemaining), false)
    assert.equal(selectIsQuotaExhausted(zeroRemaining), true)
    assert.equal(formatUsageMetricSummary(zeroRemaining), "2 / 2 used")

    // Missing / untracked usage must NEVER be treated as 0 used
    const untracked = makeMetric({
      used: null,
      limit_value: 5,
      remaining: null,
      tracked: false,
      exceeded: false,
    })
    assert.equal(selectHasRemainingQuota(untracked), false)
    assert.equal(selectIsQuotaExhausted(untracked), false)
    assert.equal(
      formatUsageMetricSummary(untracked),
      "Limit 5 (usage unavailable)"
    )

    // Empty usage array in InstituteEntitlementSnapshot returns null (unavailable), not 0
    const redactedSnapshot: InstituteEntitlementSnapshot = {
      institute_id: INST_A_ID,
      institute_status: "active",
      subscription_status: "active",
      is_effective: true,
      business_operations_enabled: true,
      subscription: null,
      entitlements: [makeEntitlement()],
      usage: [],
    }
    assert.equal(
      selectInstituteUsageMetric(redactedSnapshot, INST_A_ID, "branches.limit"),
      null
    )
    assert.equal(
      formatUsageMetricSummary(null, makeEntitlement({ limit_value: 2 })),
      "Limit 2 (usage unavailable)"
    )
    assert.equal(formatUsageMetricSummary(null, null), "Usage unavailable")

    // Missing entitlement is treated as disabled
    assert.equal(
      selectIsFeatureEnabled(redactedSnapshot, "academic.enabled"),
      false
    )
    assert.equal(selectEntitlement(redactedSnapshot, "academic.enabled"), null)
    assert.equal(
      selectOwnerUsageMetric(makeOverview(), "institutes.limit")?.remaining,
      2
    )
  })

  it("enforces business_operations_enabled, preserves reads on expiration, and isolates institute vs owner entitlements", () => {
    const ownerAuth = makeAuth({ is_owner: true })
    const expiredInstitute = makeInstitute(INST_A_ID, "Expired Academy", {
      workspace_state: {
        subscription_status: "expired",
        crm_dashboard_access: true,
        business_operations_enabled: false,
      },
    })

    // Expired subscription preserves reads across modules while blocking mutations via business_operations_enabled
    const branchCaps = resolveBranchMutationEligibility({
      auth: ownerAuth,
      institute: expiredInstitute,
      businessOperationsEnabled: false,
      hasResolvedEntitlements: true,
      branchEntitlement: makeEntitlement({ is_enabled: true }),
    })
    assert.equal(branchCaps.canRead, true)
    assert.equal(branchCaps.canCreateBranch, false)
    assert.match(branchCaps.mutationsBlockedReason ?? "", /subscription/i)

    const employeeCaps = resolveEmployeeCapabilities({
      auth: ownerAuth,
      institute: expiredInstitute,
      businessOperationsEnabled: false,
      hasResolvedEntitlements: true,
      employeeEntitlement: makeEntitlement({
        feature_key: "employees.limit",
        is_enabled: true,
      }),
    })
    assert.equal(employeeCaps.canRead, true)
    assert.equal(employeeCaps.canCreateEmployee, false)

    // Missing resolved entitlement blocks mutations even if businessOperationsEnabled is true
    const missingAcademicCaps = resolveAcademicSessionCapabilities({
      auth: ownerAuth,
      institute: makeInstitute(INST_A_ID, "Active Academy"),
      academicEntitlement: null,
      hasResolvedEntitlements: true,
      businessOperationsEnabled: true,
    })
    assert.equal(missingAcademicCaps.canRead, true)
    assert.equal(missingAcademicCaps.isAcademicEntitlementEnabled, false)
    assert.equal(missingAcademicCaps.canCreateSession, false)

    // Non-owner in an institute whose owner has active subscription cannot read owner subscription overview,
    // and additional institute eligibility checks caller's own onboarding status, not active institute's owner
    const nonOwnerEligibility = resolveAdditionalInstituteEligibility({
      onboardingStatus: {
        account: {
          id: ACCOUNT_ID,
          email: "member@example.com",
          phone: null,
          email_verified_at: "2026-12-01T00:00:00Z",
          phone_verified_at: null,
          status: "active",
          last_login_at: null,
          created_at: "2026-12-01T00:00:00Z",
          updated_at: "2026-12-01T00:00:00Z",
        },
        setup_required: false,
        onboarding_completed: true,
        pending_institute: null,
        can_create_additional_institute: false,
        workspace_count: 1,
        workspaces: [],
      },
      accountId: ACCOUNT_ID,
      isActiveInstituteOwner: false,
      subscriptionOverview: makeOverview(),
    })
    assert.equal(nonOwnerEligibility.canCreate, false)
    assert.equal(nonOwnerEligibility.institutesLimitMetric, null)
  })

  it("purges institute-scoped entitlement & usage caches on switch while keeping public plans", async () => {
    const queryClient = new QueryClient()
    const instA = makeInstitute(INST_A_ID, "Institute A")
    const instB = makeInstitute(INST_B_ID, "Institute B")

    const keyEntA = subscriptionQueryKeys.instituteEntitlements(
      ACCOUNT_ID,
      INST_A_ID
    )
    const keyUsageA = subscriptionQueryKeys.instituteUsage(ACCOUNT_ID, INST_A_ID)
    const keyPlans = planQueryKeys.list({ billing_interval: "annual" })

    queryClient.setQueryData(keyEntA, { institute_id: INST_A_ID })
    queryClient.setQueryData(keyUsageA, { institute_id: INST_A_ID })
    queryClient.setQueryData(keyPlans, { plans: [] })

    assert.equal(isQueryForOtherInstitute(keyEntA, INST_B_ID), true)
    assert.equal(isQueryForOtherInstitute(keyUsageA, INST_B_ID), true)
    assert.equal(isQueryForOtherInstitute(keyPlans, INST_B_ID), false)

    const authState = {
      status: "authenticated" as const,
      selectedInstituteId: null as string | null,
      accessToken: "unscoped",
    }

    const coordinator = createInstituteCoordinator({
      getStore: () => useInstituteStore.getState(),
      getAuthState: () => authState,
      getQueryClient: () => queryClient,
      fetchInstitutes: async () => [instA, instB],
      switchInstituteRequest: async (id) => ({
        access_token: `token-${id}`,
        token_type: "Bearer",
        expires_in: 900,
        institute_id: id,
        membership: {
          id: "99999999-9999-4999-8999-999999999999",
          branch_access_type: "all",
          is_owner: true,
        },
      }),
      applySwitchSession: ({ accessToken, instituteId }) => {
        authState.accessToken = accessToken
        authState.selectedInstituteId = instituteId
      },
      clearAuthInstituteScope: () => {
        authState.selectedInstituteId = null
      },
      refreshAuthToken: async () => "unscoped",
      waitForRefresh: async () => {},
      readPersistedInstituteId: () => INST_A_ID,
      savePersistedInstituteId: () => {},
      clearPersistedInstituteId: () => {},
      clearAllPersistedInstitutes: () => {},
    })

    await coordinator.initializeInstituteContext(ACCOUNT_ID)
    await coordinator.switchToInstitute(INST_B_ID)

    assert.equal(queryClient.getQueryData(keyEntA), undefined)
    assert.equal(queryClient.getQueryData(keyUsageA), undefined)
    assert.deepEqual(queryClient.getQueryData(keyPlans), { plans: [] })
  })

  it("maps SUBSCRIPTION_REQUIRED, ENTITLEMENT_DISABLED, ENTITLEMENT_LIMIT_EXCEEDED, and OWNER_REQUIRED consistently", () => {
    const ownerErr = new HttpError("Owner required", {
      status: 403,
      code: "OWNER_REQUIRED",
    })
    const subErr = new HttpError("Subscription required", {
      status: 403,
      code: "SUBSCRIPTION_REQUIRED",
    })
    const disabledErr = new HttpError("Entitlement disabled", {
      status: 403,
      code: "ENTITLEMENT_DISABLED",
    })
    const limitErr = new HttpError("Limit exceeded", {
      status: 403,
      code: "ENTITLEMENT_LIMIT_EXCEEDED",
    })

    assert.equal(getSubscriptionErrorCode(ownerErr), "OWNER_REQUIRED")
    assert.equal(isOwnerRequiredError(ownerErr), true)
    assert.equal(isSubscriptionRequiredError(subErr), true)
    assert.equal(isEntitlementDisabledError(disabledErr), true)
    assert.equal(isEntitlementLimitExceededError(limitErr), true)

    assert.match(getSubscriptionErrorMessage(ownerErr), /primary owner/i)
    assert.match(getSubscriptionErrorMessage(subErr), /active subscription/i)
    assert.match(getSubscriptionErrorMessage(disabledErr), /disabled/i)
    assert.match(getSubscriptionErrorMessage(limitErr), /limit/i)
  })
})
