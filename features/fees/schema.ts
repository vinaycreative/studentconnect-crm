import { z } from "zod"

import { apiDataEnvelopeSchema } from "@/features/auth/schema"

const uuid = z.string().uuid()

export const installmentDueStatuses = ["upcoming", "due_today", "overdue"] as const
export const installmentPaymentStatuses = ["paid", "partially_paid", "unpaid"] as const

export const feeInstallmentSchema = z.object({
  id: uuid,
  fee_agreement_id: uuid,
  installment_number: z.number().int().positive(),
  name: z.string().nullable(),
  amount: z.coerce.number().nonnegative(),
  due_date: z.string(),
  superseded_at: z.string().nullable(),
  superseded_by: uuid.nullable().optional(),
  reschedule_reason: z.string().nullable().optional(),
  due_status: z.enum(installmentDueStatuses),
  payment_status: z.enum(installmentPaymentStatuses),
  allocated_amount: z.coerce.number().nonnegative(),
  outstanding_amount: z.coerce.number().nonnegative(),
}).passthrough()

export const feeFinancialSummarySchema = z.object({
  net_collections: z.coerce.number().nonnegative(),
  net_allocations: z.coerce.number().nonnegative(),
  unallocated_credit: z.coerce.number().nonnegative(),
  outstanding_balance: z.coerce.number().nonnegative(),
})

export const feeAgreementSchema = z.object({
  id: uuid,
  institute_id: uuid,
  enrollment_id: uuid,
  currency: z.string().min(1),
  base_amount: z.coerce.number().nonnegative(),
  discount_type: z.enum(["fixed", "percentage"]).nullable(),
  discount_value: z.coerce.number().nonnegative(),
  discount_amount: z.coerce.number().nonnegative(),
  scholarship_amount: z.coerce.number().nonnegative(),
  additional_charges: z.unknown(),
  agreed_amount: z.coerce.number().nonnegative(),
  effective_amount: z.coerce.number().nonnegative(),
  discount_reason: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  agreed_by: uuid.nullable(),
  agreed_at: z.string().nullable(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
  installments: z.array(feeInstallmentSchema),
  financial_summary: feeFinancialSummarySchema,
}).passthrough()

export const feeAgreementListResponseSchema = z.object({
  data: z.object({ agreements: z.array(feeAgreementSchema) }),
  pagination: z.object({ total: z.number().int().nonnegative(), limit: z.number().int().positive(), offset: z.number().int().nonnegative() }),
})

export const feeAgreementResponseSchema = apiDataEnvelopeSchema(z.object({ agreement: feeAgreementSchema }))

export const listFeeAgreementsParamsSchema = z.object({
  student_id: uuid.optional(),
  enrollment_id: uuid.optional(),
  branch_id: uuid.optional(),
  due_status: z.enum(installmentDueStatuses).optional(),
  limit: z.number().int().min(1).max(100).optional(),
  offset: z.number().int().min(0).optional(),
}).strict()
