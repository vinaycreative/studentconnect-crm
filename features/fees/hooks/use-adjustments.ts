"use client"
import { useQuery } from "@tanstack/react-query"
import { useInstitute } from "@/features/institutes"
import { HttpError, isRequestCanceledError } from "@/lib/http"
import { listAdjustments, listRefunds } from "../adjustments-api"
import { adjustmentQueryKeys } from "../adjustments-keys"
import type { AdjustmentListParams, RefundListParams } from "../adjustments-types"
const retry = (count: number, error: unknown) => isRequestCanceledError(error) ? false : error instanceof HttpError && [400, 401, 403, 404].includes(error.status ?? 0) ? false : count < 1
export function useAdjustmentsList(params?: AdjustmentListParams, options?: { enabled?: boolean }) { const { instituteId, isReady, isSwitching } = useInstitute(); return useQuery({ queryKey: adjustmentQueryKeys.list(instituteId, params), queryFn: ({ signal }) => instituteId ? listAdjustments(instituteId, params, { signal }) : Promise.reject(new HttpError("Active institute UUID is required.", { code: "INSTITUTE_CONTEXT_MISSING" })), enabled: Boolean(instituteId) && isReady && !isSwitching && (options?.enabled ?? true), retry }) }
export function useRefundsList(params?: RefundListParams, options?: { enabled?: boolean }) { const { instituteId, isReady, isSwitching } = useInstitute(); return useQuery({ queryKey: adjustmentQueryKeys.refunds(instituteId, params), queryFn: ({ signal }) => instituteId ? listRefunds(instituteId, params, { signal }) : Promise.reject(new HttpError("Active institute UUID is required.", { code: "INSTITUTE_CONTEXT_MISSING" })), enabled: Boolean(instituteId) && isReady && !isSwitching && (options?.enabled ?? true), retry }) }
