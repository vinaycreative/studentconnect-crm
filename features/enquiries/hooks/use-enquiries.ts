"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { useInstitute } from "@/features/institutes"
import { HttpError, isRequestCanceledError } from "@/lib/http"
import { listEnquiries, getEnquiry, listFollowups } from "../api"
import { enquiryQueryKeys } from "../keys"
import type { ListEnquiriesParams } from "../types"

const retry = (failureCount: number, error: unknown) => {
  if (isRequestCanceledError(error)) return false
  if (error instanceof HttpError && (error.status === 400 || error.status === 401 || error.status === 403 || error.status === 404)) return false
  return failureCount < 1
}
export function useEnquiriesList(params?: ListEnquiriesParams, options?: { enabled?: boolean }) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({ queryKey: enquiryQueryKeys.list(instituteId, params), queryFn: ({ signal }) => { if (!instituteId) throw new HttpError("Active institute UUID is required.", { code: "INSTITUTE_CONTEXT_MISSING" }); return listEnquiries(instituteId, params, { signal }) }, enabled: Boolean(instituteId) && isReady && !isSwitching && (options?.enabled ?? true), placeholderData: keepPreviousData, retry })
}
export function useEnquiryDetails(enquiryId: string | null, options?: { enabled?: boolean }) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({ queryKey: enquiryQueryKeys.detail(instituteId, enquiryId), queryFn: ({ signal }) => { if (!instituteId || !enquiryId) throw new HttpError("Enquiry UUID is required.", { code: "VALIDATION_ERROR" }); return getEnquiry(instituteId, enquiryId, { signal }) }, enabled: Boolean(instituteId && enquiryId) && isReady && !isSwitching && (options?.enabled ?? true), staleTime: 30_000, retry })
}
export function useEnquiryFollowups(enquiryId: string | null, options?: { enabled?: boolean }) {
  const { instituteId, isReady, isSwitching } = useInstitute()
  return useQuery({ queryKey: enquiryQueryKeys.followups(instituteId, enquiryId), queryFn: ({ signal }) => { if (!instituteId || !enquiryId) throw new HttpError("Enquiry UUID is required.", { code: "VALIDATION_ERROR" }); return listFollowups(instituteId, enquiryId, { signal }) }, enabled: Boolean(instituteId && enquiryId) && isReady && !isSwitching && (options?.enabled ?? true), staleTime: 15_000, retry })
}
