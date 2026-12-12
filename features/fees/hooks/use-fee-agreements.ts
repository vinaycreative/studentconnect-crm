"use client"

import { useQuery } from "@tanstack/react-query"

import { useInstitute } from "@/features/institutes"
import { HttpError, isRequestCanceledError } from "@/lib/http"

import { getFeeAgreement, getFeeAgreementByEnrollment, listFeeAgreements } from "../api"
import { feeQueryKeys } from "../keys"
import type { ListFeeAgreementsParams } from "../types"

const retry = (count: number, error: unknown) => isRequestCanceledError(error) ? false : error instanceof HttpError && [400, 401, 403, 404].includes(error.status ?? 0) ? false : count < 1

export function useFeeAgreementsList(params?: ListFeeAgreementsParams, options?: { enabled?: boolean }) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({ queryKey: feeQueryKeys.list(instituteId, params), queryFn: ({ signal }) => instituteId ? listFeeAgreements(instituteId, params, { signal }) : Promise.reject(new HttpError("Active institute UUID is required.", { code: "INSTITUTE_CONTEXT_MISSING" })), enabled: Boolean(instituteId) && isReady && !isSwitching && (options?.enabled ?? true), retry })
}

export function useFeeAgreement(agreementId: string | null, options?: { enabled?: boolean }) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({ queryKey: feeQueryKeys.detail(instituteId, agreementId), queryFn: ({ signal }) => instituteId && agreementId ? getFeeAgreement(instituteId, agreementId, { signal }) : Promise.reject(new HttpError("Fee agreement UUID is required.", { code: "VALIDATION_ERROR" })), enabled: Boolean(instituteId && agreementId) && isReady && !isSwitching && (options?.enabled ?? true), retry })
}

export function useEnrollmentFeeAgreement(enrollmentId: string | null, options?: { enabled?: boolean }) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({ queryKey: feeQueryKeys.enrollment(instituteId, enrollmentId), queryFn: ({ signal }) => instituteId && enrollmentId ? getFeeAgreementByEnrollment(instituteId, enrollmentId, { signal }) : Promise.reject(new HttpError("Enrollment UUID is required.", { code: "VALIDATION_ERROR" })), enabled: Boolean(instituteId && enrollmentId) && isReady && !isSwitching && (options?.enabled ?? true), retry })
}
