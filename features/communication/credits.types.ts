import type { z } from "zod"

import type {
  createCreditPurchasePayloadSchema,
  createCreditPurchaseResponseSchema,
  creditBalanceResponseSchema,
  creditLedgerEntrySchema,
  creditLedgerPaginationSchema,
  creditLedgerQuerySchema,
  creditLedgerResponseSchema,
  creditLedgerTransactionTypeSchema,
  creditPurchaseCheckoutOrderSchema,
  creditPurchaseFundingStatusSchema,
  creditPurchaseMutationResultSchema,
  creditPurchasePaymentStatusSchema,
  creditPurchasePendingResponseSchema,
  creditPurchaseQuerySchema,
  creditPurchaseRecordSchema,
  creditPurchaseStatusSchema,
  creditPurchasesListEnvelopeSchema,
  verifyCreditPurchasePayloadSchema,
} from "./credits.schema"

export type CreditLedgerTransactionType = z.infer<
  typeof creditLedgerTransactionTypeSchema
>
export type CreditBalance = z.infer<typeof creditBalanceResponseSchema>
export type ListCreditLedgerParams = Partial<
  z.infer<typeof creditLedgerQuerySchema>
>
export type CreditLedgerEntry = z.infer<typeof creditLedgerEntrySchema>
export type CreditLedgerPagination = z.infer<
  typeof creditLedgerPaginationSchema
>
export type CreditLedgerResult = z.infer<typeof creditLedgerResponseSchema>

export type CreditPurchaseStatus = z.infer<typeof creditPurchaseStatusSchema>
export type CreditPurchasePaymentStatus = z.infer<
  typeof creditPurchasePaymentStatusSchema
>
export type CreditPurchaseFundingStatus = z.infer<
  typeof creditPurchaseFundingStatusSchema
>
export type ListCreditPurchasesParams = Partial<
  z.infer<typeof creditPurchaseQuerySchema>
>
export type CreditPurchaseRecord = z.infer<typeof creditPurchaseRecordSchema>
export type CreditPurchasesListResult = z.infer<
  typeof creditPurchasesListEnvelopeSchema
>
export type CreateCreditPurchasePayload = z.infer<
  typeof createCreditPurchasePayloadSchema
>
export type VerifyCreditPurchasePayload = z.infer<
  typeof verifyCreditPurchasePayloadSchema
>
export type CreditPurchaseCheckoutOrder = z.infer<
  typeof creditPurchaseCheckoutOrderSchema
>
export type CreditPurchasePendingResponse = z.infer<
  typeof creditPurchasePendingResponseSchema
>
export type CreateCreditPurchaseResult = z.infer<
  typeof createCreditPurchaseResponseSchema
>
export type CreditPurchaseMutationResult = z.infer<
  typeof creditPurchaseMutationResultSchema
>
