import { z } from "zod"

/**
 * Exact backend decimal micro-paise integer string (`1 INR = 100,000,000 micro-paise`).
 * Accepts signed integers because ledger deltas can be positive, zero, or negative.
 */
export const signedMicroPaiseSchema = z
  .union([z.string(), z.number()])
  .transform((value) => String(value))
  .refine(
    (value) => /^-?[0-9]+$/.test(value),
    "Expected an integer micro-paise decimal string."
  )

export const creditLedgerTransactionTypeSchema = z.enum([
  "verified_funding",
  "verified_test_purchase",
  "reservation",
  "settlement",
  "release",
  "adjustment",
  "compensating_adjustment",
])

export const creditBalanceResponseSchema = z.object({
  currency: z.string(),
  available_balance_micro_paise: signedMicroPaiseSchema,
  reserved_balance_micro_paise: signedMicroPaiseSchema,
  outstanding_reservation_micro_paise: signedMicroPaiseSchema,
  accounting_consistent: z.boolean(),
  checked_at: z.string().nullable(),
})

export const creditLedgerQuerySchema = z
  .object({
    type: creditLedgerTransactionTypeSchema.optional(),
    from: z.iso.datetime({ offset: true }).optional(),
    to: z.iso.datetime({ offset: true }).optional(),
    limit: z.number().int().min(1).max(100).default(25),
    offset: z.number().int().min(0).max(1_000_000).default(0),
  })
  .strict()

export const creditLedgerEntrySchema = z.object({
  id: z.string().uuid(),
  transaction_type: creditLedgerTransactionTypeSchema,
  currency: z.string(),
  amount_micro_paise: signedMicroPaiseSchema,
  available_balance_delta_micro_paise: signedMicroPaiseSchema,
  reserved_balance_delta_micro_paise: signedMicroPaiseSchema,
  reservation_id: z.string().uuid().nullable(),
  delivery_id: z.string().uuid().nullable(),
  request_id: z.string().uuid().nullable(),
  related_entry_id: z.string().uuid().nullable(),
  reason: z.string().nullable(),
  evidence_reference: z.string().nullable(),
  created_at: z.string(),
})

export const creditLedgerPaginationSchema = z.object({
  limit: z.number().int().positive(),
  offset: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
})

export const creditLedgerResponseSchema = z.object({
  entries: z.array(creditLedgerEntrySchema),
  pagination: creditLedgerPaginationSchema,
})

export const creditPurchaseStatusSchema = z.enum([
  "initializing",
  "order_creating",
  "pending",
  "reconciliation_required",
  "paid",
  "failed",
  "financial_exception",
])

export const creditPurchasePaymentStatusSchema = z.enum([
  "pending",
  "authorized",
  "captured",
  "failed",
  "refunded",
  "disputed",
])

export const creditPurchaseFundingStatusSchema = z.enum([
  "not_funded",
  "funded",
])

export const creditPurchaseQuerySchema = z
  .object({
    limit: z.number().int().min(1).max(100).default(25),
    offset: z.number().int().min(0).max(1_000_000).default(0),
  })
  .strict()

export const creditPurchaseRecordSchema = z.object({
  id: z.string().uuid(),
  purchase_reference: z.string(),
  requested_credit_micro_paise: signedMicroPaiseSchema,
  tax_micro_paise: signedMicroPaiseSchema,
  fee_micro_paise: signedMicroPaiseSchema,
  payable_micro_paise: signedMicroPaiseSchema,
  currency: z.string(),
  gateway_environment: z.string(),
  gateway_order_id: z.string().nullable(),
  gateway_payment_id: z.string().nullable(),
  purchase_status: creditPurchaseStatusSchema,
  payment_status: creditPurchasePaymentStatusSchema,
  funding_status: creditPurchaseFundingStatusSchema,
  created_at: z.string(),
  credit_funded_at: z.string().nullable(),
})

export const creditPurchasesListEnvelopeSchema = z.object({
  data: z.array(creditPurchaseRecordSchema),
  limit: z.number().int().positive(),
  offset: z.number().int().nonnegative(),
})

export const createCreditPurchasePayloadSchema = z
  .object({
    credit_amount_micro_paise: z
      .string()
      .regex(/^\d{1,18}$/, "Credit amount must be a positive integer string."),
  })
  .strict()

export const verifyCreditPurchasePayloadSchema = z
  .object({
    razorpay_payment_id: z
      .string()
      .regex(/^pay_[A-Za-z0-9]+$/, "Invalid Razorpay payment ID."),
    razorpay_signature: z
      .string()
      .regex(/^[a-fA-F0-9]{64}$/, "Invalid Razorpay payment signature."),
  })
  .strict()

export const creditPurchaseCheckoutOrderSchema = z.object({
  id: z.string().uuid(),
  purchase_reference: z.string(),
  razorpay_order_id: z.string(),
  razorpay_key_id: z.string(),
  amount: z.number().int().positive(),
  currency: z.string(),
  credit_amount_micro_paise: signedMicroPaiseSchema,
  purchase_status: creditPurchaseStatusSchema,
})

export const creditPurchasePendingResponseSchema = z.object({
  id: z.string().uuid(),
  purchase_reference: z.string().optional(),
  purchase_status: creditPurchaseStatusSchema,
  payment_status: creditPurchasePaymentStatusSchema.optional(),
  funding_status: creditPurchaseFundingStatusSchema.optional(),
  reason: z.string().optional(),
})

export const createCreditPurchaseResponseSchema = z.union([
  creditPurchaseCheckoutOrderSchema,
  creditPurchasePendingResponseSchema,
])

export const creditPurchaseMutationResultSchema = z.union([
  creditPurchaseRecordSchema,
  creditPurchasePendingResponseSchema,
])
