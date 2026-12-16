import { z } from "zod"
import { apiDataEnvelopeSchema } from "@/features/auth/schema"
const uuid = z.string().uuid(); const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"); const money = z.number().finite().positive().multipleOf(0.01)
export const ADJUSTMENT_TYPES = ["additional_charge", "discount", "scholarship", "concession", "correction", "other"] as const
export const ADJUSTMENT_DIRECTIONS = ["increase", "decrease"] as const
export const REFUND_METHODS = ["cash", "upi", "bank_transfer", "cheque", "card", "other"] as const
const installment = z.object({ amount: money, due_date: dateOnly, name: z.string().trim().max(120).nullable().optional() }).strict()
export const adjustmentSchema = z.object({ id: uuid, institute_id: uuid, fee_agreement_id: uuid, adjustment_type: z.enum(ADJUSTMENT_TYPES), direction: z.enum(ADJUSTMENT_DIRECTIONS), amount: z.coerce.number().positive(), reason: z.string(), effective_date: z.string(), idempotency_key: z.string(), reverses_adjustment_id: uuid.nullable().optional(), created_at: z.string().optional() }).passthrough()
export const refundSchema = z.object({ id: uuid, institute_id: uuid, payment_id: uuid, fee_agreement_id: uuid, branch_id: uuid, amount: z.coerce.number().positive(), refund_method: z.enum(REFUND_METHODS), refund_date: z.string(), transaction_reference: z.string().nullable(), reason: z.string(), idempotency_key: z.string(), created_at: z.string().optional() }).passthrough()
export const adjustmentInputSchema = z.object({ adjustment_type: z.enum(ADJUSTMENT_TYPES), direction: z.enum(ADJUSTMENT_DIRECTIONS), amount: money, reason: z.string().trim().min(1).max(1000), effective_date: dateOnly.optional(), idempotency_key: z.string().trim().min(8).max(160), reverses_adjustment_id: uuid.nullable().optional(), installments: z.array(installment).min(1).nullable().optional() }).strict()
export const rescheduleInputSchema = z.object({ installments: z.array(installment).min(1), reason: z.string().trim().min(1).max(1000) }).strict()
export const refundInputSchema = z.object({ branch_id: uuid, amount: money, refund_method: z.enum(REFUND_METHODS), refund_date: dateOnly.optional(), transaction_reference: z.string().trim().max(200).nullable().optional(), reason: z.string().trim().min(1).max(1000), idempotency_key: z.string().trim().min(8).max(160) }).strict()
export const voidInputSchema = z.object({ reason: z.string().trim().min(1).max(1000) }).strict()
export const allocationReverseInputSchema = z.object({ amount: money, reason: z.string().trim().min(1).max(1000) }).strict()
export const adjustmentListResponseSchema = z.object({ data: z.object({ adjustments: z.array(adjustmentSchema) }), pagination: z.object({ total: z.number().int().nonnegative(), limit: z.number().int().positive(), offset: z.number().int().nonnegative() }) })
export const refundListResponseSchema = z.object({ data: z.object({ refunds: z.array(refundSchema) }), pagination: z.object({ total: z.number().int().nonnegative(), limit: z.number().int().positive(), offset: z.number().int().nonnegative() }) })
export const mutationEnvelopeSchema = apiDataEnvelopeSchema(z.unknown())
export const listParamsSchema = z.object({ student_id: uuid.optional(), enrollment_id: uuid.optional(), fee_agreement_id: uuid.optional(), payment_id: uuid.optional(), limit: z.number().int().min(1).max(100).optional(), offset: z.number().int().min(0).optional() }).strict()
