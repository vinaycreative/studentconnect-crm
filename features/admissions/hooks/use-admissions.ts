"use client"
import { useQuery } from "@tanstack/react-query"
import { useInstitute } from "@/features/institutes"
import { HttpError, isRequestCanceledError } from "@/lib/http"
import { getEnrollment, listEnrollments } from "../api"
import { admissionQueryKeys } from "../keys"
import type { ListEnrollmentsParams } from "../types"
const retry = (count: number, error: unknown) => { if (isRequestCanceledError(error)) return false; if (error instanceof HttpError && [400, 401, 403, 404].includes(error.status ?? 0)) return false; return count < 1 }
export function useEnrollmentsList(params?: ListEnrollmentsParams, options?: { enabled?: boolean }) { const { instituteId, isReady, isSwitching } = useInstitute(); return useQuery({ queryKey: admissionQueryKeys.list(instituteId, params), queryFn: ({ signal }) => { if (!instituteId) throw new HttpError("Active institute UUID is required.", { code: "INSTITUTE_CONTEXT_MISSING" }); return listEnrollments(instituteId, params, { signal }) }, enabled: Boolean(instituteId) && isReady && !isSwitching && (options?.enabled ?? true), retry }) }
export function useEnrollmentDetails(enrollmentId: string | null, options?: { enabled?: boolean }) { const { instituteId, isReady, isSwitching } = useInstitute(); return useQuery({ queryKey: admissionQueryKeys.detail(instituteId, enrollmentId), queryFn: ({ signal }) => instituteId && enrollmentId ? getEnrollment(instituteId, enrollmentId, { signal }) : Promise.reject(new HttpError("Enrollment UUID is required.", { code: "VALIDATION_ERROR" })), enabled: Boolean(instituteId && enrollmentId) && isReady && !isSwitching && (options?.enabled ?? true), retry }) }
