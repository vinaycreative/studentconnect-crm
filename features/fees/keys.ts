import { instituteQueryKeys } from "@/features/institutes/keys"
import type { ListFeeAgreementsParams } from "./types"

export const feeQueryKeys = {
  root: (instituteId: string | null | undefined) => instituteQueryKeys.scoped(instituteId, "fee-agreements"),
  list: (instituteId: string | null | undefined, params?: ListFeeAgreementsParams) => instituteQueryKeys.scoped(instituteId, "fee-agreements", "list", params ?? {}),
  detail: (instituteId: string | null | undefined, agreementId: string | null | undefined) => instituteQueryKeys.scoped(instituteId, "fee-agreements", "detail", agreementId ?? null),
  enrollment: (instituteId: string | null | undefined, enrollmentId: string | null | undefined) => instituteQueryKeys.scoped(instituteId, "fee-agreements", "enrollment", enrollmentId ?? null),
} as const
