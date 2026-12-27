import type { z } from "zod"

import type {
  creditBalanceResponseSchema,
  creditLedgerEntrySchema,
  creditLedgerPaginationSchema,
  creditLedgerQuerySchema,
  creditLedgerResponseSchema,
  creditLedgerTransactionTypeSchema,
  creditPurchaseFundingStatusSchema,
  creditPurchasePaymentStatusSchema,
  creditPurchaseQuerySchema,
  creditPurchaseRecordSchema,
  creditPurchaseStatusSchema,
  creditPurchasesListEnvelopeSchema,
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
