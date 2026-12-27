import { http } from "@/lib/http"

import {
  assertCommunicationApiConfigured,
  buildCommunicationQueryParams,
  communicationInstitutePath,
  parseCommunicationDataEnvelope,
  validateCommunicationInstituteId,
} from "./api"
import {
  createCreditPurchasePayloadSchema,
  createCreditPurchaseResponseSchema,
  creditBalanceResponseSchema,
  creditLedgerQuerySchema,
  creditLedgerResponseSchema,
  creditPurchaseMutationResultSchema,
  creditPurchaseQuerySchema,
  creditPurchaseRecordSchema,
  creditPurchasesListEnvelopeSchema,
  verifyCreditPurchasePayloadSchema,
} from "./credits.schema"
import type {
  CreateCreditPurchasePayload,
  CreateCreditPurchaseResult,
  CreditBalance,
  CreditLedgerResult,
  CreditPurchaseMutationResult,
  CreditPurchaseRecord,
  CreditPurchasesListResult,
  ListCreditLedgerParams,
  ListCreditPurchasesParams,
  VerifyCreditPurchasePayload,
} from "./credits.types"

export async function getCommunicationCreditBalance(
  instituteId: string,
  options?: { signal?: AbortSignal }
): Promise<CreditBalance> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)

  const { data } = await http.get(
    communicationInstitutePath(
      validInstituteId,
      "/communication/credits/balance"
    ),
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(creditBalanceResponseSchema, data)
}

export async function getCommunicationCreditLedger(
  instituteId: string,
  params?: ListCreditLedgerParams,
  options?: { signal?: AbortSignal }
): Promise<CreditLedgerResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validatedParams = creditLedgerQuerySchema.parse(params ?? {})

  const { data } = await http.get(
    communicationInstitutePath(
      validInstituteId,
      "/communication/credits/ledger"
    ),
    {
      params: buildCommunicationQueryParams(validatedParams),
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(creditLedgerResponseSchema, data)
}

export async function listCommunicationCreditPurchases(
  instituteId: string,
  params?: ListCreditPurchasesParams,
  options?: { signal?: AbortSignal }
): Promise<CreditPurchasesListResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validatedParams = creditPurchaseQuerySchema.parse(params ?? {})

  const { data } = await http.get(
    communicationInstitutePath(
      validInstituteId,
      "/communication/credits/purchases"
    ),
    {
      params: buildCommunicationQueryParams(validatedParams),
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return creditPurchasesListEnvelopeSchema.parse(data)
}

export async function getCommunicationCreditPurchase(
  instituteId: string,
  purchaseId: string,
  options?: { signal?: AbortSignal }
): Promise<CreditPurchaseRecord> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validPurchaseId = validateCommunicationInstituteId(purchaseId)

  const { data } = await http.get(
    communicationInstitutePath(
      validInstituteId,
      `/communication/credits/purchases/${validPurchaseId}`
    ),
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(creditPurchaseRecordSchema, data)
}

export async function createCommunicationCreditPurchase(
  instituteId: string,
  payload: CreateCreditPurchasePayload,
  idempotencyKey: string,
  options?: { signal?: AbortSignal }
): Promise<CreateCreditPurchaseResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validatedPayload = createCreditPurchasePayloadSchema.parse(payload)
  const trimmedKey = idempotencyKey.trim()
  if (!/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,199}$/.test(trimmedKey)) {
    throw new Error("A valid idempotency key is required.")
  }

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      "/communication/credits/purchases"
    ),
    validatedPayload,
    {
      headers: {
        "Idempotency-Key": trimmedKey,
      },
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(
    createCreditPurchaseResponseSchema,
    data
  )
}

export async function verifyCommunicationCreditPurchase(
  instituteId: string,
  purchaseId: string,
  payload: VerifyCreditPurchasePayload,
  options?: { signal?: AbortSignal }
): Promise<CreditPurchaseMutationResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validPurchaseId = validateCommunicationInstituteId(purchaseId)
  const validatedPayload = verifyCreditPurchasePayloadSchema.parse(payload)

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      `/communication/credits/purchases/${validPurchaseId}/verify`
    ),
    validatedPayload,
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(
    creditPurchaseMutationResultSchema,
    data
  )
}

export async function reconcileCommunicationCreditPurchase(
  instituteId: string,
  purchaseId: string,
  options?: { signal?: AbortSignal }
): Promise<CreditPurchaseMutationResult> {
  assertCommunicationApiConfigured()
  const validInstituteId = validateCommunicationInstituteId(instituteId)
  const validPurchaseId = validateCommunicationInstituteId(purchaseId)

  const { data } = await http.post(
    communicationInstitutePath(
      validInstituteId,
      `/communication/credits/purchases/${validPurchaseId}/reconcile`
    ),
    {},
    {
      signal: options?.signal,
      instituteId: validInstituteId,
    }
  )

  return parseCommunicationDataEnvelope(
    creditPurchaseMutationResultSchema,
    data
  )
}
