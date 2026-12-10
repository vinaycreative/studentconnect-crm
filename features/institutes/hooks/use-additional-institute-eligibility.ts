"use client"

import { useCallback, useMemo } from "react"

import { useAuth } from "@/features/auth/hooks/use-auth"
import {
  selectEntitlement,
  selectOwnerUsageMetric,
  useCurrentSubscription,
  type EffectiveEntitlement,
  type OwnerSubscriptionOverview,
  type ResourceUsageMetric,
} from "@/features/subscriptions"

import type { OnboardingStatusResult } from "../types"
import { useInstitute } from "./use-institute"
import { useOnboardingStatus } from "./use-onboarding-status"

export type AdditionalInstituteRestrictionReason =
  | "onboarding_incomplete"
  | "quota_exhausted"
  | "subscription_restricted"
  | "account_ineligible"
  | null

export type AdditionalInstituteEligibility = {
  canCreate: boolean
  isChecking: boolean
  isError: boolean
  error: unknown
  restrictionReason: AdditionalInstituteRestrictionReason
  onboardingStatus: OnboardingStatusResult | null
  institutesLimitMetric: ResourceUsageMetric | null
  institutesLimitEntitlement: EffectiveEntitlement | null
  refetch: () => Promise<unknown>
}

export function resolveAdditionalInstituteEligibility(input: {
  onboardingStatus: OnboardingStatusResult | null | undefined
  accountId: string | null | undefined
  isActiveInstituteOwner: boolean
  subscriptionOverview: OwnerSubscriptionOverview | null | undefined
}): Omit<
  AdditionalInstituteEligibility,
  "isChecking" | "isError" | "error" | "refetch"
> {
  const onboardingStatus = input.onboardingStatus ?? null
  const isCallerOwnerContext =
    Boolean(input.accountId) &&
    input.isActiveInstituteOwner &&
    input.subscriptionOverview?.owner_auth_id === input.accountId

  const institutesLimitMetric = isCallerOwnerContext
    ? selectOwnerUsageMetric(input.subscriptionOverview, "institutes.limit")
    : null
  const institutesLimitEntitlement = isCallerOwnerContext
    ? selectEntitlement(input.subscriptionOverview, "institutes.limit")
    : null

  const isQuotaExhaustedByMetric =
    institutesLimitMetric !== null &&
    institutesLimitMetric.is_enabled &&
    !institutesLimitMetric.unlimited &&
    (institutesLimitMetric.exceeded ||
      (institutesLimitMetric.remaining !== null &&
        institutesLimitMetric.remaining <= 0))

  const isDisabledByEntitlement =
    (institutesLimitEntitlement !== null &&
      !institutesLimitEntitlement.is_enabled) ||
    (institutesLimitMetric !== null && !institutesLimitMetric.is_enabled)

  const backendCanCreate = Boolean(
    onboardingStatus?.can_create_additional_institute
  )
  const canCreate =
    backendCanCreate && !isQuotaExhaustedByMetric && !isDisabledByEntitlement

  let restrictionReason: AdditionalInstituteRestrictionReason = null
  if (onboardingStatus && !canCreate) {
    if (
      onboardingStatus.setup_required ||
      !onboardingStatus.onboarding_completed
    ) {
      restrictionReason = "onboarding_incomplete"
    } else if (isQuotaExhaustedByMetric) {
      restrictionReason = "quota_exhausted"
    } else if (
      isDisabledByEntitlement ||
      (isCallerOwnerContext &&
        input.subscriptionOverview?.subscription_status !== "active")
    ) {
      restrictionReason = "subscription_restricted"
    } else {
      restrictionReason = "account_ineligible"
    }
  }

  return {
    canCreate,
    restrictionReason,
    onboardingStatus,
    institutesLimitMetric,
    institutesLimitEntitlement,
  }
}

export function useAdditionalInstituteEligibility(options?: {
  enabled?: boolean
}): AdditionalInstituteEligibility {
  const { account } = useAuth()
  const { membership } = useInstitute()
  const isActiveInstituteOwner = Boolean(membership?.is_owner)
  const onboardingQuery = useOnboardingStatus(options)
  const subscriptionQuery = useCurrentSubscription({
    enabled: (options?.enabled ?? true) && isActiveInstituteOwner,
  })

  const resolved = useMemo(
    () =>
      resolveAdditionalInstituteEligibility({
        onboardingStatus: onboardingQuery.data,
        accountId: account?.id ?? null,
        isActiveInstituteOwner,
        subscriptionOverview: subscriptionQuery.data,
      }),
    [
      account?.id,
      isActiveInstituteOwner,
      onboardingQuery.data,
      subscriptionQuery.data,
    ]
  )

  const refetchOnboarding = onboardingQuery.refetch
  const refetchSubscription = subscriptionQuery.refetch

  const refetch = useCallback(async () => {
    const tasks: Promise<unknown>[] = [refetchOnboarding()]
    if (isActiveInstituteOwner) {
      tasks.push(refetchSubscription())
    }
    return Promise.allSettled(tasks)
  }, [isActiveInstituteOwner, refetchOnboarding, refetchSubscription])

  return {
    ...resolved,
    isChecking: onboardingQuery.isPending,
    isError: onboardingQuery.isError,
    error: onboardingQuery.error ?? null,
    refetch,
  }
}
