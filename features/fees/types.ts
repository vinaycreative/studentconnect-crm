import type { z } from "zod"

import type { feeAgreementSchema, feeInstallmentSchema, listFeeAgreementsParamsSchema } from "./schema"

export type FeeAgreement = z.infer<typeof feeAgreementSchema>
export type FeeInstallment = z.infer<typeof feeInstallmentSchema>
export type ListFeeAgreementsParams = z.infer<typeof listFeeAgreementsParamsSchema>
export type FeeAgreementsListResult = { data: { agreements: FeeAgreement[] }; pagination: { total: number; limit: number; offset: number } }
